"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2, MapPin, Package, PackageSearch, RefreshCw, Scale, Truck } from "lucide-react";
import { api, type CourierShipment } from "@/lib/api";
import { useLanguage } from "@/lib/i18n";

function formatRupiah(value: number, language: string) {
  return new Intl.NumberFormat(language === "id" ? "id-ID" : "en-US", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

export default function CourierAvailablePage() {
  const { t, language } = useLanguage();
  const router = useRouter();
  const [shipments, setShipments] = useState<CourierShipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [claimingId, setClaimingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api<{ shipments: CourierShipment[] }>("/api/courier/available");
      setShipments(data.shipments || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("courier.availableLoadError"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  async function claim(shipment: CourierShipment) {
    setClaimingId(shipment.id);
    setError("");
    try {
      await api(`/api/courier/shipments/${shipment.id}/claim`, { method: "POST" });
      router.push(`/courier/shipments/${shipment.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("courier.claimError"));
      await load();
    } finally {
      setClaimingId(null);
    }
  }

  return (
    <div className="px-4 pb-10 pt-5 sm:px-6 lg:px-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-seller-ink">{t("courier.available")}</h2>
          <p className="mt-1 text-sm text-seller-muted">{t("courier.availableHint")}</p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="flex items-center gap-2 rounded-xl border border-[#E4E8F1] bg-white px-4 py-2 text-sm font-semibold text-seller-ink hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> {t("courier.reload")}
        </button>
      </div>

      {error ? (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#F5C2C7] bg-[#FDECEC] px-4 py-3 text-sm text-[#B42318]">
          <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#E8ECF3] bg-white py-16 text-sm text-seller-muted">
          <Loader2 className="h-5 w-5 animate-spin" /> {t("courier.loadingTasks")}
        </div>
      ) : shipments.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-[#D8DEE9] bg-white py-16 text-center">
          <PackageSearch className="h-10 w-10 text-slate-300" />
          <p className="font-semibold text-seller-ink">{t("courier.noAvailable")}</p>
          <p className="max-w-sm text-sm text-seller-muted">
            {t("courier.noAvailableHint")}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {shipments.map((shipment) => (
            <div key={shipment.id} className="rounded-2xl border border-[#E8ECF3] bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-seller-muted">{t("courier.orderNo")}</p>
                  <p className="text-base font-bold text-seller-ink">{shipment.order_number || shipment.order_id}</p>
                </div>
                <span className="rounded-full bg-[#E8F0FE] px-3 py-1 text-[11px] font-bold text-[#2563EB]">
                {shipment.courier_service || t("courier.role")}
                </span>
              </div>

              <div className="mt-4 space-y-2 text-sm text-seller-ink">
                <p className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-seller-muted" />
                  <span>
                    <span className="font-semibold">{shipment.recipient_name || shipment.buyer_name || t("courier.recipient")}</span>
                    <span className="block text-xs text-seller-muted">
                      {[shipment.destination_address, shipment.destination_city, shipment.destination_province, shipment.destination_postal]
                        .filter(Boolean)
                        .join(", ") || t("courier.destinationMissing")}
                    </span>
                  </span>
                </p>
                <p className="flex items-center gap-2 text-xs text-seller-muted">
                  <Package className="h-3.5 w-3.5" />
                  {(shipment.items || []).map((item) => `${item.qty}x ${item.product_name}`).join(", ") || t("courier.package")}
                </p>
                <p className="flex items-center gap-2 text-xs text-seller-muted">
                  <Scale className="h-3.5 w-3.5" /> {t("courier.weight")}: {Number(shipment.weight_kg || 0).toLocaleString(language === "id" ? "id-ID" : "en-US")} kg
                  <span className="text-[#D0D5E0]">|</span>
                  {t("courier.shippingFee")} {formatRupiah(shipment.shipping_fee, language)}
                </p>
              </div>

              <button
                type="button"
                disabled={claimingId === shipment.id}
                onClick={() => void claim(shipment)}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-seller-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-seller-active disabled:opacity-60"
              >
                {claimingId === shipment.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Truck className="h-4 w-4" />}
                {claimingId === shipment.id ? t("courier.taking") : t("courier.claim")}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
