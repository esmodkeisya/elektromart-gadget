"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, ClipboardList, Eye, Loader2, Package, RefreshCw, Search, X } from "lucide-react";
import TopBar from "../components/TopBar";
import { useLanguage } from "@/lib/i18n";
import { api, type OrderRecord } from "@/lib/api";

const STATUS_LABEL: Record<string, string> = {
  waiting_payment: "Menunggu Pembayaran",
  paid: "Dibayar",
  processing: "Diproses",
  ready_to_ship: "Siap Dikirim",
  picked_up: "Diambil Kurir",
  on_delivery: "Dalam Pengiriman",
  delivered: "Terkirim",
  delivery_failed: "Gagal Dikirim",
  shipped: "Dikirim",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};

const STATUS_STYLE: Record<string, string> = {
  waiting_payment: "bg-[#FDECEC] text-[#E11D48]",
  paid: "bg-[#E8F0FE] text-[#2563EB]",
  processing: "bg-[#E8F0FE] text-[#2563EB]",
  ready_to_ship: "bg-[#EEF2FF] text-[#4F46E5]",
  picked_up: "bg-[#FFF4E5] text-[#D97706]",
  on_delivery: "bg-[#FFF4E5] text-[#D97706]",
  delivered: "bg-[#E9F8EF] text-[#16A34A]",
  completed: "bg-[#E9F8EF] text-[#16A34A]",
  delivery_failed: "bg-[#FDECEC] text-[#E11D48]",
  shipped: "bg-[#EEF2FF] text-[#4F46E5]",
  cancelled: "bg-[#EEF1F6] text-slate-500",
};

const FILTERS = [
  { id: "all", label: "Semua" },
  { id: "unpaid", label: "Belum Bayar", statuses: ["waiting_payment"] },
  { id: "active", label: "Diproses", statuses: ["paid", "processing", "ready_to_ship"] },
  { id: "shipping", label: "Dikirim", statuses: ["shipped", "picked_up", "on_delivery"] },
  { id: "delivered", label: "Terkirim", statuses: ["delivered", "completed"] },
  { id: "problem", label: "Bermasalah", statuses: ["delivery_failed", "cancelled"] },
];

function formatRupiah(value: number) {
  return "Rp " + (Number(value) || 0).toLocaleString("id-ID");
}

function formatDate(value: string | null) {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "-"
    : date.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}

