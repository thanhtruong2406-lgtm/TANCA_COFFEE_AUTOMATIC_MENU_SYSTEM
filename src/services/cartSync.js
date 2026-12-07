import { DRINK_OPTIONS } from "../stages/ST2_Menu/data/drinks.js";

// Giá tùy chọn phải luôn có cùng quy tắc với server/tanca-orders-v2.mjs.
export function getCartExtras(customization = {}) {
  if (!customization?.size) return 0; // Bánh
  const size = DRINK_OPTIONS.sizes.find((item) => item.id === customization.size);
  if (!size) return 0;
  const toppingIds = Array.isArray(customization.toppingIds) ? customization.toppingIds : [];
  const toppings = toppingIds.reduce((sum, id) => {
    const topping = DRINK_OPTIONS.toppings.find((item) => item.id === id);
    return sum + Number(topping?.price || 0);
  }, 0);
  return Number(size.extraPrice || 0) + toppings;
}

function itemSuffix(item) {
  const currentName = typeof item.name === "string" ? item.name : "";
  const oldBaseName = item.baseName;
  if (oldBaseName && currentName.startsWith(oldBaseName)) {
    return currentName.slice(oldBaseName.length);
  }
  const options = item.customization || {};
  if (options.size) return ` (${options.size})`;
  if (options.filling) {
    const match = currentName.match(/\s+\([^)]+\)$/);
    return match?.[0] || "";
  }
  return "";
}

export function syncCartWithProducts(cartItems, products) {
  if (!Array.isArray(cartItems) || !Array.isArray(products)) {
    throw new Error("Dữ liệu giỏ hàng không hợp lệ");
  }

  const byId = new Map(products.map((p) => [String(p.id), p]));
  const byMenuId = new Map(
    products.filter((p) => p.menuId).map((p) => [String(p.menuId), p])
  );

  let changed = false;
  const notices = [];

  const items = cartItems.map((item) => {
    const legacyId =
      typeof item.drinkId === "string" && /^admin-\d+$/.test(item.drinkId)
        ? item.drinkId.substring(6)
        : null;
    const id = item.productId ?? legacyId;
    const menuId = item.menuId ?? item.drinkId;

    const product =
      (id != null ? byId.get(String(id)) : null) ||
      (menuId ? byMenuId.get(String(menuId)) : null);

    const basePrice = Number(product?.price);
    const isUnavailable =
      !product ||
      product.available === false ||
      !Number.isSafeInteger(basePrice) ||
      basePrice <= 0;

    if (isUnavailable) {
      if (item.unavailable) return item;
      changed = true;
      notices.push(`"${item.name}" đã ngừng bán hoặc bị xóa.`);
      return { ...item, unavailable: true };
    }

    const nextName = product.name + itemSuffix(item);
    const price = basePrice + getCartExtras(item.customization);
    const next = {
      ...item,
      productId: product.id,
      menuId: product.menuId || menuId,
      baseName: product.name,
      basePrice,
      name: nextName,
      price,
      image: product.imageUrl || item.image,
      unavailable: false,
    };
    const keys = ["productId", "menuId", "baseName", "basePrice",
      "name", "price", "image", "unavailable"];
    if (keys.some((key) => next[key] !== item[key])) {
      changed = true;
      if (next.name !== item.name)
        notices.push(`Tên "${item.name}" đã đổi thành "${next.name}".`);
      if (next.price !== item.price)
        notices.push(`Giá "${next.name}" đã thay đổi.`);
      if (item.unavailable)
        notices.push(`"${next.name}" đã được mở bán lại.`);
      return next;
    }
    return item;
  });

  return { items: changed ? items : cartItems, notices };
}
