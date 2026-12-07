// TANCA_CATEGORY_MANAGER_V1
// Admin API sử dụng cookie đăng nhập hiện tại, không lưu token trong localStorage.
async function request(path, options = {}) {
  const response = await fetch(path, {
    credentials: "same-origin",
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || `API lỗi ${response.status}`);
  }
  return data;
}

export const listPublicCategories = () => request("/api/categories");
export const listAdminCategories = () => request("/api/admin/categories");
export const createCategory = (payload) => request("/api/admin/categories", {
  method: "POST", body: JSON.stringify(payload),
});
export const updateCategory = (slug, payload) => request(
  `/api/admin/categories/${encodeURIComponent(slug)}`,
  { method: "PATCH", body: JSON.stringify(payload) }
);
export const removeCategory = (slug) => request(
  `/api/admin/categories/${encodeURIComponent(slug)}`,
  { method: "DELETE" }
);
