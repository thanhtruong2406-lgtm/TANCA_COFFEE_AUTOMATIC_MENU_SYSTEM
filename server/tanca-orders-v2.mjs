import { Router } from "express";
import { randomBytes } from "node:crypto";
import { db } from "./admin-db.mjs";
import { requireAdmin } from "./admin-auth.mjs";
import { DRINK_OPTIONS } from "../src/stages/ST2_Menu/data/drinks.js";

// Dữ liệu public được đọc, thay đổi nghiệp vụ chỉ được ghi bằng backend.
const router = Router();
db.exec(`
  CREATE TABLE IF NOT EXISTS tanca_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    customer_address TEXT NOT NULL,
    customer_note TEXT NOT NULL DEFAULT '',
    items_json TEXT NOT NULL,
    total INTEGER NOT NULL,
    payment_method TEXT NOT NULL,
    payment_status TEXT NOT NULL DEFAULT 'pending',
    order_status TEXT NOT NULL DEFAULT 'new',
    required_deposit INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_tanca_orders_created
  ON tanca_orders(created_at);
`);
db.exec("PRAGMA busy_timeout = 5000");

const productColumns = new Set(db.prepare("PRAGMA table_info(products)").all().map((p) => p.name));
const hasMenuId = productColumns.has("menu_id");

function findProduct(item) {
  let id = Number(item?.productId);
  if ((!Number.isSafeInteger(id) || id < 1) && typeof item?.drinkId === "string") {
    const match = item.drinkId.match(/^admin-(\d+)$/);
    if (match) id = Number(match[1]);
  }
  if (Number.isSafeInteger(id) && id > 0) {
    return db.prepare("SELECT * FROM products WHERE id = ?").get(id);
  }
  const menuId = String(item?.menuId || item?.drinkId || "");
  if (!hasMenuId || !menuId || menuId.length > 150) return null;
  return db.prepare("SELECT * FROM products WHERE menu_id = ?").get(menuId);
}

function mapPublicProduct(product) {
  return {
    id: product.id,
    name: product.name,
    category: product.category,
    price: product.price,
    imageUrl: product.image_url,
    available: Boolean(product.available),
    menuId: hasMenuId && product.menu_id ? product.menu_id : `admin-${product.id}`,
    description: product.description || "",
    ingredients: JSON.parse(product.ingredients || "[]"),
    fillings: JSON.parse(product.fillings || "[]"),
    slideImages: JSON.parse(product.slide_images || "[]"),
    badge: product.badge || "",
    servingTemp: product.serving_temp || "",
  };
}

function extraPrice(category, options) {
  if (!options || typeof options !== "object" || Array.isArray(options)) {
    throw new Error("Tùy chọn sản phẩm không hợp lệ.");
  }
  if (category === "bakery") return 0;
  const size = DRINK_OPTIONS.sizes.find((x) => x.id === options.size);
  if (!size) throw new Error("Kích thước không hợp lệ.");
  const toppings = options.toppingIds || [];
  if (!Array.isArray(toppings) || toppings.length > 10 ||
      new Set(toppings).size !== toppings.length) {
    throw new Error("Danh sách topping không hợp lệ.");
  }
  const topperTotal = toppings.reduce((sum, id) => {
    const topping = DRINK_OPTIONS.toppings.find((x) => x.id === id);
    if (!topping) throw new Error("Topping không hợp lệ.");
    return sum + Number(topping.price);
  }, 0);
  return Number(size.extraPrice) + topperTotal;
}

