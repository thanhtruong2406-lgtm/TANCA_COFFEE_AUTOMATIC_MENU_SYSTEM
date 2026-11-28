import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

// Đường dẫn lưu cơ sở dữ liệu trên máy chủ
const dbPath = fileURLToPath(new URL("./data/tanca.sqlite", import.meta.url));

// Tự tạo thư mục data nếu chưa có
mkdirSync(dirname(dbPath), { recursive: true });

// Kết nối cơ sở dữ liệu SQLite
export const db = new DatabaseSync(dbPath);

// Tạo bảng users nếu chưa tồn tại
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL
      CHECK (role IN ('admin', 'staff')),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

// ========================================
// BẢNG SẢN PHẨM TANCA COFFEE
// ========================================

db.exec(`
  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    price INTEGER NOT NULL CHECK (price >= 0),
    image_url TEXT,
    description TEXT DEFAULT '',
    ingredients TEXT DEFAULT '[]',
    available INTEGER NOT NULL DEFAULT 1,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

console.log("Đã khởi tạo bảng products trong SQLite");
