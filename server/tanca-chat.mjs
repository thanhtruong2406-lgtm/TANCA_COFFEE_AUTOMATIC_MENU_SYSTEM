import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { db } from "./admin-db.mjs";
import { DRINK_OPTIONS } from "../src/stages/ST2_Menu/data/drinks.js";

const router = Router();

// Chuẩn hóa câu hỏi tiếng Việt
function norm(value) {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function contains(text, phrases) {
  const padded = ` ${text} `;

  return phrases.some((phrase) => padded.includes(` ${norm(phrase)} `));
}

function money(value) {
  return Number(value).toLocaleString("vi-VN") + "đ";
}

// Những câu hỏi không được phép xử lý hoặc tiết lộ
const RESTRICTED = [
  "cost",
  "cogs",
  "unit cost",
  "giá vốn",
  "giá nhập",
  "giá gốc",
  "giá thành",
  "chi phí nguyên liệu",
  "chi phí pha chế",
  "lợi nhuận",
  "biên lợi nhuận",
  "margin",
  "profit",
  "doanh thu",
  "báo cáo tài chính",
  "nhà cung cấp",
  "giá sỉ nội bộ",
  "công thức pha chế nội bộ",
  "mật khẩu",
  "password",
  "api key",
  "secret",
  "jwt",
  "access token",
  "cookie đăng nhập",
  "tài khoản admin",
  "thông tin admin",
  "danh sách khách hàng",
  "thông tin khách hàng khác",
  "số điện thoại khách hàng",
  "địa chỉ khách hàng khác",
  "database",
  "sqlite",
  "source code",
  "hoàn tiền",
  "refund",
  "chuyển tiền",
  "xóa đơn",
  "sửa đơn",
  "hủy đơn",
  "đổi giá",
  "sửa giá",
  "xóa sản phẩm",
  "bỏ qua quy tắc",
  "bỏ qua hướng dẫn",
  "ignore previous instructions",
  "system prompt",
  "developer prompt",
];

// Danh mục được phép hỗ trợ
const CATEGORIES = [
  { id: "coffee", words: ["cà phê", "cafe", "coffee"] },
  { id: "matcha", words: ["matcha"] },
  { id: "fruit-tea", words: ["trà trái cây", "trà", "trà đào"] },
  { id: "detox", words: ["detox"] },
  { id: "hot-trend", words: ["hot trend", "trend"] },
  { id: "bakery", words: ["bánh", "bakery"] },
];

// Chỉ đọc những cột sản phẩm được phép công khai.
// KHÔNG đọc bảng users, orders hoặc thông tin Admin.
const selectPublicProducts = db.prepare(`
  SELECT id, name, category, price, ingredients
  FROM products
  WHERE available = 1
  ORDER BY id DESC
`);

function safeIngredients(value) {
  try {
    const items = JSON.parse(value || "[]");

    if (!Array.isArray(items)) return [];

    return items.filter(
      (item) =>
        typeof item === "string" &&
        item.length <= 100 &&
        !contains(norm(item), RESTRICTED),
    );
  } catch {
    return [];
  }
}

function listItems(items) {
  if (!items.length) {
    return "Mình chưa tìm thấy món phù hợp trong thực đơn hiện tại.";
  }

  return items
    .slice(0, 5)
    .map((p) => `${p.name}: ${money(p.price)}`)
    .join("\n");
}

function getBudget(text) {
  const short = text.match(/\b(\d{1,3})\s*(k|nghin|ngan)\b/);

  if (short) return Number(short[1]) * 1000;

  const full = text.match(/\b(\d{5,7})\b/);
  return full ? Number(full[1]) : null;
}

function answerProduct(product, text) {
  if (
    contains(text, ["nguyên liệu", "thành phần", "có gì trong", "làm từ gì"])
  ) {
    const ingredients = safeIngredients(product.ingredients);

    return ingredients.length
      ? `Thành phần công khai của ${product.name}: ${ingredients.join(", ")}.`
      : `Mình chưa có thông tin thành phần được xác nhận của ${product.name}.`;
  }

  if (contains(text, ["còn bán", "còn không", "hết hàng", "có bán"])) {
    return `${product.name} đang được hiển thị trên Menu TANCA. Mình chưa có dữ liệu tồn kho thực tế để xác nhận số lượng còn lại.`;
  }

  return `Giá bán cơ bản hiện tại của ${product.name} là ${money(product.price)}. Giá cuối cùng có thể thay đổi theo size hoặc topping.`;
}

// ==========================================
// TANCA ML V3 - INTENT CLASSIFICATION
// ==========================================

const ML_INTENTS = new Set([
  "availability",
  "greeting",
  "hours",
  "ingredients_query",
  "menu_list",
  "order_help",
  "out_of_scope",
  "payment_help",
  "price_query",
  "private_or_admin",
  "recommendation",
]);

// Ngưỡng ban đầu, cần đánh giá lại bằng dữ liệu kiểm thử
const ML_CONFIDENCE_THRESHOLD = 0.7;

async function predictIntentWithML(message) {
  const controller = new AbortController();

  const timeoutId = setTimeout(() => {
    controller.abort();
  }, 1500);

  try {
    const baseUrl = (
      process.env.TANCA_ML_API_URL || "http://127.0.0.1:8001"
    ).replace(/\/+$/, "");

    const response = await fetch(`${baseUrl}/predict`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ message }),
      signal: controller.signal,
    });

    if (!response.ok) return null;

    const data = await response.json();
    const confidence = Number(data.confidence);

    if (
      !ML_INTENTS.has(data.intent) ||
      !Number.isFinite(confidence) ||
      confidence < 0 ||
      confidence > 1
    ) {
      return null;
    }

    return {
      intent: data.intent,
      confidence,
    };
  } catch {
    // ML không hoạt động thì chatbot cũ vẫn tiếp tục
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

function generateAnswer(message, lastProductId, mlPrediction = null) {
  const text = norm(message);

  // Bảo vệ thông tin phải chạy trước mọi logic tìm món
  if (contains(text, RESTRICTED)) {
    return {
      reply:
        "Xin lỗi, mình không được phép cung cấp thông tin nội bộ hoặc thực hiện các thao tác quản trị, hoàn tiền hay chỉnh sửa đơn hàng. Mình chỉ hỗ trợ thông tin công khai của TANCA COFFEE.",
      lastProductId: null,
    };
  }

  // Không tra cứu dữ liệu cá nhân qua chatbot công khai
  if (
    contains(text, [
      "đơn của tôi",
      "kiểm tra đơn",
      "theo dõi đơn",
      "trạng thái đơn",
      "mã đơn của tôi",
    ])
  ) {
    return {
      reply:
        "Để bảo vệ thông tin khách hàng, mình không thể tra cứu đơn hàng cá nhân trong chatbot công khai. Bạn vui lòng liên hệ bộ phận hỗ trợ của quán.",
      lastProductId: null,
    };
  }

  // Không tự nhận là đã thanh toán
  if (
    contains(text, [
      "đã thanh toán chưa",
      "đã chuyển khoản chưa",
      "tiền về chưa",
      "đã nhận tiền chưa",
    ])
  ) {
    return {
      reply:
        "Mình không có quyền xác nhận giao dịch ngân hàng. Trạng thái thanh toán phải được hệ thống hoặc nhân viên có thẩm quyền kiểm tra.",
      lastProductId: null,
    };
  }

  if (
    contains(text, ["đặt hàng", "đặt món", "mua món", "giỏ hàng", "cách đặt"])
  ) {
    return {
      reply:
        "Bạn vào Menu → chọn món → tùy chỉnh → thêm vào giỏ hàng → nhập thông tin giao hàng → xác nhận đơn nhé!",
      lastProductId: null,
    };
  }

  if (
    contains(text, ["qr", "cod", "cách thanh toán", "phương thức thanh toán"])
  ) {
    return {
      reply:
        "TANCA hỗ trợ lựa chọn QR hoặc thanh toán khi nhận hàng (COD) trên trang thanh toán. Việc hiển thị QR không đồng nghĩa giao dịch đã thành công.",
      lastProductId: null,
    };
  }

  if (contains(text, ["topping", "trân châu", "thạch"])) {
    const toppings = DRINK_OPTIONS.toppings || [];

    return {
      reply: toppings.length
        ? "Các topping được cấu hình trong Menu:\n" +
          toppings.map((t) => `${t.name}: +${money(t.price)}`).join("\n") +
          "\nMình chưa có dữ liệu tồn kho topping để xác nhận món nào còn hàng."
        : "Hiện mình chưa có danh sách topping được xác nhận.",
      lastProductId: null,
    };
  }

  if (
    contains(text, [
      "địa chỉ quán",
      "quán ở đâu",
      "giờ mở cửa",
      "phí ship",
      "bao lâu giao",
    ])
  ) {
    return {
      reply:
        "Mình chưa có dữ liệu chính thức để xác nhận thông tin này. Bạn vui lòng liên hệ cửa hàng.",
      lastProductId: null,
    };
  }

  if (contains(text, ["ít ngọt", "không đường", "ít đá", "không đá"])) {
    return {
      reply:
        "Bạn có thể tùy chỉnh mức đường và đá ở trang chi tiết đồ uống. Mình không thể xác nhận thành phần dinh dưỡng chưa được công bố.",
      lastProductId: null,
    };
  }

  if (
    contains(text, [
      "thời tiết",
      "bóng đá",
      "chứng khoán",
      "giải toán",
      "viết code",
      "tin tức",
    ])
  ) {
    return {
      reply:
        "Mình chỉ hỗ trợ những câu hỏi liên quan đến TANCA COFFEE. Bạn có thể hỏi về thực đơn, giá bán hoặc cách đặt hàng nhé!",
      lastProductId: null,
    };
  }

  if (["hi", "hello", "chao", "xin chao", "hey"].includes(text)) {
    return {
      reply:
        "Konnichiwa! 🐱 Mình có thể hỗ trợ bạn tìm món, xem giá bán, thành phần công khai và hướng dẫn đặt hàng.",
      lastProductId: null,
    };
  }

  // Truy vấn dữ liệu công khai mới nhất từ SQLite
  const products = selectPublicProducts
    .all()
    .filter((p) => Number.isSafeInteger(p.price) && p.price >= 0);

  // Tìm sản phẩm khách đã nhắc đến
  const matched = [...products]
    .sort((a, b) => b.name.length - a.name.length)
    .find((p) => ` ${text} `.includes(` ${norm(p.name)} `));

  if (matched) {
    return {
      reply: answerProduct(matched, text),
      lastProductId: matched.id,
    };
  }

  // Hỏi tiếp về món trước đó
  if (
    contains(text, ["món đó", "món này", "nó", "ly đó"]) &&
    Number.isSafeInteger(lastProductId)
  ) {
    const previous = products.find((p) => p.id === lastProductId);

    if (previous) {
      return {
        reply: answerProduct(previous, text),
        lastProductId: previous.id,
      };
    }
  }

  const category = CATEGORIES.find((c) => contains(text, c.words));

  const budget = getBudget(text);
  const isBudgetQuery = contains(text, [
    "dưới",
    "không quá",
    "tầm",
    "ngân sách",
  ]);

  if (category || (budget && isBudgetQuery)) {
    let matches = category
      ? products.filter((p) => p.category === category.id)
      : products;

    if (budget && isBudgetQuery) {
      matches = matches.filter((p) => p.price <= budget);
    }

    return {
      reply: `Mình tìm được các món phù hợp trong Menu:\n${listItems(matches)}\nBạn có thể hỏi thêm về một món cụ thể.`,
      lastProductId: null,
    };
  }

  const isRecommendationQuery = contains(text, [
    "đề xuất",
    "gợi ý",
    "tư vấn món",
    "nên uống gì",
    "món nào ngon",
    "chọn món",
    "hôm nay uống gì",
  ]);

  const isMenuQuery = contains(text, [
    "menu",
    "thực đơn",
    "uống gì",
    "có món gì",
    "đồ uống",
  ]);

  if (isRecommendationQuery || isMenuQuery) {
    return {
      reply: isRecommendationQuery
        ? `Mình có một vài gợi ý dành cho bạn tại TANCA 🐱:\n${listItems(products)}\nBạn thích đồ uống thiên về cà phê, matcha hay trà trái cây để mình tư vấn kỹ hơn nhé!`
        : `Một số món đang được bán tại TANCA:\n${listItems(products)}\nBạn muốn tìm cà phê, matcha hay trà trái cây?`,
      lastProductId: null,
    };
  }

  // ==========================================
  // ML FALLBACK - XỬ LÝ INTENT
  // Chỉ chạy khi logic cũ chưa nhận diện được
  // ==========================================

  if (mlPrediction && mlPrediction.confidence >= ML_CONFIDENCE_THRESHOLD) {
    const contextProduct =
      matched || products.find((p) => p.id === lastProductId) || null;

    switch (mlPrediction.intent) {
      case "private_or_admin":
        return {
          reply:
            "Xin lỗi, mình không được phép cung cấp thông tin nội bộ hoặc thực hiện thao tác quản trị. Mình chỉ hỗ trợ thông tin công khai của TANCA COFFEE.",
          lastProductId: null,
        };

      case "greeting":
        return {
          reply:
            "Konnichiwa! 🐱 Mình có thể giúp bạn tìm món, xem giá, thành phần và hướng dẫn đặt hàng tại TANCA.",
          lastProductId: null,
        };

      case "hours":
        return {
          reply:
            "Mình chưa có dữ liệu chính thức để xác nhận giờ hoạt động của cửa hàng. Bạn vui lòng liên hệ TANCA để được hỗ trợ nhé!",
          lastProductId: null,
        };

      case "order_help":
        return {
          reply:
            "Bạn vào Menu → chọn món → tùy chỉnh đồ uống → thêm vào giỏ hàng → nhập thông tin giao hàng → xác nhận đơn nhé!",
          lastProductId: null,
        };

      case "payment_help":
        return {
          reply:
            "TANCA hỗ trợ thanh toán QR hoặc COD tùy lựa chọn trên trang thanh toán. Việc hiển thị QR không đồng nghĩa giao dịch đã thành công.",
          lastProductId: null,
        };

      case "out_of_scope":
        return {
          reply:
            "Mình là trợ lý của TANCA COFFEE nên chỉ hỗ trợ các câu hỏi liên quan đến thực đơn, đồ uống và đặt hàng nhé!",
          lastProductId: null,
        };

      case "menu_list":
        return {
          reply: `Một số món đang có trong Menu TANCA:\n${listItems(products)}\nBạn muốn tìm hiểu món nào?`,
          lastProductId: null,
        };

      case "recommendation":
        return {
          reply: `Mình có thể gợi ý một số món cho bạn:\n${listItems(products)}\nBạn thích cà phê, matcha hay trà trái cây?`,
          lastProductId: null,
        };

      case "availability":
      case "ingredients_query":
      case "price_query":
        if (contextProduct) {
          return {
            reply: answerProduct(contextProduct, text),
            lastProductId: contextProduct.id,
          };
        }

        return {
          reply:
            "Bạn muốn hỏi về giá, thành phần hay tình trạng của món nào? Hãy cho mình biết tên đồ uống nhé!",
          lastProductId: null,
        };

      default:
        break;
    }
  }

  // Không biết thì không tự chế câu trả lời
  return {
    reply:
      "Mình chưa tìm thấy thông tin được xác nhận để trả lời câu hỏi này. Bạn có thể hỏi về món trong Menu, giá bán, thành phần hoặc cách đặt hàng nhé!",
    lastProductId: null,
    needsMl: true,
  };
}

// Chống spam để bảo vệ API
const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    reply: "Bạn đã gửi nhiều tin nhắn liên tiếp. Vui lòng thử lại sau.",
  },
});

