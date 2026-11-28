
import { useEffect, useState } from "react";
import {
  ClipboardList,
  MapPin,
  Phone,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";

const money = (value) =>
  Number(value || 0).toLocaleString("vi-VN") + " đ";

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [status, setStatus] = useState("pending");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [completingId, setCompletingId] = useState(null);

  useEffect(() => {
    let active = true;

    async function loadOrders() {
      try {
        const response = await fetch(
          `/api/admin/orders?status=${status}`,
          { credentials: "same-origin" }
        );

        if (!response.ok) {
          throw new Error("Không thể tải đơn hàng.");
        }

        const data = await response.json();

        if (active) {
          setOrders(data.orders || []);
          setError("");
          setLoading(false);
        }
      } catch (err) {
        if (active) {
          setError(err.message);
          setLoading(false);
        }
      }
    }

    setLoading(true);
    loadOrders();

    // Tự cập nhật khi khách đặt đơn mới
    const timer = setInterval(loadOrders, 5000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [status]);

  async function completeOrder(order) {
    const confirmed = window.confirm(
      `Xác nhận hoàn thành đơn ${order.orderCode}?`
    );

    if (!confirmed) return;

    setCompletingId(order.id);

    try {
      const response = await fetch(
        `/api/admin/orders/${order.id}/complete`,
        {
          method: "PATCH",
          credentials: "same-origin",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Không thể hoàn thành đơn."
        );
      }

      setOrders((prev) =>
        prev.filter((item) => item.id !== order.id)
      );

      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setCompletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-xl font-bold text-[#6B4F3A]">
            Danh sách đơn hàng
          </h3>
          <p className="mt-1 text-sm text-[#92745C]">
            {orders.length} đơn hàng
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setStatus("pending")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold ${
              status === "pending"
                ? "bg-[#6B4F3A] text-white"
                : "border bg-white text-[#6B4F3A]"
            }`}
          >
            Đang chờ
          </button>

          <button
            type="button"
            onClick={() => setStatus("completed")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold ${
              status === "completed"
                ? "bg-[#6B4F3A] text-white"
                : "border bg-white text-[#6B4F3A]"
            }`}
          >
            Đã hoàn thành
          </button>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      {loading ? (
        <div className="flex items-center gap-2 text-[#92745C]">
          <RefreshCw size={16} className="animate-spin" />
          Đang tải đơn hàng...
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-[#E9DCCF] bg-white p-12 text-center">
          <ClipboardList
            size={40}
            className="mx-auto text-[#92745C]"
          />
          <p className="mt-4 text-[#6B4F3A]">
            {status === "pending"
              ? "Chưa có đơn hàng đang chờ."
              : "Chưa có đơn hàng đã hoàn thành."}
          </p>
        </div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-2">
          {orders.map((order) => (
            <article
              key={order.id}
              className="rounded-2xl border border-[#E9DCCF] bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap justify-between gap-3">
                <div>
                  <p className="font-bold text-[#6B4F3A]">
                    #{order.orderCode}
                  </p>
                  <p className="mt-1 text-xs text-[#92745C]">
                    {new Date(order.createdAt).toLocaleString("vi-VN")}
                  </p>
                </div>

                <span
                  className={`h-fit rounded-full px-3 py-1 text-xs font-bold ${
                    order.status === "pending"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-green-100 text-green-800"
                  }`}
                >
                  {order.status === "pending"
                    ? "Đang chờ"
                    : "Hoàn thành"}
                </span>
              </div>

              <div className="mt-4 space-y-2 text-sm text-[#6B4F3A]">
                <p>
                  <strong>Khách hàng:</strong>{" "}
                  {order.customerName}
                </p>

                <p className="flex items-center gap-2">
                  <Phone size={15} />
                  {order.phone}
                </p>

                <p className="flex items-start gap-2">
                  <MapPin size={15} className="mt-0.5 shrink-0" />
                  <span className="break-words">{order.address}</span>
                </p>

                {order.note && (
                  <p>
                    <strong>Ghi chú:</strong> {order.note}
                  </p>
                )}
              </div>

              <div className="my-4 border-t border-[#E9DCCF]" />

              <p className="mb-3 font-semibold text-[#6B4F3A]">
                Chi tiết đơn hàng
              </p>

              <div className="space-y-3">
                {order.items.map((item, index) => (
                  <div
                    key={index}
                    className="flex justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[#6B4F3A]">
                        {item.quantity} × {item.name}
                      </p>

                      {item.details && (
                        <p className="mt-1 text-xs text-[#92745C]">
                          {item.details}
                        </p>
                      )}
                    </div>

                    <span className="shrink-0 font-semibold text-[#6B4F3A]">
                      {money(item.lineTotal)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-5 border-t border-[#E9DCCF] pt-4">
                <p className="text-sm text-[#92745C]">
                  Thanh toán:{" "}
                  {order.paymentMethod === "qr"
                    ? "Chuyển khoản QR"
                    : "Khi nhận hàng (COD)"}
                </p>

                {order.depositAmount > 0 && (
                  <p className="mt-1 text-sm text-[#92745C]">
                    Yêu cầu đặt cọc:{" "}
                    {money(order.depositAmount)}
                  </p>
                )}

                <p className="mt-1 text-xs text-amber-700">
                  Thanh toán chưa được xác nhận tự động.
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <strong className="text-lg text-[#6B4F3A]">
                    Tổng: {money(order.totalAmount)}
                  </strong>

                  {order.status === "pending" && (
                    <button
                      type="button"
                      onClick={() => completeOrder(order)}
                      disabled={completingId !== null}
                      className="flex items-center gap-2 rounded-xl bg-[#6B4F3A] px-5 py-3 text-sm font-semibold text-white hover:bg-[#543D2C] disabled:opacity-50"
                    >
                      <CheckCircle2 size={17} />
                      {completingId === order.id
                        ? "Đang xử lý..."
                        : "Hoàn thành"}
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
