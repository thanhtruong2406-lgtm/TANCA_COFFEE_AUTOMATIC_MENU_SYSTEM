// TANCA_CATEGORY_MANAGER_V1
// Danh mục độc lập với products.category để giữ nguyên dữ liệu cũ.
import { Router } from "express";
import { db } from "./admin-db.mjs";
import { requireAdmin } from "./admin-auth.mjs";

const router = Router();

// SQLite schema: slug cố định, sửa tên không làm mất sản phẩm.
db.exec(`
  CREATE TABLE IF NOT EXISTS categories (
    slug TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    visible INTEGER NOT NULL DEFAULT 1 CHECK (visible IN (0, 1)),
    position INTEGER NOT NULL DEFAULT 100,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`);

// TANCA_CATEGORY_LOGO_V1_5: migration an toàn cho database cũ.
// Logo lưu dưới dạng đường dẫn đến ảnh đã upload, KHÔNG lưu binary trong SQLite.
if (!db.prepare("PRAGMA table_info(categories)").all()
  .some((column) => column.name === "logo_url")) {
  db.exec("ALTER TABLE categories ADD COLUMN logo_url TEXT NOT NULL DEFAULT ''");
}

// Chỉ chấp nhận đường dẫn ảnh do API upload nội bộ trả về.
function validLogoUrl(value) {
  return typeof value === "string" &&
    (value === "" || /^\/uploads\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/.test(value));
}

const LABELS = {
  coffee: "Cà phê",
  matcha: "Matcha",
  "fruit-tea": "Trà trái cây",
  detox: "Detox",
  "hot-trend": "Hot Trend",
  cake: "Bánh",
  cakes: "Bánh",
  bakery: "Bánh",
  banh: "Bánh",
};
const ORDER = {
  coffee: 10,
  matcha: 20,
  "fruit-tea": 30,
  detox: 40,
  "hot-trend": 50,
  cake: 60,
  cakes: 60,
  bakery: 60,
  banh: 60,
};