function validateItems(input) {
  if (!Array.isArray(input) || input.length < 1 || input.length > 60) {
    throw new Error("Giỏ hàng phải có từ 1 đến 60 dòng sản phẩm.");
  }
  let total = 0;
  let cups = 0;
  const issues = [];
  const checked = [];

  for (const item of input) {
    const quantity = Number(item?.quantity);
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 50) {
      throw new Error("Số lượng mỗi món phải từ 1 đến 50.");
    }
    const product = findProduct(item);
    if (!product || !product.available) {
      issues.push({ id: item?.id, reason: "unavailable" });
      continue;
    }
    const basePrice = Number(product.price);
    if (!Number.isSafeInteger(basePrice) || basePrice <= 0) {
      issues.push({ id: item?.id, reason: "invalid_price" });
      continue;
    }
    const options = item?.customization || {};
    const unitPrice = basePrice + extraPrice(product.category, options);
    const nameSuffix = options.size ? ` (${options.size})` : "";
    const name = `${product.name}${nameSuffix}`;
    const changed =
      Number(item.price) !== unitPrice ||
      (item.baseName && item.baseName !== product.name);
    if (changed) {
      issues.push({
        id: item.id,
        reason: "changed",
        serverName: name,
        serverPrice: unitPrice,
      });
    }
    total += unitPrice * quantity;
    cups += quantity;
    checked.push({
      productId: product.id,
      menuId: hasMenuId ? product.menu_id : null,
      name,
      category: product.category,
      quantity,
      unitPrice,
      customization: options,
      note: typeof options.note === "string" ? options.note.slice(0, 300) : "",
    });
  }
  if (total > 999_999_999 || cups > 200) {
    throw new Error("Đơn hàng vượt giới hạn.");
  }
  return { checked, total, cups, issues };
}

function orderRowToJson(row) {
  return {
    id: row.id, code: row.code,
    customer: {
      name: row.customer_name,
      phone: row.customer_phone,
      address: row.customer_address,
      note: row.customer_note,
    },
    items: JSON.parse(row.items_json),
    total: row.total,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    orderStatus: row.order_status,
    requiredDeposit: row.required_deposit,
    createdAt: row.created_at,
  };
}

// Công khai chỉ những trường cần hiển thị Menu, kể cả món ngừng bán
// để giỏ hàng có thể phát hiện đúng trạng thái của món đã thêm trước đó.
router.get("/api/catalog/products", (req, res) => {
  try {
    const products = db.prepare("SELECT * FROM products ORDER BY id DESC").all();
    res.set("Cache-Control", "no-store");
    res.json(products.map(mapPublicProduct));
  } catch (error) {
    console.error("catalog:", error);
    res.status(500).json({ message: "Không lấy được sản phẩm." });
  }
});

