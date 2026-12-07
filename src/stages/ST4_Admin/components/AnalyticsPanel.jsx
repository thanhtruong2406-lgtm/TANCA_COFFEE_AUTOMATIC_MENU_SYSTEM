import { useEffect, useState } from "react";
import {
  Bar, BarChart, CartesianGrid, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from "recharts";

const money = (n) => new Intl.NumberFormat("vi-VN").format(Number(n || 0)) + "đ";

export default function AnalyticsPanel() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await fetch("/api/admin/analytics", {
          credentials: "same-origin",
          cache: "no-store",
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        if (active) { setStats(data); setError(""); }
      } catch {
        if (active) setError("Chưa kết nối được dữ liệu thống kê.");
      }
    }
    void load();
    const id = window.setInterval(load, 20000);
    return () => { active = false; window.clearInterval(id); };
  }, []);

  if (!stats) {
    return <p className="rounded-xl bg-white p-4 text-sm text-[#6B4F3A]">
      {error || "Đang tải thống kê từ SQLite..."}
    </p>;
  }

  return (
    <div className="space-y-5">
      {error && <p role="alert" className="text-sm text-amber-700">{error}</p>}
      <div className="grid gap-4 sm:grid-cols-4">
        {[
          ["Sản phẩm", stats.products],
          ["Tổng đơn", stats.orders],
          ["Đơn đang xử lý", stats.pendingOrders],
          ["Tiền đã xác nhận thu", money(stats.paidRevenue)],
        ].map(([title, value]) => (
          <div key={title} className="rounded-2xl border border-[#E5D5C4] bg-white p-5">
            <p className="text-xs text-[#92745C]">{title}</p>
            <p className="mt-3 text-2xl font-bold text-[#6B4F3A]">{value}</p>
          </div>
        ))}
      </div>

      <section className="rounded-2xl border border-[#E5D5C4] bg-white p-5">
        <h3 className="mb-1 text-lg font-bold text-[#6B4F3A]">
          Đơn hàng trong 7 ngày
        </h3>
        <p className="mb-5 text-xs text-[#92745C]">
          Dữ liệu đơn hàng thực tế từ SQLite (theo giờ Việt Nam)
        </p>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stats.days}>
              <CartesianGrid strokeDasharray="3 3" stroke="#EADAC8" />
              <XAxis dataKey="day" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="orders" name="Đơn hàng" fill="#6B4F3A" radius={[6,6,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="rounded-2xl border border-[#E5D5C4] bg-white p-5">
        <h3 className="mb-3 text-lg font-bold text-[#6B4F3A]">
          Sản phẩm được đặt nhiều
        </h3>
        {stats.topProducts.length === 0 ? (
          <p className="text-sm text-[#92745C]">Chưa có đơn hàng.</p>
        ) : (
          <div className="space-y-2">
            {stats.topProducts.map((item) => (
              <div key={item.name} className="flex justify-between gap-3 border-b pb-2 text-sm">
                <span className="min-w-0 truncate">{item.name}</span>
                <strong>{item.quantity} phần</strong>
              </div>
            ))}
          </div>
        )}
        <p className="mt-3 text-xs text-[#92745C]">
          Doanh thu chỉ cộng đơn được xác nhận đã thanh toán,
          không tính mã QR mới hiển thị.
        </p>
      </section>
    </div>
  );
}
