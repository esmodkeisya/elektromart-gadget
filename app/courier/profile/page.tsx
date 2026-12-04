"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { AlertTriangle, Camera, CheckCircle2, Loader2, Mail, Phone, Save, Trash2, Truck, UserCircle } from "lucide-react";
import { api, type CourierProfileRecord, type UserProfile } from "@/lib/api";
import { localAuth, notifyProfileUpdated } from "@/lib/localAuth";
import { useLanguage } from "@/lib/i18n";

export default function CourierProfilePage() {
  const { t } = useLanguage();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [courier, setCourier] = useState<CourierProfileRecord | null>(null);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const photoInput = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api<{ profile: UserProfile; courier: CourierProfileRecord; email: string | null }>("/api/courier/profile");
      setProfile(data.profile);
      setCourier(data.courier);
      setEmail(data.email || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("courier.profileLoadError"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save() {
    if (!profile) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const data = await api<{ profile: UserProfile; courier: CourierProfileRecord }>("/api/courier/profile", {
        method: "PATCH",
        body: JSON.stringify({
          full_name: profile.full_name,
          phone: profile.phone,
          vehicle_type: courier?.vehicle_type,
          vehicle_brand: courier?.vehicle_brand,
          plate_number: courier?.plate_number,
          service_area: courier?.service_area,
          is_available: courier?.is_available,
        }),
      });
      setProfile(data.profile);
      setCourier(data.courier);
      notifyProfileUpdated(data.profile);
      setMessage(t("courier.profileSaved"));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("courier.profileSaveError"));
    } finally {
      setSaving(false);
    }
  }

  async function changePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 2 * 1024 * 1024) {
      setError(t("courier.photoInvalid"));
      event.target.value = "";
      return;
    }

    setUploadingPhoto(true);
    setError("");
    setMessage("");
    try {
      const { data: sessionData } = await localAuth.auth.getSession();
      const userId = sessionData.session?.user?.id;
      if (!userId) throw new Error(t("courier.sessionMissing"));

      const extension = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      const path = `${userId}/courier-avatar-${Date.now()}.${extension}`;
      const { data: uploaded, error: uploadError } = await localAuth.storage
        .from("avatars")
        .upload(path, file, { contentType: file.type });
      if (uploadError) throw new Error(uploadError.message);
      if (!uploaded) throw new Error(t("courier.photoNotUploaded"));

      const saved = await api<{ profile: UserProfile; courier: CourierProfileRecord }>("/api/courier/profile", {
        method: "PATCH",
        body: JSON.stringify({ avatar_url: uploaded.publicUrl }),
      });
      setProfile(saved.profile);
      notifyProfileUpdated(saved.profile);
      setMessage(t("courier.photoUploaded"));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("courier.photoUploadFailed"));
    } finally {
      setUploadingPhoto(false);
      event.target.value = "";
    }
  }

  async function removePhoto() {
    setUploadingPhoto(true);
    setError("");
    setMessage("");
    try {
      const saved = await api<{ profile: UserProfile; courier: CourierProfileRecord }>("/api/courier/profile", {
        method: "PATCH",
        body: JSON.stringify({ avatar_url: null }),
      });
      setProfile(saved.profile);
      notifyProfileUpdated(saved.profile);
      setMessage(t("courier.photoRemoved"));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("courier.photoRemoveFailed"));
    } finally {
      setUploadingPhoto(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 px-4 py-20 text-sm text-seller-muted">
        <Loader2 className="h-5 w-5 animate-spin" /> {t("courier.loading")}
      </div>
    );
  }

  return (
    <div className="px-4 pb-10 pt-5 sm:px-6 lg:px-8">
      <div className="mb-5">
        <h2 className="text-xl font-bold text-seller-ink">{t("courier.profile")}</h2>
        <p className="mt-1 text-sm text-seller-muted">{t("courier.profileHint")}</p>
      </div>

      {error ? (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#F5C2C7] bg-[#FDECEC] px-4 py-3 text-sm text-[#B42318]">
          <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
        </div>
      ) : null}
      {message ? (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-sm text-[#166534]">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> {message}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-2xl border border-[#E8ECF3] bg-white p-5 shadow-sm lg:col-span-2">
          <h3 className="mb-4 flex items-center gap-2 text-base font-bold text-seller-ink">
            <UserCircle className="h-4 w-4" /> {t("courier.personalInfo")}
          </h3>
          <div className="mb-5 flex flex-wrap items-center gap-4">
            <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-[#E8F0FE] text-seller-navy">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt={t("courier.profile")} className="h-full w-full object-cover" />
              ) : (
                <UserCircle className="h-10 w-10" />
              )}
            </div>
            <div>
              <input
                ref={photoInput}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={changePhoto}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => photoInput.current?.click()}
                disabled={uploadingPhoto}
                className="flex items-center gap-2 rounded-lg border border-[#D8DFEC] px-3 py-2 text-sm font-semibold text-seller-ink hover:bg-slate-50 disabled:opacity-60"
              >
                {uploadingPhoto ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                {t("courier.editPhoto")}
              </button>
              {profile?.avatar_url ? (
                <button
                  type="button"
                  onClick={() => void removePhoto()}
                  disabled={uploadingPhoto}
                  className="mt-2 flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-700 disabled:opacity-60"
                >
                  <Trash2 className="h-3.5 w-3.5" /> {t("courier.removePhoto")}
                </button>
              ) : (
                <p className="mt-2 text-xs text-seller-muted">{t("courier.photoRequirements")}</p>
              )}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-seller-ink">{t("courier.fullName")}</span>
              <input
                value={profile?.full_name || ""}
                onChange={(event) => setProfile((prev) => (prev ? { ...prev, full_name: event.target.value } : prev))}
                className="h-11 w-full rounded-xl border border-[#E4E8F1] px-3 text-sm text-seller-ink outline-none focus:border-seller-navy"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-seller-ink">{t("courier.phoneNumber")}</span>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={profile?.phone || ""}
                  onChange={(event) => setProfile((prev) => (prev ? { ...prev, phone: event.target.value } : prev))}
                  className="h-11 w-full rounded-xl border border-[#E4E8F1] pl-9 pr-3 text-sm text-seller-ink outline-none focus:border-seller-navy"
                />
              </div>
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-sm font-semibold text-seller-ink">{t("courier.emailLocked")}</span>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input value={email} readOnly className="h-11 w-full rounded-xl border border-[#E4E8F1] bg-slate-50 pl-9 pr-3 text-sm text-seller-muted" />
              </div>
            </label>
          </div>
        </section>

        <section className="rounded-2xl border border-[#E8ECF3] bg-white p-5 shadow-sm">
          <h3 className="mb-4 flex items-center gap-2 text-base font-bold text-seller-ink">
            <Truck className="h-4 w-4" /> {t("courier.statusTitle")}
          </h3>
          <label className="flex items-center justify-between gap-3 rounded-xl bg-[#F7F9FC] px-3 py-3">
            <span>
              <span className="block text-sm font-semibold text-seller-ink">{t("courier.acceptingTasks")}</span>
              <span className="block text-xs text-seller-muted">{t("courier.availabilityHint")}</span>
            </span>
            <input
              type="checkbox"
              checked={Boolean(courier?.is_available)}
              onChange={(event) => setCourier((prev) => (prev ? { ...prev, is_available: event.target.checked } : prev))}
              className="h-5 w-5 accent-[#0B3B66]"
            />
          </label>
          <p className="mt-3 text-xs text-seller-muted">
            {t("courier.completedDeliveries")}: <span className="font-bold text-seller-ink">{courier?.total_deliveries || 0}</span>
          </p>
        </section>

        <section className="rounded-2xl border border-[#E8ECF3] bg-white p-5 shadow-sm lg:col-span-2">
          <h3 className="mb-4 flex items-center gap-2 text-base font-bold text-seller-ink">
            <Truck className="h-4 w-4" /> {t("courier.vehicleAndArea")}
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-seller-ink">{t("courier.vehicleType")}</span>
              <input
                value={courier?.vehicle_type || ""}
                onChange={(event) => setCourier((prev) => (prev ? { ...prev, vehicle_type: event.target.value } : prev))}
                placeholder={t("courier.vehicleTypePlaceholder")}
                className="h-11 w-full rounded-xl border border-[#E4E8F1] px-3 text-sm text-seller-ink outline-none focus:border-seller-navy"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-seller-ink">{t("courier.vehicleBrand")}</span>
              <input
                value={courier?.vehicle_brand || ""}
                onChange={(event) => setCourier((prev) => (prev ? { ...prev, vehicle_brand: event.target.value } : prev))}
                placeholder={t("courier.vehicleBrandPlaceholder")}
                className="h-11 w-full rounded-xl border border-[#E4E8F1] px-3 text-sm text-seller-ink outline-none focus:border-seller-navy"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-seller-ink">{t("courier.plateNumber")}</span>
              <input
                value={courier?.plate_number || ""}
                onChange={(event) => setCourier((prev) => (prev ? { ...prev, plate_number: event.target.value } : prev))}
                placeholder={t("courier.plateNumberPlaceholder")}
                className="h-11 w-full rounded-xl border border-[#E4E8F1] px-3 text-sm text-seller-ink outline-none focus:border-seller-navy"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-seller-ink">{t("courier.serviceArea")}</span>
              <input
                value={courier?.service_area || ""}
                onChange={(event) => setCourier((prev) => (prev ? { ...prev, service_area: event.target.value } : prev))}
                placeholder={t("courier.serviceAreaPlaceholder")}
                className="h-11 w-full rounded-xl border border-[#E4E8F1] px-3 text-sm text-seller-ink outline-none focus:border-seller-navy"
              />
            </label>
          </div>
          <button
            type="button"
            onClick={() => void save()}
            disabled={saving}
            className="mt-5 flex items-center gap-2 rounded-xl bg-seller-navy px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {t("courier.saveProfile")}
          </button>
        </section>
      </div>
    </div>
  );
}
