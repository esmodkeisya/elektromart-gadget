"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Script from "next/script";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  ExternalLink,
  FlaskConical,
  HelpCircle,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Truck,
  XCircle,
  Tag,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useCart, type CheckoutDetail } from "@/lib/CartContext";
import { api, type OrderRecord } from "@/lib/api";
import { formatRupiah } from "@/lib/data";
import { useLanguage } from "@/lib/i18n";
import { refreshLiveProducts } from "@/hooks/useLiveProducts";
import ShippingBreakdownPanel from "@/components/checkout/ShippingBreakdown";

declare global {
  interface Window {
    snap?: {
      pay: (
        token: string,
        callbacks: {
          onSuccess: (result: Record<string, unknown>) => void;
          onPending: (result: Record<string, unknown>) => void;
          onError: (result: Record<string, unknown>) => void;
          onClose?: () => void;
        }
      ) => void;
    };
  }
}

type PaymentLeg = {
  role: "seller" | "admin";
  amount: number;
  status: string;
  token?: string | null;
  redirect_url?: string | null;
};

type PaymentInfo = {
  mode: "midtrans" | "simulation";
  split?: { total: number; sellerAmount: number; adminAmount: number };
  payments: PaymentLeg[];
  message?: string;
};

const PAYMENT_GROUPS = ["bank", "ewallet", "qris"] as const;
type PaymentGroup = (typeof PAYMENT_GROUPS)[number];

function isPaymentGroup(value: string | null | undefined): value is PaymentGroup {
  return Boolean(value) && PAYMENT_GROUPS.includes(value as PaymentGroup);
}

// Membangun kembali detail checkout dari data pesanan di server. Dipakai saat
// halaman dibuka lewat tautan `?order=<id>` (mis. redirect Midtrans) dan
// localStorage tidak lagi menyimpan detail checkout.
function detailFromOrder(order: OrderRecord): CheckoutDetail {
  const address = order.shipping_address || {};
  const items = (order.items || []).map((item) => ({
    id: item.product_id || item.id,
    name: item.product_name,
    price: Number(item.price || 0),
    image: item.product_image || "/products/iphone-15.svg",
    qty: Number(item.qty || 1),
    stock: Number(item.product_stock ?? item.qty ?? 1),
  }));
  const createdAt = new Date(order.created_at).getTime();
  const safeCreatedAt = Number.isNaN(createdAt) ? Date.now() : createdAt;

  return {
    orderId: order.order_number,
    orderDbId: order.id,
    items,
    subtotal: Number(order.subtotal || 0),
    shippingFee: Number(order.shipping_fee || 0),
    insuranceFee: Number(order.insurance_fee || 0),
    total: Number(order.total || 0),
    paymentMethod: order.payment_method || "-",
    paymentGroup: isPaymentGroup(order.payment_group) ? order.payment_group : "bank",
    courier: order.courier || "-",
    address: [address.address, address.city, address.province, address.postal].filter(Boolean).join(", "),
    city: address.city || "",
    shippingZone: order.shipping_zone,
    shippingRegion: order.shipping_region,
    packingType: order.packing_type || "none",
    packingFee: Number(order.packing_fee || 0),
    distanceKm: Number(order.distance_km || 0),
    insuranceSelected: order.insurance_selected !== false,
    shippingBreakdown: order.shipping_breakdown || null,
    createdAt: safeCreatedAt,
    expiresAt: safeCreatedAt + 24 * 60 * 60 * 1000,
    status: "MENUNGGU PEMBAYARAN",
  };
}

function isPaymentConfirmed(order: Pick<OrderRecord, "payment_status" | "status">) {
  const orderStatus = String(order.status || "").toLowerCase();
  return ["paid", "processing", "ready_to_ship", "shipped", "picked_up", "on_delivery", "delivered", "completed"].includes(orderStatus);
}

