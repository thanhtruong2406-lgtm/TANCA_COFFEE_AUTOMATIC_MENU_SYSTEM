import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowLeft,
  CheckCircle2,
  MapPin,
  ShoppingBag,
  AlertCircle,
  Loader2,
  QrCode,
  Banknote,
  X,
} from "lucide-react";

import MenuBackground from "../../ST2_Menu/components/MenuBackground/MenuBackground.jsx";
import PaymentQR from "../components/CheckoutPaymentQR.jsx";

const formatPrice = (value) => `${value.toLocaleString("vi-VN")} đ`;

const FALLBACK_HCMC_WARDS = [
  "Phường Sài Gòn",
  "Phường Tân Định",
  "Phường Bến Thành",
  "Phường Cầu Ông Lãnh",
  "Phường Bàn Cờ",
  "Phường Xuân Hòa",
  "Phường Nhiêu Lộc",
  "Phường Chợ Quán",
  "Phường An Đông",
  "Phường Chợ Lớn",
  "Phường Phú Định",
  "Phường Gia Định",
  "Phường Bình Thạnh",
  "Phường Thảo Điền",
  "Phường Thủ Đức",
  "Phường Hiệp Bình",
];

// Lấy danh sách Phường/Xã TP.HCM từ API cấu hình trong .env.local
async function fetchHcmcMergedWards() {
  const apiUrl = import.meta.env.VITE_HCMC_WARDS_API_URL;
  if (!apiUrl) return FALLBACK_HCMC_WARDS;

  try {
    const response = await fetch(apiUrl);
    if (!response.ok) return FALLBACK_HCMC_WARDS;

    const data = await response.json();
    const districtWards = Array.isArray(data?.districts)
      ? data.districts.flatMap((d) => d?.wards || [])
      : [];
    const rawList = Array.isArray(data)
      ? data
      : data.wards ||
        (districtWards.length > 0 ? districtWards : null) ||
        data.items ||
        data.data ||
        [];

    const names = rawList
      .map((item) =>
        typeof item === "string" ? item : item.name || item.title,
      )
      .filter(Boolean);

    return names.length > 0 ? names : FALLBACK_HCMC_WARDS;
  } catch {
    return FALLBACK_HCMC_WARDS;
  }
}

function formatAddressFromCandidate(item) {
  if (!item) return "";
  const lineParts = [item.address_line1, item.address_line2].filter(Boolean);
  return (
    item.formatted ||
    (lineParts.length > 0 ? lineParts.join(", ") : "") ||
    item.formatted_address ||
    ""
  );
}

const normalizeAdminLabel = (text) =>
  text
    .toLowerCase()
    .replace(/^(thành phố|tp\.?|tỉnh)\s+/i, "")
    .trim();

function cleanVietnameseAddress(rawAddress) {
  if (!rawAddress || typeof rawAddress !== "string") return "";

  const parts = rawAddress
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  const filtered = parts.filter((part, index) => {
    if (index === 0) return true;
    if (/^(việt\s*nam|viet\s*nam|vn)$/i.test(part)) return false;
    if (/^[a-z]{0,3}\s*[-–]?\s*\d{4,6}$/i.test(part)) return false;
    return true;
  });

  const deduplicated = [];
  for (const part of filtered) {
    const prev = deduplicated[deduplicated.length - 1];
    if (prev) {
      const prevNorm = normalizeAdminLabel(prev);
      const currNorm = normalizeAdminLabel(part);
      if (
        currNorm &&
        (prevNorm === currNorm ||
          prevNorm.endsWith(` ${currNorm}`) ||
          prevNorm.endsWith(`-${currNorm}`))
      ) {
        continue;
      }
    }
    deduplicated.push(part);
  }

  return (deduplicated.length > 0 ? deduplicated : parts).join(", ");
}

