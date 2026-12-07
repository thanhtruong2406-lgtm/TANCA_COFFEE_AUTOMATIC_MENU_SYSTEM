// TANCA_CATEGORY_MANAGER_V1
import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, X, Save } from "lucide-react";
import {
  listAdminCategories,
  createCategory,
  updateCategory,
  removeCategory,
} from "../services/adminApi.js";

const EMPTY = { name: "", description: "", visible: true, logoUrl: "" };
const fieldClass = "w-full rounded-xl border border-[#E4D1BD] bg-white px-4 py-2.5 text-[#6B4F3A] outline-none focus:border-[#6B4F3A]";
const buttonClass = "rounded-xl border border-[#DCC7B1] px-3 py-2 text-sm text-[#6B4F3A] hover:bg-[#F8F1E7] disabled:opacity-50";

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editingSlug, setEditingSlug] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [formOpen, setFormOpen] = useState(false);

  async function reload() {
    const data = await listAdminCategories();
    setCategories(data);
  }

  useEffect(() => {
    let mounted = true;
    listAdminCategories()
      .then((data) => { if (mounted) setCategories(data); })
      .catch((err) => { if (mounted) setError(err.message); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  function beginNew() {
    setEditingSlug(null);
    setForm({ ...EMPTY });
    setError("");
    setNotice("");
    setFormOpen(true);
  }
  function beginEdit(category) {
    setEditingSlug(category.slug);
    setForm({ name: category.name, description: category.description || "", visible: category.visible, logoUrl: category.logoUrl || "" });
    setError("");
    setNotice("");
    setFormOpen(true);
  }
  // Dùng lại API upload ảnh đang được ProductForm sử dụng.
  async function uploadLogo(event) {
    const file = event.target.files?.[0];
    // Cho phép chọn lại cùng một ảnh.
    event.target.value = "";
    if (!file) return;
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      setError("Logo phải là ảnh PNG, JPG hoặc WEBP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Logo phải nhỏ hơn 5MB.");
      return;
    }
    setUploadingLogo(true);
    setError("");
    try {
      const data = new FormData();
      data.append("image", file);
      const response = await fetch("/api/admin/upload-image", {
        method: "POST",
        credentials: "same-origin",
        body: data,
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.imageUrl) {
        throw new Error(result.message || `Tải logo thất bại (HTTP ${response.status})`);
      }
      setForm((prev) => ({ ...prev, logoUrl: result.imageUrl }));
      setNotice("Đã tải logo lên. Nhấn Lưu danh mục để hoàn tất.");
    } catch (err) {
      setError(err.message || "Không tải được logo.");
    } finally {
      setUploadingLogo(false);
    }
  }

  async function submit(e) {
    e.preventDefault();
    if (uploadingLogo || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      if (editingSlug) {
        await updateCategory(editingSlug, form);
        setNotice("Đã cập nhật danh mục.");
      } else {
        await createCategory(form);
        setNotice("Đã thêm danh mục mới.");
      }
      await reload();
      setFormOpen(false);
    } catch (err) {
      setError(err.message);
    } finally { setBusy(false); }
  }
  async function toggle(category) {
    setBusy(true); setError(""); setNotice("");
    try {
      await updateCategory(category.slug, { visible: !category.visible });
      await reload();
      setNotice(category.visible ? "Đã ẩn danh mục trên Menu." : "Đã hiện danh mục trên Menu.");
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  async function remove(category) {
    if (!window.confirm(`Xóa danh mục "${category.name}"? Chỉ xóa được danh mục không có sản phẩm.`)) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await removeCategory(category.slug);
      await reload();
      setNotice("Đã xóa danh mục.");
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-5 text-[#6B4F3A]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Quản lý danh mục</h2>
          <p className="text-sm text-[#92745C]">Tạo, đổi tên, ẩn/hiện danh mục mà không sửa mã nguồn.</p>
        </div>
        <button type="button" onClick={beginNew} disabled={busy} className="flex items-center gap-2 rounded-xl bg-[#6B4F3A] px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">
          <Plus size={18}/> Thêm danh mục
        </button>
      </div>

      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{notice}</p>}

      {formOpen && (
        <form onSubmit={submit} className="space-y-4 rounded-2xl border border-[#E9DCCF] bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold">{editingSlug ? "Sửa danh mục" : "Thêm danh mục"}</h3>
            <button type="button" onClick={() => setFormOpen(false)} aria-label="Đóng form"><X size={18}/></button>
          </div>
          <div>
            <label className="mb-1 block text-sm">Tên danh mục *</label>
            <input required minLength={2} maxLength={60} className={fieldClass} placeholder="Ví dụ: Trà sữa" value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}/>
          </div>
          <div>
            <label className="mb-1 block text-sm">Mô tả</label>
            <textarea maxLength={300} rows={2} className={fieldClass} value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}/>
          </div>
          {/* Ảnh logo là tùy chọn. Không có logo thì Menu giữ icon mặc định. */}
          <div>
            <label htmlFor="category-logo" className="mb-1 block text-sm font-medium">Logo danh mục (tùy chọn)</label>
            <input
              id="category-logo"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={uploadLogo}
              disabled={busy || uploadingLogo}
              className={fieldClass}
            />
            <p className="mt-1 text-xs text-[#92745C]">PNG nền trong suốt được khuyên dùng, tối đa 5MB. Ảnh được chuyển thành WEBP.</p>
            {uploadingLogo && <p role="status" className="mt-2 text-sm">Đang tải logo...</p>}
            {form.logoUrl && (
              <div className="mt-3 flex items-center gap-4 rounded-xl bg-[#F8F1E7] p-3">
                <img src={form.logoUrl} alt="Xem trước logo danh mục" className="h-16 w-16 rounded-lg object-contain" />
                <button type="button" disabled={busy || uploadingLogo}
                  className={buttonClass} onClick={() => setForm((prev) => ({ ...prev, logoUrl: "" }))}>
                  Bỏ logo
                </button>
              </div>
            )}
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.visible} onChange={(e) => setForm({ ...form, visible: e.target.checked })}/>
            Hiển thị danh mục trên Menu
          </label>
          {editingSlug && <p className="text-xs text-[#92745C]">Mã danh mục: {editingSlug} (giữ cố định để không ảnh hưởng các sản phẩm cũ).</p>}
          <button type="submit" disabled={busy || uploadingLogo} className="flex items-center gap-2 rounded-xl bg-[#6B4F3A] px-4 py-2.5 text-sm text-white disabled:opacity-50">
            <Save size={17}/> {busy ? "Đang lưu..." : "Lưu danh mục"}
          </button>
        </form>
      )}

      <div className="overflow-x-auto rounded-2xl border border-[#E9DCCF] bg-white">
        {loading ? <p className="p-5 text-sm">Đang tải danh mục...</p> : categories.length === 0 ? <p className="p-5 text-sm">Chưa có danh mục.</p> : (
          <table className="min-w-full text-left text-sm">
            <thead className="bg-[#F8F1E7] text-[#6B4F3A]"><tr>
              <th className="p-3">Logo</th><th className="p-3">Tên / mã</th><th className="p-3">Sản phẩm</th><th className="p-3">Trạng thái</th><th className="p-3 text-right">Thao tác</th>
            </tr></thead>
            <tbody>
              {categories.map((item) => (
                <tr className="border-t border-[#E9DCCF]" key={item.slug}>
                  <td className="p-3">{item.logoUrl ? (
                    <img src={item.logoUrl} alt="" className="h-10 w-10 rounded-lg bg-[#F8F1E7] object-contain p-1" />
                  ) : <span className="text-xs text-[#92745C]">Mặc định</span>}</td>
                  <td className="p-3"><div className="font-medium">{item.name}</div><div className="text-xs text-[#92745C]">{item.slug}</div></td>
                  <td className="p-3">{item.totalProducts} món</td>
                  <td className="p-3"><button type="button" disabled={busy} onClick={() => toggle(item)} className={buttonClass}>
                    {item.visible ? "Đang hiển thị" : "Đang ẩn"}
                  </button></td>
                  <td className="p-3"><div className="flex justify-end gap-2">
                    <button type="button" disabled={busy} onClick={() => beginEdit(item)} aria-label={`Sửa ${item.name}`} className={buttonClass}><Pencil size={16}/></button>
                    <button type="button" disabled={busy || item.totalProducts > 0} title={item.totalProducts > 0 ? "Chuyển hết sản phẩm sang danh mục khác trước khi xóa" : "Xóa danh mục"} onClick={() => remove(item)} aria-label={`Xóa ${item.name}`} className={buttonClass}><Trash2 size={16}/></button>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <p className="text-xs text-[#92745C]">Ẩn danh mục chỉ ẩn nút lọc; sản phẩm vẫn xuất hiện trong “Tất cả” nếu đang bán. Không thể xóa danh mục còn sản phẩm.</p>
    </div>
  );
}