export default function PaymentPage() {
  const router = useRouter();
  const { checkoutDetail, clearCart, setCheckoutDetail } = useCart();
  const { t } = useLanguage();
  const [timeLeft, setTimeLeft] = useState(24 * 60 * 60 * 1000);
  const [orderParam, setOrderParam] = useState("");
  const [recoveredDetail, setRecoveredDetail] = useState<CheckoutDetail | null>(null);
  const [recoverLoading, setRecoverLoading] = useState(false);
  const [recoverError, setRecoverError] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    setOrderParam(params.get("order")?.trim() || "");
  }, []);

  const needsRecovery = Boolean(orderParam) && checkoutDetail?.orderDbId !== orderParam;

  useEffect(() => {
    if (!needsRecovery || !orderParam) {
      setRecoveredDetail(null);
      setRecoverError("");
      setRecoverLoading(false);
      return;
    }
    let alive = true;
    setRecoverLoading(true);
    setRecoverError("");
    api<{ order: OrderRecord }>(`/api/orders/${encodeURIComponent(orderParam)}/tracking`)
      .then((data) => {
        if (!alive) return;
        const recovered = detailFromOrder(data.order);
        setRecoveredDetail(recovered);
        // Simpan detail hasil recovery supaya halaman sukses menampilkan pesanan yang benar.
        setCheckoutDetail(recovered);
      })
      .catch((err) => {
        if (alive) setRecoverError(err instanceof Error ? err.message : t("track.loadFailed"));
      })
      .finally(() => {
        if (alive) setRecoverLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [needsRecovery, orderParam, t, setCheckoutDetail]);

  const detail = useMemo(
    () => (needsRecovery ? recoveredDetail : checkoutDetail) ?? null,
    [needsRecovery, recoveredDetail, checkoutDetail]
  );

  useEffect(() => {
    if (!detail) return;
    const start = detail.expiresAt - Date.now();
    setTimeLeft(Math.max(0, start));
    const timer = setInterval(() => {
      const left = detail.expiresAt - Date.now();
      setTimeLeft(Math.max(0, left));
      if (left <= 0) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [detail]);

  const [declared, setDeclared] = useState(false);
  const [paymentInfo, setPaymentInfo] = useState<PaymentInfo | null>(null);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const [paying, setPaying] = useState(false);
  const [payingRole, setPayingRole] = useState<"seller" | "admin" | null>(null);
  const snapPayInProgressRef = useRef(false);
  const [payMessage, setPayMessage] = useState("");
  const [paymentRefresh, setPaymentRefresh] = useState(0);
  const [confirmingPayment, setConfirmingPayment] = useState(false);
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);

  const activeOrderId = detail?.orderDbId || "";
  const activeOrderTotal = detail?.total || 0;

  useEffect(() => {
    if (!activeOrderId) {
      setPaymentInfo(null);
      return;
    }
    let alive = true;
    setPaymentLoading(true);
    setPaymentError("");
    setPaymentInfo(null);
    setPaymentConfirmed(false);
    setConfirmingPayment(false);
    const preparePayment = async () => {
      const { order } = await api<{ order: OrderRecord }>(
        `/api/orders/${encodeURIComponent(activeOrderId)}/tracking`
      );
      if (!alive) return;
      if (isPaymentConfirmed(order)) {
        setPaymentConfirmed(true);
        setPayMessage("Pembayaran sudah terkonfirmasi. Tekan \"Sudah membayar\" untuk melacak pesanan.");
        return;
      }
      try {
        const refreshed = await api<{ order: OrderRecord }>("/api/payments/refresh", {
          method: "POST",
          body: JSON.stringify({ order_id: activeOrderId }),
        });
        if (!alive) return;
        if (isPaymentConfirmed(refreshed.order)) {
          setPaymentConfirmed(true);
          setPayMessage("Pembayaran sudah terkonfirmasi. Tekan \"Sudah membayar\" untuk melacak pesanan.");
          return;
        }
      } catch {
        if (alive) {
          setPayMessage("Status pembayaran sedang diverifikasi. Jika sudah membayar, jangan membayar ulang.");
        }
      }
      const info = await api<PaymentInfo>("/api/payments/create", {
        method: "POST",
        body: JSON.stringify({ order_id: activeOrderId }),
      });
      if (alive) setPaymentInfo(info);
    };
    void preparePayment()
      .catch((err) => {
        if (alive) setPaymentError(err instanceof Error ? err.message : t("pay.midtransError"));
      })
      .finally(() => {
        if (alive) setPaymentLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [activeOrderId, activeOrderTotal, paymentRefresh, t]);

  const finishPayment = useCallback((orderId: string) => {
    clearCart();
    refreshLiveProducts();
    setDeclared(true);
    router.push(`/lacak/${encodeURIComponent(orderId)}`);
  }, [clearCart, router]);

  const handleSimulate = async () => {
    if (!activeOrderId) return;
    setPaying(true);
    setPaymentError("");
    try {
      await api(`/api/orders/${activeOrderId}/simulate-payment`, { method: "POST" });
      finishPayment(activeOrderId);
    } catch (err) {
      setPaymentError(err instanceof Error ? err.message : t("pay.midtransError"));
    } finally {
      setPaying(false);
    }
  };

  const handlePay = (role: "seller" | "admin") => {
    const leg = paymentInfo?.payments.find((payment) => payment.role === role);
    if (!activeOrderId || !leg?.token || snapPayInProgressRef.current) return;
    if (!window.snap) {
      setPaymentError("Midtrans Snap belum siap. Muat ulang halaman lalu coba kembali.");
      return;
    }

    setPaymentError("");
    setPayMessage("");
    snapPayInProgressRef.current = true;
    setPayingRole(role);
    try {
      window.snap.pay(leg.token, {
        onSuccess: () => {
          setPayingRole(null);
          setPayMessage(`Pembayaran akun ${role} terdeteksi. Menunggu konfirmasi resmi Midtrans...`);
          setConfirmingPayment(true);
          void refreshPaymentStatuses({ silent: true });
        },
        onPending: () => {
          setPayingRole(null);
          setPayMessage(`Pembayaran akun ${role} sedang menunggu konfirmasi Midtrans.`);
        },
        onError: () => {
          setPayingRole(null);
          setPaymentError(`Pembayaran akun ${role} gagal diproses Midtrans.`);
        },
        onClose: () => {
          snapPayInProgressRef.current = false;
          setPayingRole(null);
        },
      });
    } catch (error) {
      snapPayInProgressRef.current = false;
      setPayingRole(null);
      setPaymentError(error instanceof Error ? error.message : "Tidak dapat membuka Midtrans Snap.");
    }
  };

  const handleConfirmPaid = async () => {
    const confirmed = await refreshPaymentStatuses();
    if (confirmed && activeOrderId) finishPayment(activeOrderId);
  };

  const refreshPaymentStatuses = async ({ silent = false }: { silent?: boolean } = {}) => {
    if (!activeOrderId) return false;
    setPaymentLoading(true);
    if (!silent) setPaymentError("");
    try {
      const result = await api<{ order: OrderRecord }>("/api/payments/refresh", {
        method: "POST",
        body: JSON.stringify({ order_id: activeOrderId }),
      });
      if (isPaymentConfirmed(result.order)) {
        setPaymentConfirmed(true);
        setConfirmingPayment(false);
        setPaying(false);
        setPaymentError("");
        setPayMessage("Pembayaran sudah terkonfirmasi. Tekan \"Sudah membayar\" untuk melacak pesanan.");
        return true;
      }
      if (!silent) setPaymentRefresh((value) => value + 1);
    } catch (statusError) {
      try {
        const { order } = await api<{ order: OrderRecord }>(
          `/api/orders/${encodeURIComponent(activeOrderId)}/tracking`
        );
        if (isPaymentConfirmed(order)) {
          setPaymentConfirmed(true);
          setConfirmingPayment(false);
          setPaying(false);
          setPaymentError("");
          setPayMessage("Pembayaran sudah terkonfirmasi. Tekan \"Sudah membayar\" untuk melacak pesanan.");
          return true;
        }
      } catch (trackingError) {
        if (!silent) {
          setPaymentError(
            trackingError instanceof Error
              ? trackingError.message
              : statusError instanceof Error
                ? statusError.message
                : t("pay.midtransError")
          );
        }
        return false;
      }
      if (!silent) {
        setPaymentError(statusError instanceof Error ? statusError.message : t("pay.midtransError"));
      }
      return false;
    } finally {
      setPaymentLoading(false);
    }
    return false;
  };

  useEffect(() => {
    if (!confirmingPayment || !activeOrderId) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const checkStoredPayment = async () => {
      try {
        const { order } = await api<{ order: OrderRecord }>(
          `/api/orders/${encodeURIComponent(activeOrderId)}/tracking`
        );
        if (isPaymentConfirmed(order)) {
          setPaymentConfirmed(true);
          setConfirmingPayment(false);
          setPaying(false);
          setPaymentError("");
          setPayMessage("Pembayaran sudah terkonfirmasi. Tekan \"Sudah membayar\" untuk melacak pesanan.");
          return;
        }
        setPayMessage("Pembayaran masih menunggu konfirmasi server. Jangan membayar ulang.");
      } catch {
        if (active) {
          setPayMessage("Menunggu konfirmasi pembayaran dari server. Jangan membayar ulang.");
        }
      }
      if (active) timer = setTimeout(() => void checkStoredPayment(), 3000);
    };

    void checkStoredPayment();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [activeOrderId, confirmingPayment, finishPayment]);

  if (!detail) {
    return (
      <main className="flex min-h-screen flex-col">
        <Navbar />
        <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col items-center justify-center px-4 py-24 text-center sm:px-6 lg:px-8">
          {recoverLoading ? (
            <>
              <Loader2 className="h-10 w-10 animate-spin text-brand-blue" />
              <p className="mt-5 text-sm text-slate-500">{t("track.loading")}</p>
            </>
          ) : (
            <>
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-amber-50">
                <AlertTriangle className="h-10 w-10 text-amber-500" />
              </div>
              <h1 className="mt-5 text-2xl font-bold text-navy-900">
                {recoverError ? t("track.notFoundTitle") : t("pay.noOrder")}
              </h1>
              <p className="mt-2 max-w-md text-sm text-slate-500">
                {recoverError || t("pay.noOrderDesc")}
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                {recoverError ? (
                  <Link
                    href="/profil"
                    className="rounded-lg border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-navy-900 hover:bg-slate-50"
                  >
                    {t("track.backToOrders")}
                  </Link>
                ) : null}
                <Link
                  href="/kategori/semua"
                  className="rounded-lg bg-brand-blue px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  {t("shopNow")}
                </Link>
              </div>
            </>
          )}
        </div>
        <Footer />
      </main>
    );
  }

  const hours = Math.floor(timeLeft / (60 * 60 * 1000));
  const minutes = Math.floor((timeLeft % (60 * 60 * 1000)) / (60 * 1000));
  const seconds = Math.floor((timeLeft % (60 * 1000)) / 1000);
  const warning = timeLeft < 2 * 60 * 60 * 1000;
  const paymentMethodLabel = ["DANA", "OVO"].includes(detail.paymentMethod)
    ? `${detail.paymentMethod} via QRIS`
    : detail.paymentMethod;

  return (
    <main className="flex min-h-screen flex-col">
      <Script
        src="https://app.sandbox.midtrans.com/snap/snap.js"
        data-client-key={process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY || "Mid-client-gLw8mm4XBsOI_lCP"}
        strategy="afterInteractive"
      />
      <Navbar />

      <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-1 text-sm text-slate-500">
          <Link href="/beranda" className="hover:text-navy-900">
            {t("home")}
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span>{t("pay.payment")}</span>
        </nav>

        <div className="mt-4 grid gap-6 lg:grid-cols-2">
          {/* Panel utama */}
          <div className="space-y-5">
            {/* Status */}
            <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-card">
              <div className="flex items-start gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50">
                  <Clock className="h-5 w-5 text-amber-500" />
                </span>
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-navy-900">
                      {t("pay.waiting")}
                    </p>
                    <span className="rounded-full bg-[#E8F0FE] px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-[#2563EB]">
                      {paymentInfo?.mode === "simulation"
                        ? t("pay.simulationBadge")
                        : paymentInfo?.mode === "midtrans"
                          ? "Midtrans Sandbox"
                          : t("pay.midtransBadge")}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {t("pay.willCancel", { orderId: detail.orderId })}
                  </p>

                  {/* Timer */}
                  <div
                    className={`mt-3 inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-bold ${
                      warning ? "bg-red-50 text-red-600" : "bg-blue-50 text-brand-blue"
                    }`}
                  >
                    <Clock className="h-4 w-4" />
                    <span className="tabular-nums">
                      {String(hours).padStart(2, "0")}:{String(minutes).padStart(2, "0")}:
                      {String(seconds).padStart(2, "0")}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Metode pembayaran */}
            <div className="rounded-2xl border border-slate-100 bg-white shadow-card">
              <div className="flex items-center gap-2 border-b border-slate-100 bg-[#F4F6FA] px-5 py-3">
                <CreditCard className="h-4 w-4 text-brand-blue" />
                <h2 className="text-sm font-semibold text-navy-900">{t("pay.method")}</h2>
              </div>
              <div className="p-5">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-16 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5">
                    <CreditCard className="h-6 w-6 text-brand-blue" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-navy-900">
                      {paymentMethodLabel}
                    </p>
                    <p className="text-xs text-slate-400">Metode pilihan akan dibuka langsung di Midtrans</p>
                  </div>
                  <div className="ml-auto text-right">
                    <p className="text-xs text-slate-400">{t("pay.totalPaid")}</p>
                    <p className="text-lg font-bold text-brand-blue">
                      {formatRupiah(detail.total)}
                    </p>
                  </div>
                </div>

                {detail.items.length > 0 && (
                  <div className="mt-4 rounded-xl bg-slate-50 px-4 py-3">
                    <p className="text-xs font-medium text-slate-500">{t("pay.itemDetail")}</p>
                    {detail.items.map((item) => (
                      <p key={item.id} className="mt-1 text-xs text-navy-900">
                        {item.qty}× {item.name}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-brand-blue/30 bg-blue-50/50 p-5 shadow-card">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-brand-blue">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                Pembayaran aman dengan Midtrans Snap
              </p>
              <p className="mt-2 text-sm text-slate-600">
                Klik bayar untuk melanjutkan dengan {paymentMethodLabel}. DANA dan OVO dibayar melalui QRIS
                menggunakan aplikasi masing-masing.
              </p>
            </div>

            {/* Kontak bantuan */}
            <div className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-brand-blue">
                <HelpCircle className="h-5 w-5" />
              </span>
              <p className="text-xs text-slate-500">
                {t("pay.needHelp")}
              </p>
            </div>
          </div>

          {/* Sidebar kanan */}
          <div className="space-y-5">
            {/* Tombol bayar */}
            <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-card">
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-base font-bold text-navy-900">
                  {paymentInfo?.mode === "simulation" ? t("pay.simulationTitle") : t("pay.midtransTitle")}
                </h2>
                <span className="rounded-full bg-[#EEF2FF] px-2.5 py-1 text-[10px] font-bold text-[#4F46E5]">
                  {paymentInfo?.mode === "simulation" ? t("pay.simulationBadge") : t("pay.midtransBadge")}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {paymentInfo?.mode === "simulation" ? t("pay.simulationDesc") : t("pay.midtransDesc")}
              </p>

              {paymentLoading ? (
                <div className="mt-4 flex items-center justify-center gap-2 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin" /> {t("pay.preparingPayment")}
                </div>
              ) : null}

              {paymentError ? (
                <div className="mt-3 rounded-lg bg-[#FDECEC] px-3 py-2 text-xs font-medium text-[#E11D48]">
                  {paymentError}
                </div>
              ) : null}

              {payMessage ? (
                <div className={`mt-3 rounded-lg px-3 py-2 text-xs font-medium ${paymentConfirmed ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                  {payMessage}
                </div>
              ) : null}

              {paymentConfirmed ? (
                <button
                  type="button"
                  onClick={() => finishPayment(activeOrderId)}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-6 py-3.5 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Sudah membayar
                </button>
              ) : null}

              {!paymentConfirmed && paymentInfo?.mode === "simulation" ? (
                <button
                  type="button"
                  onClick={handleSimulate}
                  disabled={paying || paymentLoading}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-6 py-3.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {paying ? <Loader2 className="h-4 w-4 animate-spin" /> : <FlaskConical className="h-4 w-4" />}
                  {t("pay.simulateButton")}
                </button>
              ) : null}

              {!paymentConfirmed && paymentInfo?.mode === "midtrans" ? (
                <div className="mt-4 space-y-3">
                  {paymentInfo.payments.map((leg) => {
                    const settled = ["settlement", "capture", "settled"].includes(leg.status);
                    const isSeller = leg.role === "seller";
                    return (
                      <div key={leg.role} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-navy-900">
                              {isSeller ? "Pembayaran ke akun seller" : "Pembayaran ke akun admin"}
                            </p>
                            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                              {isSeller
                                ? "Harga produk setelah dipotong biaya admin."
                                : "Biaya admin, ongkir, asuransi, dan packing."}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-bold ${
                              settled
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-amber-100 text-amber-700"
                            }`}
                          >
                            {settled ? "Lunas" : "Belum lunas"}
                          </span>
                        </div>
                        <p className="mt-2 text-lg font-bold text-brand-blue">{formatRupiah(leg.amount)}</p>
                        {!settled && leg.redirect_url ? (
                          <a
                            href={leg.redirect_url}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <ExternalLink className="h-3.5 w-3.5" /> Bayar via Midtrans
                          </a>
                        ) : null}
                        {!settled && !leg.redirect_url && leg.token ? (
                          <button
                            type="button"
                            onClick={() => handlePay(leg.role)}
                            disabled={Boolean(payingRole) || paymentLoading || confirmingPayment}
                            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {payingRole === leg.role ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CreditCard className="h-3.5 w-3.5" />
                            )}
                            Bayar dengan Midtrans
                          </button>
                        ) : null}
                      </div>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => void handleConfirmPaid()}
                    disabled={paymentLoading || confirmingPayment}
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {confirmingPayment ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                    {confirmingPayment ? "Memverifikasi pembayaran..." : "Saya sudah bayar / cek status"}
                  </button>
                </div>
              ) : null}

              {detail.orderDbId && paymentConfirmed ? (
                <Link
                  href={`/lacak/${detail.orderDbId}`}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-6 py-3 text-sm font-semibold text-navy-900 hover:bg-slate-50"
                >
                  <Truck className="h-4 w-4" /> {t("pay.trackOrder")}
                </Link>
              ) : null}

              <button
                type="button"
                onClick={() => void refreshPaymentStatuses()}
                disabled={paymentLoading}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg px-6 py-2 text-xs font-semibold text-slate-500 hover:text-navy-900 disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" /> {t("pay.refreshPayment")}
              </button>

              <Link
                href="/bantuan"
                className="mt-1 flex w-full items-center justify-center gap-2 rounded-lg px-6 py-2 text-xs font-semibold text-slate-500 hover:text-navy-900"
              >
                {t("pay.needCs")}
              </Link>
            </div>

            {/* Instruksi pembayaran */}
            <div className="rounded-2xl border border-slate-100 bg-white shadow-card">
              <div className="border-b border-slate-100 bg-[#F4F6FA] px-5 py-3">
                <p className="text-sm font-semibold text-navy-900">
                  Cara pembayaran
                </p>
              </div>
              <div className="p-5 text-sm text-slate-600">
                Selesaikan dua pembayaran terpisah lewat Midtrans: akun seller menerima harga produk
                setelah biaya admin dipotong, akun admin menerima biaya admin dan ongkir. Pesanan diproses
                setelah kedua pembayaran terkonfirmasi.
              </div>
            </div>

            {/* Detail pesanan */}
            <div className="rounded-2xl border border-slate-100 bg-white shadow-card">
              <div className="border-b border-slate-100 bg-[#F4F6FA] px-5 py-3">
                <p className="text-sm font-semibold text-navy-900">{t("pay.orderDetail")}</p>
              </div>
              <div className="space-y-3 p-5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">{t("pay.orderNo")}</span>
                  <span className="font-semibold text-navy-900">{detail.orderId}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{t("pay.subtotal")}</span>
                  <span className="font-medium text-navy-900">
                    {formatRupiah(detail.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{t("pay.shipping")}</span>
                  <span className="font-medium text-navy-900">
                    {detail.shippingFee > 0 ? formatRupiah(detail.shippingFee) : "-"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{t("pay.shippingInsurance")}</span>
                  <span className="font-medium text-navy-900">
                    {detail.insuranceSelected === false ? "-" : formatRupiah(detail.insuranceFee)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{t("checkout.packing")}</span>
                  <span className="font-medium text-navy-900">
                    {(detail.packingFee || 0) > 0 ? formatRupiah(detail.packingFee || 0) : "-"}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-3">
                  <span className="font-semibold text-navy-900">{t("pay.totalPayment")}</span>
                  <span className="text-lg font-bold text-brand-blue">
                    {formatRupiah(detail.total)}
                  </span>
                </div>

                <ShippingBreakdownPanel breakdown={detail.shippingBreakdown} className="mt-3" />

                <div className="mt-2 space-y-2 border-t border-slate-100 pt-3 text-xs">
                  <div className="flex items-center gap-2 text-slate-500">
                    <Tag className="h-3.5 w-3.5" /> {detail.courier}
                  </div>
                  <p className="leading-relaxed text-slate-500">
                    {t("pay.shippedTo")} <span className="font-medium text-navy-900">{detail.address}</span>
                  </p>
                  <div className="flex items-start gap-2 text-slate-500">
                    <span className="mt-0.5 flex h-9 w-12 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white p-1">
                      <CreditCard className="h-5 w-5 text-brand-blue" />
                    </span>
                    <div>
                      <p className="font-medium text-navy-900">{paymentMethodLabel}</p>
                      <p className="text-xs text-slate-400">
                        Dibuka langsung melalui Midtrans Snap
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2.5 rounded-2xl border border-amber-100 bg-amber-50 p-4 text-xs text-amber-700">
              <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                {t("pay.cancelWarning")}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-10">
        <Footer />
      </div>
    </main>
  );
}