function extractFormattedAddress(result) {
  const results = Array.isArray(result?.results) ? result.results : [];
  const nearStreetMatch = results.find(
    (entry) =>
      (entry?.street || entry?.housenumber) &&
      (entry?.distance === undefined || entry.distance <= 150),
  );
  const firstStreetMatch = results.find(
    (entry) => entry?.street || entry?.housenumber,
  );
  const bestJsonItem = nearStreetMatch || firstStreetMatch || results[0];

  const firstFeatureProps = result?.features?.[0]?.properties;

  const rawAddress =
    formatAddressFromCandidate(bestJsonItem) ||
    formatAddressFromCandidate(firstFeatureProps) ||
    result?.formatted_address ||
    result?.display_name ||
    result?.address?.label ||
    result?.address?.road ||
    result?.street ||
    "";

  return cleanVietnameseAddress(rawAddress);
}

// Thu thập nhiều mẫu watchPosition để chọn tọa độ có độ chính xác cao nhất
function acquireBestGpsPosition(cleanupRef) {
  return new Promise((resolve, reject) => {
    cleanupRef.current?.();

    let settled = false;
    let bestPosition = null;
    let refineTimer = null;
    let hardTimer = null;
    let watchId = null;

    const cleanup = () => {
      if (refineTimer) clearTimeout(refineTimer);
      if (hardTimer) clearTimeout(hardTimer);
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
      cleanupRef.current = null;
    };

    const finishResolve = (position) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(position);
    };

    const finishReject = (error) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    };

    cleanupRef.current = () => {
      if (settled) return;
      settled = true;
      cleanup();
    };

    watchId = navigator.geolocation.watchPosition(
      (position) => {
        if (settled) return;

        const nextAccuracy = position.coords?.accuracy ?? Infinity;
        const bestAccuracy = bestPosition?.coords?.accuracy ?? Infinity;
        if (!bestPosition || nextAccuracy < bestAccuracy) {
          bestPosition = position;
        }

        if (nextAccuracy <= 60) {
          finishResolve(bestPosition);
          return;
        }

        if (!refineTimer) {
          refineTimer = setTimeout(() => {
            if (bestPosition) finishResolve(bestPosition);
          }, 4000);
        }
      },
      (error) => {
        if (bestPosition && error?.code !== error.PERMISSION_DENIED) {
          finishResolve(bestPosition);
          return;
        }
        finishReject(error);
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 12000 },
    );

    hardTimer = setTimeout(() => {
      if (bestPosition) {
        finishResolve(bestPosition);
      } else {
        finishReject(new Error("GPS timeout"));
      }
    }, 12000);
  });
}

