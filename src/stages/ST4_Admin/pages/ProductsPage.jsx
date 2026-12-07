import React, { useEffect, useState } from "react";
import { Coffee, RefreshCw, Trash2, Pencil, Eye, EyeOff } from "lucide-react";
import ProductForm from "../components/ProductForm.jsx";

const formatPrice = (price) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
  }).format(price);

const PRODUCT_CATEGORIES = [
  { id: "all", name: "Tất cả" },
  { id: "coffee", name: "Cà phê" },
  { id: "matcha", name: "Matcha" },
  { id: "fruit-tea", name: "Trà trái cây" },
  { id: "detox", name: "Detox" },
  { id: "hot-trend", name: "Hot Trend" },
  { id: "bakery", name: "Bánh" },
];

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  // TANCA_DYNAMIC_CATEGORY_FILTER_V14: lấy danh mục động từ SQLite.
  const [serverCategories, setServerCategories] = useState([]);

  async function loadCategories() {
    try {
      const response = await fetch("/api/admin/categories", {
        credentials: "same-origin",
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const rows = await response.json();
      if (!Array.isArray(rows)) throw new Error("Danh sách danh mục không hợp lệ");
      setServerCategories(rows.filter(
        (row) => typeof row?.slug === "string" && typeof row?.name === "string"
      ));
    } catch (err) {
      console.warn("Không tải được danh mục Admin, sử dụng danh mục dự phòng:", err.message);
    }
  }


  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [editingProduct, setEditingProduct] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);

  // Lấy tất cả sản phẩm từ SQLite
  const loadProducts = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/products", {
        credentials: "same-origin",
      });

      if (!response.ok) {
        throw new Error(`Không thể tải sản phẩm (HTTP ${response.status})`);
      }

      const data = await response.json();

      if (!Array.isArray(data)) {
        throw new Error("Dữ liệu sản phẩm không hợp lệ");
      }

      setProducts(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
    loadCategories();
  }, []);

  // Khi Admin tạo sản phẩm mới
  const handleProductCreated = (product) => {
    setProducts((prev) => [product, ...prev]);
  };

  // Xóa sản phẩm khỏi backend
  const handleDeleteProduct = async (product) => {
    const confirmed = window.confirm(
      `Bạn có chắc muốn xóa món "${product.name}" không?`,
    );

    if (!confirmed) return;

    setDeletingId(product.id);
    setError("");

    try {
      const response = await fetch(`/api/admin/products/${product.id}`, {
        method: "DELETE",
        credentials: "same-origin",
      });

      // Tránh đọc HTML như JSON khi API bị 404
      const contentType = response.headers.get("content-type") || "";

      const data = contentType.includes("application/json")
        ? await response.json()
        : null;

      if (!response.ok) {
        throw new Error(
          data?.message ||
            `Xóa sản phẩm thất bại (HTTP ${response.status}). Kiểm tra API backend.`,
        );
      }

      // Chỉ xóa khỏi giao diện khi backend đã thành công
      setProducts((prev) => prev.filter((item) => item.id !== product.id));
    } catch (err) {
      setError(err.message || "Không thể xóa sản phẩm");
    } finally {
      setDeletingId(null);
    }
  };

  // Cập nhật sản phẩm sau khi sửa thành công
  const handleProductUpdated = (updatedProduct) => {
    setProducts((prev) =>
      prev.map((item) =>
        item.id === updatedProduct.id ? updatedProduct : item,
      ),
    );

    // Đóng chế độ chỉnh sửa
    setEditingProduct(null);
  };

  // Tạm ẩn hoặc bật bán lại
  const handleToggleAvailability = async (product) => {
    setUpdatingId(product.id);
    setError("");

    try {
      const response = await fetch(`/api/admin/products/${product.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify({
          available: !product.available,
        }),
      });

      const contentType = response.headers.get("content-type") || "";

      const data = contentType.includes("application/json")
        ? await response.json()
        : null;

      if (!response.ok) {
        throw new Error(
          data?.message || `Cập nhật thất bại (HTTP ${response.status})`,
        );
      }

      if (!data?.product) {
        throw new Error("Máy chủ không trả về sản phẩm cập nhật");
      }

      setProducts((prev) =>
        prev.map((item) => (item.id === product.id ? data.product : item)),
      );
    } catch (err) {
      setError(err.message || "Không thể cập nhật trạng thái");
    } finally {
      setUpdatingId(null);
    }
  };

  // Danh mục hiển thị trong Admin phải phụ thuộc vào dữ liệu thật,
  // không chỉ 6 giá trị viết cố định trong PRODUCT_CATEGORIES.
  const categoryMap = new Map();
  PRODUCT_CATEGORIES.filter((c) => c.id !== "all")
    .forEach((c) => categoryMap.set(c.id, c.name));
  serverCategories.forEach((c) => categoryMap.set(c.slug, c.name));
  products.forEach((p) => {
    if (p.category && !categoryMap.has(p.category)) {
      categoryMap.set(p.category, p.category);
    }
  });
  const filterCategories = [
    { id: "all", name: "Tất cả" },
    ...Array.from(categoryMap, ([id, name]) => ({ id, name })),
  ];

  // Chỉ lọc sản phẩm để hiển thị, không thay đổi SQLite
  const filteredProducts =
    selectedCategoryFilter === "all"
      ? products
      : products.filter(
          (product) => product.category === selectedCategoryFilter,
        );

  // Đếm số sản phẩm trong từng danh mục
  const getCategoryCount = (categoryId) => {
    if (categoryId === "all") {
      return products.length;
    }

    return products.filter((product) => product.category === categoryId).length;
  };

  return (
    <div className="space-y-8 text-[#6B4F3A]">
      {/* FORM THÊM MÓN */}
      <ProductForm
        editingProduct={editingProduct}
        onCreated={handleProductCreated}
        onUpdated={handleProductUpdated}
        onCancelEdit={() => setEditingProduct(null)}
      />
      {filteredProducts.length === 0 && (
        <div className="rounded-2xl border border-dashed border-[#DCC7B1] bg-white p-10 text-center text-[#92745C]">
          Danh mục này chưa có sản phẩm.
        </div>
      )}
      {/* DANH SÁCH SẢN PHẨM */}
      <section className="rounded-2xl border border-[#E9DCCF] bg-white p-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-bold">Danh sách sản phẩm</h3>

            <p className="mt-1 text-sm text-[#92745C]">
              Tổng cộng: {products.length} sản phẩm
            </p>

            {/* Bộ lọc theo danh mục sản phẩm */}
            <div className="mb-6 mt-5">
              <h3 className="mb-3 text-base font-bold text-[#6B4F3A]">
                Danh mục sản phẩm
              </h3>

              <div className="flex flex-wrap gap-2">
                {filterCategories.map((category) => {
                  const active = selectedCategoryFilter === category.id;

                  return (
                    <button
                      key={category.id}
                      type="button"
                      onClick={() => setSelectedCategoryFilter(category.id)}
                      className={`rounded-xl border px-4 py-2.5 text-sm font-medium transition-all ${
                        active
                          ? "border-[#6B4F3A] bg-[#6B4F3A] text-white shadow-sm"
                          : "border-[#E4D3C1] bg-white text-[#6B4F3A] hover:bg-[#F5EBDD]"
                      }`}
                    >
                      {category.name}
                      <span className="ml-2 opacity-70">
                        ({getCategoryCount(category.id)})
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="mt-4 text-sm text-[#9B816C]">
                Hiển thị {filteredProducts.length} sản phẩm
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => { loadProducts(); loadCategories(); }}
            disabled={loading}
            className="flex items-center gap-2 rounded-xl border border-[#DCC7B1] px-4 py-2 text-sm hover:bg-[#F8F1E7] disabled:opacity-60"
          >
            <RefreshCw size={17} />
            Làm mới
          </button>
        </div>

        {/* Thông báo lỗi */}
        {error && (
          <p
            role="alert"
            className="mb-5 rounded-xl bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}

        {loading ? (
          <p className="py-10 text-center">Đang tải sản phẩm...</p>
        ) : products.length === 0 ? (
          <div className="py-12 text-center text-[#92745C]">
            <Coffee size={36} className="mx-auto mb-3" />
            <p>Chưa có sản phẩm nào.</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredProducts.map((product) => (
              <article
                key={product.id}
                className="overflow-hidden rounded-xl border border-[#E9DCCF]"
              >
                {/* Hình ảnh sản phẩm */}
                {product.imageUrl ? (
                  <img
                    src={product.imageUrl}
                    alt={product.name}
                    className="h-44 w-full bg-[#F4E8DA] object-cover"
                  />
                ) : (
                  <div className="flex h-44 items-center justify-center bg-[#F4E8DA]">
                    <Coffee size={44} />
                  </div>
                )}

                <div className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-semibold">{product.name}</h4>

                    <span
                      className={
                        product.available
                          ? "rounded-full bg-green-100 px-2 py-1 text-xs text-green-800"
                          : "rounded-full bg-gray-100 px-2 py-1 text-xs text-gray-600"
                      }
                    >
                      {product.available ? "Đang bán" : "Tạm hết"}
                    </span>
                  </div>

                  <p className="text-xs text-[#92745C]">
                    Danh mục: {product.category}
                  </p>

                  <p className="text-lg font-bold">
                    {formatPrice(product.price)}
                  </p>

                  {product.description && (
                    <p className="text-sm text-[#92745C]">
                      {product.description}
                    </p>
                  )}

                  {/* Các thao tác quản lý sản phẩm */}
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-[#E9DCCF] pt-4">
                    {/* SỬA MÓN */}
                    <button
                      type="button"
                      onClick={() => {
                        setEditingProduct(product);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      disabled={deletingId !== null || updatingId !== null}
                      className="flex items-center gap-2 rounded-lg border border-[#DCC7B1] px-3 py-2 text-sm hover:bg-[#F8F1E7] disabled:opacity-50"
                    >
                      <Pencil size={16} />
                      Sửa món
                    </button>

                    {/* ẨN / HIỆN MÓN */}
                    <button
                      type="button"
                      onClick={() => handleToggleAvailability(product)}
                      disabled={deletingId !== null || updatingId !== null}
                      className="flex items-center gap-2 rounded-lg border border-[#DCC7B1] px-3 py-2 text-sm hover:bg-[#F8F1E7] disabled:opacity-50"
                    >
                      {product.available ? (
                        <EyeOff size={16} />
                      ) : (
                        <Eye size={16} />
                      )}

                      {updatingId === product.id
                        ? "Đang cập nhật..."
                        : product.available
                          ? "Tạm ẩn"
                          : "Bán lại"}
                    </button>

                    {/* XÓA MÓN */}
                    <button
                      type="button"
                      onClick={() => handleDeleteProduct(product)}
                      disabled={deletingId !== null || updatingId !== null}
                      className="flex items-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
                    >
                      <Trash2 size={16} />

                      {deletingId === product.id ? "Đang xóa..." : "Xóa món"}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
