
import { Router } from "express";
import { db } from "./admin-db.mjs";
import { requireAdmin } from "./admin-auth.mjs";
import { DRINK_OPTIONS } from "../src/stages/ST2_Menu/data/drinks.js";

const router = Router();

// Tạo bảng đơn hàng trong SQLite hiện tại
db.exec(`
  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_code TEXT NOT NULL UNIQUE,
    customer_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    address TEXT NOT NULL,
    serving_type TEXT DEFAULT 'takeaway',
    note TEXT DEFAULT '',
    items_json TEXT NOT NULL,
    total_amount INTEGER NOT NULL,
    deposit_amount INTEGER NOT NULL DEFAULT 0,
    payment_method TEXT NOT NULL,
    payment_status TEXT NOT NULL DEFAULT 'pending',
    status TEXT NOT NULL DEFAULT 'pending'
      CHECK (status IN ('pending', 'completed')),
    created_at TEXT NOT NULL,
    completed_at TEXT
  )
`);

const getByMenuId = db.prepare(
  "SELECT * FROM products WHERE menu_id = ?"
);

const getById = db.prepare(
  "SELECT * FROM products WHERE id = ?"
);

function invalid(message) {
  const error = new Error(message);
  error.status = 400;
  throw error;
}

function validateItem(item) {
  const drinkId = String(
    item?.drinkId ?? item?.productId ?? ""
  );

  let product;

  if (/^admin-\d+$/.test(drinkId)) {
    product = getById.get(Number(drinkId.slice(6)));
  } else if (/^\d+$/.test(drinkId)) {
    product = getById.get(Number(drinkId));
  } else {
    product = getByMenuId.get(drinkId);
  }

  if (!product || !product.available) {
    invalid("Một sản phẩm không còn được bán.");
  }

  const quantity = Number(item.quantity);

  if (
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    quantity > 30
  ) {
    invalid("Số lượng sản phẩm không hợp lệ.");
  }

  const custom = item.customization || {};
  const isBakery = product.category === "bakery";
  let unitPrice = product.price;
  let displayName = product.name;

  if (isBakery) {
    const fillings = JSON.parse(product.fillings || "[]");

    if (fillings.length > 0) {
      const filling = fillings.find(
        (f) => f.id === custom.filling
      ) || fillings[0];

      displayName += ` (${filling.label})`;
    }
  } else {
    const size = custom.size || DRINK_OPTIONS.sizes[0].id;

    const sizeOption = DRINK_OPTIONS.sizes.find(
      (s) => s.id === size
    );

    if (!sizeOption) invalid("Size không hợp lệ.");

    unitPrice += sizeOption.extraPrice;
    displayName += ` (${size})`;

    const toppingIds = custom.toppingIds || [];

    if (
      !Array.isArray(toppingIds) ||
      toppingIds.length > 10 ||
      new Set(toppingIds).size !== toppingIds.length
    ) {
      invalid("Danh sách topping không hợp lệ.");
    }

    for (const toppingId of toppingIds) {
      const topping = DRINK_OPTIONS.toppings.find(
        (t) => t.id === toppingId
      );

      if (!topping) invalid("Topping không hợp lệ.");

      unitPrice += topping.price;
    }
  }

  return {
    drinkId,
    productId: product.id,
    name: displayName,
    image: product.image_url || "",
    quantity,
    price: unitPrice,
    lineTotal: unitPrice * quantity,
    details: String(item.details || "").slice(0, 500),
    customization: custom,
  };
}

function formatOrder(row) {
  return {
    id: row.id,
    orderCode: row.order_code,
    customerName: row.customer_name,
    phone: row.phone,
    address: row.address,
    servingType: row.serving_type,
    note: row.note,
    items: JSON.parse(row.items_json),
    totalAmount: row.total_amount,
    depositAmount: row.deposit_amount,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    status: row.status,
    createdAt: row.created_at,
    completedAt: row.completed_at,
  };
}

