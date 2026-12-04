"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Product } from "@/lib/data";
import { recordToProduct } from "@/hooks/useLiveProducts";

export type FlashSaleProductRecord = {
  id: string;
  name: string;
  price: number;
  stock: number;
  image_url: string | null;
  images?: string[] | null;
  category: string | null;
  description: string | null;
  is_flash_sale: boolean;
  flash_sale_quota: number;
  flash_sale_price?: number | null;
  flash_sale_limit_per_buyer?: number | null;
  flash_sale_starts_at?: string | null;
  flash_sale_ends_at?: string | null;
  flash_sale_enabled?: boolean;
  flash_sale_sold: number;
  flash_sale_remaining: number;
};

export type FlashSaleResponse = {
  products: FlashSaleProductRecord[];
  soldUnits: number;
  quota: number;
  remaining: number;
};

const EMPTY: FlashSaleResponse = { products: [], soldUnits: 0, quota: 0, remaining: 0 };
const CACHE_MS = 30_000;
let inFlight: Promise<FlashSaleResponse> | null = null;
let cached: { at: number; data: FlashSaleResponse } | null = null;

function loadFlashSale() {
  if (cached && Date.now() - cached.at < CACHE_MS) return Promise.resolve(cached.data);
  if (!inFlight) {
    inFlight = api<FlashSaleResponse>("/api/flash-sale")
      .then((data) => {
        cached = { at: Date.now(), data };
        return data;
      })
      .catch(() => EMPTY)
      .finally(() => {
        inFlight = null;
      });
  }
  return inFlight;
}

export function refreshFlashSale() {
  cached = null;
  if (typeof window !== "undefined") window.dispatchEvent(new Event("elektromart-flash-sale-updated"));
}

export function flashRecordToProduct(record: FlashSaleProductRecord): Product {
  const regularPrice = Number(record.price) || 0;
  const salePrice = Number(record.flash_sale_price) || regularPrice;
  return {
    ...recordToProduct(record as Parameters<typeof recordToProduct>[0]),
    badge: "FLASH SALE",
    price: salePrice,
    originalPrice: salePrice < regularPrice ? regularPrice : undefined,
    discountPercent: salePrice < regularPrice
      ? Math.round((1 - salePrice / regularPrice) * 100)
      : undefined,
    sold: record.flash_sale_sold,
    soldOf: record.flash_sale_quota,
  };
}

/** Flash sale live dari database; terjual dihitung dari order yang dibayar. */
export function useFlashSale(): FlashSaleResponse & { loading: boolean } {
  const [data, setData] = useState<FlashSaleResponse>(cached?.data ?? EMPTY);
  const [loading, setLoading] = useState(!cached);

  useEffect(() => {
    let active = true;
    const update = () => {
      setLoading(true);
      void loadFlashSale().then((result) => {
        if (active) {
          setData(result);
          setLoading(false);
        }
      });
    };
    update();
    window.addEventListener("elektromart-flash-sale-updated", update);
    return () => {
      active = false;
      window.removeEventListener("elektromart-flash-sale-updated", update);
    };
  }, []);

  return { ...data, loading };
}
