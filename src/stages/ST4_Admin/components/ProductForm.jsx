import { listAdminCategories } from "../services/adminApi.js"; // TANCA_CATEGORY_MANAGER_V1
import React, { useEffect, useState } from "react";
import { Plus, Save } from "lucide-react";

const INITIAL_FORM = {
  name: "",
  category: "coffee",
  price: "",
  imageUrl: "",
  description: "",
  ingredients: "",
  available: true,
};


export default function ProductForm({
  onCreated,
  editingProduct,
  onUpdated,
  onCancelEdit,
}) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);

  const [categoryOptions, setCategoryOptions] = useState([]);
  useEffect(() => {
    let mounted = true;
    listAdminCategories().then((items) => {
      if (!mounted) return;
      const options = items.filter((item) => item.visible)
        .map((item) => ({ value: item.slug, label: item.name }));
      setCategoryOptions(options);
      // Giữ nguyên danh mục của món đang sửa, kể cả khi đã bị ẩn.
      if (!editingProduct) {
        setForm((previous) => options.some((item) => item.value === previous.category)
          ? previous
          : { ...previous, category: options[0]?.value || "" });
      }
    }).catch((err) => { if (mounted) setError("Lỗi tải danh mục: " + err.message); });
    return () => { mounted = false; };
  }, [editingProduct]);

  const selectOptions = categoryOptions.some((c) => c.value === form.category)
    ? categoryOptions
    : (editingProduct && form.category
      ? [...categoryOptions, { value: form.category, label: form.category + " (đang ẩn hoặc danh mục cũ)" }]
      : categoryOptions);

  // Khi chọn sửa món, tự điền thông tin cũ vào form
  useEffect(() => {
    if (editingProduct) {
      setForm({
        name: editingProduct.name,
        category: editingProduct.category,
        price: String(editingProduct.price),
        imageUrl: editingProduct.imageUrl || "",
        description: editingProduct.description || "",
        ingredients: Array.isArray(editingProduct.ingredients)
          ? editingProduct.ingredients.join(", ")
          : "",
        available: editingProduct.available,
      });
    } else {
      setForm({ ...INITIAL_FORM });
    }

    setError("");
    setMessage("");
  }, [editingProduct]);

  // Cập nhật thông tin từng ô nhập
  const updateField = (field, value) => {
    setForm((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleImageChange = async (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    // Cho phép chọn lại cùng một file
    event.target.value = "";

    const allowed = ["image/jpeg", "image/png", "image/webp"];

    if (!allowed.includes(file.type)) {
      setError("Chỉ hỗ trợ ảnh JPG, PNG hoặc WEBP.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Ảnh phải nhỏ hơn 5MB.");
      return;
    }

    setError("");
    setUploadingImage(true);

    try {
      const formData = new FormData();

      formData.append("image", file);

      const response = await fetch("/api/admin/upload-image", {
        method: "POST",
        credentials: "same-origin",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Upload ảnh thất bại");
      }

      // Gán đường dẫn ảnh đã lưu trên server vào form
      setForm((prev) => ({
        ...prev,
        imageUrl: data.imageUrl,
      }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingImage(false);
    }
  };
  // Gửi sản phẩm mới lên backend
  const handleSubmit = async (event) => {
    event.preventDefault();
    // Chặn lưu sản phẩm khi đang upload ảnh
    if (uploadingImage) {
      setError("Vui lòng đợi hình ảnh tải xong.");
      return;
    }
    // Xóa thông báo cũ trước khi lưu
    setError("");
    setMessage("");

    const price = Number(form.price);

    if (!Number.isSafeInteger(price) || price <= 0) {
      setError("Giá sản phẩm phải là số nguyên dương.");
      return;
    }

    if (!form.category || !selectOptions.some((item) => item.value === form.category)) {
      setError("Bạn cần tạo hoặc chọn một danh mục hợp lệ trước khi lưu sản phẩm.");
      return;
    }

    const product = {
      name: form.name.trim(),
      category: form.category,
      price,
      imageUrl: form.imageUrl.trim(),
      description: form.description.trim(),
      ingredients: form.ingredients
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
      available: form.available,
    };

    setLoading(true);

    try {
      const response = await fetch(
        editingProduct
          ? `/api/admin/products/${editingProduct.id}`
          : "/api/admin/products",
        {
          method: editingProduct ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "same-origin",
          body: JSON.stringify(product),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Không thể lưu sản phẩm");
      }

      // Thêm sản phẩm vừa lưu vào danh sách Admin
      if (editingProduct) {
        // Sửa sản phẩm có sẵn
        onUpdated?.(data.product);
      } else {
        // Thêm sản phẩm mới
        onCreated?.(data.product);
        setForm({ ...INITIAL_FORM, category: categoryOptions[0]?.value || "" });
        setMessage("Thêm sản phẩm thành công!");
      }
    } catch (err) {
      setError(err.message || "Lỗi kết nối máy chủ");
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-[#E4D1BD] " +
    "bg-white px-4 py-3 text-[#6B4F3A] " +
    "outline-none focus:border-[#6B4F3A]";

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-2xl border border-[#E9DCCF] bg-white p-6"
    >
      <div className="flex items-center gap-2">
        <Plus size={22} className="text-[#6B4F3A]" />
        {editingProduct ? "Chỉnh sửa sản phẩm" : "Thêm sản phẩm mới"}
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {/* Tên sản phẩm */}
        <div>
          <label className="mb-2 block text-sm font-medium">Tên món *</label>
          <input
            className={inputClass}
            placeholder="Ví dụ: Matcha Dâu Tây"
            value={form.name}
            onChange={(e) => updateField("name", e.target.value)}
            maxLength={120}
            required
          />
        </div>

        {/* Danh mục */}
        <div>
          <label className="mb-2 block text-sm font-medium">Danh mục *</label>
          <select
            className={inputClass}
            value={form.category}
            onChange={(e) => updateField("category", e.target.value)}
          >
            {selectOptions.map((category) => (
              <option key={category.value} value={category.value}>
                {category.label}
              </option>
            ))}
          </select>
        </div>

        {/* Giá sản phẩm */}
        <div>
          <label className="mb-2 block text-sm font-medium">
            Giá bán (VNĐ) *
          </label>
          <input
            type="number"
            min="1"
            step="1"
            className={inputClass}
            placeholder="49000"
            value={form.price}
            onChange={(e) => updateField("price", e.target.value)}
            required
          />
        </div>

        {/* Hình ảnh */}
        <div>
          <label className="mb-2 block text-sm font-medium">
            Hình ảnh sản phẩm
          </label>

          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleImageChange}
            disabled={uploadingImage || loading}
            className="w-full rounded-xl border border-[#E4D1BD] bg-white p-3 text-sm"
          />

          {uploadingImage && (
            <p className="mt-2 text-sm text-[#92745C]">
              Đang tải và xử lý hình ảnh...
            </p>
          )}
        </div>
      </div>

      {/* Xem trước ảnh */}
      {form.imageUrl.trim() && (
        <div className="rounded-xl bg-[#F8F1E7] p-3">
          <p className="mb-3 text-sm text-[#92745C]">Xem trước hình ảnh</p>
          <img
            src={form.imageUrl.trim()}
            alt="Ảnh xem trước sản phẩm"
            className="h-44 w-44 rounded-xl object-cover"
          />
        </div>
      )}

      {/* Mô tả */}
      <div>
        <label className="mb-2 block text-sm font-medium">Mô tả sản phẩm</label>
        <textarea
          className={inputClass}
          rows={3}
          maxLength={2000}
          placeholder="Giới thiệu về đồ uống..."
          value={form.description}
          onChange={(e) => updateField("description", e.target.value)}
        />
      </div>

      {/* Nguyên liệu */}
      <div>
        <label className="mb-2 block text-sm font-medium">Nguyên liệu</label>
        <input
          className={inputClass}
          placeholder="Matcha, Dâu tây, Sữa tươi"
          value={form.ingredients}
          onChange={(e) => updateField("ingredients", e.target.value)}
        />
        <p className="mt-1 text-xs text-[#A08368]">
          Các nguyên liệu cách nhau bằng dấu phẩy.
        </p>
      </div>

      {/* Trạng thái */}
      <label className="flex items-center gap-3 text-sm">
        <input
          type="checkbox"
          checked={form.available}
          onChange={(e) => updateField("available", e.target.checked)}
          className="h-4 w-4 accent-[#6B4F3A]"
        />
        Đang bán
      </label>

      {/* Thông báo */}
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      {message && (
        <p role="status" className="text-sm text-green-700">
          {message}
        </p>
      )}

      {/* Nút lưu */}
      <button
        type="submit"
        disabled={loading || uploadingImage}
        className="flex items-center gap-2 rounded-xl bg-[#6B4F3A] px-6 py-3 font-medium text-white hover:bg-[#543B29] disabled:opacity-60"
      >
        <Save size={18} />
        {loading
          ? "Đang lưu..."
          : editingProduct
            ? "Lưu thay đổi"
            : "Lưu sản phẩm"}
      </button>
      {editingProduct && (
        <button
          type="button"
          onClick={onCancelEdit}
          disabled={loading || uploadingImage}
          className="ml-3 rounded-xl border border-[#DCC7B1] px-6 py-3 text-[#6B4F3A] hover:bg-[#F8F1E7]"
        >
          Hủy chỉnh sửa
        </button>
      )}
    </form>
  );
}
