"use client";

import { FormEvent, useEffect, useState } from "react";
import { Loader2, Pencil, Trash2, Truck } from "lucide-react";
import TopBar from "../components/TopBar";
import AdminAvatar from "../components/AdminAvatar";
import { useLanguage } from "@/lib/i18n";
import { api, type UserProfile } from "@/lib/api";

type CourierForm = {
  full_name: string;
  email: string;
  password: string;
  phone: string;
  service_area: string;
  vehicle_type: string;
  vehicle_brand: string;
  plate_number: string;
  account_status: string;
  is_available: boolean;
};

const emptyForm: CourierForm = {
  full_name: "",
  email: "",
  password: "",
  phone: "",
  service_area: "",
  vehicle_type: "Motor",
  vehicle_brand: "",
  plate_number: "",
  account_status: "active",
  is_available: true,
};

const STATUS_OPTIONS = [
  { value: "active", label: "Aktif" },
  { value: "pending", label: "Menunggu Aktivasi" },
  { value: "suspended", label: "Nonaktif" },
];

export default function AdminCouriers() {
  const { t } = useLanguage();
  const [couriers, setCouriers] = useState<UserProfile[]>([]);
  const [form, setForm] = useState<CourierForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    setLoading(true);
    try {
      const data = await api<{ users: UserProfile[] }>("/api/users?role=courier");
      setCouriers(data.users || []);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("api.unavailable"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  function startCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setMessage("");
    setOpen(true);
  }

  function startEdit(c: UserProfile) {
    setEditingId(c.id);
    setForm({
      full_name: c.full_name || "",
      email: c.email || "",
      password: "",
      phone: c.phone || "",
      service_area: c.service_area || "",
      vehicle_type: c.vehicle_type || "",
      vehicle_brand: c.vehicle_brand || "",
      plate_number: c.plate_number || "",
      account_status: c.account_status || "active",
      is_available: Boolean(c.is_available),
    });
    setMessage("");
    setOpen(true);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload: Record<string, unknown> = {
        full_name: form.full_name,
        phone: form.phone,
        account_status: form.account_status,
        service_area: form.service_area,
        vehicle_type: form.vehicle_type,
        vehicle_brand: form.vehicle_brand,
        plate_number: form.plate_number,
        is_available: form.is_available,
      };
      if (editingId) {
        payload.email = form.email;
        await api(`/api/users/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await api("/api/users", {
          method: "POST",
          body: JSON.stringify({
            ...payload,
            email: form.email,
            password: form.password,
            role: "courier",
          }),
        });
      }
      setOpen(false);
      setMessage(editingId ? "Data kurir berhasil diperbarui." : "Akun kurir berhasil dibuat.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("api.unavailable"));
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(c: UserProfile) {
    const nextStatus = c.account_status === "active" ? "suspended" : "active";
    setError("");
    try {
      await api(`/api/users/${c.id}`, {
        method: "PATCH",
        body: JSON.stringify({ account_status: nextStatus }),
      });
      setMessage(nextStatus === "active" ? "Akun kurir diaktifkan." : "Akun kurir dinonaktifkan.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("api.unavailable"));
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Hapus akun kurir ini? Tindakan ini tidak dapat dibatalkan.")) return;
    setError("");
    try {
      await api(`/api/users/${id}`, { method: "DELETE" });
      setMessage("Akun kurir dihapus.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("api.unavailable"));
    }
  }

  function statusBadge(status: string | null) {
    if (status === "active") return "bg-[#E9F8EF] text-[#16A34A]";
    if (status === "pending") return "bg-[#FFF4E5] text-[#D97706]";
    return "bg-[#FDECEC] text-[#E11D48]";
  }

  function statusLabel(status: string | null) {
    return STATUS_OPTIONS.find((option) => option.value === status)?.label || "Nonaktif";
  }

  return (
    <div className="min-h-full bg-admin-canvas">
      <TopBar placeholder="Cari kurir..." />
      <div className="px-4 pb-10 pt-7 sm:px-8">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-[26px] font-bold tracking-tight text-admin-ink sm:text-[28px]">Kelola Kurir</h1>
            <p className="mt-1 text-sm text-admin-muted">
              Buat, aktifkan, dan atur data akun kurir pengiriman.
            </p>
          </div>
          <button
            type="button"
            onClick={startCreate}
            className="rounded-xl bg-admin-navy px-4 py-2.5 text-sm font-semibold text-white"
          >
            Tambah Kurir
          </button>
        </div>

        {message ? <p className="mb-4 text-sm text-emerald-600">{message}</p> : null}
        {error ? <p className="mb-4 text-sm text-red-600">{error}</p> : null}

        {open ? (
          <form onSubmit={submit} className="mb-5 grid gap-3 rounded-2xl bg-white p-5 shadow-card sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-admin-muted">Nama lengkap</span>
              <input
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="h-11 w-full rounded-lg border px-3 text-sm"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-admin-muted">Email</span>
              <input
                required
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="h-11 w-full rounded-lg border px-3 text-sm"
              />
            </label>
            {!editingId ? (
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-admin-muted">Password awal</span>
                <input
                  required
                  minLength={6}
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Minimal 6 karakter"
                  className="h-11 w-full rounded-lg border px-3 text-sm"
                />
              </label>
            ) : null}
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-admin-muted">Nomor HP</span>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="h-11 w-full rounded-lg border px-3 text-sm"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-admin-muted">Area layanan</span>
              <input
                value={form.service_area}
                onChange={(e) => setForm({ ...form, service_area: e.target.value })}
                placeholder="Kota / kabupaten"
                className="h-11 w-full rounded-lg border px-3 text-sm"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-admin-muted">Jenis kendaraan</span>
              <input
                value={form.vehicle_type}
                onChange={(e) => setForm({ ...form, vehicle_type: e.target.value })}
                placeholder="Motor / Mobil"
                className="h-11 w-full rounded-lg border px-3 text-sm"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-admin-muted">Merek / model</span>
              <input
                value={form.vehicle_brand}
                onChange={(e) => setForm({ ...form, vehicle_brand: e.target.value })}
                className="h-11 w-full rounded-lg border px-3 text-sm"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-admin-muted">Nomor polisi</span>
              <input
                value={form.plate_number}
                onChange={(e) => setForm({ ...form, plate_number: e.target.value })}
                className="h-11 w-full rounded-lg border px-3 text-sm"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-admin-muted">Status akun</span>
              <select
                value={form.account_status}
                onChange={(e) => setForm({ ...form, account_status: e.target.value })}
                className="h-11 w-full rounded-lg border px-3 text-sm"
              >
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm font-medium text-admin-ink">
              <input
                type="checkbox"
                checked={form.is_available}
                onChange={(e) => setForm({ ...form, is_available: e.target.checked })}
                className="h-4 w-4 accent-[#0B3B66]"
              />
              Siap menerima tugas
            </label>
            <div className="flex gap-2 sm:col-span-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-admin-navy px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {saving ? "Menyimpan..." : t("admin.saveChanges")}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-xl border px-4 py-2.5 text-sm font-semibold"
              >
                {t("admin.cancel")}
              </button>
            </div>
          </form>
        ) : null}

        <div className="rounded-2xl border border-[#EEF1F6] bg-white p-4 sm:p-5">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-admin-muted">
              <Loader2 className="h-5 w-5 animate-spin" /> Memuat akun kurir...
            </div>
          ) : couriers.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-16 text-center">
              <Truck className="h-10 w-10 text-slate-300" />
              <p className="font-semibold text-admin-ink">Belum ada akun kurir</p>
              <p className="max-w-sm text-sm text-admin-muted">
                Tambahkan akun kurir atau setujui pendaftaran kurir yang masuk.
              </p>
              <button
                type="button"
                onClick={startCreate}
                className="rounded-xl bg-admin-navy px-4 py-2.5 text-sm font-semibold text-white"
              >
                Tambah Kurir
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#EEF1F6]">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead>
                  <tr className="bg-[#F4F6FA] text-[13px] text-admin-ink">
                    <th className="px-4 py-3 font-semibold">Kurir</th>
                    <th className="px-4 py-3 font-semibold">Kontak</th>
                    <th className="px-4 py-3 font-semibold">Kendaraan</th>
                    <th className="px-4 py-3 font-semibold">Area</th>
                    <th className="px-4 py-3 font-semibold">Pengiriman</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">{t("admin.actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {couriers.map((c) => (
                    <tr key={c.id} className="border-t border-[#F1F4F8]">
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3">
                          <AdminAvatar src={c.avatar_url} alt={c.full_name || c.email || ""} className="h-10 w-10 shrink-0" />
                          <div>
                            <p className="font-semibold text-admin-ink">{c.full_name || "-"}</p>
                            <p className="text-xs text-admin-muted">{c.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 text-admin-ink">{c.phone || "-"}</td>
                      <td className="px-4 text-admin-ink">
                        <p>{[c.vehicle_type, c.vehicle_brand].filter(Boolean).join(" · ") || "-"}</p>
                        <p className="text-xs text-admin-muted">{c.plate_number || "-"}</p>
                      </td>
                      <td className="px-4 text-admin-ink">{c.service_area || "-"}</td>
                      <td className="px-4 text-admin-ink">{c.total_deliveries || 0}x selesai</td>
                      <td className="px-4">
                        <div className="flex flex-col gap-1">
                          <span className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${statusBadge(c.account_status)}`}>
                            {statusLabel(c.account_status)}
                          </span>
                          {c.account_status === "active" ? (
                            <span className="text-[11px] text-admin-muted">
                              {c.is_available ? "Siap tugas" : "Tidak siap"}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void toggleActive(c)}
                            className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                              c.account_status === "active"
                                ? "bg-[#FDECEC] text-[#E11D48]"
                                : "bg-[#E9F8EF] text-[#16A34A]"
                            }`}
                          >
                            {c.account_status === "active" ? "Nonaktifkan" : "Aktifkan"}
                          </button>
                          <button
                            type="button"
                            onClick={() => startEdit(c)}
                            className="text-admin-muted"
                            aria-label={t("admin.editUser")}
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => void remove(c.id)}
                            className="text-red-500"
                            aria-label={t("admin.deleteUser")}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
