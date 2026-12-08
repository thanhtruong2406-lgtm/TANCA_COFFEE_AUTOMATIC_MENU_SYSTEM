import { useMemo, useState } from "react";

// Hiển thị mã VietQR theo tổng tiền của giỏ hàng
function PaymentQR({ amount, orderCode }) {
  const [imageError, setImageError] = useState(false);

  // Thông tin tài khoản nhận tiền của quán
  const bankId = import.meta.env.VITE_TANCA_BANK_ID;
  const accountNo = import.meta.env.VITE_TANCA_BANK_ACCOUNT;
  const accountName = import.meta.env.VITE_TANCA_BANK_NAME;

  // Mã tạm để thử nghiệm frontend.
  // Khi có backend, sử dụng mã đơn do server tạo.
  const [temporaryCode] = useState(
    () => `TANCA${Date.now().toString(36).toUpperCase()}`,
  );

  const transferNote = String(orderCode || temporaryCode)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 12);

  const total = Number(amount);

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
      `${encodeURIComponent(accountNo)}-compact2.png?` +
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

  const formattedAmount = new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
  }).format(Number.isFinite(total) ? total : 0);

  if (!isConfigured) {
    return (
      <div className="mt-4 rounded-2xl bg-white/70 p-4 text-center text-[#6B4F3A]">
        <p className="font-semibold">Chưa cấu hình tài khoản ngân hàng</p>
        <p className="mt-2 text-sm">
          Vui lòng thiết lập thông tin nhận chuyển khoản của TANCA COFFEE.
        </p>
      </div>
    );
  }

  if (!isValidAmount) {
    return (
      <p className="mt-3 text-center text-sm text-red-600">
        Tổng tiền đơn hàng không hợp lệ.
      </p>
    );
  }

  // Giữ phần thông tin nằm trong khung, kể cả mã đơn dài không có dấu cách.
  const valueStyle = {
    minWidth: 0,
    maxWidth: "100%",
    overflowWrap: "anywhere",
    wordBreak: "break-word",
    whiteSpace: "normal",
  };

  return (
    <div className="mt-4 min-w-0 max-w-full overflow-hidden rounded-2xl border border-[#E0CDB8] bg-[#FFF9F1] p-4 text-[#6B4F3A]">
      <h3 className="font-handwritten text-3xl font-bold">
        Quét mã thanh toán
      </h3>

      <p className="mt-1 text-xs text-[#9B816C]">
        Sử dụng ứng dụng ngân hàng để quét mã VietQR
      </p>

      {/* Hai cột trên desktop, tự xếp dọc trên điện thoại. */}
      <div className="mt-3 grid min-w-0 grid-cols-1 items-start gap-3 border-t border-[#E0CDB8] pt-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 justify-center">
          {!imageError ? (
            <img
              key={qrUrl}
              src={qrUrl}
              alt={`Mã QR chuyển khoản ${formattedAmount}`}
              draggable={false}
              onError={() => setImageError(true)}
              className="block h-auto w-full max-w-[240px] rounded-xl bg-white object-contain"
            />
          ) : (
            <p className="py-6 text-center text-sm text-red-600">
              Không tải được mã QR. Hãy kiểm tra thông tin ngân hàng hoặc kết
              nối Internet.
            </p>
          )}
        </div>

        {/* Bắt buộc min-w-0 ở cột này để nội dung CK không đẩy giãn grid. */}
        <div className="min-w-0 max-w-full space-y-2 text-sm">
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-x-2">
            <span className="min-w-0 text-[#9B816C]">Ngân hàng</span>
            <strong className="min-w-0 text-right" style={valueStyle}>
              {bankId}
            </strong>
          </div>

          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-x-2">
            <span className="min-w-0 text-[#9B816C]">Chủ TK</span>
            <strong className="min-w-0 text-right" style={valueStyle}>
              {accountName}
            </strong>
          </div>

          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-x-2">
            <span className="min-w-0 text-[#9B816C]">Số TK</span>
            <strong className="min-w-0 text-right" style={valueStyle}>
              {accountNo}
            </strong>
          </div>

          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-x-2">
            <span className="min-w-0 text-[#9B816C]">Số tiền</span>
            <strong className="min-w-0 text-right" style={valueStyle}>
              {formattedAmount}
            </strong>
          </div>

          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-x-2 border-t border-[#E0CDB8] pt-2">
            <span className="min-w-0 text-[#9B816C]">Nội dung CK</span>
            <strong
              className="block min-w-0 max-w-full text-right font-semibold leading-relaxed"
              style={valueStyle}
              title={transferNote}
            >
              {transferNote}
            </strong>
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-xl bg-[#F1E3D4] p-3 text-center text-xs">
        Sau khi chuyển khoản, vui lòng chờ quán xác nhận đã nhận tiền. Không tự
        động đánh dấu đơn đã thanh toán.
      </div>
    </div>
  );
}

export default PaymentQR;
