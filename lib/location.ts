/** Ambil nama kota/kabupaten dari alamat toko yang tersimpan di database. */
export function cityFromAddress(address?: string | null): string {
  const raw = String(address || "").trim();
  if (!raw) return "";
  const parts = raw
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  if (!parts.length) return "";
  const cityPart = parts.find((part) => /^(Kota|Kabupaten)\s+/i.test(part));
  const candidate = cityPart || (parts.length >= 2 ? parts[parts.length - 2] : parts[0]);
  return candidate
    .replace(/\s+\d{5}$/, "")
    .replace(/^(Kota|Kabupaten)\s+/i, "")
    .trim();
}

export function storeLocationLabel(address?: string | null): string {
  return cityFromAddress(address) || "Indonesia";
}