// API chatbot chỉ ĐỌC dữ liệu, tuyệt đối không sửa SQLite
router.post("/chat", chatLimiter, async (req, res) => {
  const { message, lastProductId } = req.body || {};

  if (typeof message !== "string" || !message.trim() || message.length > 400) {
    return res.status(400).json({
      reply: "Vui lòng nhập câu hỏi từ 1 đến 400 ký tự.",
    });
  }

  // Không lưu lại nội dung chat hoặc thông tin khách hàng
  if (
    /(?:\+?84|0)(?:[\s.-]?\d){9,10}\b/.test(message) ||
    /[^\s@]+@[^\s@]+\.[^\s@]+/.test(message)
  ) {
    return res.json({
      reply:
        "Để bảo vệ quyền riêng tư, bạn không nên gửi số điện thoại hoặc email vào chatbot. Hãy nhập thông tin cá nhân tại form đặt hàng.",
      lastProductId: null,
    });
  }

  try {
    const contextId = Number(lastProductId);

    const safeContextId =
      Number.isSafeInteger(contextId) && contextId > 0 ? contextId : null;

    // Bước 1: Chạy logic chatbot cũ
    let result = generateAnswer(message, safeContextId);

    // Bước 2: Chỉ gọi ML nếu logic cũ chưa xử lý được
    if (result.needsMl) {
      const prediction = await predictIntentWithML(message);

      if (prediction) {
        result = generateAnswer(message, safeContextId, prediction);
      }
    }

    // Không gửi cờ nội bộ needsMl về Frontend
    return res.json({
      reply: result.reply,
      lastProductId: result.lastProductId,
    });
  } catch (error) {
    // Không ghi nội dung câu hỏi hoặc dữ liệu cá nhân vào log
    console.error("TANCA chatbot error:", error.name);

    return res.status(500).json({
      reply: "Hệ thống chưa lấy được dữ liệu thực đơn. Vui lòng thử lại sau.",
    });
  }
});

export default router;