export default function AdminOrdersPage() {
  const { t } = useLanguage();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [detail, setDetail] = useState<OrderRecord | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api<{ orders: OrderRecord[] }>("/api/orders");
      setOrders(data.orders || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("api.unavailable"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: orders.length };
    FILTERS.forEach((item) => {
      if (!item.statuses) return;
      map[item.id] = orders.filter((order) => item.statuses!.includes(order.status)).length;
    });
    return map;
  }, [orders]);

  const filtered = useMemo(() => {
    const active = FILTERS.find((item) => item.id === filter);
    const term = query.trim().toLowerCase();
    return orders.filter((order) => {
      if (active?.statuses && !active.statuses.includes(order.status)) return false;
      if (!term) return true;
      const buyerName = order.buyer?.full_name || order.buyer?.username || "";
      return (
        order.order_number?.toLowerCase().includes(term) ||
        buyerName.toLowerCase().includes(term) ||
        (order.shipping_address?.recipient || "").toLowerCase().includes(term)
      );
    });
  }, [orders, filter, query]);

  return (
    <div className="min-h-full bg-admin-canvas">
      <TopBar placeholder="Cari pesanan..." />
      <div className="px-4 pb-10 pt-7 sm:px-8">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-[26px] font-bold tracking-tight text-admin-ink sm:text-[28px]">Daftar Pesanan</h1>
            <p className="mt-1 text-sm text-admin-muted">
              Pantau seluruh pesanan. Halaman ini hanya untuk melihat data (read-only).
            </p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="flex items-center gap-2 rounded-xl border border-[#E4E8F1] bg-white px-4 py-2 text-sm font-semibold text-admin-ink disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Muat ulang
          </button>
        </div>

        {error ? (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#F5C2C7] bg-[#FDECEC] px-4 py-3 text-sm text-[#B42318]">
            <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
          </div>
        ) : null}

        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex gap-1 overflow-x-auto rounded-xl border border-[#E8ECF3] bg-white p-1">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold ${
                  filter === item.id ? "bg-admin-navy text-white" : "text-admin-muted hover:bg-slate-50"
                }`}
              >
                {item.label}
                <span className={`rounded-full px-1.5 text-[11px] ${filter === item.id ? "bg-white/20" : "bg-slate-100"}`}>
                  {counts[item.id] ?? 0}
                </span>
              </button>
            ))}
          </div>
          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari no. pesanan / pembeli"
              className="h-11 w-full rounded-xl border border-[#E4E8F1] bg-white pl-9 pr-3 text-sm outline-none focus:border-admin-navy"
            />
          </div>
        </div>

        <div className="rounded-2xl border border-[#EEF1F6] bg-white p-4 sm:p-5">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-admin-muted">
              <Loader2 className="h-5 w-5 animate-spin" /> Memuat pesanan...
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-16 text-center">
              <ClipboardList className="h-10 w-10 text-slate-300" />
              <p className="font-semibold text-admin-ink">Tidak ada pesanan</p>
              <p className="max-w-sm text-sm text-admin-muted">
                {orders.length ? "Tidak ada pesanan pada filter ini." : "Belum ada pesanan yang masuk."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#EEF1F6]">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead>
                  <tr className="bg-[#F4F6FA] text-[13px] text-admin-ink">
                    <th className="px-4 py-3 font-semibold">No. Pesanan</th>
                    <th className="px-4 py-3 font-semibold">Pembeli</th>
                    <th className="px-4 py-3 font-semibold">Item</th>
                    <th className="px-4 py-3 font-semibold">Total</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Tanggal</th>
                    <th className="px-4 py-3 font-semibold">{t("admin.actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((order) => {
                    const itemCount = (order.items || []).reduce((sum, item) => sum + item.qty, 0);
                    return (
                      <tr key={order.id} className="border-t border-[#F1F4F8]">
                        <td className="px-4 py-3 font-semibold text-admin-ink">{order.order_number}</td>
                        <td className="px-4 py-3 text-admin-ink">
                          <p>{order.buyer?.full_name || order.shipping_address?.recipient || "-"}</p>
                          <p className="text-xs text-admin-muted">{order.buyer?.phone || order.shipping_address?.phone || ""}</p>
                        </td>
                        <td className="px-4 py-3 text-admin-ink">{itemCount} item</td>
                        <td className="px-4 py-3 font-semibold text-admin-ink">{formatRupiah(order.total)}</td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLE[order.status] || "bg-slate-100 text-slate-600"}`}>
                            {STATUS_LABEL[order.status] || order.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-admin-muted">{formatDate(order.created_at)}</td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => setDetail(order)}
                            className="flex items-center gap-1 rounded-lg border border-[#E4E8F1] px-2.5 py-1.5 text-xs font-semibold text-admin-ink hover:bg-slate-50"
                          >
                            <Eye className="h-3.5 w-3.5" /> Detail
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {detail ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-admin-muted">Detail Pesanan</p>
                <h2 className="text-lg font-bold text-admin-ink">{detail.order_number}</h2>
              </div>
              <button
                type="button"
                onClick={() => setDetail(null)}
                className="flex h-9 w-9 items-center justify-center rounded-full text-admin-muted hover:bg-slate-100"
                aria-label="Tutup"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-[#EEF1F6] p-4">
                <p className="text-xs font-semibold text-admin-muted">Pembeli</p>
                <p className="mt-1 font-semibold text-admin-ink">
                  {detail.buyer?.full_name || detail.shipping_address?.recipient || "-"}
                </p>
                <p className="text-xs text-admin-muted">{detail.buyer?.phone || detail.shipping_address?.phone || "-"}</p>
              </div>
              <div className="rounded-xl border border-[#EEF1F6] p-4">
                <p className="text-xs font-semibold text-admin-muted">Status</p>
                <span className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLE[detail.status] || "bg-slate-100 text-slate-600"}`}>
                  {STATUS_LABEL[detail.status] || detail.status}
                </span>
                <p className="mt-2 text-xs text-admin-muted">Dibuat {formatDate(detail.created_at)}</p>
              </div>
              <div className="rounded-xl border border-[#EEF1F6] p-4 sm:col-span-2">
                <p className="text-xs font-semibold text-admin-muted">Alamat Pengiriman</p>
                <p className="mt-1 text-sm text-admin-ink">
                  {[
                    detail.shipping_address?.address,
                    detail.shipping_address?.city,
                    detail.shipping_address?.province,
                    detail.shipping_address?.postal,
                  ]
                    .filter(Boolean)
                    .join(", ") || "-"}
                </p>
                <p className="mt-1 text-xs text-admin-muted">
                  Kurir: {detail.courier || "-"} · Resi: {detail.tracking_number || "-"}
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-[#EEF1F6]">
              <div className="flex items-center gap-2 border-b border-[#EEF1F6] px-4 py-3 text-sm font-semibold text-admin-ink">
                <Package className="h-4 w-4" /> Item Pesanan
              </div>
              <ul className="divide-y divide-[#F1F4F8]">
                {(detail.items || []).map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <span className="text-admin-ink">
                      {item.product_name} <span className="text-admin-muted">x{item.qty}</span>
                    </span>
                    <span className="font-semibold text-admin-ink">{formatRupiah(item.subtotal)}</span>
                  </li>
                ))}
                {(detail.items || []).length === 0 ? (
                  <li className="px-4 py-3 text-sm text-admin-muted">Detail item tidak tersedia.</li>
                ) : null}
              </ul>
            </div>

            <div className="mt-4 space-y-1 rounded-xl bg-[#F7F9FC] p-4 text-sm">
              <div className="flex justify-between text-admin-muted">
                <span>Subtotal</span>
                <span>{formatRupiah(detail.subtotal)}</span>
              </div>
              <div className="flex justify-between text-admin-muted">
                <span>Ongkir</span>
                <span>{formatRupiah(detail.shipping_fee)}</span>
              </div>
              <div className="flex justify-between border-t border-[#E4E8F1] pt-2 font-bold text-admin-ink">
                <span>Total</span>
                <span>{formatRupiah(detail.total)}</span>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
