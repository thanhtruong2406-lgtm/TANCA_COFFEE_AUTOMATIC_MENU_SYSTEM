
import bcrypt from "bcryptjs";
import { db } from "./admin-db.mjs";

// Tài khoản Admin cố định
const username = "tanca_admin";

// Nhận mật khẩu từ PowerShell
const password = process.env.TANCA_SETUP_PASSWORD;

if (!password || password.length < 12) {
  console.error("Mật khẩu phải có ít nhất 12 ký tự.");
  process.exit(1);
}

// Kiểm tra tài khoản đã tồn tại chưa
const existing = db
  .prepare("SELECT id FROM users WHERE username = ?")
  .get(username);

if (existing) {
  console.log("Tài khoản Admin đã tồn tại trong database.");
  process.exit(1);
}

// Băm mật khẩu trước khi lưu
const passwordHash = await bcrypt.hash(password, 12);

// Lưu tài khoản vào SQLite
db.prepare(`
  INSERT INTO users (username, password_hash, role)
  VALUES (?, ?, ?)
`).run(username, passwordHash, "admin");

console.log("================================");
console.log("TẠO TÀI KHOẢN ADMIN THÀNH CÔNG");
console.log("Username:", username);
console.log("Role: admin");
console.log("Database: server/data/tanca.sqlite");
console.log("================================");
