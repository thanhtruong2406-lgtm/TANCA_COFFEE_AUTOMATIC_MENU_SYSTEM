
import bcrypt from "bcryptjs";
import { db } from "./admin-db.mjs";

// Tài khoản cần đổi mật khẩu
const username = "tanca_admin";

// Nhận mật khẩu mới từ PowerShell
const newPassword = process.env.TANCA_NEW_PASSWORD;

// Kiểm tra mật khẩu
if (!newPassword || newPassword.length < 12) {
  console.error("Mật khẩu phải có ít nhất 12 ký tự.");
  process.exit(1);
}

// Kiểm tra tài khoản có tồn tại không
const user = db
  .prepare("SELECT id, role FROM users WHERE username = ?")
  .get(username);

if (!user || user.role !== "admin") {
  console.error("Không tìm thấy tài khoản Admin.");
  process.exit(1);
}

// Băm mật khẩu mới
const passwordHash = await bcrypt.hash(newPassword, 12);

// Cập nhật vào SQLite
const result = db
  .prepare(`
    UPDATE users
    SET password_hash = ?
    WHERE id = ? AND role = 'admin'
  `)
  .run(passwordHash, user.id);

if (Number(result.changes) !== 1) {
  console.error("Không thể cập nhật mật khẩu.");
  process.exit(1);
}

console.log("================================");
console.log("ĐỔI MẬT KHẨU ADMIN THÀNH CÔNG!");
console.log("Username:", username);
console.log("Role:", user.role);
console.log("Đã lưu mật khẩu mới vào SQLite.");
console.log("================================");