// KHÁCH: xác nhận đơn và lưu vào SQLite
router.post("/customer/orders", (req, res) => {
  try {
    const body = req.body || {};
    const orderCode = String(body.orderCode || "").trim();
    const customer = body.customer || {};

    const name = String(customer.name || "").trim();
    const phone = String(customer.phone || "").trim();
    const address = String(customer.address || "").trim();
    const note = String(customer.note || "").trim();

    if (!/^TANCA[A-Z0-9]{16,24}$/.test(orderCode)) {
      invalid("Mã đơn hàng không hợp lệ.");
    }

    if (
      !name || name.length > 100 ||
      !phone || phone.length > 30 ||
      !address || address.length > 500 ||
      note.length > 1000 ||
      !["qr", "cod"].includes(body.paymentMethod) ||
      !Array.isArray(body.items) ||
      body.items.length < 1 ||
      body.items.length > 50
    ) {
      invalid("Thông tin đơn hàng không hợp lệ.");
    }

    const items = body.items.map(validateItem);

    const total = items.reduce(
      (sum, item) => sum + item.lineTotal,
      0
    );

    if (
      !Number.isSafeInteger(total) ||
      total <= 0 ||
      body.total !== total
    ) {
      invalid("Giá đơn hàng đã thay đổi. Vui lòng kiểm tra lại.");
    }

    const cups = items.reduce(
      (sum, item) => sum + item.quantity,
      0
    );

    const deposit =
      body.paymentMethod === "cod" && cups > 10
        ? Math.round(total * 0.5)
        : 0;

    if (body.depositAmount !== deposit) {
      invalid("Thông tin đặt cọc không hợp lệ.");
    }

    // Cho phép retry nếu đơn đã được lưu trước đó
    const existing = db.prepare(
      "SELECT * FROM orders WHERE order_code = ?"
    ).get(orderCode);

    if (existing) {
      if (
        existing.phone !== phone ||
        existing.total_amount !== total
      ) {
        return res.status(409).json({
          message: "Mã đơn đã được sử dụng.",
        });
      }

      return res.json({
        success: true,
        orderCode,
        totalAmount: total,
        status: existing.status,
      });
    }

    db.prepare(`
      INSERT INTO orders (
        order_code, customer_name, phone, address,
        serving_type, note, items_json, total_amount,
        deposit_amount, payment_method, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      orderCode,
      name,
      phone,
      address,
      customer.serving || "takeaway",
      note,
      JSON.stringify(items),
      total,
      deposit,
      body.paymentMethod,
      new Date().toISOString()
    );

    return res.status(201).json({
      success: true,
      orderCode,
      totalAmount: total,
      status: "pending",
    });
  } catch (error) {
    console.error("Lỗi tạo đơn:", error.message);

    return res.status(error.status || 500).json({
      message: error.status
        ? error.message
        : "Không thể lưu đơn hàng.",
    });
  }
});

// ADMIN: xem đơn đang chờ hoặc đã hoàn thành
router.get("/admin/orders", requireAdmin, (req, res) => {
  try {
    const status = req.query.status || "pending";

    if (!["pending", "completed"].includes(status)) {
      return res.status(400).json({
        message: "Trạng thái không hợp lệ.",
      });
    }

    const rows = db.prepare(`
      SELECT * FROM orders
      WHERE status = ?
      ORDER BY created_at DESC, id DESC
    `).all(status);

    return res.json({
      orders: rows.map(formatOrder),
    });
  } catch (error) {
    console.error("Lỗi tải đơn:", error);
    return res.status(500).json({
      message: "Không thể tải đơn hàng.",
    });
  }
});

// ADMIN: đánh dấu hoàn thành, không xóa lịch sử
router.patch(
  "/admin/orders/:id/complete",
  requireAdmin,
  (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        message: "ID đơn hàng không hợp lệ.",
      });
    }

    const result = db.prepare(`
      UPDATE orders
      SET status = 'completed',
          completed_at = ?
      WHERE id = ? AND status = 'pending'
    `).run(new Date().toISOString(), id);

    if (result.changes === 0) {
      return res.status(404).json({
        message: "Đơn không tồn tại hoặc đã hoàn thành.",
      });
    }

    return res.json({
      success: true,
      completedId: id,
    });
  }
);

export default router;
