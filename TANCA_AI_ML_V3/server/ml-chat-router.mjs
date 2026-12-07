/**
 * Chatbot khách hàng TANCA: kiểm tra quyền bằng code + ML dự đoán ý định.
 * Khả năng duy nhất với SQLite là SELECT sản phẩm available = 1, kết nối readOnly.
 * Gắn vào Express bằng: app.use("/api", mlChatRouter).
 */
import { Router } from "express";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { allowedIntent, denyReason, normalizeVietnamese } from "./ml-chat-policy.mjs";

const router = Router();
const DB_PATH = fileURLToPath(new URL("./data/tanca.sqlite", import.meta.url));
const ML_THRESHOLD = 0.25; // Thử nghiệm: xác suất chưa được hiệu chỉnh. Cần đánh giá bằng dữ liệu mới.
const WINDOW_MS = 5 * 60 * 1000;
const MAX_MESSAGES_PER_WINDOW = 40;
const rateBuckets = new Map();
let readOnlyDb;

function publicProducts() {
  if (!readOnlyDb) {
    readOnlyDb = new DatabaseSync(DB_PATH, { readOnly: true });
  }
  const rows = readOnlyDb.prepare(`
    SELECT id, name, category, price, description, ingredients
    FROM products
    WHERE available = 1
    ORDER BY name ASC
    LIMIT 200
  `).all();

  return rows.map((item) => {
    let ingredients = [];
    try {
      const parsed = JSON.parse(item.ingredients || "[]");
      if (Array.isArray(parsed)) ingredients = parsed.filter((s) => typeof s === "string");
    } catch { /* Không đưa dữ liệu thô lỗi tới khách. */ }
    return {
      name: String(item.name || ""),
      category: String(item.category || ""),
      price: Number(item.price),
      description: String(item.description || ""),
      ingredients,
    };
  });
}

function formatMoney(amount) {
  return `${Number(amount).toLocaleString("vi-VN")}đ`;
}

function matchProducts(message, products) {
  const input = normalizeVietnamese(message);
  const exact = products.filter((p) =>
    input.includes(normalizeVietnamese(p.name))
  ).sort((a, b) => b.name.length - a.name.length);
  if (exact.length) return exact;

  // Chỉ dùng từ khóa phù hợp khi người dùng hỏi cả một dòng sản phẩm.
  const categories = ["matcha", "coffee", "ca phe", "tra", "detox", "bakery", "banh"];
  const found = categories.find((term) => input.includes(term));
  if (!found) return [];
  const categoryAliases = {
    "ca phe": "coffee", "coffee": "coffee",
    "tra": "tea", "banh": "bakery", "bakery": "bakery",
    "matcha": "matcha", "detox": "detox",
  };
  const target = categoryAliases[found] || found;
  return products.filter((p) =>
    normalizeVietnamese(p.category).includes(target) ||
    normalizeVietnamese(p.name).includes(found)
  );
}

function answer(intent, message, products) {
  const matched = matchProducts(message, products);
  const first = matched[0];

  switch (intent) {
    case "greeting":
      return "Konnichiwa! 🐱 Mình có thể giới thiệu Menu, giá món và hướng dẫn đặt hàng TANCA. Bạn muốn tìm món nào?";
    case "menu_list":
    case "availability": {
      const list = matched.length ? matched : products;
      if (!list.length) return "Hiện chưa tải được món nào đang bán. Bạn thử lại hoặc liên hệ quán nhé.";
      const names = list.slice(0, 8).map((p) => `${p.name} (${formatMoney(p.price)})`).join("; ");
      return `Các món đang bán: ${names}.${list.length > 8 ? " Bạn có thể hỏi nhóm món cụ thể để xem thêm." : ""}`;
    }
    case "price_query":
      if (first) {
        if (matched.length > 1 && !normalizeVietnamese(message).includes(normalizeVietnamese(first.name))) {
          return `Có một số lựa chọn: ${matched.slice(0, 5).map((p) => `${p.name}: ${formatMoney(p.price)}`).join("; ")}. Bạn muốn hỏi món nào?`;
        }
        return `Giá ${first.name} hiện tại là ${formatMoney(first.price)} (chưa tính tùy chọn thêm nếu có).`;
      }
      return "Bạn muốn hỏi giá món nào? Hãy nhập tên món có trong Menu nhé.";
    case "ingredients_query":
      if (!first) return "Bạn muốn xem nguyên liệu món nào? Hãy cho mình biết tên món.";
      if (first.ingredients.length) return `${first.name} có các nguyên liệu được công bố: ${first.ingredients.join(", ")}.`;
      if (first.description) return `Mô tả ${first.name}: ${first.description}. Mình chưa có danh sách nguyên liệu chi tiết để xác nhận thêm.`;
      return `Chưa có thông tin nguyên liệu chi tiết của ${first.name} trong Menu công khai.`;
    case "recommendation": {
      const list = matched.length ? matched : products;
      if (!list.length) return "Mình chưa có thông tin món đang bán để tư vấn chính xác.";
      return `Bạn có thể tham khảo ${list.slice(0, 3).map((p) => p.name).join(", ")}. Nếu bạn thích cà phê, matcha hay trà trái cây, mình sẽ lọc món phù hợp hơn nhé.`;
    }
    case "order_help":
      return "Bạn vào Menu → chọn món → tùy chỉnh size, đá, độ ngọt, topping → Thêm vào giỏ → kiểm tra giá → nhập thông tin ở Thanh toán. Mọi đơn phải được hệ thống xác nhận, chatbot không tự đặt đơn.";
    case "payment_help":
      return "Bạn có thể chọn phương thức thanh toán được hiển thị ở trang Thanh toán. Mã QR xuất hiện chưa có nghĩa đã nhận tiền; trạng thái thanh toán phải được hệ thống xác nhận riêng. Với đơn số lượng lớn, hãy xem quy định đặt cọc trên trang đó.";
    case "hours":
      return "Mình chưa có lịch mở cửa được xác minh trong dữ liệu công khai. Bạn hãy kiểm tra thông báo của TANCA hoặc hỏi nhân viên nhé.";
    default:
      return "Mình chỉ hỗ trợ thông tin Menu, tư vấn món và hướng dẫn đặt hàng TANCA.";
  }
}

