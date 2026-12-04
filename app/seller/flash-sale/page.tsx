"use client";

import { useCallback, useEffect, useState } from "react";
import { Flame, Loader2, Save, Search, Zap } from "lucide-react";
import { api, type ProductRecord } from "@/lib/api";
import { refreshFlashSale } from "@/hooks/useFlashSale";
import { refreshLiveProducts } from "@/hooks/useLiveProducts";
import { useLanguage } from "@/lib/i18n";

type FlashSaleDraft = {
  price: string;
  quota: string;
  limitPerBuyer: string;
  startsAt: string;
  endsAt: string;
  enabled: boolean;
};

function toLocalDateTime(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function toDraft(product: ProductRecord): FlashSaleDraft {
  return {
    price: product.flash_sale_price?.toString() || "",
    quota: product.flash_sale_quota ? String(product.flash_sale_quota) : "",
    limitPerBuyer: product.flash_sale_limit_per_buyer?.toString() || "",
    startsAt: toLocalDateTime(product.flash_sale_starts_at),
    endsAt: toLocalDateTime(product.flash_sale_ends_at),
    enabled: Boolean(product.flash_sale_enabled),
  };
}

function rupiah(value: number) {
  return `Rp ${Number(value || 0).toLocaleString("id-ID")}`;
}

function saleStatus(product: ProductRecord, draft: FlashSaleDraft, t: (key: string) => string) {
  if (!draft.enabled) return product.is_flash_sale ? t("seller.flashSalePaused") : t("seller.flashSaleNotAdded");
  if (![draft.price, draft.quota, draft.limitPerBuyer, draft.startsAt, draft.endsAt].every(Boolean)) {
    return t("seller.flashSaleNeedsSetup");
  }
  const startsAt = draft.startsAt ? new Date(draft.startsAt).getTime() : Number.NaN;
  const endsAt = draft.endsAt ? new Date(draft.endsAt).getTime() : Number.NaN;
  if (Number.isFinite(startsAt) && Date.now() < startsAt) return t("seller.flashSaleScheduled");
  if (Number.isFinite(endsAt) && Date.now() >= endsAt) return t("seller.flashSaleEnded");
  return t("seller.flashSaleEnabled");
}

export default function SellerFlashSalePage() {
  const { t } = useLanguage();
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [drafts, setDrafts] = useState<Record<string, FlashSaleDraft>>({});
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api<{ products: ProductRecord[] }>("/api/seller/flash-sale");
      const rows = data.products || [];
      setProducts(rows);
      setDrafts(Object.fromEntries(rows.map((product) => [product.id, toDraft(product)])));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("seller.flashSaleLoadError"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  function updateDraft(id: string, patch: Partial<FlashSaleDraft>) {
    setDrafts((current) => ({
      ...current,
      [id]: { ...current[id], ...patch },
    }));
    setMessage("");
  }

  async function save(product: ProductRecord) {
    const draft = drafts[product.id];
    if (!draft) return;
    setSavingId(product.id);
    setError("");
    setMessage("");
    try {
      const hasFullConfig = [draft.price, draft.quota, draft.limitPerBuyer, draft.startsAt, draft.endsAt].every(Boolean);
      if (draft.enabled && !hasFullConfig) {
        throw new Error(t("seller.flashSaleCompleteFields"));
      }

      const payload: Record<string, string | number | boolean> = { enabled: draft.enabled };
      if (hasFullConfig) {
        const price = Math.round(Number(draft.price));
        const quota = Math.round(Number(draft.quota));
        const limit = Math.round(Number(draft.limitPerBuyer));
        const startsAt = new Date(draft.startsAt);
        const endsAt = new Date(draft.endsAt);
        if (draft.enabled && product.status !== "active") {
          throw new Error(t("seller.flashSaleProductUnavailable"));
        }
        if (!Number.isInteger(price) || price <= 0 || price >= product.price) {
          throw new Error(t("seller.flashSalePriceValidation"));
        }
        if (!Number.isInteger(quota) || quota <= 0 || quota > product.stock) {
          throw new Error(t("seller.flashSaleStockValidation"));
        }
        if (!Number.isInteger(limit) || limit <= 0 || limit > quota) {
          throw new Error(t("seller.flashSaleLimitValidation"));
        }
        if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime()) || endsAt <= startsAt) {
          throw new Error(t("seller.flashSaleScheduleValidation"));
        }
        payload.price = Math.round(Number(draft.price));
        payload.quota = Math.round(Number(draft.quota));
        payload.limit_per_buyer = Math.round(Number(draft.limitPerBuyer));
        payload.starts_at = new Date(draft.startsAt).toISOString();
        payload.ends_at = new Date(draft.endsAt).toISOString();
      }
      const data = await api<{ product: ProductRecord }>(`/api/seller/flash-sale/${product.id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      setProducts((current) => current.map((item) => item.id === product.id ? data.product : item));
      setDrafts((current) => ({ ...current, [product.id]: toDraft(data.product) }));
      refreshLiveProducts();
      refreshFlashSale();
      setMessage(t("seller.flashSaleSaved"));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("seller.flashSaleSaveError"));
    } finally {
      setSavingId(null);
    }
  }

  const visibleProducts = products.filter((product) =>
    product.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div className="flex-1 bg-seller-canvas md:overflow-y-auto">
      <div className="px-4 pb-10 pt-5 sm:px-6 sm:pt-8 lg:px-8">
        <div className="mb-6">
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-seller-ink sm:text-[28px]">
            <Zap className="h-6 w-6 text-orange-500" /> {t("seller.flashSaleManagement")}
          </h1>
          <p className="mt-1 text-sm text-seller-muted">{t("seller.flashSaleDescription")}</p>
        </div>

        {error ? <p role="alert" className="mb-4 rounded-xl bg-[#FDECEC] px-4 py-3 text-sm text-[#B42318]">{error}</p> : null}
        {message ? <p role="status" className="mb-4 rounded-xl bg-[#E9F8EF] px-4 py-3 text-sm text-[#166534]">{message}</p> : null}

        <label className="mb-4 flex max-w-md items-center gap-2 rounded-xl border border-[#E4E8F1] bg-white px-3">
          <Search className="h-4 w-4 text-seller-muted" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("seller.flashSaleSearch")}
            className="h-11 min-w-0 flex-1 bg-transparent text-sm text-seller-ink outline-none"
          />
        </label>

        {loading ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl bg-white py-14 text-sm text-seller-muted">
            <Loader2 className="h-5 w-5 animate-spin" /> {t("seller.flashSaleLoading")}
          </div>
        ) : visibleProducts.length ? (
          <div className="space-y-4">
            {visibleProducts.map((product) => {
              const draft = drafts[product.id];
              if (!draft) return null;
              return (
                <article key={product.id} className="rounded-2xl border border-[#E8ECF3] bg-white p-4 shadow-card sm:p-5">
                  <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[#EEF1F6] bg-[#F8FAFC]">
                        {product.image_url ? <img src={product.image_url} alt={product.name} className="h-full w-full object-cover" /> : null}
                      </span>
                      <div className="min-w-0">
                        <h2 className="flex items-center gap-1.5 truncate text-sm font-bold text-seller-ink sm:text-base">
                          {product.is_flash_sale ? <Flame aria-label={t("seller.flashSaleIncluded")} className="h-4 w-4 shrink-0 fill-orange-500 text-orange-500" /> : null}
                          {product.name}
                        </h2>
                        <p className="mt-1 text-xs text-seller-muted">
                          {t("seller.flashSaleRegularPrice")}: {rupiah(product.price)} · {t("seller.stock")}: {product.stock}
                        </p>
                        <p className={`mt-1 text-xs font-semibold ${draft.enabled ? "text-emerald-600" : "text-seller-muted"}`}>
                          {saleStatus(product, draft, t)}
                        </p>
                      </div>
                    </div>
                    <label className="flex min-h-11 items-center gap-2 text-sm font-semibold text-seller-ink">
                      <input
                        type="checkbox"
                        checked={draft.enabled}
                        onChange={(event) => updateDraft(product.id, { enabled: event.target.checked })}
                        className="h-4 w-4 accent-orange-500"
                      />
                      {t("seller.flashSaleEnable")}
                    </label>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    <label className="text-xs font-semibold text-seller-muted">
                      <span className="mb-1.5 block">{t("seller.flashSalePrice")}</span>
                      <input
                        type="number"
                        min="1"
                        max={Math.max(1, product.price - 1)}
                        value={draft.price}
                        onChange={(event) => updateDraft(product.id, { price: event.target.value })}
                        placeholder={t("seller.flashSalePricePlaceholder")}
                        className="h-10 w-full rounded-lg border border-[#E4E8F1] px-3 text-sm text-seller-ink outline-none focus:border-seller-navy"
                      />
                    </label>
                    <label className="text-xs font-semibold text-seller-muted">
                      <span className="mb-1.5 block">{t("seller.flashSaleQuota")}</span>
                      <input
                        type="number"
                        min="1"
                        max={Math.max(1, product.stock)}
                        value={draft.quota}
                        onChange={(event) => updateDraft(product.id, { quota: event.target.value })}
                        placeholder={t("seller.flashSaleQuotaPlaceholder")}
                        className="h-10 w-full rounded-lg border border-[#E4E8F1] px-3 text-sm text-seller-ink outline-none focus:border-seller-navy"
                      />
                    </label>
                    <label className="text-xs font-semibold text-seller-muted">
                      <span className="mb-1.5 block">{t("seller.flashSaleBuyerLimit")}</span>
                      <input
                        type="number"
                        min="1"
                        max={Math.max(1, Number(draft.quota) || product.stock)}
                        value={draft.limitPerBuyer}
                        onChange={(event) => updateDraft(product.id, { limitPerBuyer: event.target.value })}
                        placeholder={t("seller.flashSaleBuyerLimitPlaceholder")}
                        className="h-10 w-full rounded-lg border border-[#E4E8F1] px-3 text-sm text-seller-ink outline-none focus:border-seller-navy"
                      />
                    </label>
                    <label className="text-xs font-semibold text-seller-muted">
                      <span className="mb-1.5 block">{t("seller.flashSaleStart")}</span>
                      <input
                        type="datetime-local"
                        value={draft.startsAt}
                        onChange={(event) => updateDraft(product.id, { startsAt: event.target.value })}
                        className="h-10 w-full min-w-0 rounded-lg border border-[#E4E8F1] px-2 text-xs text-seller-ink outline-none focus:border-seller-navy"
                      />
                    </label>
                    <label className="text-xs font-semibold text-seller-muted">
                      <span className="mb-1.5 block">{t("seller.flashSaleEnd")}</span>
                      <input
                        type="datetime-local"
                        value={draft.endsAt}
                        onChange={(event) => updateDraft(product.id, { endsAt: event.target.value })}
                        className="h-10 w-full min-w-0 rounded-lg border border-[#E4E8F1] px-2 text-xs text-seller-ink outline-none focus:border-seller-navy"
                      />
                    </label>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    {product.is_flash_sale ? (
                      <p className="text-xs text-seller-muted">
                        {t("seller.flashSaleSold")}: {product.flash_sale_sold ?? 0} / {product.flash_sale_quota}
                      </p>
                    ) : <span />}
                    <button
                      type="button"
                      onClick={() => void save(product)}
                      disabled={savingId === product.id}
                      className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-seller-navy px-4 py-2 text-sm font-semibold text-white hover:bg-seller-active disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {savingId === product.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      {savingId === product.id ? t("seller.flashSaleSaving") : t("seller.flashSaleSave")}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-[#D8DEE9] bg-white px-6 py-12 text-center text-sm text-seller-muted">
            {products.length ? t("seller.flashSaleNoSearchResult") : t("seller.flashSaleNoProducts")}
          </div>
        )}
      </div>
    </div>
  );
}
