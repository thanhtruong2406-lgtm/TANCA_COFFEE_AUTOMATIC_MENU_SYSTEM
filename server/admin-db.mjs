import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Railway: lưu SQLite trong Volume /data
// Local: giữ nguyên database cũ trong server/data
const dbPath = process.env.TANCA_DATA_DIR
  ? join(process.env.TANCA_DATA_DIR, "tanca.sqlite")
  : fileURLToPath(
      new URL("./data/tanca.sqlite", import.meta.url)
    );

// Tự tạo thư mục nếu chưa tồn tại
mkdirSync(dirname(dbPath), { recursive: true });

// Kết nối database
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
// Bổ sung các cột sản phẩm còn thiếu
const productColumns = new Set(
  db.prepare("PRAGMA table_info(products)")
    .all()
    .map((column) => column.name)
);

const requiredColumns = [
  ["menu_id", "TEXT"],
  ["badge", "TEXT NOT NULL DEFAULT ''"],
  ["serving_temp", "TEXT NOT NULL DEFAULT ''"],
  ["slide_images", "TEXT NOT NULL DEFAULT '[]'"],
  ["fillings", "TEXT NOT NULL DEFAULT '[]'"],
];

for (const [name, definition] of requiredColumns) {
  if (!productColumns.has(name)) {
    db.exec(`ALTER TABLE products ADD COLUMN ${name} ${definition}`);
  }
}

console.log("Đã khởi tạo bảng products trong SQLite");
