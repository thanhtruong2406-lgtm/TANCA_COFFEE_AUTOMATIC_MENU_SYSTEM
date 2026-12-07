import { useEffect, useState } from "react";

const format = (n) => new Intl.NumberFormat("vi-VN").format(Number(n || 0)) + "đ";

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(null);

  async function reload() {
    try {
      const response = await fetch("/api/admin/orders", {
        credentials: "same-origin", cache: "no-store",
      });
      if (!response.ok) throw new Error("Không đọc được danh sách đơn hàng");
      const rows = await response.json();
      setOrders(rows);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void reload();
    const id = setInterval(reload, 15000);
    return () => clearInterval(id);
  }, []);

  async function update(order, updates) {
    setBusy(order.id);
    try {
      const response = await fetch(`/api/admin/orders/${order.id}`, {
        method: "PATCH", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || "Không cập nhật được đơn");
      await reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between gap-2">
        <h3 className="text-xl font-bold">Đơn hàng khách đã đặt</h3>
        <button type="button" onClick={reload} className="rounded-xl border px-3 py-2 text-sm">
          Làm mới
        </button>
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {loading && <p>Đang tải đơn hàng...</p>}
      {!loading && orders.length === 0 && <p>Chưa có đơn hàng.</p>}
      {orders.map((order) => (
        <article key={order.id} className="rounded-2xl border border-[#E5D5C4] bg-white p-5">
          <div className="flex flex-wrap justify-between gap-2">
            <strong>{order.code}</strong>
            <strong>{format(order.total)}</strong>
          </div>
          <p className="mt-2 text-sm">Khách: {order.customer.name} — {order.customer.phone}</p>
          <p className="text-sm">Giao tới: {order.customer.address}</p>
          <p className="text-sm">Ngày: {new Date(order.createdAt).toLocaleString("vi-VN")}</p>
          <ul className="my-3 list-disc pl-5 text-sm">
            {order.items.map((item, index) => (
              <li key={`${item.productId}-${index}`}>
                {item.quantity} × {item.name} — {format(item.unitPrice)}
              </li>
            ))}
          </ul>
          <p className="text-sm">
            Thanh toán: {order.paymentMethod.toUpperCase()} —
            <strong> {order.paymentStatus === "paid" ? "Đã xác nhận thanh toán" : "Chờ xác nhận"}</strong>
          </p>
          <p className="text-sm">
            Trạng thái: {order.orderStatus === "completed" ? "Hoàn tất" :
              order.orderStatus === "cancelled" ? "Đã hủy" : "Đang xử lý"}
          </p>
          {order.requiredDeposit > 0 && (
            <p className="text-sm">Yêu cầu cọc: {format(order.requiredDeposit)}</p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            {order.paymentStatus === "pending" && (
              <button disabled={busy === order.id} type="button"
                onClick={() => {
                  if (window.confirm("Bạn đã thực sự kiểm tra giao dịch và nhận được tiền?")) {
                    void update(order, { paymentStatus: "paid" });
                  }
                }}
                className="rounded-lg bg-[#6B4F3A] px-3 py-2 text-xs font-bold text-white disabled:opacity-40">
                Xác nhận đã nhận tiền
              </button>
            )}
            {order.orderStatus === "new" && (
              <button disabled={busy === order.id} type="button"
                onClick={() => void update(order, { orderStatus: "completed" })}
                className="rounded-lg border border-[#6B4F3A] px-3 py-2 text-xs font-bold disabled:opacity-40">
                Hoàn tất đơn
              </button>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}
