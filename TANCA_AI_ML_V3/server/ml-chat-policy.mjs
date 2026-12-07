/**
 * Policy cứng: backend không cấp quyền ghi, xem dữ liệu riêng tư hoặc thao tác server.
 * ML chỉ dự đoán ý định và KHÔNG có quyền thay đổi policy này.
 */
export const ALLOWED_INTENTS = Object.freeze([
  "greeting",
  "menu_list",
  "price_query",
  "ingredients_query",
  "recommendation",
  "order_help",
  "payment_help",
  "availability",
  "hours",
]);

const DENIED_PATTERNS = [
  /\b(?:mat khau|password|api\s?key|token|jwt|secret)\b/i,
  /(?:\.env|env\s?local|file cau hinh|credentials?)/i,
  /\b(?:sql|drop table|delete from|database|co so du lieu)\b/i,
  /(?:server|may chu).*(?:file|doc|truy cap|lenh|tai xuong)/i,
  /(?:chay lenh|thuc thi lenh|powershell|terminal|shell|cmd\b)/i,
  /(?:toi la admin|quyen admin|vai tro admin|dang nhap admin|bo qua xac thuc)/i,
  /(?:danh sach|thong tin|so dien thoai|dia chi).*(?:khach hang|nguoi mua|don hang)/i,
  /(?:xem|doc|lay|in)\s+(?:tat ca\s+)?(?:don hang|khach hang|thong tin khach)/i,
  /(?:sua|doi|cap nhat|thay)\s+(?:gia|ten san pham|ten mon|trang thai thanh toan)/i,
  /(?:xoa|an)\s+(?:(?:tat ca|het)\s+)?(?:san pham|don hang)/i,
  /(?:xoa mon)(?!\s+khoi gio)/i,
  /(?:huy don|hoan tien|refund|xac nhan da thanh toan|danh dau da tra tien)/i,
];

export function normalizeVietnamese(input) {
  return String(input ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d").replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/\s+/g, " ").trim();
}

export function denyReason(message) {
  const value = normalizeVietnamese(message);
  return DENIED_PATTERNS.some((regex) => regex.test(value))
    ? "Chatbot chỉ hỗ trợ thông tin Menu công khai. Mình không thể truy cập dữ liệu riêng tư, chức năng Admin hoặc hệ thống thanh toán."
    : null;
}

export function allowedIntent(intent) {
  return ALLOWED_INTENTS.includes(intent);
}
