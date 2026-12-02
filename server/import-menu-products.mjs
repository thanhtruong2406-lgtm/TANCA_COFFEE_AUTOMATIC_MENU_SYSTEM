
import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import {
  DRINKS,
} from "../src/stages/ST2_Menu/data/drinks.js";

const dbPath = fileURLToPath(
  new URL("./data/tanca.sqlite", import.meta.url)
);

if (!existsSync(dbPath)) {
  throw new Error("Không tìm thấy database TANCA.");
}

const db = new DatabaseSync(dbPath);

try {
  // Bảo đảm bảng products đã tồn tại
  const columns = db
    .prepare("PRAGMA table_info(products)")
    .all()
    .map((column) => column.name);

  if (!columns.includes("id")) {
    throw new Error(
      "Chưa có bảng products. Hãy kiểm tra server/admin-db.mjs."
    );
  }

  // Lưu dấu mốc để không import lại món đã bị xóa
  db.exec(`
    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )
  `);

  const migrationKey = "st2_menu_import_v1";

  const imported = db
    .prepare("SELECT value FROM app_meta WHERE key = ?")
    .get(migrationKey);

  if (imported) {
    console.log("Menu ST2 đã được import trước đó.");
  } else {
    db.exec("BEGIN IMMEDIATE");

    try {
      // Bổ sung những trường ST2 đang sử dụng
      const extraColumns = {
        menu_id: "TEXT",
        badge: "TEXT DEFAULT ''",
        serving_temp: "TEXT DEFAULT ''",
        slide_images: "TEXT DEFAULT '[]'",
        fillings: "TEXT DEFAULT '[]'",
      };

      for (const [column, definition] of Object.entries(extraColumns)) {
        if (!columns.includes(column)) {
          db.exec(
            `ALTER TABLE products ADD COLUMN ${column} ${definition}`
          );
        }
      }

      db.exec(`
        CREATE UNIQUE INDEX IF NOT EXISTS idx_products_menu_id
        ON products(menu_id)
      `);

      const findByMenuId = db.prepare(`
        SELECT id FROM products WHERE menu_id = ?
      `);

      const findExisting = db.prepare(`
        SELECT id
        FROM products
        WHERE name = ? COLLATE NOCASE
          AND category = ?
          AND menu_id IS NULL
        LIMIT 1
      `);

      // Nếu Admin đã tạo sẵn đúng món đó, liên kết thay vì nhân đôi
      const linkExisting = db.prepare(`
        UPDATE products
        SET menu_id = ?,
            badge = ?,
            serving_temp = ?,
            slide_images = ?,
            fillings = ?,
            image_url = CASE
              WHEN image_url IS NULL OR TRIM(image_url) = ''
                THEN ?
              ELSE image_url
            END,
            description = CASE
              WHEN description IS NULL OR TRIM(description) = ''
                THEN ?
              ELSE description
            END,
            ingredients = CASE
              WHEN ingredients IS NULL OR ingredients = '[]'
                THEN ?
              ELSE ingredients
            END
        WHERE id = ?
      `);

      const insert = db.prepare(`
        INSERT INTO products (
          menu_id,
          name,
          category,
          price,
          image_url,
          description,
          ingredients,
          available,
          badge,
          serving_temp,
          slide_images,
          fillings
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)
      `);

      let created = 0;
      let linked = 0;

      for (const drink of DRINKS) {
        if (findByMenuId.get(drink.id)) continue;

        const ingredients = JSON.stringify(
          drink.ingredients ? [drink.ingredients] : []
        );

        const slides = JSON.stringify(drink.slideImages || []);
        const fillings = JSON.stringify(drink.fillings || []);

        const existing = findExisting.get(
          drink.name,
          drink.categoryId
        );

        if (existing) {
          linkExisting.run(
            drink.id,
            drink.badge || "",
            drink.servingTemp || "",
            slides,
            fillings,
            drink.image || "",
            drink.story || "",
            ingredients,
            existing.id
          );

          linked++;
        } else {
          insert.run(
            drink.id,
            drink.name,
            drink.categoryId,
            drink.price,
            drink.image || "",
            drink.story || "",
            ingredients,
            drink.badge || "",
            drink.servingTemp || "",
            slides,
            fillings
          );

          created++;
        }
      }

      db.prepare(`
        INSERT INTO app_meta(key, value)
        VALUES (?, ?)
      `).run(migrationKey, new Date().toISOString());

      db.exec("COMMIT");

      console.log("Import Menu ST2 thành công!");
      console.log("Món mới đã import:", created);
      console.log("Món đã liên kết:", linked);
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  const total = db.prepare(`
    SELECT COUNT(*) AS total FROM products
  `).get();

  console.log("Tổng sản phẩm trong SQLite:", total.total);
} finally {
  db.close();
}
