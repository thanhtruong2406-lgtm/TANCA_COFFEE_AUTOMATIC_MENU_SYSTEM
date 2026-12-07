
 // Lấy các sản phẩm đang bán từ backend TANCA
export async function getMenuProducts() {
  const response = await fetch("/api/catalog/products");

  if (!response.ok) {
    throw new Error(
      `Không thể tải thực đơn (HTTP ${response.status})`
    );
  }

  const products = await response.json();

  if (!Array.isArray(products)) {
    throw new Error("Dữ liệu thực đơn không hợp lệ");
  }

  return products;
}
