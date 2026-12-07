import { Router } from "express";
import { db } from "./admin-db.mjs";
import { requireAdmin } from "./admin-auth.mjs";

const router = Router();

// Chuyển dữ liệu SQLite thành JSON cho React

// Chuyển dữ liệu SQLite thành JSON cho React
function formatProduct(product) {
  return {
    id: product.id,
    name: product.name,
    category: product.category,
    price: product.price,
    imageUrl: product.image_url,
    description: product.description,
    ingredients: JSON.parse(product.ingredients || "[]"),
    available: Boolean(product.available),
    createdAt: product.created_at,
    updatedAt: product.updated_at,

    // Thông tin bổ sung để đồng bộ với ST2 Menu
    menuId: product.menu_id || `admin-${product.id}`,
    badge: product.badge || "",
    servingTemp: product.serving_temp || "",
    slideImages: JSON.parse(product.slide_images || "[]"),
    fillings: JSON.parse(product.fillings || "[]"),
  };
}


// ==========================================
// 1. API MENU - LẤY DANH SÁCH SẢN PHẨM
// GET /api/products
// Không yêu cầu đăng nhập
// ==========================================
router.get("/products", (req, res) => {
  try {
    const products = db
      .prepare(
        `
        SELECT *
        FROM products
        WHERE available = 1
        ORDER BY id DESC
      `,
      )
      .all();

    res.json(products.map(formatProduct));
  } catch (error) {
    console.error("Lỗi lấy sản phẩm:", error.message);

    res.status(500).json({
      message: "Không thể lấy danh sách sản phẩm",
    });
  }
});

// ==========================================
// 2. API ADMIN - XEM TẤT CẢ SẢN PHẨM
// GET /api/admin/products
// ==========================================
router.get("/admin/products", requireAdmin, (req, res) => {
  try {
    const products = db
      .prepare(
        `
        SELECT *
        FROM products
        ORDER BY id DESC
      `,
      )
      .all();

    res.json(products.map(formatProduct));
  } catch (error) {
    console.error("LỖI API PRODUCTS:", error);

    return res.status(500).json({
      message: "Không thể lấy dữ liệu sản phẩm",
    });
  }
});

