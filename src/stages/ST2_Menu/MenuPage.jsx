import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getMenuProducts } from "../../services/productApi.js";
import { ArrowLeft } from "lucide-react";
import "./components/styles/menu-animation.css";
import MenuOverview from "./pages/MenuOverview.jsx";
import BestSellerPage from "./pages/BestSellerPage.jsx";
import CategoryPage from "./pages/CategoryPage.jsx";
import DrinkDetailPage from "./pages/DrinkDetailPage.jsx";
import CategoryBackground from "./components/CategoryBackground/CategoryBackground.jsx";
import ZoomTransition from "./components/PageTransition/ZoomTransition.jsx";
import categories from "./data/categories.js";
import { CATEGORIES, DRINKS } from "./data/drinks.js";

// Giữ nguyên giao diện của 6 danh mục cũ; tên và trạng thái lấy từ SQLite.
const originalCategories = categories.map((category) => ({
  ...category,
  ...CATEGORIES.find((item) => item.id === category.id),
}));

// Giao diện mặc định cho danh mục do Admin tạo mới.
const NEW_CATEGORY_STYLE = {
  theme: {
    primary: "#795B46",
    secondary: "#E7D3BB",
    background: "#F5EBDD",
    text: "#6B4F3A",
  },
  accentColor: "#795B46",
  panelBg: "#F1E1D0",
  cardBg: "#E7D3BB",
  subtitle: "Khám phá các món trong danh mục này",
};

function mergeMenuCategory(row) {
  const original = originalCategories.find((item) => item.id === row.slug);
  return {
    ...(original || NEW_CATEGORY_STYLE),
    id: row.slug,
    name: row.name,
    logoUrl: typeof row.logoUrl === "string" ? row.logoUrl : "",
    subtitle: row.description || original?.subtitle || NEW_CATEGORY_STYLE.subtitle,
    productCount: Number(row.productCount) || 0,
  };
}

/**
 * Chuyển sản phẩm từ SQLite sang cấu trúc món của ST2.
 * Không sửa dữ liệu DRINKS có sẵn.
 */

function mapAdminProductToDrink(product, menuCategories) {
  if (!product || product.available === false) return null;
  const id = Number(product.id);
  const price = Number(product.price);
  const category = menuCategories.find((x) => x.id === product.category);
  if (!category || !Number.isSafeInteger(id) || id <= 0 ||
      !Number.isSafeInteger(price) || price <= 0 ||
      typeof product.name !== "string" || !product.name.trim()) return null;

  const template = DRINKS.find((drink) => drink.id === product.menuId);
  return {
    ...template,
    id: template?.id || `admin-${id}`,
    productId: id,
    menuId: product.menuId || `admin-${id}`,
    categoryId: product.category,
    name: product.name,
    price,
    image: product.imageUrl || template?.image ||
      DRINKS.find((x) => x.categoryId === product.category)?.image || "",
    story: product.description || template?.story || "",
    ingredients: Array.isArray(product.ingredients)
      ? product.ingredients.join(", ") : template?.ingredients || "",
    badge: product.badge || template?.badge || "",
    servingTemp: product.servingTemp || template?.servingTemp || "",
    fillings: product.fillings || template?.fillings || [],
    slideImages: product.slideImages || template?.slideImages || [],
  };
}

