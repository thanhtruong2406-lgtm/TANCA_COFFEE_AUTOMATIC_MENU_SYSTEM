import express from "express";
import { randomBytes } from "node:crypto";
import tancaChatRouter from "./tanca-chat.mjs";
import categoriesRouter from "./categories.mjs"; // TANCA_CATEGORY_MANAGER_V1
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
import adminAuthRouter from "./admin-auth.mjs";
import { fileURLToPath } from "node:url";
import productRouter from "./products.mjs";
import tancaV2Router from "./tanca-orders-v2.mjs";
import ordersRouter from "./orders.mjs";
import uploadImagesRouter, { UPLOAD_DIR } from "./upload-images.mjs";

// Đọc cấu hình từ server/.env
dotenv.config({
  path: fileURLToPath(new URL("./.env", import.meta.url)),
});

// BƯỚC 1: Khởi tạo Express trước
const app = express();

// BƯỚC 2: Cấu hình middleware

app.use(express.json());
app.use(cookieParser());

// BƯỚC 3: Đăng ký API Admin
app.use("/api", tancaChatRouter);
app.use("/api", categoriesRouter);
app.use("/api/admin", adminAuthRouter);
// API quản lý và hiển thị sản phẩm
app.use("/api", productRouter);
app.use(tancaV2Router); // Không liên quan chatbot AI
app.use("/api", ordersRouter);

const PORT = Number(process.env.PORT || 4000);
const API_KEY = process.env.MINDX_API_KEY;

const MINDX_URL = "https://mindx-mockup-server.vercel.app/api/resources/order";

if (!API_KEY) {
  console.warn(
    "MINDX_API_KEY chưa được cấu hình. API MindX tạm thời không khả dụng.",
  );
}

// Kiểm tra API TANCA
app.get("/api/health", (req, res) => {
  res.json({ ok: true, service: "TANCA API" });
});

// Nhận đơn từ React và lưu sang MindX
app.post("/api/orders", async (req, res) => {
  if (!API_KEY) {
    return res.status(503).json({
      message: "Dịch vụ MindX chưa được cấu hình.",
    });
  }
  try {
    const { customer, items, total, paymentMethod } = req.body;

    const name = customer?.name?.trim();
    const serving = customer?.serving;

    if (
      !name ||
      !["dinein", "takeaway"].includes(serving) ||
      !["counter", "qr"].includes(paymentMethod) ||
      !Array.isArray(items) ||
      items.length === 0 ||
      !Number.isSafeInteger(total) ||
      total <= 0
    ) {
      return res.status(400).json({
        message: "Thông tin đơn hàng không hợp lệ",
      });
    }

    // Máy chủ tạo mã đơn
    const orderCode =
      "TANCA" +
      Date.now().toString(36).toUpperCase() +
      randomBytes(3).toString("hex").toUpperCase();

    // Dữ liệu theo resource order đã tạo
    const order = {
      orderCode,
      customerName: name,
      phone: customer.phone?.trim() || "",
      servingType: serving,
      items,
      total,
      paymentMethod,
      paymentStatus: "pending",
      orderStatus: "new",
      note: customer.note?.trim() || "",
      createdAt: new Date().toISOString(),
    };

    // Gửi bản ghi lên MindX
    const url = new URL(MINDX_URL);
    url.searchParams.set("apiKey", API_KEY);

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(order),
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      console.error("MindX POST status:", response.status);

      return res.status(502).json({
        message: "Máy chủ MindX chưa nhận được đơn hàng",
      });
    }

    // Chỉ thông báo thành công khi MindX trả về thành công
    return res.status(201).json({
      success: true,
      order: {
        id: orderCode,
        total,
        paymentMethod,
        paymentStatus: "pending",
        orderStatus: "new",
      },
    });
  } catch (error) {
    console.error("Lỗi lưu đơn:", error.message);

    res.status(500).json({
      message: "Không thể kết nối máy chủ lưu đơn",
    });
  }
});
// API xác thực Admin
app.use("/api/admin", adminAuthRouter);
// API upload hình ảnh, yêu cầu đăng nhập Admin
app.use("/api/admin", uploadImagesRouter);

// Cho phép Menu và Admin xem ảnh đã upload
app.use("/uploads", express.static(UPLOAD_DIR));
app.listen(PORT, () => {
  console.log(`TANCA API: http://localhost:${PORT}`);
});
