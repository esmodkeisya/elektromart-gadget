"use client";

import { useEffect, useState } from "react";
import { api, type ProductRecord } from "@/lib/api";
import type { Product } from "@/lib/data";
import { cityFromAddress } from "@/lib/location";

const PRODUCTS_UPDATED_EVENT = "elektromart-products-updated";

let cached: Promise<ProductRecord[]> | null = null;

function loadAll() {
  if (!cached) {
    cached = api<{ products: ProductRecord[] }>("/api/products")
      .then((data) => data.products || [])
      .catch(() => []);
  }
  return cached;
}

/** Hapus cache dan beri tahu semua halaman yang memakai produk live. */
export function refreshLiveProducts() {
  cached = null;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(PRODUCTS_UPDATED_EVENT));
  }
}

/** Daftar produk live dari database (dipakai untuk menimpa mock data website). */
export function useLiveProducts(): ProductRecord[] {
  const [items, setItems] = useState<ProductRecord[]>([]);
  useEffect(() => {
    let active = true;
    const update = () => {
      void loadAll().then((list) => {
        if (active) setItems(list);
      });
    };
    update();
    window.addEventListener(PRODUCTS_UPDATED_EVENT, update);
    return () => {
      active = false;
      window.removeEventListener(PRODUCTS_UPDATED_EVENT, update);
    };
  }, []);
  return items;
}

/** Ubah record produk dari database ke bentuk Product yang dikenali komponen UI. */
export function recordToProduct(record: ProductRecord): Product {
  const images = [record.image_url, ...(record.images ?? [])].filter(
    (v): v is string => Boolean(v)
  );
  const storeName = record.store_name?.trim() || "Toko";
  const storeCity = cityFromAddress(record.store_address);
  const flashSalePrice = getFlashSalePrice(record);
  const regularPrice = Number(record.price) || 0;
  return {
    id: record.id,
    sellerId: record.seller_id,
    name: record.name || "Produk",
    badge: flashSalePrice ? "FLASH SALE" : undefined,
    price: flashSalePrice ?? regularPrice,
    originalPrice: flashSalePrice ? regularPrice : undefined,
    discountPercent: flashSalePrice ? Math.round((1 - flashSalePrice / regularPrice) * 100) : undefined,
    image: record.image_url || images[0] || "",
    images: images.length ? images : undefined,
    rating: Number(record.rating) || 0,
    reviewCount: Number(record.review_count) || 0,
    sold: Number(record.sold) || 0,
    location: storeCity || "Indonesia",
    category: record.category || undefined,
    description: record.description || undefined,
    stock: record.stock,
    weight: record.weight_kg ? `${record.weight_kg} kg` : undefined,
    weightKg: record.weight_kg,
    lengthCm: record.length_cm,
    widthCm: record.width_cm,
    heightCm: record.height_cm,
    store: {
      name: storeName,
      location: storeCity || "Indonesia",
      rating: Number(record.store_rating) || 0,
      verified: true,
    },
  };
}

export function getFlashSalePrice(record: ProductRecord, now = Date.now()) {
  if (
    record.status !== "active" ||
    !record.is_flash_sale ||
    !record.flash_sale_enabled ||
    Number(record.flash_sale_quota || 0) <= 0 ||
    Number(record.flash_sale_limit_per_buyer || 0) <= 0
  ) return null;
  const price = Number(record.flash_sale_price);
  const regularPrice = Number(record.price);
  if (!Number.isFinite(price) || price <= 0 || price >= regularPrice) return null;
  const startsAt = record.flash_sale_starts_at ? new Date(record.flash_sale_starts_at).getTime() : null;
  const endsAt = record.flash_sale_ends_at ? new Date(record.flash_sale_ends_at).getTime() : null;
  if (startsAt !== null && (!Number.isFinite(startsAt) || now < startsAt)) return null;
  if (endsAt !== null && (!Number.isFinite(endsAt) || now >= endsAt)) return null;
  return price;
}

/** Timpa field produk mock dengan data live dari database (cocokkan via nama produk). */
export function applyLiveProduct(product: Product, live: ProductRecord[]): Product {
  const db = live.find(
    (p) => p.name && p.name.toLowerCase() === product.name.toLowerCase()
  );
  if (!db) return product;
  const images = [db.image_url, ...(db.images ?? [])].filter(Boolean) as string[];
  const storeCity =
    cityFromAddress(db.store_address) || product.store?.location || product.location || "Indonesia";
  const storeName = db.store_name?.trim() || product.store?.name || "Toko";
  const flashSalePrice = getFlashSalePrice(db);
  const regularPrice = Number(db.price) || product.price;
  return {
    ...product,
    badge: flashSalePrice ? "FLASH SALE" : product.badge,
    sellerId: db.seller_id || product.sellerId,
    name: db.name || product.name,
    rating: db.rating === undefined ? product.rating : Number(db.rating) || 0,
    reviewCount:
      db.review_count === undefined ? product.reviewCount : Number(db.review_count) || 0,
    location: storeCity,
    store: {
      name: storeName,
      location: storeCity,
      rating:
        db.store_rating === undefined
          ? product.store?.rating ?? 0
          : Number(db.store_rating) || 0,
      verified: product.store?.verified ?? true,
    },
    price: flashSalePrice ?? regularPrice,
    originalPrice: flashSalePrice ? regularPrice : product.originalPrice,
    discountPercent: flashSalePrice
      ? Math.round((1 - flashSalePrice / regularPrice) * 100)
      : product.discountPercent,
    stock: db.stock,
    category: db.category || product.category,
    description: db.description || product.description,
    image: db.image_url || images[0] || product.image,
    images: images.length ? images : product.images,
    weight: db.weight_kg ? `${db.weight_kg} kg` : product.weight,
    weightKg: db.weight_kg || product.weightKg,
    lengthCm: db.length_cm || product.lengthCm,
    widthCm: db.width_cm || product.widthCm,
    heightCm: db.height_cm || product.heightCm,
  };
}

export function applyLiveProducts(products: Product[], live: ProductRecord[]): Product[] {
  return products.map((p) => applyLiveProduct(p, live));
}

/** Katalog dari database saja; mock dipakai hanya saat API belum tersedia. */
export function liveCatalog(live: ProductRecord[]): Product[] {
  return live.filter((record) => record.status === "active").map(recordToProduct);
}

export function useLiveCatalog(fallback: Product[]): Product[] {
  const live = useLiveProducts();
  return live.length ? liveCatalog(live) : fallback;
}