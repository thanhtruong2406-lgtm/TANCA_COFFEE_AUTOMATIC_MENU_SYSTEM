import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { getMenuProducts } from "../../services/productApi.js";
import { syncCartWithProducts } from "../../services/cartSync.js";

// Import custom hook quản lý trạng thái Intro
import useIntro from "./hooks/useIntro.js";

// Các component thuộc ST1
import IntroScene from "./components/IntroScene/IntroScene.jsx";
import HomeBanner from "./components/HomeBanner/HomeBanner.jsx";

// Các component dùng chung
import PageFlipTransition from "../../components/PageTransition/PageFlipTransition.jsx";
import Header from "../../components/Header/Header.jsx";
import ShoppingBasket from "../../components/ShoppingBasket/ShoppingBasket.jsx";

// Trang ST2 - Menu & ST3 - Thanh toán
import MenuPage from "../ST2_Menu/MenuPage.jsx";
import CheckoutInfoPage from "../ST3_Checkout/pages/CheckoutInfoPage.jsx";

const countCups = (list) => list.reduce((sum, item) => sum + item.quantity, 0);

// Cấu hình animation khi chuyển giữa Home và Menu
const pageTransition = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -12 },
  transition: {
    duration: 0.35,
    ease: "easeOut",
  },
};