// Đổi tọa độ GPS sang địa chỉ chữ theo định dạng từng dịch vụ
async function reverseGeocodeFromGPS(latitude, longitude) {
  const reverseUrl = import.meta.env.VITE_REVERSE_GEOCODE_URL;
  const geoApiKey = import.meta.env.VITE_GEO_API_KEY;

  if (!reverseUrl) {
    return {
      configured: false,
      hasAddress: false,
      gpsAddress: `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
    };
  }

  const endpoint = new URL(reverseUrl, window.location.origin);
  const host = endpoint.hostname.toLowerCase();

  if (host.includes("goong.io")) {
    endpoint.searchParams.set("latlng", `${latitude},${longitude}`);
    if (geoApiKey) {
      endpoint.searchParams.set("api_key", geoApiKey);
    }
  } else if (host.includes("geoapify.com")) {
    endpoint.searchParams.set("lat", String(latitude));
    endpoint.searchParams.set("lon", String(longitude));
    endpoint.searchParams.set("lang", "vi");
    endpoint.searchParams.set("limit", "5");
    endpoint.searchParams.set("format", "json");
    if (geoApiKey) {
      endpoint.searchParams.set("apiKey", geoApiKey);
    }
  } else {
    endpoint.searchParams.set("lat", String(latitude));
    endpoint.searchParams.set("lon", String(longitude));
    endpoint.searchParams.set("accept-language", "vi");
    if (geoApiKey) {
      endpoint.searchParams.set("apiKey", geoApiKey);
      endpoint.searchParams.set("key", geoApiKey);
    }
  }

  const response = await fetch(endpoint.toString());
  if (!response.ok) {
    const apiError = new Error("Không thể tra cứu địa chỉ từ tọa độ GPS");
    apiError.status = response.status;
    throw apiError;
  }

  const result = await response.json();
  const resolvedText = extractFormattedAddress(result);

  return {
    configured: true,
    hasAddress: Boolean(resolvedText),
    gpsAddress:
      resolvedText || `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
  };
}

const PAYMENT_OPTIONS = [
  {
    id: "qr",
    label: "Chuyển khoản QR",
    description: "Quét mã VietQR thanh toán toàn bộ đơn hàng",
    Icon: QrCode,
  },
  {
    id: "cod",
    label: "Thanh toán khi nhận hàng",
    description: "Thanh toán trực tiếp khi nhận đồ uống",
    Icon: Banknote,
  },
];

function CheckoutInfoPage({
  items = [],
  total = 0,
  depositAgreed = false,
  onAgreeDeposit,
  onBackToMenu,
  onOpenBasket,
  onCompleteOrder,
}) {
  const [wards, setWards] = useState(FALLBACK_HCMC_WARDS);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [selectedWard, setSelectedWard] = useState("");
  const [streetAddress, setStreetAddress] = useState("");
  const [gpsLocation, setGpsLocation] = useState("");
  const [note, setNote] = useState("");

  const [isLocating, setIsLocating] = useState(false);
  const [gpsMessage, setGpsMessage] = useState("");
  const gpsCleanupRef = useRef(null);

  const [paymentMethod, setPaymentMethod] = useState("qr");

  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [completedOrder, setCompletedOrder] = useState(null);

  const [draftOrderCode] = useState(
    () =>
      `TANCA${Date.now().toString(36).toUpperCase()}` +
      Math.random().toString(36).slice(2, 10).padEnd(8, "0").toUpperCase(),
  );

  useEffect(() => {
    let active = true;
    fetchHcmcMergedWards().then((list) => {
      if (!active || list.length === 0) return;
      setWards(list);
      setSelectedWard((prev) => (prev && list.includes(prev) ? prev : ""));
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => () => gpsCleanupRef.current?.(), []);

  const totalCups = items.reduce((sum, item) => sum + item.quantity, 0);
  const requiresDeposit = totalCups > 10;
  const depositAmount = Math.round(total * 0.5);
  const remainingAmount = Math.max(0, total - depositAmount);

  const handleChangePaymentMethod = (methodId) => {
    setPaymentMethod(methodId);
    setFormError("");
  };

  const handleGetGpsLocation = async () => {
    if (!navigator.geolocation) {
      setGpsMessage("Trình duyệt không hỗ trợ định vị GPS.");
      return;
    }

    setIsLocating(true);
    setGpsMessage("");

    try {
      const position = await acquireBestGpsPosition(gpsCleanupRef);
      const { latitude, longitude } = position.coords;

      try {
        const resolved = await reverseGeocodeFromGPS(latitude, longitude);
        setGpsLocation(resolved.gpsAddress);

        if (!resolved.configured) {
          setGpsMessage(
            "Đã nhận tọa độ GPS (chưa gắn URL/Key API đổi ra tên đường trong .env.local).",
          );
        } else if (!resolved.hasAddress) {
          setGpsMessage("Đã lấy tọa độ GPS nhưng API không trả về tên đường.");
        }
      } catch (err) {
        setGpsLocation(`${latitude.toFixed(5)}, ${longitude.toFixed(5)}`);
        setGpsMessage(
          err?.status === 401 || err?.status === 403
            ? "API Key định vị trong .env.local chưa hợp lệ hoặc chưa kích hoạt."
            : "Đã lấy tọa độ GPS nhưng không gọi được API địa chỉ.",
        );
      }
    } catch {
      setGpsMessage(
        "Không lấy được vị trí GPS. Hãy cấp quyền vị trí hoặc nhập địa chỉ thủ công.",
      );
    } finally {
      setIsLocating(false);
    }
  };

  const handleSubmitOrder = async (event) => {
    event.preventDefault();
    if (items.length === 0 || isSubmitting) return;

    const trimmedName = fullName.trim();
    const trimmedPhone = phone.trim();
    const trimmedStreet = streetAddress.trim();
    const trimmedGps = gpsLocation.trim();

    if (!trimmedName) {
      setFormError("Vui lòng nhập họ và tên người nhận.");
      return;
    }
    const phoneDigits = trimmedPhone.replace(/\D/g, "");
    if (
      !/^[0-9+\s.-]+$/.test(trimmedPhone) ||
      phoneDigits.length < 9 ||
      phoneDigits.length > 12
    ) {
      setFormError("Vui lòng nhập số điện thoại hợp lệ.");
      return;
    }
    if (!trimmedStreet && !trimmedGps) {
      setFormError("Vui lòng nhập địa chỉ giao hàng hoặc lấy vị trí GPS.");
      return;
    }
    if (trimmedStreet && !selectedWard) {
      setFormError("Vui lòng chọn Phường / Xã cho địa chỉ vừa nhập.");
      return;
    }
    if (paymentMethod === "cod" && requiresDeposit && !depositAgreed) {
      setFormError("Đơn đặt số lượng lớn cần bấm Đồng ý thanh toán trước 50%.");
      return;
    }

    setFormError("");
    setIsSubmitting(true);

    const manualAddress = trimmedStreet
      ? `${trimmedStreet}, ${selectedWard}, TP. Hồ Chí Minh`
      : selectedWard
        ? `${selectedWard}, TP. Hồ Chí Minh`
        : "";
    const fullAddress =
      manualAddress || (trimmedGps ? `GPS: ${trimmedGps}` : "");
    const isDepositOrder = paymentMethod === "cod" && requiresDeposit;
    const savedDepositAmount = isDepositOrder ? depositAmount : 0;
    const savedRemainingAmount =
      paymentMethod === "qr" ? 0 : isDepositOrder ? remainingAmount : total;

    const paymentLabel =
      paymentMethod === "qr"
        ? "Chuyển khoản QR (100%)"
        : isDepositOrder
          ? "Thanh toán khi nhận hàng (Đã cọc trước 50%)"
          : "Thanh toán khi nhận hàng";

    let finalCode = draftOrderCode;

    try {
      const response = await fetch("/api/customer/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          orderCode: draftOrderCode,
          customer: {
            name: trimmedName,
            phone: trimmedPhone,
            address: trimmedGps
              ? `${fullAddress}${manualAddress ? ` (GPS: ${trimmedGps})` : ""}`
              : fullAddress,
            serving: "takeaway",
            note: note.trim(),
          },
          items,
          total,
          depositAmount: savedDepositAmount,
          paymentMethod,
        }),
        signal: AbortSignal.timeout(15000),
      });

      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.success) {
        throw new Error(result?.message || "Không thể lưu đơn hàng.");
      }

      finalCode = result.orderCode;
    } catch (error) {
      setFormError(error.message || "Không thể đặt hàng. Vui lòng thử lại.");
      setIsSubmitting(false);
      return;
    }

    const savedOrder = onCompleteOrder?.({
      code: finalCode,
      customer: {
        name: trimmedName,
        phone: trimmedPhone,
        address: manualAddress,
        gpsLocation: trimmedGps,
      },
      note: note.trim(),
      paymentMethod,
      paymentLabel,
      isDeposit: isDepositOrder,
      depositAmount: savedDepositAmount,
      remainingAmount: savedRemainingAmount,
    });

    setCompletedOrder(
      savedOrder || {
        code: finalCode,
        customer: {
          name: trimmedName,
          phone: trimmedPhone,
          address: manualAddress,
          gpsLocation: trimmedGps,
        },
        note: note.trim(),
        paymentLabel,
        isDeposit: isDepositOrder,
        depositAmount: savedDepositAmount,
        remainingAmount: savedRemainingAmount,
        total,
      },
    );
    setIsSubmitting(false);
  };

  if (completedOrder) {
    return (
      <section className="relative isolate flex min-h-[100svh] w-full items-center justify-center px-4 pb-16 pt-28 sm:px-8 sm:pt-32">
        <MenuBackground />

        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className="relative z-10 w-full max-w-lg rounded-3xl border border-[#D4B99C] bg-[#FFF9F1] p-7 text-center text-[#6B4F3A] shadow-2xl sm:p-9"
        >
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#6B4F3A] text-[#F5EBDD] shadow-md">
            <CheckCircle2 size={34} />
          </div>

          <h1 className="mt-4 font-handwritten text-4xl font-bold text-[#6B4F3A] sm:text-5xl">
            Đặt hàng thành công!
          </h1>
          <p className="mt-2 text-sm text-[#6B4F3A]/75">
            Cảm ơn bạn đã lựa chọn TANCA COFFEE. Đơn hàng đã được tiếp nhận.
          </p>

          <div className="my-6 rounded-2xl border border-[#E0CDB8] bg-[#F5EBDD]/75 p-5 text-left shadow-xs">
            <div className="flex items-center justify-between border-b border-[#6B4F3A]/15 pb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-[#6B4F3A]/70">
                Mã đơn hàng
              </span>
              <span className="rounded-full bg-[#6B4F3A] px-3.5 py-1 text-sm font-extrabold tracking-wide text-[#F5EBDD]">
                {completedOrder.code}
              </span>
            </div>

            <div className="mt-3.5 space-y-2 text-xs sm:text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-[#6B4F3A]/70">Người nhận:</span>
                <strong className="text-right">
                  {completedOrder.customer?.name} —{" "}
                  {completedOrder.customer?.phone}
                </strong>
              </div>
              {completedOrder.customer?.address && (
                <div className="flex justify-between gap-3">
                  <span className="shrink-0 text-[#6B4F3A]/70">Địa chỉ:</span>
                  <strong className="text-right">
                    {completedOrder.customer.address}
                  </strong>
                </div>
              )}
              {completedOrder.customer?.gpsLocation && (
                <div className="flex justify-between gap-3">
                  <span className="shrink-0 text-[#6B4F3A]/70">
                    Định vị GPS:
                  </span>
                  <strong className="text-right">
                    {completedOrder.customer.gpsLocation}
                  </strong>
                </div>
              )}
              {completedOrder.note && (
                <div className="flex justify-between gap-3">
                  <span className="shrink-0 text-[#6B4F3A]/70">Ghi chú:</span>
                  <strong className="text-right">{completedOrder.note}</strong>
                </div>
              )}
              <div className="flex justify-between gap-3">
                <span className="text-[#6B4F3A]/70">Thanh toán:</span>
                <strong className="text-right">
                  {completedOrder.paymentLabel}
                </strong>
              </div>

              {completedOrder.isDeposit && (
                <div className="flex justify-between gap-3 text-[#6B4F3A]">
                  <span>Cần chuyển trước (50%):</span>
                  <strong>{formatPrice(completedOrder.depositAmount)}</strong>
                </div>
              )}

              <div className="flex justify-between gap-3 border-t border-[#6B4F3A]/15 pt-2.5 text-base font-extrabold">
                <span>Tổng giá trị đơn:</span>
                <span>{formatPrice(completedOrder.total)}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onBackToMenu}
            className="w-full cursor-pointer rounded-full bg-[#6B4F3A] py-3.5 text-sm font-bold text-[#F5EBDD] shadow-md transition-colors hover:bg-[#543D2C] sm:text-base"
          >
            Quay về Menu
          </button>
        </motion.div>
      </section>
    );
  }

  if (items.length === 0) {
    return (
      <section className="relative isolate flex min-h-[100svh] w-full items-center justify-center px-4 pb-16 pt-28">
        <MenuBackground />
        <div className="relative z-10 w-full max-w-md rounded-3xl border border-[#D4B99C] bg-[#FFF9F1] p-8 text-center text-[#6B4F3A] shadow-xl">
          <ShoppingBag size={40} className="mx-auto text-[#6B4F3A]/60" />
          <h2 className="mt-3 font-handwritten text-3xl font-bold">
            Giỏ hàng đang trống
          </h2>
          <p className="mt-1 text-sm text-[#6B4F3A]/70">
            Hãy chọn món yêu thích trước khi tiến hành thanh toán nhé.
          </p>
          <button
            type="button"
            onClick={onBackToMenu}
            className="mt-6 w-full cursor-pointer rounded-full bg-[#6B4F3A] py-3 font-bold text-[#F5EBDD] transition-colors hover:bg-[#543D2C]"
          >
            Quay lại chọn món
          </button>
        </div>
      </section>
    );
  }

  const isSubmitBlocked =
    isSubmitting ||
    (paymentMethod === "cod" && requiresDeposit && !depositAgreed);

  return (
    <section className="relative isolate min-h-[100svh] w-full px-4 pb-14 pt-28 sm:px-8 sm:pt-28">
      <MenuBackground />

      <div className="relative z-10 mx-auto max-w-6xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 md:grid md:grid-cols-[1fr_auto_1fr] md:items-center">
          <button
            type="button"
            onClick={onBackToMenu}
            className="order-1 inline-flex cursor-pointer items-center gap-2 rounded-full border border-brown/20 bg-[#FFF9F1]/90 px-4 py-2 text-sm font-semibold text-brown shadow-xs transition-colors hover:bg-white md:justify-self-start"
          >
            <ArrowLeft size={16} />
            <span>Quay lại Menu</span>
          </button>

          <h1 className="order-3 w-full text-center font-handwritten text-4xl font-bold text-brown sm:text-5xl md:order-2 md:w-auto">
            Thông tin &amp; Thanh toán
          </h1>

          <button
            type="button"
            onClick={onOpenBasket}
            className="order-2 inline-flex cursor-pointer items-center gap-2 rounded-full border border-brown/20 bg-[#FFF9F1]/90 px-4 py-2 text-sm font-semibold text-brown shadow-xs transition-colors hover:bg-white md:order-3 md:justify-self-end"
          >
            <ShoppingBag size={16} />
            <span>Chỉnh sửa giỏ hàng ({totalCups})</span>
          </button>
        </div>

        <form
          onSubmit={handleSubmitOrder}
          className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12"
        >
          <div className="space-y-6 lg:col-span-7">
            <div className="rounded-3xl border border-[#D4B99C]/70 bg-[#FFF9F1]/95 p-5 text-brown shadow-lg sm:p-6">
              <div className="flex items-center justify-between border-b border-brown/15 pb-3">
                <h2 className="text-lg font-bold">
                  Đơn hàng của bạn ({totalCups} sản phẩm)
                </h2>
                <span className="text-base font-extrabold">
                  {formatPrice(total)}
                </span>
              </div>

              <ul className="mt-3 max-h-60 space-y-2.5 overflow-y-auto pr-1">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center gap-3 rounded-2xl bg-[#F5EBDD]/60 p-2.5"
                  >
                    {item.image && (
                      <img
                        src={item.image}
                        alt={item.name}
                        draggable={false}
                        className="h-12 w-12 shrink-0 rounded-xl object-cover"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold">
                        {item.name}{" "}
                        <span className="font-semibold text-brown/75">
                          x{item.quantity}
                        </span>
                      </p>
                      {item.details && (
                        <p className="mt-0.5 truncate text-xs text-brown/65">
                          {item.details}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 text-sm font-bold">
                      {formatPrice(item.price * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-3xl border border-[#D4B99C]/70 bg-[#FFF9F1]/95 p-5 text-brown shadow-lg sm:p-6">
              <h2 className="border-b border-brown/15 pb-3 text-lg font-bold">
                Thông tin khách hàng
              </h2>

              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="checkoutFullName"
                      className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-brown/75"
                    >
                      Họ và tên *
                    </label>
                    <input
                      id="checkoutFullName"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Nguyễn Văn A"
                      className="w-full rounded-xl border border-brown/20 bg-white px-3.5 py-2.5 text-sm text-brown outline-none focus:border-brown"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="checkoutPhone"
                      className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-brown/75"
                    >
                      Số điện thoại *
                    </label>
                    <input
                      id="checkoutPhone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="09xx xxx xxx"
                      className="w-full rounded-xl border border-brown/20 bg-white px-3.5 py-2.5 text-sm text-brown outline-none focus:border-brown"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="checkoutWard"
                    className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-brown/75"
                  >
                    Địa chỉ giao hàng (TP. Hồ Chí Minh) *
                  </label>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
                    <select
                      id="checkoutWard"
                      value={selectedWard}
                      onChange={(e) => setSelectedWard(e.target.value)}
                      className="rounded-xl border border-brown/20 bg-white px-3 py-2.5 text-sm text-brown outline-none focus:border-brown sm:col-span-2"
                    >
                      <option value="">-- Chọn Phường / Xã --</option>
                      {wards.map((ward) => (
                        <option key={ward} value={ward}>
                          {ward}
                        </option>
                      ))}
                    </select>

                    <input
                      type="text"
                      value={streetAddress}
                      onChange={(e) => setStreetAddress(e.target.value)}
                      placeholder="Nhập số nhà, tên đường, tòa nhà..."
                      aria-label="Địa chỉ chi tiết"
                      className="rounded-xl border border-brown/20 bg-white px-3.5 py-2.5 text-sm text-brown outline-none focus:border-brown sm:col-span-3"
                    />
                  </div>
                </div>

                {/* Ô riêng nhận địa chỉ tự động từ định vị GPS */}
                <div>
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="checkoutGps"
                      className="text-xs font-bold uppercase tracking-wide text-brown/75"
                    >
                      Vị trí định vị GPS
                    </label>

                    <button
                      type="button"
                      onClick={handleGetGpsLocation}
                      disabled={isLocating}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-brown/25 bg-[#F5EBDD] px-3 py-1 text-xs font-semibold text-brown transition-colors hover:bg-[#EAD9C3] disabled:opacity-60"
                    >
                      {isLocating ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <MapPin size={13} />
                      )}
                      <span>
                        {isLocating
                          ? "Đang định vị..."
                          : "Định vị GPS hiện tại"}
                      </span>
                    </button>
                  </div>

                  <div className="relative">
                    <input
                      id="checkoutGps"
                      type="text"
                      value={gpsLocation}
                      onChange={(e) => {
                        const next = e.target.value;
                        setGpsLocation(next);
                        if (!next) {
                          setGpsMessage("");
                        }
                      }}
                      placeholder="Nhấn nút Định vị GPS để nhận vị trí tại đây..."
                      className="w-full rounded-xl border border-brown/20 bg-[#F5EBDD]/45 px-3.5 py-2.5 pr-9 text-sm text-brown outline-none focus:border-brown focus:bg-white"
                    />
                    {gpsLocation && (
                      <button
                        type="button"
                        onClick={() => {
                          setGpsLocation("");
                          setGpsMessage("");
                        }}
                        aria-label="Xóa vị trí GPS"
                        title="Xóa vị trí GPS"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-1 text-brown/50 hover:bg-brown/10 hover:text-brown"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>

                  {gpsMessage && (
                    <p className="mt-1.5 text-xs text-brown/75">{gpsMessage}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="checkoutNote"
                    className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-brown/75"
                  >
                    Ghi chú thêm (nếu có)
                  </label>
                  <input
                    id="checkoutNote"
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Ghi chú cho tài xế hoặc quầy pha chế..."
                    className="w-full rounded-xl border border-brown/20 bg-white px-3.5 py-2.5 text-sm text-brown outline-none focus:border-brown"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-[#D4B99C]/70 bg-[#FFF9F1]/95 p-5 text-brown shadow-lg sm:p-6 lg:sticky lg:top-6 lg:col-span-5">
            <h2 className="border-b border-brown/15 pb-3 text-lg font-bold">
              Phương thức thanh toán
            </h2>

            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {PAYMENT_OPTIONS.map(({ id, label, Icon }) => {
                const active = paymentMethod === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleChangePaymentMethod(id)}
                    className={`flex cursor-pointer items-center justify-center gap-2 rounded-2xl border px-3.5 py-3 text-xs font-bold transition-colors duration-200 sm:text-sm ${
                      active
                        ? "border-brown bg-brown text-beige shadow-sm hover:border-[#4A3525] hover:bg-[#543D2C]"
                        : "border-brown/20 bg-white text-brown hover:border-brown/55 hover:bg-[#E5D2BC]"
                    }`}
                  >
                    <Icon size={17} className="shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {paymentMethod === "qr" && (
              <PaymentQR
                amount={total}
                fullAmount={total}
                isDeposit={false}
                orderCode={draftOrderCode}
              />
            )}

            {paymentMethod === "cod" && !requiresDeposit && (
              <div className="mt-4 rounded-2xl border border-[#E0CDB8] bg-[#F5EBDD]/60 p-4 text-sm">
                <p className="font-bold">Thanh toán trực tiếp khi nhận hàng</p>
                <p className="mt-1 text-xs leading-relaxed text-brown/75">
                  Bạn thanh toán tiền mặt{" "}
                  <strong className="text-brown">{formatPrice(total)}</strong>{" "}
                  cho nhân viên giao hàng khi nhận đủ đơn.
                </p>
              </div>
            )}

            {/* Đơn trên 10 sản phẩm thanh toán khi nhận hàng cần cọc trước 50% */}
            {paymentMethod === "cod" && requiresDeposit && (
              <div className="mt-4">
                <div className="rounded-2xl border border-[#E0CDB8] bg-[#F5EBDD]/70 p-4">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle
                      size={18}
                      className="mt-0.5 shrink-0 text-[#6B4F3A]"
                    />
                    <div className="text-xs leading-relaxed text-brown sm:text-sm">
                      <p className="font-bold text-[#6B4F3A]">
                        Yêu cầu thanh toán trước 50%
                      </p>
                      <p className="mt-1 text-brown/80">
                        Do đơn đặt số lượng lớn, anh/chị vui lòng cọc trước cho
                        shop <strong>50%</strong> nhé. Shop cảm ơn ạ.
                      </p>
                    </div>
                  </div>

                  {!depositAgreed ? (
                    <button
                      type="button"
                      onClick={() => {
                        onAgreeDeposit?.();
                        setFormError("");
                      }}
                      className="mt-3.5 w-full cursor-pointer rounded-full bg-[#6B4F3A] py-2.5 text-xs font-bold text-[#F5EBDD] shadow-sm transition-colors hover:bg-[#543D2C] sm:text-sm"
                    >
                      Đồng ý thanh toán trước 50%
                    </button>
                  ) : (
                    <div className="mt-3 flex items-center justify-between rounded-xl border border-[#E0CDB8] bg-[#FFF9F1] px-3 py-2 text-xs font-semibold text-[#6B4F3A]">
                      <span>✓ Đã đồng ý cọc trước 50%</span>
                      <span>{formatPrice(depositAmount)}</span>
                    </div>
                  )}
                </div>

                {depositAgreed && (
                  <PaymentQR
                    amount={depositAmount}
                    fullAmount={total}
                    isDeposit={true}
                    orderCode={draftOrderCode}
                  />
                )}
              </div>
            )}

            {formError && (
              <p className="mt-3 rounded-xl bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-600">
                {formError}
              </p>
            )}

            <div className="mt-5 border-t border-brown/15 pt-4">
              <div className="mb-3 flex items-center justify-between text-sm font-semibold">
                <span>Tổng thanh toán:</span>
                <span className="text-xl font-extrabold text-brown">
                  {formatPrice(total)}
                </span>
              </div>

              <button
                type="submit"
                disabled={isSubmitBlocked}
                className="w-full cursor-pointer rounded-full bg-brown py-3.5 text-sm font-bold text-beige shadow-md transition-colors hover:bg-[#543D2C] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-brown sm:text-base"
              >
                {isSubmitting
                  ? "Đang xử lý đơn hàng..."
                  : paymentMethod === "cod" && requiresDeposit
                    ? "Xác nhận đã cọc & Đặt hàng"
                    : `Xác nhận đặt hàng • ${formatPrice(total)}`}
              </button>
            </div>
          </div>
        </form>
      </div>
    </section>
  );
}

export default CheckoutInfoPage;
