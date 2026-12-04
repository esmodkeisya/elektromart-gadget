"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  ImagePlus,
  Loader2,
  MapPin,
  Package,
  Phone,
  Truck,
  XCircle,
} from "lucide-react";
import { api, type CourierShipment, type ShipmentEventRecord } from "@/lib/api";
import { useLanguage } from "@/lib/i18n";

function formatDate(value: string | null, language: string) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString(language === "id" ? "id-ID" : "en-US", { dateStyle: "medium", timeStyle: "short" });
}

function formatRupiah(value: number, language: string) {
  return new Intl.NumberFormat(language === "id" ? "id-ID" : "en-US", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

export default function CourierShipmentDetailPage() {
  const { t, language } = useLanguage();
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id;
  const [shipment, setShipment] = useState<CourierShipment | null>(null);
  const [events, setEvents] = useState<ShipmentEventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const [failedReason, setFailedReason] = useState("");
  const [showFailed, setShowFailed] = useState(false);
  const [proofUploading, setProofUploading] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError("");
    try {
      const data = await api<{ shipment: CourierShipment; events: ShipmentEventRecord[] }>(`/api/courier/shipments/${id}`);
      setShipment(data.shipment);
      setEvents(data.events || []);
      setNote(data.shipment.recipient_note || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("courier.detailLoadError"));
    } finally {
      setLoading(false);
    }
  }, [id, t]);

  useEffect(() => {
    void load();
  }, [load]);

  async function updateStatus(status: string, extra: Record<string, unknown> = {}) {
    if (!id) return;
    setBusy(status);
    setActionError("");
    try {
      await api(`/api/courier/shipments/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status, ...extra }),
      });
      setShowFailed(false);
      await load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t("courier.detailLoadError"));
    } finally {
      setBusy("");
    }
  }

  async function uploadProof(file: File) {
    if (!id) return;
    setProofUploading(true);
    setActionError("");
    try {
      const form = new FormData();
      form.append("bucket", "delivery-proof");
      form.append("path", `shipment-${id}-${Date.now()}-${file.name}`);
      form.append("note", note);
      form.append("file", file, file.name);
      await api(`/api/courier/shipments/${id}/proof`, { method: "POST", body: form });
      await load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t("courier.detailLoadError"));
    } finally {
      setProofUploading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 px-4 py-20 text-sm text-seller-muted">
        <Loader2 className="h-5 w-5 animate-spin" /> {t("courier.loadingDetail")}
      </div>
    );
  }

  if (error || !shipment) {
    return (
      <div className="px-4 py-10 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-[#F5C2C7] bg-[#FDECEC] px-4 py-4 text-sm text-[#B42318]">
          <p className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4" /> {error || t("courier.notFound")}
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => void load()} className="rounded-lg bg-white px-3 py-1.5 font-semibold">
              {t("courier.tryAgain")}
            </button>
            <Link href="/courier/shipments" className="rounded-lg border border-[#F5C2C7] px-3 py-1.5 font-semibold">
              {t("courier.back")}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const active = ["picked_up", "on_delivery"].includes(shipment.status);
  const canDeliver = shipment.status === "on_delivery";

  return (
    <div className="px-4 pb-10 pt-5 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={() => router.push("/courier/shipments")}
        className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-seller-muted hover:text-seller-ink"
      >
        <ArrowLeft className="h-4 w-4" /> {t("courier.backToList")}
      </button>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-seller-ink">{shipment.order_number || shipment.order_id}</h2>
          <p className="mt-1 text-sm text-seller-muted">
            {shipment.courier_service || t("courier.role")} · {formatRupiah(shipment.shipping_fee, language)}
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
      </div>

      {actionError ? (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#F5C2C7] bg-[#FDECEC] px-4 py-3 text-sm text-[#B42318]">
          <AlertTriangle className="h-4 w-4 shrink-0" /> {actionError}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <section className="rounded-2xl border border-[#E8ECF3] bg-white p-5 shadow-sm">
            <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-seller-ink">
              <MapPin className="h-4 w-4" /> {t("courier.destinationTitle")}
            </h3>
            <p className="text-sm font-semibold text-seller-ink">{shipment.recipient_name || shipment.buyer_name || t("courier.recipient")}</p>
            {shipment.recipient_phone ? (
              <p className="mt-1 flex items-center gap-2 text-sm text-seller-muted">
                <Phone className="h-3.5 w-3.5" /> {shipment.recipient_phone}
              </p>
            ) : null}
            <p className="mt-2 text-sm text-seller-ink">
              {[shipment.destination_address, shipment.destination_city, shipment.destination_province, shipment.destination_postal]
                .filter(Boolean)
                .join(", ") || t("courier.destinationMissing")}
            </p>
            {shipment.package_notes ? (
              <p className="mt-3 rounded-xl bg-[#F7F9FC] px-3 py-2 text-xs text-seller-muted">{t("courier.notePrefix")}: {shipment.package_notes}</p>
            ) : null}
          </section>

          <section className="rounded-2xl border border-[#E8ECF3] bg-white p-5 shadow-sm">
            <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-seller-ink">
              <Package className="h-4 w-4" /> {t("courier.packageContents")}
            </h3>
            <ul className="divide-y divide-[#EEF1F6]">
              {(shipment.items || []).map((item, index) => (
                <li key={`${item.product_name}-${index}`} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="text-seller-ink">{item.product_name}</span>
                  <span className="font-semibold text-seller-muted">{item.qty}x</span>
                </li>
              ))}
              {(shipment.items || []).length === 0 ? <li className="py-2 text-sm text-seller-muted">{t("courier.contentsUnavailable")}</li> : null}
            </ul>
            <p className="mt-3 text-xs text-seller-muted">{t("courier.weight")}: {Number(shipment.weight_kg || 0).toLocaleString(language === "id" ? "id-ID" : "en-US")} kg</p>
          </section>

          {active ? (
            <section className="rounded-2xl border border-[#E8ECF3] bg-white p-5 shadow-sm">
              <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-seller-ink">
                <Truck className="h-4 w-4" /> {t("courier.deliveryActions")}
              </h3>

              {shipment.status === "picked_up" ? (
                <button
                  type="button"
                  disabled={busy === "on_delivery"}
                  onClick={() => void updateStatus("on_delivery")}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-seller-navy px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {busy === "on_delivery" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Truck className="h-4 w-4" />}
                  {t("courier.startDelivery")}
                </button>
              ) : null}

              {canDeliver ? (
                <div className="space-y-3">
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-seller-ink">{t("courier.proofLabel")}</label>
                    <label className="relative block cursor-pointer overflow-hidden rounded-xl border border-dashed border-[#C9D3E3] bg-[#F7F9FC] hover:border-seller-navy">
                      {shipment.proof_url ? (
                        <img
                          src={shipment.proof_url}
                          alt={t("courier.proofLabel")}
                          className="h-48 w-full bg-[#F7F9FC] object-contain"
                        />
                      ) : (
                        <span className="flex items-center justify-center gap-2 px-4 py-4 text-sm font-semibold text-seller-muted">
                          <ImagePlus className="h-4 w-4" />
                          {t("courier.choosePhoto")}
                        </span>
                      )}
                      {shipment.proof_url ? (
                        <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 bg-slate-900/65 px-4 py-2 text-sm font-semibold text-white">
                          {proofUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                          {proofUploading ? t("courier.uploading") : t("courier.replacePhoto")}
                        </span>
                      ) : null}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={proofUploading}
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          if (file) void uploadProof(file);
                          event.target.value = "";
                        }}
                      />
                    </label>
                    {shipment.proof_url ? (
                      <a href={shipment.proof_url} target="_blank" rel="noreferrer" className="mt-2 block text-xs font-semibold text-brand-blue hover:underline">
                        {t("courier.viewProof")}
                      </a>
                    ) : null}
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-seller-ink">{t("courier.recipientNote")}</label>
                    <textarea
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      rows={2}
                      placeholder={t("courier.recipientNotePlaceholder")}
                      className="w-full rounded-xl border border-[#E4E8F1] px-3 py-2 text-sm text-seller-ink outline-none focus:border-seller-navy"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={busy === "delivered" || (!shipment.proof_url && !note.trim())}
                    onClick={() => void updateStatus("delivered", { recipient_note: note.trim() })}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#15803D] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {busy === "delivered" ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                    {t("courier.markDelivered")}
                  </button>
                  <p className="text-xs text-seller-muted">{t("courier.proofOrNoteRequired")}</p>

                  {!showFailed ? (
                    <button
                      type="button"
                      onClick={() => setShowFailed(true)}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#F5C2C7] px-4 py-2.5 text-sm font-semibold text-[#E11D48]"
                    >
                      <XCircle className="h-4 w-4" /> {t("courier.markFailed")}
                    </button>
                  ) : (
                    <div className="rounded-xl border border-[#F5C2C7] bg-[#FFF8F8] p-3">
                      <label className="mb-1.5 block text-sm font-semibold text-[#B42318]">{t("courier.failureReason")}</label>
                      <textarea
                        value={failedReason}
                        onChange={(event) => setFailedReason(event.target.value)}
                        rows={2}
                        placeholder={t("courier.failureReasonPlaceholder")}
                        className="w-full rounded-lg border border-[#F5C2C7] px-3 py-2 text-sm outline-none focus:border-[#E11D48]"
                      />
                      <div className="mt-2 flex gap-2">
                        <button
                          type="button"
                          disabled={!failedReason.trim() || busy === "delivery_failed"}
                          onClick={() => void updateStatus("delivery_failed", { reason: failedReason.trim() })}
                          className="flex items-center gap-2 rounded-lg bg-[#E11D48] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                        >
                          {busy === "delivery_failed" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                          {t("courier.sendReport")}
                        </button>
                        <button type="button" onClick={() => setShowFailed(false)} className="rounded-lg border border-[#E4E8F1] px-3 py-2 text-xs font-semibold">
                          {t("courier.cancel")}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : null}
            </section>
          ) : null}
        </div>

        <aside className="space-y-4">
          <section className="rounded-2xl border border-[#E8ECF3] bg-white p-5 shadow-sm">
            <h3 className="mb-3 text-base font-bold text-seller-ink">{t("courier.history")}</h3>
            {events.length === 0 ? (
              <p className="text-sm text-seller-muted">{t("courier.noHistory")}</p>
            ) : (
              <ol className="space-y-4">
                {[...events].reverse().map((event) => (
                  <li key={event.id} className="flex gap-3">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E8F0FE] text-[#2563EB]">
                      <Clock className="h-3.5 w-3.5" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-seller-ink">{event.status === "picked_up" ? t("courier.statusPickedUp") : event.status === "on_delivery" ? t("courier.statusOnDelivery") : event.status === "delivered" ? t("courier.statusDelivered") : event.status === "delivery_failed" ? t("courier.statusFailed") : event.status.replace(/_/g, " ")}</p>
                      <p className="text-xs text-seller-muted">{formatDate(event.created_at, language)}</p>
                      {event.note ? <p className="mt-1 text-xs text-seller-muted">{event.note}</p> : null}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          {shipment.status === "delivered" ? (
            <section className="rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] p-5 text-sm text-[#166534]">
              <p className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="h-4 w-4" /> {t("courier.deliveredPanel")}
              </p>
              <p className="mt-1 text-xs">{t("courier.receivedAt")}: {formatDate(shipment.delivered_at, language)}</p>
              {shipment.recipient_note ? <p className="mt-1 text-xs">{t("courier.notePrefix")}: {shipment.recipient_note}</p> : null}
            </section>
          ) : null}

          {shipment.status === "delivery_failed" ? (
            <section className="rounded-2xl border border-[#F5C2C7] bg-[#FFF8F8] p-5 text-sm text-[#B42318]">
              <p className="flex items-center gap-2 font-bold">
                <XCircle className="h-4 w-4" /> {t("courier.failedPanel")}
              </p>
              {shipment.failed_reason ? <p className="mt-1 text-xs">{t("courier.reasonPrefix")}: {shipment.failed_reason}</p> : null}
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