function MenuPage({ onAddToCart }) {
  const [page, setPage] = useState("overview");
  const [activeCategoryId, setActiveCategoryId] = useState(null);
  const [selectedDrink, setSelectedDrink] = useState(null);
  const [detailOrigin, setDetailOrigin] = useState("category");
  const [transition, setTransition] = useState(null);
  const busyRef = useRef(false);

  // Danh sách sản phẩm và danh mục do Admin quản lý trong SQLite.
  const [adminProducts, setAdminProducts] = useState([]);
  // null = chưa tải được API; lúc đó giữ 6 danh mục cũ để Menu không trống.
  const [serverCategories, setServerCategories] = useState(null);

  const menuCategories = useMemo(
    () => serverCategories === null
      ? originalCategories
      : serverCategories.map(mergeMenuCategory),
    [serverCategories],
  );
  const findCategory = useCallback(
    (id) => menuCategories.find((item) => item.id === id),
    [menuCategories],
  );

  // Tải cả danh mục lẫn sản phẩm; hai API độc lập để một lỗi
  // không cản trở dữ liệu còn lại. Cập nhật khi mở Menu và mỗi 15 giây.
  useEffect(() => {
    let active = true;

    async function refreshCatalog() {
      const [categoriesResult, productsResult] = await Promise.allSettled([
        fetch("/api/categories", { credentials: "same-origin" }).then(async (response) => {
          if (!response.ok) throw new Error(`Category API HTTP ${response.status}`);
          const rows = await response.json();
          if (!Array.isArray(rows)) throw new Error("Dữ liệu danh mục không hợp lệ");
          return rows.filter((row) =>
            typeof row?.slug === "string" && row.slug.trim() &&
            typeof row.name === "string" && row.name.trim()
          );
        }),
        getMenuProducts(),
      ]);

      if (!active) return;
      if (categoriesResult.status === "fulfilled") {
        setServerCategories(categoriesResult.value);
      } else {
        // Dữ liệu trước đó vẫn được giữ nếu máy chủ tạm ngắt.
        console.error("Không tải được danh mục TANCA:", categoriesResult.reason);
      }
      if (productsResult.status === "fulfilled" && Array.isArray(productsResult.value)) {
        setAdminProducts(productsResult.value);
      } else {
        console.error("Không tải được sản phẩm TANCA:",
          productsResult.status === "rejected" ? productsResult.reason : "Sai định dạng");
      }
    }

    refreshCatalog();
    const intervalId = window.setInterval(refreshCatalog, 15000);
    window.addEventListener("focus", refreshCatalog);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshCatalog);
    };
  }, []);

  // Chỉ hiển thị sản phẩm thuộc danh mục đang công khai trên Menu.
  const adminDrinks = useMemo(
    () => adminProducts
      .map((product) => mapAdminProductToDrink(product, menuCategories))
      .filter(Boolean),
    [adminProducts, menuCategories],
  );

  // Ghép món ST2 có sẵn với các món từ SQLite
  const allDrinks = useMemo(() => adminDrinks, [adminDrinks]);

  // Giữ hiệu ứng Zoom đã có: lấy vị trí và ảnh thực tế của nút được bấm.
  const startZoom = (element, category, destination, drink = null) => {
    if (busyRef.current) return;
    if (!element) return;
    busyRef.current = true;
    const rect = element.getBoundingClientRect();
    const color = window.getComputedStyle(element).backgroundColor;
    const image =
      element.querySelector('[aria-hidden="false"] img') ||
      element.querySelector('img[aria-hidden="false"]') ||
      element.querySelector("img");
    setTransition({
      rect,
      category,
      destination,
      drink,
      color: color === "rgba(0, 0, 0, 0)" ? category.theme.background : color,
      previewImage: image?.currentSrc || image?.src || null,
      previewTitle: drink?.name || category.name || "",
    });
  };

  const handleSelectCategory = (id, element) => {
    const category = findCategory(id);
    if (!category || (page === "category" && activeCategoryId === id)) return;
    startZoom(element, category, "category");
  };

  const handleOpenBestSeller = (event) => {
    startZoom(
      event.currentTarget,
      { theme: { background: "#F5EBDD" } },
      "best-seller",
    );
  };

  const handleSelectDrink = (drink, element) => {
    if (!drink) return;
    const category = findCategory(drink.categoryId);
    if (!category || busyRef.current) return;
    if (page === "drink") {
      // Chuyển nhanh món ngay trong trang chi tiết, giữ nguồn của nút quay lại.
      setSelectedDrink(drink);
      setActiveCategoryId(category.id);
      return;
    }
    setDetailOrigin(page);
    startZoom(element, category, "drink", drink);
  };

  // Chỉ thay nội dung khi lớp Zoom đã phủ kín, chưa xóa animation.
  const handleZoomComplete = useCallback(() => {
    if (!transition) return;
    if (
      transition.destination === "category" ||
      transition.destination === "drink"
    ) {
      setActiveCategoryId(transition.category.id);
    }
    setSelectedDrink(transition.drink);
    setPage(transition.destination);
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [transition]);

  const handleZoomFinish = useCallback(() => {
    busyRef.current = false;
    setTransition(null);
  }, []);

  const backToOverview = () => {
    if (busyRef.current) return;
    setSelectedDrink(null);
    setActiveCategoryId(null);
    setPage("overview");
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  const backFromDrink = () => {
    if (busyRef.current) return;
    setSelectedDrink(null);
    setPage(detailOrigin);
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  useEffect(() => {
    if (
      page === "drink" &&
      selectedDrink &&
      !allDrinks.some((drink) => drink.id === selectedDrink.id)
    ) {
      setSelectedDrink(null);
      setPage("category");
    }
  }, [page, selectedDrink, allDrinks]);

  // Nếu Admin ẩn/xóa danh mục khi khách đang xem, quay về Menu.
  useEffect(() => {
    if (
      (page === "category" || page === "drink") &&
      activeCategoryId &&
      !menuCategories.some((item) => item.id === activeCategoryId)
    ) {
      setSelectedDrink(null);
      setActiveCategoryId(null);
      setPage("overview");
    }
  }, [page, activeCategoryId, menuCategories]);
  const activeCategory = findCategory(activeCategoryId);

  const categoryDrinks = allDrinks.filter(
    (drink) => drink.categoryId === activeCategoryId,
  );

  // Lấy phiên bản mới nhất nếu Admin vừa sửa giá, ảnh hoặc mô tả
  const liveSelectedDrink = selectedDrink
    ? allDrinks.find((drink) => drink.id === selectedDrink.id)
    : null;

  return (
    <>
      {page === "overview" && (
        <MenuOverview
          categories={menuCategories}
          onSelectCategory={handleSelectCategory}
          onOpenBestSeller={handleOpenBestSeller}
        />
      )}
      {page === "best-seller" && (
        <BestSellerPage
          onBack={backToOverview}
          onSelectDrink={handleSelectDrink}
        />
      )}
      {(page === "category" || page === "drink") && activeCategory && (
        <section className="relative isolate min-h-[100svh] w-full px-4 pb-20 pt-28 sm:px-8 sm:pt-32">
          <CategoryBackground category={activeCategory} />
          <div className="relative z-10">
            {page === "category" ? (
              <div
                key={activeCategory.id}
                className="st2-page-enter mx-auto max-w-6xl"
              >
                <button
                  type="button"
                  onClick={backToOverview}
                  className="mb-5 inline-flex items-center gap-2 rounded-xl bg-white/60 px-4 py-2 text-brown transition-colors hover:bg-white"
                >
                  <ArrowLeft size={20} /> Quay lại Menu
                </button>
                <CategoryPage
                  categories={menuCategories}
                  activeCategory={activeCategory}
                  onSelectCategory={handleSelectCategory}
                  drinks={categoryDrinks}
                  onSelectDrink={handleSelectDrink}
                />
              </div>
            ) : (
              selectedDrink && liveSelectedDrink && (
                <DrinkDetailPage
                  key={liveSelectedDrink.id}
                  drink={liveSelectedDrink}
                  category={activeCategory}
                  categoryDrinks={categoryDrinks}
                  onSelectDrink={handleSelectDrink}
                  onBack={backFromDrink}
                  backLabel={
                    detailOrigin === "best-seller"
                      ? "Quay lại Signature Favorites"
                      : undefined
                  }
                  onAddToCart={onAddToCart}
                />
              )
            )}
          </div>
        </section>
      )}
      {transition && (
        <ZoomTransition
          transition={transition}
          onComplete={handleZoomComplete}
          onFinish={handleZoomFinish}
        />
      )}
    </>
  );
}

export default MenuPage;