// Chuyển các mã category đang có trong products thành bản ghi danh mục.
// INSERT OR IGNORE nên không ghi đè các thay đổi do Admin thực hiện.
function importExistingCategories() {
  const entries = db.prepare(`
    SELECT DISTINCT category FROM products
    WHERE category IS NOT NULL AND TRIM(category) <> ''
  `).all();
  const insert = db.prepare(`
    INSERT OR IGNORE INTO categories (slug, name, position)
    VALUES (?, ?, ?)
  `);
  // DatabaseSync của node:sqlite không hỗ trợ .transaction() ở một số bản Node.
  db.exec("BEGIN");
  try {
    for (const row of entries) {
      const slug = row.category;
      insert.run(slug, LABELS[slug] || slug, ORDER[slug] || 100);
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

importExistingCategories();

const publicList = db.prepare(`
  SELECT c.slug, c.name, c.description, c.position, c.logo_url AS logoUrl,
         COALESCE(SUM(CASE WHEN p.available = 1 THEN 1 ELSE 0 END), 0) AS productCount
  FROM categories c
  LEFT JOIN products p ON p.category = c.slug
  WHERE c.visible = 1
  GROUP BY c.slug
  ORDER BY c.position, c.name
`);
const adminList = db.prepare(`
  SELECT c.slug, c.name, c.description, c.visible, c.position, c.logo_url AS logoUrl,
         COUNT(p.id) AS totalProducts,
         COALESCE(SUM(CASE WHEN p.available = 1 THEN 1 ELSE 0 END), 0) AS productCount
  FROM categories c
  LEFT JOIN products p ON p.category = c.slug
  GROUP BY c.slug
  ORDER BY c.position, c.name
`);

function slugify(name) {
  return name.trim().toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
function validateText(name, description) {
  return typeof name === "string" && name.trim().length >= 2 &&
    name.trim().length <= 60 &&
    typeof description === "string" && description.length <= 300;
}
function nameTaken(name, excludeSlug = null) {
  return Boolean(db.prepare(`
    SELECT 1 FROM categories WHERE lower(name) = lower(?) AND slug <> ? LIMIT 1
  `).get(name.trim(), excludeSlug ?? ""));
}
function sendError(res, error) {
  console.error("TANCA category error:", error.name);
  return res.status(500).json({ message: "Không thể xử lý danh mục." });
}

// Đường dẫn công khai cho Menu: không trả danh mục đã ẩn.
router.get("/categories", (_req, res) => {
  try { return res.json(publicList.all()); }
  catch (error) { return sendError(res, error); }
});

router.get("/admin/categories", requireAdmin, (_req, res) => {
  try { return res.json(adminList.all().map(row => ({
    ...row, visible: Boolean(row.visible),
  }))); }
  catch (error) { return sendError(res, error); }
});

router.post("/admin/categories", requireAdmin, (req, res) => {
  try {
    const { name, description = "", visible = true, logoUrl = "" } = req.body || {};
    if (!validateText(name, description) || typeof visible !== "boolean" || !validLogoUrl(logoUrl)) {
      return res.status(400).json({ message: "Tên danh mục 2-60 ký tự; mô tả tối đa 300 ký tự." });
    }
    const slug = slugify(name);
    if (slug.length < 2 || slug.length > 60) {
      return res.status(400).json({ message: "Tên danh mục chưa tạo được mã hợp lệ." });
    }
    if (db.prepare("SELECT 1 FROM categories WHERE slug = ?").get(slug) || nameTaken(name)) {
      return res.status(409).json({ message: "Danh mục đã tồn tại." });
    }
    const maxPos = db.prepare("SELECT COALESCE(MAX(position), 0) AS n FROM categories").get().n;
    db.prepare(`
      INSERT INTO categories (slug, name, description, visible, position, logo_url)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(slug, name.trim(), description.trim(), visible ? 1 : 0, maxPos + 10, logoUrl);
    return res.status(201).json({ success: true, category: { slug, name: name.trim(), description: description.trim(), visible, logoUrl, totalProducts: 0, productCount: 0 }});
  } catch (error) { return sendError(res, error); }
});

router.patch("/admin/categories/:slug", requireAdmin, (req, res) => {
  try {
    const slug = req.params.slug;
    const old = db.prepare("SELECT * FROM categories WHERE slug = ?").get(slug);
    if (!old) return res.status(404).json({ message: "Không tìm thấy danh mục." });
    const body = req.body || {};
    const name = body.name ?? old.name;
    const description = body.description ?? old.description;
    const visible = body.visible ?? Boolean(old.visible);
    const logoUrl = body.logoUrl ?? old.logo_url;
    if (!validateText(name, description) || typeof visible !== "boolean" || !validLogoUrl(logoUrl)) {
      return res.status(400).json({ message: "Thông tin danh mục không hợp lệ." });
    }
    if (nameTaken(name, slug)) return res.status(409).json({ message: "Tên danh mục đã tồn tại." });
    db.prepare(`
      UPDATE categories
      SET name = ?, description = ?, visible = ?, logo_url = ?, updated_at = CURRENT_TIMESTAMP
      WHERE slug = ?
    `).run(name.trim(), description.trim(), visible ? 1 : 0, logoUrl, slug);
    return res.json({ success: true });
  } catch (error) { return sendError(res, error); }
});

router.delete("/admin/categories/:slug", requireAdmin, (req, res) => {
  try {
    const slug = req.params.slug;
    const exists = db.prepare("SELECT 1 FROM categories WHERE slug = ?").get(slug);
    if (!exists) return res.status(404).json({ message: "Danh mục không tồn tại." });
    const count = db.prepare("SELECT COUNT(*) AS n FROM products WHERE category = ?").get(slug).n;
    if (count > 0) {
      return res.status(409).json({ message: `Danh mục đang có ${count} sản phẩm. Hãy chuyển các sản phẩm sang danh mục khác trước khi xóa.` });
    }
    db.prepare("DELETE FROM categories WHERE slug = ?").run(slug);
    return res.json({ success: true });
  } catch (error) { return sendError(res, error); }
});

export default router;