function HomePage() {
  // Quản lý trạng thái hoàn thành Intro
  const { started, startExperience } = useIntro();

  // Quản lý trang đang được hiển thị
  const [activePage, setActivePage] = useState("home");

  // Quản lý trạng thái đóng/mở giỏ hàng
  const [isBasketOpen, setIsBasketOpen] = useState(false);
  const [cartSyncNotice, setCartSyncNotice] = useState("");
  const [cartSyncStatus, setCartSyncStatus] = useState("idle");

  // Quản lý danh sách món trong giỏ hàng (đồng bộ với localStorage)
  const [basketItems, setBasketItems] = useState(() => {
    try {
      const saved = localStorage.getItem("tanca-basket-items");
      const parsed = saved ? JSON.parse(saved) : [];
      if (!Array.isArray(parsed)) return [];

      return parsed.filter(
        (item) =>
          item &&
          typeof item.id === "string" &&
          Number(item.quantity) > 0 &&
          Number(item.price) >= 0,
      );
    } catch {
      return [];
    }
  });

  // Các ref giữ giỏ hàng/trang mới nhất khi chờ phản hồi API.
  const basketRef = useRef(basketItems);
  const pageRef = useRef(activePage);
  const syncPromiseRef = useRef(null);
  const pendingNoticeRef = useRef("");
  const checkoutTransitionRef = useRef(false);

  useEffect(() => {
    basketRef.current = basketItems;
  }, [basketItems]);

  useEffect(() => {
    pageRef.current = activePage;
  }, [activePage]);

  const [depositAgreed, setDepositAgreed] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem("tanca-basket-items", JSON.stringify(basketItems));
      sessionStorage.removeItem("tanca-deposit-agreed");
    } catch {
      // Bỏ qua lỗi lưu trữ nếu trình duyệt chặn
    }
  }, [basketItems]);

  // Đồng bộ dữ liệu giỏ hàng từ API, dùng chung cho polling và nút thanh toán.
  const refreshCart = useCallback(() => {
    if (syncPromiseRef.current) {
      return syncPromiseRef.current;
    }

    const request = (async () => {
      if (basketRef.current.length === 0) {
        setCartSyncStatus("idle");
        return { ok: true, items: [], notices: [], unavailable: false };
      }

      setCartSyncStatus("checking");

      try {
        const products = await getMenuProducts();
        const currentItems = basketRef.current;
        const result = syncCartWithProducts(currentItems, products);
        const notices = result.notices || [];
        const unavailable = result.items.some((item) => item.unavailable);

        if (result.items !== currentItems) {
          basketRef.current = result.items;
          setBasketItems(result.items);
        }

        if (notices.length > 0) {
          const message = notices.join(" ");
          pendingNoticeRef.current = message;
          setCartSyncNotice(message);
        }

        // Nếu sản phẩm thay đổi giữa lúc khách nhập thông tin thanh toán,
        // quay về giỏ để khách xem lại.
        if (
          pageRef.current === "checkout" &&
          (notices.length > 0 || unavailable)
        ) {
          pageRef.current = "menu";
          setActivePage("menu");
          setIsBasketOpen(true);
        }

        setCartSyncStatus("ok");

        return {
          ok: true,
          items: result.items,
          notices,
          unavailable,
        };
      } catch (error) {
        console.error("Lỗi đồng bộ giỏ hàng:", error);
        setCartSyncStatus("error");
        return { ok: false, error };
      }
    })();

    syncPromiseRef.current = request;
    void request.finally(() => {
      if (syncPromiseRef.current === request) {
        syncPromiseRef.current = null;
      }
    });

    return request;
  }, []);

  // Khi thay đổi giỏ, lấy lại dữ liệu. Không reset timer mỗi lần đổi giá.
  useEffect(() => {
    if (basketItems.length === 0) {
      pendingNoticeRef.current = "";
      setCartSyncNotice("");
      setCartSyncStatus("idle");
      return;
    }

    void refreshCart();
  }, [basketItems, refreshCart]);

  // Đồng bộ định kỳ, và khi khách quay lại tab trình duyệt.
  useEffect(() => {
    const handleFocus = () => {
      void refreshCart();
    };

    const intervalId = window.setInterval(handleFocus, 15000);
    window.addEventListener("focus", handleFocus);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", handleFocus);
    };
  }, [refreshCart]);

  // Kiểm soát trạng thái lật trang sách
  const [flipping, setFlipping] = useState(false);

  // =========================
  // XỬ LÝ SỰ KIỆN
  // =========================

  // Chuyển đổi giữa trang Home và Menu
  const goToPage = (page) => {
    setActivePage(page);

    // Đưa màn hình về đầu trang khi chuyển nội dung
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // Bắt đầu hiệu ứng lật sách khi nhấn START
  const handleStart = () => {
    // Ngăn người dùng kích hoạt hiệu ứng nhiều lần
    if (flipping) return;

    setFlipping(true);
  };

  // Chỉ hoàn thành Intro khi hiệu ứng lật sách kết thúc
  const handleFlipComplete = () => {
    startExperience();
    setFlipping(false);
  };

  // Mở giỏ hàng
  const handleOpenBasket = () => {
    setIsBasketOpen(true);
  };

  // Đóng giỏ hàng
  const handleCloseBasket = () => {
    setIsBasketOpen(false);
  };

  // Thêm đồ uống đã tùy chỉnh vào giỏ hàng
  const handleAddToCart = (newItem) => {
    setBasketItems((prev) => {
      const existingIndex = prev.findIndex((item) => item.id === newItem.id);
      if (existingIndex > -1) {
        const updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: updated[existingIndex].quantity + newItem.quantity,
        };
        return updated;
      }
      return [...prev, newItem];
    });
  };

  // Tăng/giảm số lượng món trong giỏ hàng
  const handleUpdateQuantity = (itemId, delta) => {
    const nextItems = basketItems.flatMap((item) => {
      if (item.id !== itemId) return item;
      const nextQty = item.quantity + delta;
      return nextQty > 0 ? { ...item, quantity: nextQty } : [];
    });
    setBasketItems(nextItems);
    if (countCups(nextItems) <= 10) {
      setDepositAgreed(false);
    }
  };

  // Xóa món khỏi giỏ hàng
  const handleRemoveItem = (itemId) => {
    const nextItems = basketItems.filter((item) => item.id !== itemId);
    pendingNoticeRef.current = "";
    setCartSyncNotice("");
    setBasketItems(nextItems);
    if (countCups(nextItems) <= 10) {
      setDepositAgreed(false);
    }
  };

  // Xóa toàn bộ giỏ hàng
  const handleClearBasket = () => {
    pendingNoticeRef.current = "";
    setCartSyncNotice("");
    setBasketItems([]);
    setDepositAgreed(false);
  };

  // Kiểm tra lại dữ liệu trước khi sang trang thanh toán.
  const handleProceedToCheckout = async () => {
    if (checkoutTransitionRef.current || basketRef.current.length === 0) {
      return;
    }

    checkoutTransitionRef.current = true;

    try {
      const result = await refreshCart();

      if (!result.ok) {
        window.alert(
          "Không kết nối được máy chủ để kiểm tra giỏ hàng. Vui lòng thử lại.",
        );
        return;
      }

      if (result.unavailable) {
        window.alert(
          "Giỏ hàng có sản phẩm đã ngừng bán hoặc bị xóa. Vui lòng xóa món đó trước khi thanh toán.",
        );
        return;
      }

      // Admin vừa đổi tên/giá: yêu cầu khách kiểm tra lại trước khi đi tiếp.
      // Backend xác minh giá và tùy chọn trên từng món.
      const verifyResponse = await fetch("/api/cart/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: result.items }),
      });
      const verification = await verifyResponse.json().catch(() => null);
      if (!verifyResponse.ok || !verification?.valid) {
        window.alert(
          verification?.message ||
            "Giỏ hàng đã thay đổi hoặc tùy chọn chưa hợp lệ. Vui lòng kiểm tra lại.",
        );
        return;
      }

      if (pendingNoticeRef.current) {
        window.alert(
          `Giỏ hàng đã được cập nhật. Vui lòng kiểm tra lại trước khi thanh toán.\n\n${pendingNoticeRef.current}`,
        );
        pendingNoticeRef.current = "";
        setCartSyncNotice("");
        return;
      }

      // Giữ nguyên các lựa chọn của khách và mở ST3 Checkout.
      setIsBasketOpen(false);
      goToPage("checkout");
    } finally {
      checkoutTransitionRef.current = false;
    }
  };

  // Xử lý hoàn tất đặt hàng / thanh toán
  const handleCheckout = ({
    code,
    customer,
    note,
    paymentMethod,
    paymentLabel,
    isDeposit,
    depositAmount,
    remainingAmount,
  }) => {
    // Chặn các trường hợp rõ ràng không hợp lệ ở giao diện.
    // Backend vẫn bắt buộc phải xác minh lại đơn/giá/khả dụng.
    if (
      basketItems.length === 0 ||
      basketItems.some((item) => item.unavailable) ||
      cartSyncStatus === "error"
    ) {
      return null;
    }

    const orderCode = code || `#CF${Math.floor(1000 + Math.random() * 9000)}`;
    const total = basketItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0,
    );

    const newOrder = {
      id: `${Date.now()}-${orderCode}`,
      code: orderCode,
      createdAt: new Date().toISOString(),
      customer,
      note,
      paymentMethod,
      paymentLabel,
      isDeposit,
      depositAmount,
      remainingAmount,
      items: basketItems,
      total,
    };

    setBasketItems([]);
    setDepositAgreed(false);
    return newOrder;
  };

  const totalCount = countCups(basketItems);
  const totalAmount = basketItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );

  // =========================
  // GIAO DIỆN CHÍNH
  // =========================

  // Dùng chung giao diện cho trang phía sau khi lật sách
  // và giao diện chính sau khi hoàn thành Intro
  const mainContent = (
    <div className="relative min-h-screen w-full bg-beige">
      {/* Header điều hướng giữa các trang */}
      <Header
        activePage={activePage}
        onNavigate={goToPage}
        onOpenBasket={handleOpenBasket}
        basketCount={totalCount}
      />

      {/* Hiển thị nội dung theo trang đang được chọn */}
      <AnimatePresence mode="wait">
        {activePage === "home" ? (
          <motion.div key="home" {...pageTransition}>
            {/* Banner giới thiệu TANCA COFFEE */}
            <HomeBanner onExploreMenu={() => goToPage("menu")} />
          </motion.div>
        ) : activePage === "menu" ? (
          <motion.div key="menu" {...pageTransition}>
            {/* ST2 - Danh sách đồ uống */}
            <MenuPage onAddToCart={handleAddToCart} />
          </motion.div>
        ) : (
          <motion.div key="checkout" {...pageTransition}>
            {/* ST3 - Thông tin & Thanh toán */}
            <CheckoutInfoPage
              items={basketItems}
              total={totalAmount}
              depositAgreed={totalCount > 10 && depositAgreed}
              onAgreeDeposit={() => setDepositAgreed(true)}
              onBackToMenu={() => goToPage("menu")}
              onOpenBasket={handleOpenBasket}
              onCompleteOrder={handleCheckout}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Popup giỏ hàng */}
      <ShoppingBasket
        isOpen={isBasketOpen}
        onClose={handleCloseBasket}
        items={basketItems}
        total={totalAmount}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onClearBasket={handleClearBasket}
        onProceedToCheckout={handleProceedToCheckout}
        syncNotice={cartSyncNotice}
        syncStatus={cartSyncStatus}
      />

      {/* Liên kết Admin riêng biệt với Menu khách hàng */}
      {started && activePage === "home" && (
        <a
          href="/admin/login"
          aria-label="Đăng nhập khu vực quản trị TANCA COFFEE"
          className="fixed bottom-3 right-4 z-20 rounded-full border border-brown/15 bg-beige/90 px-3 py-1.5 text-xs font-medium text-brown/70 shadow-sm backdrop-blur-sm transition-colors hover:bg-beige hover:text-brown"
        >
          Quản trị
        </a>
      )}
    </div>
  );

  // =========================
  // ĐIỀU PHỐI INTRO VÀ HOME
  // =========================

  // Nếu Intro đã hoàn thành, hiển thị giao diện chính
  if (started) {
    return mainContent;
  }

  // Nếu chưa hoàn thành Intro, sử dụng hiệu ứng lật sách
  return (
    <PageFlipTransition
      flipping={flipping}
      onComplete={handleFlipComplete}
      currentPage={<IntroScene onStart={handleStart} />}
      nextPage={mainContent}
    />
  );
}

export default HomePage;
