"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Loader2,
  MapPin,
  PackageSearch,
  RefreshCw,
  Truck,
} from "lucide-react";
import { api, type CourierShipment } from "@/lib/api";
import { useLanguage } from "@/lib/i18n";

type Summary = { available: number; active: number; delivered: number; failed: number };

const emptySummary: Summary = { available: 0, active: 0, delivered: 0, failed: 0 };

export default function CourierDashboardPage() {
  const { t } = useLanguage();
  const [summary, setSummary] = useState<Summary>(emptySummary);
  const [active, setActive] = useState<CourierShipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [summaryData, picked, onDelivery] = await Promise.all([
        api<Summary>("/api/courier/summary"),
        api<{ shipments: CourierShipment[] }>("/api/courier/shipments?status=picked_up"),
        api<{ shipments: CourierShipment[] }>("/api/courier/shipments?status=on_delivery"),
      ]);
      setSummary(summaryData);
      setActive([...(picked.shipments || []), ...(onDelivery.shipments || [])]);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("courier.dashboardLoadError"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const cards = [
    { label: t("courier.tasksAvailable"), value: summary.available, icon: PackageSearch, cls: "bg-[#E8F0FE] text-[#2563EB]" },
    { label: t("courier.inDelivery"), value: summary.active, icon: Truck, cls: "bg-[#FFF4E5] text-[#D97706]" },
    { label: t("courier.delivered"), value: summary.delivered, icon: CheckCircle2, cls: "bg-[#E9F8EF] text-[#16A34A]" },
    { label: t("courier.failed"), value: summary.failed, icon: AlertTriangle, cls: "bg-[#FDECEC] text-[#E11D48]" },
  ];

  return (
    <div className="px-4 pb-10 pt-5 sm:px-6 lg:px-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-seller-ink">{t("courier.welcome")}</h2>
          <p className="mt-1 text-sm text-seller-muted">{t("courier.dashboardHint")}</p>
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
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F5C2C7] bg-[#FDECEC] px-4 py-3 text-sm text-[#B42318]">
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" /> {error}
          </span>
          <button type="button" onClick={() => void load()} className="font-semibold underline">
            {t("courier.tryAgain")}
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="rounded-2xl border border-[#E8ECF3] bg-white p-4 shadow-sm">
              <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${card.cls}`}>
                <Icon className="h-5 w-5" />
              </span>
              <p className="mt-3 text-2xl font-bold text-seller-ink">{loading ? "..." : card.value}</p>
              <p className="text-xs font-medium text-seller-muted">{card.label}</p>
            </div>
          );
        })}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#E8ECF3] bg-white p-5 shadow-sm lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-base font-bold text-seller-ink">
              <ClipboardList className="h-4 w-4" /> {t("courier.activeShipments")}
            </h3>
            <Link href="/courier/shipments" className="text-xs font-semibold text-brand-blue hover:underline">
              {t("courier.viewAll")}
            </Link>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-seller-muted">
              <Loader2 className="h-4 w-4 animate-spin" /> {t("courier.loadingShipments")}
            </div>
          ) : active.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <Truck className="h-8 w-8 text-slate-300" />
              <p className="text-sm font-semibold text-seller-ink">{t("courier.noActive")}</p>
              <p className="text-xs text-seller-muted">{t("courier.noActiveHint")}</p>
            </div>
          ) : (
            <ul className="divide-y divide-[#EEF1F6]">
              {active.slice(0, 5).map((shipment) => (
                <li key={shipment.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-seller-ink">{shipment.order_number || shipment.order_id}</p>
                    <p className="flex items-center gap-1 text-xs text-seller-muted">
                      <MapPin className="h-3 w-3" />
                      {[shipment.destination_city, shipment.destination_province].filter(Boolean).join(", ") || t("courier.destination")}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-[#FFF4E5] px-2.5 py-1 text-[11px] font-bold text-[#D97706]">
                      {shipment.status === "picked_up" ? t("courier.statusPickedUp") : shipment.status === "on_delivery" ? t("courier.statusOnDelivery") : shipment.status_label || shipment.status}
                    </span>
                    <Link
                      href={`/courier/shipments/${shipment.id}`}
                      className="rounded-lg bg-seller-navy px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      {t("courier.detail")}
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl bg-seller-navy p-5 text-white shadow-sm">
          <PackageSearch className="h-8 w-8 text-white/70" />
          <h3 className="mt-3 text-lg font-bold">{t("courier.searchTask")}</h3>
          <p className="mt-1 text-sm text-white/70">
            {t("courier.packetsReady", { count: summary.available })} {t("courier.searchTaskHint")}
          </p>
          <Link
            href="/courier/available"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-seller-navy hover:bg-slate-100"
          >
            <Truck className="h-4 w-4" /> {t("courier.viewTasks")}
          </Link>
        </div>
      </div>
    </div>
  );
}