// ==========================================
// 3. API ADMIN - THÊM SẢN PHẨM
// POST /api/admin/products
// ==========================================
router.post("/admin/products", requireAdmin, (req, res) => {
  try {
    const {
      name,
      category,
      price,
      imageUrl = "",
      description = "",
      ingredients = [],
      available = true,
    } = req.body || {};

    // Kiểm tra dữ liệu đầu vào
    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.length > 120 ||
      typeof category !== "string" ||
      !category.trim() ||
      category.length > 60 ||
      !Number.isSafeInteger(price) ||
      price <= 0 ||
      typeof imageUrl !== "string" ||
      imageUrl.length > 2000 ||
      typeof description !== "string" ||
      description.length > 2000 ||
      !Array.isArray(ingredients) ||
      ingredients.length > 30 ||
      !ingredients.every(
        (item) => typeof item === "string" && item.length <= 100,
      ) ||
      typeof available !== "boolean"
    ) {
      return res.status(400).json({
        message: "Thông tin sản phẩm không hợp lệ",
      });
    }

    // TANCA_CATEGORY_VALIDATE_V1: chỉ cho phép tạo sản phẩm thuộc danh mục hiện hành.
    if (!db.prepare("SELECT 1 FROM categories WHERE slug = ? AND visible = 1")
      .get(category.trim())) {
      return res.status(400).json({ message: "Danh mục không tồn tại hoặc đang bị ẩn." });
    }

    // Lưu vào SQLite bằng prepared statement
    const result = db
      .prepare(
        `
      INSERT INTO products (
        name,
        category,
        price,
        image_url,
        description,
        ingredients,
        available
      )
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
      )
      .run(
        name.trim(),
        category.trim(),
        price,
        imageUrl.trim(),
        description.trim(),
        JSON.stringify(ingredients),
        available ? 1 : 0,
      );

    // Lấy sản phẩm vừa tạo
    const product = db
      .prepare("SELECT * FROM products WHERE id = ?")
      .get(Number(result.lastInsertRowid));

    res.status(201).json({
      success: true,
      message: "Thêm sản phẩm thành công",
      product: formatProduct(product),
    });
  } catch (error) {
    console.error("Lỗi thêm sản phẩm:", error.message);

    res.status(500).json({
      message: "Không thể thêm sản phẩm",
    });
  }
});
// ==========================================
// 4. API ADMIN - CẬP NHẬT SẢN PHẨM
// PATCH /api/admin/products/:id
// ==========================================
router.patch("/admin/products/:id", requireAdmin, (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        message: "ID sản phẩm không hợp lệ",
      });
    }

    const current = db.prepare("SELECT * FROM products WHERE id = ?").get(id);

    if (!current) {
      return res.status(404).json({
        message: "Không tìm thấy sản phẩm",
      });
    }

    const body = req.body || {};

    const name = body.name ?? current.name;
    const category = body.category ?? current.category;
    const price = body.price ?? current.price;
    const imageUrl = body.imageUrl ?? current.image_url;
    const description = body.description ?? current.description;
    const ingredients =
      body.ingredients ?? JSON.parse(current.ingredients || "[]");
    const available = body.available ?? Boolean(current.available);

    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.length > 120 ||
      typeof category !== "string" ||
      !category.trim() ||
      category.length > 60 ||
      !Number.isSafeInteger(price) ||
      price <= 0 ||
      typeof imageUrl !== "string" ||
      imageUrl.length > 2000 ||
      typeof description !== "string" ||
      description.length > 2000 ||
      !Array.isArray(ingredients) ||
      ingredients.length > 30 ||
      !ingredients.every(
        (item) => typeof item === "string" && item.length <= 100,
      ) ||
      typeof available !== "boolean"
    ) {
      return res.status(400).json({
        message: "Thông tin cập nhật không hợp lệ",
      });
    }

    // Nếu chuyển danh mục, danh mục đích phải tồn tại và đang hiển thị.
    if (category.trim() !== current.category &&
      !db.prepare("SELECT 1 FROM categories WHERE slug = ? AND visible = 1")
        .get(category.trim())) {
      return res.status(400).json({ message: "Danh mục đích không tồn tại hoặc đang bị ẩn." });
    }

    db.prepare(
      `
      UPDATE products
      SET name = ?, category = ?, price = ?,
          image_url = ?, description = ?,
          ingredients = ?, available = ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `,
    ).run(
      name.trim(),
      category.trim(),
      price,
      imageUrl.trim(),
      description.trim(),
      JSON.stringify(ingredients),
      available ? 1 : 0,
      id,
    );

    const updated = db.prepare("SELECT * FROM products WHERE id = ?").get(id);

    return res.json({
      success: true,
      message: "Cập nhật sản phẩm thành công",
      product: formatProduct(updated),
    });
  } catch (error) {
    console.error("Lỗi cập nhật sản phẩm:", error.message);

    return res.status(500).json({
      message: "Không thể cập nhật sản phẩm",
    });
  }
});

export default router;

// ==========================================
// API ADMIN - XÓA SẢN PHẨM
// DELETE /api/admin/products/:id
// ==========================================

router.delete("/admin/products/:id", requireAdmin, (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        message: "ID sản phẩm không hợp lệ",
      });
    }

    const result = db.prepare("DELETE FROM products WHERE id = ?").run(id);

    if (Number(result.changes) === 0) {
      return res.status(404).json({
        message: "Không tìm thấy sản phẩm",
      });
    }

    return res.json({
      success: true,
      message: "Xóa sản phẩm thành công",
      deletedId: id,
    });
  } catch (error) {
    console.error("Lỗi xóa sản phẩm:", error.message);

    return res.status(500).json({
      message: "Không thể xóa sản phẩm",
    });
  }
});
