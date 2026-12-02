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

// Ghép thông tin giao diện của ST2.1 với hình nền và dữ liệu của ST2.2.
const menuCategories = categories.map((category) => ({
  ...category,
  ...CATEGORIES.find((item) => item.id === category.id),
}));
const findCategory = (id) => menuCategories.find((item) => item.id === id);

/**
 * Chuyển sản phẩm từ SQLite sang cấu trúc món của ST2.
 * Không sửa dữ liệu DRINKS có sẵn.
 */
function mapAdminProductToDrink(product) {
  if (!product || product.available === false) {
    return null;
  }

  // Chỉ hiển thị sản phẩm thuộc danh mục ST2 hỗ trợ
  const category = menuCategories.find((item) => item.id === product.category);

  const price = Number(product.price);
  const productId = Number(product.id);

  if (
    !category ||
    !Number.isSafeInteger(productId) ||
    productId <= 0 ||
    typeof product.name !== "string" ||
    !product.name.trim() ||
    !Number.isSafeInteger(price) ||
    price <= 0
  ) {
    return null;
  }

  // Nếu Admin chưa upload ảnh, dùng ảnh sẵn có cùng danh mục
  const fallbackImage =
    DRINKS.find((drink) => drink.categoryId === product.category)?.image || "";

  return {
    id: product.menuId || `admin-${productId}`,
    productId,
    categoryId: product.category,
    name: product.name,
    price,
    image: product.imageUrl || fallbackImage,
    story: product.description || "",
    ingredients: Array.isArray(product.ingredients)
      ? product.ingredients.join(", ")
      : "",
    badge: product.badge || undefined,
    servingTemp: product.servingTemp || undefined,
    slideImages:
      Array.isArray(product.slideImages) && product.slideImages.length > 0
        ? product.slideImages
        : undefined,
    fillings:
      Array.isArray(product.fillings) && product.fillings.length > 0
        ? product.fillings
        : undefined,
  };
}

function MenuPage({ onAddToCart }) {
  const [page, setPage] = useState("overview");
  const [activeCategoryId, setActiveCategoryId] = useState(null);
  const [selectedDrink, setSelectedDrink] = useState(null);
  const [detailOrigin, setDetailOrigin] = useState("category");
  const [transition, setTransition] = useState(null);
  const busyRef = useRef(false);

  // Danh sách sản phẩm do Admin quản lý trong SQLite
  const [adminProducts, setAdminProducts] = useState([]);
  const [hasLoadedBackend, setHasLoadedBackend] = useState(false);

  // Tải sản phẩm khi mở Menu và cập nhật định kỳ
  useEffect(() => {
    let active = true;

    async function refreshProducts() {
      try {
        const products = await getMenuProducts();

        if (active) {
          setAdminProducts(products);
          setHasLoadedBackend(true);
        }
      } catch (error) {
        // Nếu backend lỗi, vẫn giữ Menu hiện có
        console.error("Lỗi đồng bộ sản phẩm TANCA:", error);
      }
    }

    refreshProducts();

    // Kiểm tra thay đổi mỗi 15 giây
    const intervalId = window.setInterval(refreshProducts, 15000);

    // Kiểm tra lại khi khách quay về tab Menu
    window.addEventListener("focus", refreshProducts);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshProducts);
    };
  }, []);

  // Chuyển dữ liệu từ Admin sang định dạng ST2
  const adminDrinks = useMemo(
    () => adminProducts.map(mapAdminProductToDrink).filter(Boolean),
    [adminProducts],
  );

  // Ghép món ST2 có sẵn với các món từ SQLite (tránh lặp món khi backend đã import ST2)
  const allDrinks = useMemo(() => {
    if (!hasLoadedBackend) return DRINKS;
    const hasImportedSt2 = adminProducts.some(
      (p) => p.menuId && !String(p.menuId).startsWith("admin-"),
    );
    if (hasImportedSt2) return adminDrinks;
    const syncedIds = new Set(adminDrinks.map((d) => d.id));
    return [...DRINKS.filter((d) => !syncedIds.has(d.id)), ...adminDrinks];
  }, [adminDrinks, adminProducts, hasLoadedBackend]);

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
  const activeCategory = findCategory(activeCategoryId);

  const categoryDrinks = allDrinks.filter(
    (drink) => drink.categoryId === activeCategoryId,
  );

  // Lấy phiên bản mới nhất nếu Admin vừa sửa giá, ảnh hoặc mô tả
  const liveSelectedDrink = selectedDrink
    ? allDrinks.find((drink) => drink.id === selectedDrink.id) || null
    : null;

  const activePage = page === "drink" && !liveSelectedDrink ? "category" : page;

  return (
    <>
      {activePage === "overview" && (
        <MenuOverview
          onSelectCategory={handleSelectCategory}
          onOpenBestSeller={handleOpenBestSeller}
        />
      )}
      {activePage === "best-seller" && (
        <BestSellerPage
          onBack={backToOverview}
          onSelectDrink={handleSelectDrink}
        />
      )}
      {(activePage === "category" || activePage === "drink") && activeCategory && (
        <section className="relative isolate min-h-[100svh] w-full px-4 pb-20 pt-28 sm:px-8 sm:pt-32">
          <CategoryBackground category={activeCategory} />
          <div className="relative z-10">
            {activePage === "category" ? (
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
              liveSelectedDrink && (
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