router.post("/api/cart/validate", (req, res) => {
  try {
    const result = validateItems(req.body?.items);
    res.set("Cache-Control", "no-store");
    res.status(result.issues.length ? 409 : 200).json({
      valid: result.issues.length === 0,
      items: result.checked,
      total: result.total,
      issues: result.issues,
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

router.post("/api/customer/orders", (req, res) => {
  try {
    const { customer, items, paymentMethod, orderCode } = req.body || {};
    const name = String(customer?.name || "").trim();
    const phone = String(customer?.phone || "").trim();
    const address = String(customer?.address || "").trim();
    const note = String(customer?.note || "").trim();
    if (!name || name.length > 120 || !/^[0-9+\s().-]{9,20}$/.test(phone) ||
        !address || address.length > 500 || note.length > 1000) {
      return res.status(400).json({ message: "Thông tin người nhận chưa hợp lệ." });
    }
    if (!["qr", "cod"].includes(paymentMethod)) {
      return res.status(400).json({ message: "Phương thức thanh toán không hợp lệ." });
    }

    // Giá/tình trạng món luôn lấy lại từ SQLite tại thời điểm tạo đơn.
    const result = validateItems(items);
    if (result.issues.length) {
      return res.status(409).json({
        message: "Giỏ hàng vừa thay đổi. Hãy kiểm tra lại giá và sản phẩm.",
        issues: result.issues,
        total: result.total,
      });
    }

    const requiredDeposit =
      paymentMethod === "cod" && result.cups > 10
        ? Math.round(result.total * 0.5)
        : 0;

    // Mã này đã hiển thị trong VietQR trước khi khách nhấn đặt hàng.
    // Backend kiểm tra định dạng và ràng buộc UNIQUE để tránh trùng mã.
    const code =
      typeof orderCode === "string" && /^TC[A-Z0-9]{12,24}$/.test(orderCode)
        ? orderCode
        : `TC${Date.now().toString(36).toUpperCase()}${randomBytes(4).toString("hex").toUpperCase()}`;
    const createdAt = new Date().toISOString();

    // 'pending' luôn là mặc định. Chỉ Admin/xác minh giao dịch mới đánh dấu paid.
    const statement = db.prepare(`
      INSERT INTO tanca_orders (
        code, customer_name, customer_phone, customer_address,
        customer_note, items_json, total, payment_method,
        payment_status, order_status, required_deposit, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'new', ?, ?)
    `);
    const dbResult = statement.run(
      code, name, phone, address, note,
      JSON.stringify(result.checked), result.total,
      paymentMethod, requiredDeposit, createdAt
    );

    return res.status(201).json({
      success: true,
      order: {
        id: Number(dbResult.lastInsertRowid),
        code, total: result.total, paymentMethod,
        paymentStatus: "pending", orderStatus: "new",
        requiredDeposit, createdAt,
      },
    });
  } catch (error) {
    console.error("TANCA order:", error);
    const code = error.message?.includes("SQLITE") ? 500 : 400;
    res.status(code).json({
      message: code === 500 ? "Không thể lưu đơn vào cơ sở dữ liệu." : error.message,
    });
  }
});

router.get("/api/admin/orders", requireAdmin, (req, res) => {
  try {
    const rows = db.prepare(
      "SELECT * FROM tanca_orders ORDER BY id DESC LIMIT 300"
    ).all();
    res.set("Cache-Control", "no-store");
    res.json(rows.map(orderRowToJson));
  } catch {
    res.status(500).json({ message: "Không đọc được đơn hàng." });
  }
});

router.patch("/api/admin/orders/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const { paymentStatus, orderStatus } = req.body || {};
  if (!Number.isSafeInteger(id) || id <= 0 ||
      (paymentStatus != null && !["pending", "paid"].includes(paymentStatus)) ||
      (orderStatus != null && !["new", "completed", "cancelled"].includes(orderStatus)) ||
      (paymentStatus == null && orderStatus == null)) {
    return res.status(400).json({ message: "Trạng thái đơn không hợp lệ." });
  }
  try {
    const order = db.prepare("SELECT * FROM tanca_orders WHERE id = ?").get(id);
    if (!order) return res.status(404).json({ message: "Không tìm thấy đơn." });
    const status = paymentStatus ?? order.payment_status;
    const nextOrderStatus = orderStatus ?? order.order_status;
    db.prepare(`
      UPDATE tanca_orders
      SET payment_status = ?, order_status = ?
      WHERE id = ?
    `).run(status, nextOrderStatus, id);
    const updated = db.prepare("SELECT * FROM tanca_orders WHERE id = ?").get(id);
    return res.json(orderRowToJson(updated));
  } catch {
    return res.status(500).json({ message: "Không thể cập nhật đơn." });
  }
});

router.get("/api/admin/analytics", requireAdmin, (req, res) => {
  try {
    const products = db.prepare("SELECT COUNT(*) AS n FROM products").get().n;
    const records = db.prepare("SELECT * FROM tanca_orders ORDER BY id DESC").all();
    const today = new Date();
    const days = [];
    const key = (date) => new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Ho_Chi_Minh", year: "numeric",
      month: "2-digit", day: "2-digit",
    }).format(date);
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(today.getTime() - offset * 86400000);
      days.push({ day: key(d), orders: 0, paidRevenue: 0 });
    }
    const byDate = new Map(days.map((row) => [row.day, row]));
    const sales = new Map();
    for (const record of records) {
      const date = key(new Date(record.created_at));
      const slot = byDate.get(date);
      if (slot) {
        slot.orders += 1;
        if (record.payment_status === "paid" && record.order_status !== "cancelled") {
          slot.paidRevenue += record.total;
        }
      }
      if (record.order_status !== "cancelled") {
        for (const item of JSON.parse(record.items_json)) {
          const previous = sales.get(item.name) || 0;
          sales.set(item.name, previous + item.quantity);
        }
      }
    }
    const paidRevenue = records.filter(
      (r) => r.payment_status === "paid" && r.order_status !== "cancelled"
    ).reduce((sum, r) => sum + r.total, 0);
    res.set("Cache-Control", "no-store");
    return res.json({
      products, orders: records.length, paidRevenue,
      pendingOrders: records.filter((r) => r.order_status === "new").length,
      days,
      topProducts: [...sales.entries()]
        .sort((a,b) => b[1]-a[1]).slice(0, 5)
        .map(([name, quantity]) => ({ name, quantity })),
    });
  } catch (error) {
    console.error("Analytics:", error);
    return res.status(500).json({ message: "Không thể tổng hợp thống kê." });
  }
});

export default router;
