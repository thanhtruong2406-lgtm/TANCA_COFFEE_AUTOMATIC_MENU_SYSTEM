import { useMemo, useState } from "react";

const formatVND = (value) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
  }).format(Number.isFinite(value) ? value : 0);

// Hiển thị mã VietQR theo tổng tiền của giỏ hàng
function PaymentQR({ amount, fullAmount, isDeposit = false, orderCode }) {
  const [failedQrUrl, setFailedQrUrl] = useState("");

  // Thông tin tài khoản nhận tiền của quán
  const bankId = import.meta.env.VITE_TANCA_BANK_ID;
  const accountNo = import.meta.env.VITE_TANCA_BANK_ACCOUNT;
  const accountName = import.meta.env.VITE_TANCA_BANK_NAME;

  const [temporaryCode] = useState(
    () => `TANCA${Date.now().toString(36).toUpperCase()}`
  );

  // Nội dung CK ngắn gọn (tối đa 12 ký tự).
  // Lấy phần cuối của mã đơn để giữ phần thường biến đổi giữa các đơn.
  // LƯU Ý: Nếu backend đối chiếu giao dịch theo mã đầy đủ, cần đồng bộ
  // chính xác giá trị transferNote ở cả backend và phía ngân hàng.
  const transferNote = String(orderCode || temporaryCode)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(-12);

  const total = Number(amount);
  const fullTotal = Number(fullAmount ?? amount);
  const remainingAmount = Math.max(0, fullTotal - total);

  const isConfigured = Boolean(bankId && accountNo && accountName);
  const isValidAmount = Number.isSafeInteger(total) && total > 0;

  // Tạo URL QR chứa tài khoản, số tiền, nội dung CK
  const qrUrl = useMemo(() => {
    if (!isConfigured || !isValidAmount) return "";

    const params = new URLSearchParams({
      amount: String(total),
      addInfo: transferNote,
      accountName,
    });

    return (
      `https://img.vietqr.io/image/` +
      `${encodeURIComponent(bankId)}-` +
      `${encodeURIComponent(accountNo)}-qr_only.png?` +
      params.toString()
    );
  }, [
    bankId,
    accountNo,
    accountName,
    total,
    transferNote,
    isConfigured,
    isValidAmount,
  ]);

  const imageError = Boolean(qrUrl) && failedQrUrl === qrUrl;
  const formattedAmount = formatVND(total);

  if (!isValidAmount) {
    return (
      <p className="mt-3 text-center text-sm text-red-600">
        Tổng tiền đơn hàng không hợp lệ.
      </p>
    );
  }

  if (!isConfigured) {
    return (
      <div className="mt-3 rounded-2xl border border-[#E0CDB8] bg-[#FFF9F1] p-4 text-brown">
        {isDeposit && (
          <div className="mb-3 inline-flex rounded-full border border-[#E0CDB8] bg-[#F1E3D4] px-3 py-1 text-xs font-bold text-[#6B4F3A]">
            Cọc trước 50% đơn hàng
          </div>
        )}

        <p className="text-sm font-bold">
          Chưa cấu hình tài khoản ngân hàng trong .env.local
        </p>
        <p className="mt-1 text-xs leading-relaxed text-brown/75">
          Hãy điền <code>VITE_TANCA_BANK_ID</code>,{" "}
          <code>VITE_TANCA_BANK_ACCOUNT</code> và{" "}
          <code>VITE_TANCA_BANK_NAME</code> vào file <code>.env.local</code>{" "}
          để tự động tạo ảnh mã QR.
        </p>

        <div className="mt-3 space-y-1.5 rounded-xl bg-beige/60 p-3 text-xs">
          <div className="flex justify-between gap-2">
            <span>{isDeposit ? "Số tiền cọc QR (50%):" : "Số tiền cần chuyển:"}</span>
            <strong className="text-sm">{formattedAmount}</strong>
          </div>
          {isDeposit && (
            <div className="flex justify-between gap-2 text-brown/75">
              <span>Còn lại khi nhận hàng:</span>
              <strong>{formatVND(remainingAmount)}</strong>
            </div>
          )}
          <div className="flex min-w-0 justify-between gap-2">
            <span className="shrink-0">Nội dung chuyển khoản:</span>
            <strong className="min-w-0 text-right break-all">
              {transferNote}
            </strong>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-3 min-w-0 max-w-full rounded-2xl border border-[#E0CDB8] bg-[#FFF9F1] p-4 text-[#6B4F3A]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E0CDB8]/70 pb-2.5">
        <div>
          <h3 className="font-handwritten text-2xl font-bold leading-none">
            Quét mã thanh toán
          </h3>
          <p className="mt-1 text-[11px] text-[#9B816C]">
            Dùng ứng dụng ngân hàng quét mã VietQR
          </p>
        </div>

        {isDeposit && (
          <span className="rounded-full border border-[#E0CDB8] bg-[#F1E3D4] px-2.5 py-1 text-[11px] font-bold text-[#6B4F3A]">
            Cọc trước 50% đơn hàng
          </span>
        )}
      </div>

      {/* Ảnh QR được tạo theo đúng số tiền */}
      <div className="mt-3.5 flex min-w-0 flex-col items-center gap-4 sm:flex-row sm:items-center">
        <div className="w-44 shrink-0 sm:w-48">
          {!imageError ? (
            <img
              key={qrUrl}
              src={qrUrl}
              alt={`Mã QR chuyển khoản ${formattedAmount}`}
              draggable={false}
              onError={() => setFailedQrUrl(qrUrl)}
              className="aspect-square w-full rounded-xl border border-[#E0CDB8]/60 bg-white object-contain p-2.5 shadow-xs"
            />
          ) : (
            <div className="flex aspect-square items-center justify-center rounded-xl border border-red-200 bg-white p-3 text-center text-xs text-red-600">
              Không tải được mã QR. Hãy kiểm tra thông tin ngân hàng hoặc mạng.
            </div>
          )}
        </div>

        {/* Thông tin để khách đối chiếu */}
        <div className="w-full min-w-0 flex-1 space-y-2 text-xs sm:text-sm">
          <div className="flex justify-between gap-2">
            <span className="text-brown/70">Ngân hàng</span>
            <strong className="text-right">{bankId}</strong>
          </div>

          <div className="flex justify-between gap-2">
            <span className="text-brown/70">Chủ TK</span>
            <strong className="min-w-0 break-words text-right">{accountName}</strong>
          </div>

          <div className="flex justify-between gap-2">
            <span className="text-brown/70">Số TK</span>
            <strong className="text-right">{accountNo}</strong>
          </div>

          <div className="flex justify-between gap-2 border-t border-[#E0CDB8]/60 pt-2">
            <span className="text-brown/70">
              {isDeposit ? "Tiền cọc (50%)" : "Số tiền"}
            </span>
            <strong className="text-right text-brown">{formattedAmount}</strong>
          </div>

          {isDeposit && (
            <div className="flex justify-between gap-2 text-xs text-brown/75">
              <span>Còn lại khi nhận</span>
              <strong>{formatVND(remainingAmount)}</strong>
            </div>
          )}

          <div className="flex min-w-0 justify-between gap-2">
            <span className="shrink-0 text-brown/70">Nội dung CK</span>
            <strong
              className="min-w-0 flex-1 break-all text-right"
              style={{ overflowWrap: "anywhere" }}
            >
              {transferNote}
            </strong>
          </div>
        </div>
      </div>

      <div className="mt-3.5 rounded-xl bg-[#F1E3D4] p-2.5 text-center text-[11px] leading-relaxed">
        Sau khi chuyển khoản, vui lòng bấm xác nhận đặt hàng và chờ quán đối
        chiếu giao dịch.
      </div>
    </div>
  );
}

export default PaymentQR;