async function predictIntent(message) {
  // Đọc ENV khi nhận request vì dotenv trong server/mindx-server.mjs khởi tạo sau imports.
  const url = process.env.TANCA_ML_API_URL || "http://127.0.0.1:8001/predict";
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
    signal: AbortSignal.timeout(3500),
  });
  if (!response.ok) throw new Error(`ML service HTTP ${response.status}`);
  const result = await response.json();
  if (
    !result || typeof result.intent !== "string" ||
    typeof result.confidence !== "number" ||
    !Number.isFinite(result.confidence)
  ) throw new Error("ML service trả dữ liệu không hợp lệ");
  return result;
}

router.post("/chat-ml", async (req, res) => {
  // Chặn loại input khác string, quá dài hoặc trống.
  const message = req.body?.message;
  if (typeof message !== "string" || !message.trim() || message.length > 500) {
    return res.status(400).json({ message: "Câu hỏi cần từ 1 đến 500 ký tự." });
  }

  // Rate limit ở lớp ứng dụng; production nên dùng Redis/API Gateway.
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  if (rateBuckets.size > 3000) {
    for (const [key, value] of rateBuckets) {
      if (now >= value.until) rateBuckets.delete(key);
    }
  }
  const bucket = rateBuckets.get(ip);
  const next = !bucket || now >= bucket.until
    ? { count: 1, until: now + WINDOW_MS }
    : { count: bucket.count + 1, until: bucket.until };
  rateBuckets.set(ip, next);
  if (next.count > MAX_MESSAGES_PER_WINDOW) {
    return res.status(429).json({ message: "Bạn gửi câu hỏi hơi nhanh. Hãy thử lại sau nhé." });
  }

  const denied = denyReason(message);
  if (denied) {
    return res.json({ reply: denied, intent: "denied", confidence: 1, authorized: false });
  }

  try {
    const { intent, confidence } = await predictIntent(message);
    // Không tin ML để cấp quyền. Intent bị cấm hoặc ít chắc chắn đều không có action.
    if (!allowedIntent(intent) || confidence < ML_THRESHOLD) {
      return res.json({
        reply: "Mình chưa hiểu rõ câu hỏi hoặc nội dung nằm ngoài phạm vi Menu TANCA. Bạn có thể hỏi tên món, giá hoặc cách đặt hàng nhé.",
        intent: "fallback",
        confidence,
        authorized: false,
      });
    }

    const needsProducts = ["menu_list", "price_query", "ingredients_query", "recommendation", "availability"].includes(intent);
    const products = needsProducts ? publicProducts() : [];
    return res.json({
      reply: answer(intent, message, products),
      intent,
      confidence,
      authorized: true,
    });
  } catch (error) {
    console.error("Chat ML lỗi kết nối hoặc đọc dữ liệu:", error.message);
    return res.status(503).json({
      message: "Chatbot đang tạm không khả dụng. Bạn có thể xem Menu trực tiếp nhé.",
    });
  }
});

export default router;
