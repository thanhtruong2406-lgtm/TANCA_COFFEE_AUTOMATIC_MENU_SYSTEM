import React, { useEffect, useState } from "react";
import ProductsPage from "./pages/ProductsPage.jsx";
import OrdersPage from "./pages/OrdersPage.jsx";
import {
  Coffee,
  LayoutDashboard,
  PackagePlus,
  ClipboardList,
  LogOut,
  Wallet,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";

const MENU_ITEMS = [
  {
    id: "overview",
    label: "Tổng quan",
    icon: LayoutDashboard,
  },
  {
    id: "products",
    label: "Quản lý sản phẩm",
    icon: PackagePlus,
  },
  {
    id: "orders",
    label: "Quản lý đơn hàng",
    icon: ClipboardList,
  },
];

export default function AdminDashboard({ onLogout }) {
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activePage, setActivePage] = useState("overview");
  const [error, setError] = useState("");

  // Thống kê lấy từ backend
  const [stats, setStats] = useState({
    products: 0,
    orders: 0,
    revenue: 0,
  });

  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState("");

  // Kiểm tra phiên Admin với backend
  useEffect(() => {
    let active = true;

    async function verifyAdmin() {
      try {
        const response = await fetch("/api/admin/me", {
          credentials: "same-origin",
        });

        if (!response.ok) {
          throw new Error("Phiên đăng nhập không hợp lệ");
        }

        const data = await response.json();

        if (active) {
          setAdmin(data.admin);
        }
      } catch {
        if (active) {
          window.location.replace("/admin/login");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    verifyAdmin();

    return () => {
      active = false;
    };
  }, []);

  // Lấy thống kê từ backend TANCA
  useEffect(() => {
    if (!admin) return;

    let active = true;

    async function fetchStats() {
      try {
        const [productsRes, pendingRes, completedRes] = await Promise.all([
          fetch("/api/admin/products", {
            credentials: "same-origin",
          }),
          fetch("/api/admin/orders?status=pending", {
            credentials: "same-origin",
          }),
          fetch("/api/admin/orders?status=completed", {
            credentials: "same-origin",
          }),
        ]);

        if (!productsRes.ok || !pendingRes.ok || !completedRes.ok) {
          throw new Error(
            `API thống kê lỗi: products=${productsRes.status}, ` +
              `pending=${pendingRes.status}, ` +
              `completed=${completedRes.status}`,
          );
        }

        const products = await productsRes.json();
        const pending = await pendingRes.json();
        const completed = await completedRes.json();

        if (
          !Array.isArray(products) ||
          !Array.isArray(pending.orders) ||
          !Array.isArray(completed.orders)
        ) {
          throw new Error("Dữ liệu thống kê không đúng định dạng");
        }

        // Tổng đơn gồm cả đang chờ và đã hoàn thành
        const totalOrders = pending.orders.length + completed.orders.length;

        // Tổng giá trị đơn hoàn thành (chưa xác nhận đã thu tiền)
        const estimatedRevenue = completed.orders.reduce(
          (sum, order) => sum + Number(order.totalAmount || 0),
          0,
        );

        if (active) {
          setStats({
            products: products.length,
            orders: totalOrders,
            revenue: estimatedRevenue,
          });

          setStatsError("");
        }
      } catch (err) {
        if (active) {
          setStatsError(err.message);
        }
      } finally {
        if (active) {
          setStatsLoading(false);
        }
      }
    }

    // Tải ngay khi Admin đăng nhập
    fetchStats();

    // Tự động cập nhật mỗi 5 giây
    const interval = setInterval(fetchStats, 5000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [admin]);

  // Đăng xuất tài khoản
  async function handleLogout() {
    setError("");

    try {
      const response = await fetch("/api/admin/logout", {
        method: "POST",
        credentials: "same-origin",
      });

      if (!response.ok) {
        throw new Error("Không thể đăng xuất");
      }

      onLogout();
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading || !admin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F1E7] text-[#6B4F3A]">
        Đang xác thực tài khoản...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F1E7] text-[#6B4F3A] md:flex">
      {/* SIDEBAR */}
      <aside className="w-full border-b border-[#E5D5C4] bg-[#FFFCF8] p-6 md:min-h-screen md:w-64 md:border-b-0 md:border-r">
        <div className="mb-10 flex items-center gap-3">
          <div className="rounded-xl bg-[#6B4F3A] p-3 text-white">
            <Coffee size={25} />
          </div>

          <div>
            <h1 className="text-lg font-bold">TANCA ADMIN</h1>
            <p className="text-xs text-[#A08368]">Management System</p>
          </div>
        </div>

        <nav className="flex flex-col gap-2">
          {MENU_ITEMS.map((item) => {
            const Icon = item.icon;
            const selected = activePage === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActivePage(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium transition ${
                  selected
                    ? "bg-[#6B4F3A] text-white"
                    : "text-[#92745C] hover:bg-[#F2E7DA]"
                }`}
              >
                <Icon size={19} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="mt-10 border-t border-[#E5D5C4] pt-5">
          <div className="mb-5 flex items-center gap-2 text-sm">
            <ShieldCheck size={18} />
            <span>{admin.username}</span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-2 text-sm text-[#9B4D3D] hover:underline"
          >
            <LogOut size={18} />
            Đăng xuất
          </button>

          {error && (
            <p role="alert" className="mt-3 text-xs text-red-600">
              {error}
            </p>
          )}
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="min-w-0 flex-1 p-5 md:p-9">
        {/* Header */}
        <header className="mb-8">
          <p className="text-sm text-[#A08368]">
            TANCA COFFEE / Administration
          </p>

          <h2 className="mt-2 text-2xl font-bold md:text-3xl">
            {activePage === "overview" && "Tổng quan hệ thống"}
            {activePage === "products" && "Quản lý sản phẩm"}
            {activePage === "orders" && "Quản lý đơn hàng"}
          </h2>

          <p className="mt-2 text-sm text-[#92745C]">
            Xin chào, {admin.username}
          </p>
        </header>

        {/* TRANG TỔNG QUAN */}
        {activePage === "overview" && (
          <>
            {/* Thống kê: chưa có dữ liệu API */}

            {/* Thống kê dữ liệu thật */}
            <section className="grid gap-4 sm:grid-cols-3">
              {[
                {
                  name: "Sản phẩm",
                  value: stats.products,
                  icon: Coffee,
                  note: "Tổng sản phẩm trong hệ thống",
                },
                {
                  name: "Đơn hàng",
                  value: stats.orders,
                  icon: ClipboardList,
                  note: "Tổng đơn đã tiếp nhận",
                },
                {
                  name: "Giá trị đơn hoàn thành",
                  value: stats.revenue.toLocaleString("vi-VN") + " đ",
                  icon: Wallet,
                  note: "Tạm tính, chưa đối soát thanh toán",
                },
              ].map((item) => {
                const Icon = item.icon;

                return (
                  <div
                    key={item.name}
                    className="rounded-2xl border border-[#E9DCCF] bg-white p-6"
                  >
                    <Icon size={26} className="text-[#92745C]" />

                    <p className="mt-4 text-3xl font-bold text-[#6B4F3A]">
                      {statsLoading ? "..." : item.value}
                    </p>

                    <p className="mt-2 text-sm text-[#92745C]">{item.name}</p>

                    <p className="mt-1 text-xs text-[#B09A85]">{item.note}</p>
                  </div>
                );
              })}
            </section>

            {/* Hiển thị lỗi nếu API chưa hoạt động */}
            {statsError && (
              <p
                role="alert"
                className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700"
              >
                {statsError}
              </p>
            )}

            {/* Truy cập nhanh */}
            <section className="mt-8 grid gap-5 lg:grid-cols-2">
              <button
                type="button"
                onClick={() => setActivePage("products")}
                className="rounded-2xl border border-[#E9DCCF] bg-white p-7 text-left transition hover:-translate-y-1 hover:shadow-md"
              >
                <PackagePlus size={32} className="text-[#6B4F3A]" />

                <h3 className="mt-4 text-lg font-semibold">Quản lý sản phẩm</h3>

                <p className="mt-2 text-sm leading-6 text-[#92745C]">
                  Thêm, sửa và quản lý đồ uống, giá tiền, hình ảnh và danh mục.
                </p>

                <div className="mt-5 flex items-center gap-2 text-sm font-medium">
                  Mở quản lý sản phẩm
                  <ArrowRight size={17} />
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActivePage("orders")}
                className="rounded-2xl border border-[#E9DCCF] bg-white p-7 text-left transition hover:-translate-y-1 hover:shadow-md"
              >
                <ClipboardList size={32} className="text-[#6B4F3A]" />

                <h3 className="mt-4 text-lg font-semibold">Quản lý đơn hàng</h3>

                <p className="mt-2 text-sm leading-6 text-[#92745C]">
                  Kiểm tra đơn hàng, thanh toán và trạng thái pha chế.
                </p>

                <div className="mt-5 flex items-center gap-2 text-sm font-medium">
                  Mở quản lý đơn hàng
                  <ArrowRight size={17} />
                </div>
              </button>
            </section>
          </>
        )}

        {/* Trang quản lý sản phẩm thật */}
        {activePage === "products" && <ProductsPage />}

        {/* TRANG ĐƠN HÀNG - SẼ TRIỂN KHAI SAU */}
        {/* Trang quản lý đơn hàng thật */}
        {activePage === "orders" && <OrdersPage />}
      </main>
    </div>
  );
}
