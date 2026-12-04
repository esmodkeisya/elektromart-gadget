"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, ClipboardList, Loader2, MapPin, RefreshCw } from "lucide-react";
import { api, type CourierShipment } from "@/lib/api";
import { useLanguage } from "@/lib/i18n";

const TABS = [
  { id: "active", label: "courier.activeTab", statuses: ["picked_up", "on_delivery"] },
  { id: "delivered", label: "courier.deliveredTab", statuses: ["delivered"] },
  { id: "failed", label: "courier.failedTab", statuses: ["delivery_failed"] },
  { id: "all", label: "courier.allTab", statuses: [] as string[] },
];

export default function CourierShipmentsPage() {
  const { t } = useLanguage();
  const [shipments, setShipments] = useState<CourierShipment[]>([]);
  const [tab, setTab] = useState("active");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api<{ shipments: CourierShipment[] }>("/api/courier/shipments");
      setShipments(data.shipments || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("courier.shipmentsLoadError"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const statuses = TABS.find((item) => item.id === tab)?.statuses || [];
    if (!statuses.length) return shipments;
    return shipments.filter((shipment) => statuses.includes(shipment.status));
  }, [shipments, tab]);

  return (
    <div className="px-4 pb-10 pt-5 sm:px-6 lg:px-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-seller-ink">{t("courier.shipments")}</h2>
          <p className="mt-1 text-sm text-seller-muted">{t("courier.myShipmentsHint")}</p>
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

      <div className="mb-4 flex gap-1 overflow-x-auto rounded-xl border border-[#E8ECF3] bg-white p-1">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold ${
              tab === item.id ? "bg-seller-navy text-white" : "text-seller-muted hover:bg-slate-50"
            }`}
          >
            {t(item.label)}
          </button>
        ))}
      </div>

      {error ? (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#F5C2C7] bg-[#FDECEC] px-4 py-3 text-sm text-[#B42318]">
          <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#E8ECF3] bg-white py-16 text-sm text-seller-muted">
          <Loader2 className="h-5 w-5 animate-spin" /> {t("courier.loadingShipments")}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-[#D8DEE9] bg-white py-16 text-center">
          <ClipboardList className="h-10 w-10 text-slate-300" />
          <p className="font-semibold text-seller-ink">{t("courier.noShipments")}</p>
          <Link href="/courier/available" className="text-sm font-semibold text-brand-blue hover:underline">
            {t("courier.findTasks")}
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((shipment) => (
            <Link
              key={shipment.id}
              href={`/courier/shipments/${shipment.id}`}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E8ECF3] bg-white p-4 shadow-sm transition hover:border-[#C9D3E3]"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-seller-ink">{shipment.order_number || shipment.order_id}</p>
                <p className="mt-1 flex items-center gap-1 text-xs text-seller-muted">
                  <MapPin className="h-3 w-3" />
                  {[shipment.destination_city, shipment.destination_province].filter(Boolean).join(", ") || t("courier.destination")}
                </p>
                <p className="mt-1 truncate text-xs text-seller-muted">
                  {shipment.recipient_name || shipment.buyer_name || t("courier.recipient")}
                </p>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                  shipment.status === "delivered"
                    ? "bg-[#E9F8EF] text-[#16A34A]"
                    : shipment.status === "delivery_failed"
                      ? "bg-[#FDECEC] text-[#E11D48]"
                      : "bg-[#FFF4E5] text-[#D97706]"
                }`}
              >
                {shipment.status === "picked_up"
                  ? t("courier.statusPickedUp")
                  : shipment.status === "on_delivery"
                    ? t("courier.statusOnDelivery")
                    : shipment.status === "delivered"
                      ? t("courier.statusDelivered")
                      : shipment.status === "delivery_failed"
                        ? t("courier.statusFailed")
                        : shipment.status_label || shipment.status}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
