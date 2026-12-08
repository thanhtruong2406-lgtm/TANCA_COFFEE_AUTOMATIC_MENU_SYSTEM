import { Router } from "express";
import multer from "multer";
import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { requireAdmin } from "./admin-auth.mjs";

const router = Router();

// Thư mục lưu hình ảnh trên server
export const UPLOAD_DIR = process.env.TANCA_DATA_DIR
  ? join(process.env.TANCA_DATA_DIR, "uploads")
  : fileURLToPath(new URL("./uploads/", import.meta.url));

mkdirSync(UPLOAD_DIR, { recursive: true });

// Chỉ cho phép JPG, PNG, WEBP tối đa 5MB
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },
  fileFilter(req, file, callback) {
    const allowed = ["image/jpeg", "image/png", "image/webp"];

    if (!allowed.includes(file.mimetype)) {
      return callback(new Error("Chỉ chấp nhận ảnh JPG, PNG hoặc WEBP"));
    }

    callback(null, true);
  },
});

// POST /api/admin/upload-image
router.post("/upload-image", requireAdmin, (req, res) => {
  upload.single("image")(req, res, async (error) => {
    if (error) {
      return res.status(400).json({
        message:
          error.code === "LIMIT_FILE_SIZE"
            ? "Hình ảnh không được vượt quá 5MB"
            : error.message,
      });
    }

    if (!req.file) {
      return res.status(400).json({
        message: "Bạn chưa chọn hình ảnh",
      });
    }

    try {
      // Kiểm tra định dạng thật của ảnh
      const metadata = await sharp(req.file.buffer, {
        limitInputPixels: 25_000_000,
      }).metadata();

      if (!["jpeg", "png", "webp"].includes(metadata.format)) {
        return res.status(400).json({
          message: "File không phải hình ảnh hợp lệ",
        });
      }

      // Đặt tên ngẫu nhiên để tránh trùng tên
      const filename = `${randomUUID()}.webp`;

      // Chuyển ảnh về WEBP và giới hạn kích thước
      await sharp(req.file.buffer, {
        limitInputPixels: 25_000_000,
      })
        .rotate()
        .resize({
          width: 1400,
          height: 1400,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: 82 })
        .toFile(join(UPLOAD_DIR, filename));

      return res.status(201).json({
        success: true,
        imageUrl: `/uploads/${filename}`,
      });
    } catch (err) {
      console.error("Upload image:", err.message);

      return res.status(400).json({
        message: "Không thể xử lý hình ảnh",
      });
    }
  });
});

export default router;
