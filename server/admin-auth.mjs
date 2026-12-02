import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { rateLimit } from "express-rate-limit";
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

// Database SQLite chứa tài khoản Admin
import { db } from "./admin-db.mjs";

// Đọc khóa JWT từ server/.env
dotenv.config({
  path: fileURLToPath(new URL("./.env", import.meta.url)),
  quiet: true,
});

const router = Router();
const COOKIE_NAME = "tanca_admin_session";

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

// Giới hạn đăng nhập: 10 lần / 15 phút
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});

// ====================================
// 1. ĐĂNG NHẬP ADMIN
// POST /api/admin/login
// ====================================
router.post("/login", loginLimiter, async (req, res) => {
  try {
    const { username, password } = req.body || {};

    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      !username.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Vui lòng nhập tài khoản và mật khẩu",
      });
    }

    // Bước 1: Tìm tài khoản trong SQLite
    const user = db
      .prepare(
        `
      SELECT id, username, password_hash, role
      FROM users
      WHERE username = ?
    `,
      )
      .get(username.trim());

    // Bước 2: Kiểm tra mật khẩu
    const isPasswordCorrect = user
      ? await bcrypt.compare(password, user.password_hash)
      : false;
    // DEBUG - Không hiển thị mật khẩu
    console.log("\n===== KIỂM TRA ĐĂNG NHẬP =====");
    console.log("Tìm thấy tài khoản:", Boolean(user));
    console.log("Mật khẩu khớp:", isPasswordCorrect);
    console.log("Quyền tài khoản:", user?.role ?? "Không tìm thấy");
    console.log("================================\n");

    // Bước 3: Kiểm tra quyền Admin
    if (!user || !isPasswordCorrect || user.role !== "admin") {
      return res.status(401).json({
        message: "Tài khoản hoặc mật khẩu không đúng",
      });
    }

    // Bước 4: Kiểm tra khóa JWT
    const secret = process.env.ADMIN_JWT_SECRET;

    if (!secret) {
      return res.status(503).json({
        message: "Máy chủ chưa cấu hình JWT",
      });
    }

    // Bước 5: Tạo token phiên đăng nhập
    const token = jwt.sign(
      {
        sub: String(user.id),
        role: user.role,
      },
      secret,
      {
        expiresIn: "4h",
        algorithm: "HS256",
      },
    );

    // Bước 6: Lưu phiên vào cookie HttpOnly
    res.cookie(COOKIE_NAME, token, {
      ...cookieOptions,
      maxAge: 4 * 60 * 60 * 1000,
    });

    return res.status(200).json({
      success: true,
      message: "Đăng nhập thành công!",
      admin: {
        id: user.id,
        username: user.username,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Lỗi đăng nhập:", error.message);

    return res.status(500).json({
      message: "Lỗi xử lý đăng nhập",
    });
  }
});

// ====================================
// 2. MIDDLEWARE KIỂM TRA QUYỀN ADMIN
// ====================================
export function requireAdmin(req, res, next) {
  try {
    const token = req.cookies?.[COOKIE_NAME];
    const secret = process.env.ADMIN_JWT_SECRET;

    if (!token || !secret) {
      return res.status(401).json({
        message: "Bạn chưa đăng nhập Admin",
      });
    }

    // Xác minh JWT
    const decoded = jwt.verify(token, secret, {
      algorithms: ["HS256"],
    });

    if (decoded.role !== "admin") {
      return res.status(403).json({
        message: "Bạn không có quyền Admin",
      });
    }

    // Kiểm tra tài khoản và quyền hiện tại trong SQLite
    const adminId = Number(decoded.sub);

    if (!Number.isSafeInteger(adminId)) {
      return res.status(401).json({
        message: "Phiên đăng nhập không hợp lệ",
      });
    }

    const user = db
      .prepare(
        `
      SELECT id, username, role
      FROM users
      WHERE id = ?
    `,
      )
      .get(adminId);

    if (!user || user.role !== "admin") {
      return res.status(403).json({
        message: "Tài khoản không có quyền Admin",
      });
    }

    req.admin = user;
    next();
  } catch {
    return res.status(401).json({
      message: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn",
    });
  }
}

// ====================================
// 3. KIỂM TRA PHIÊN ĐĂNG NHẬP
// GET /api/admin/me
// ====================================
router.get("/me", requireAdmin, (req, res) => {
  return res.json({
    authenticated: true,
    admin: {
      id: req.admin.id,
      username: req.admin.username,
      role: req.admin.role,
    },
  });
});

// ====================================
// 4. ĐĂNG XUẤT
// POST /api/admin/logout
// ====================================
router.post("/logout", (req, res) => {
  res.clearCookie(COOKIE_NAME, cookieOptions);

  return res.json({
    success: true,
    message: "Đăng xuất thành công",
  });
});

export default router;
