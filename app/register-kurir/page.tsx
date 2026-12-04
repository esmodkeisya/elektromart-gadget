"use client";

import React, { useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Lock, Mail, MapPin, Phone, Truck, User, Eye, EyeOff } from "lucide-react";
import { localAuth } from "@/lib/localAuth";
import AuthLayout, { AuthField } from "@/components/auth/AuthLayout";

interface FormState {
  nama: string;
  email: string;
  telepon: string;
  area: string;
  kendaraan: string;
  plat: string;
  password: string;
  konfirmasi: string;
}

const initialForm: FormState = {
  nama: "",
  email: "",
  telepon: "",
  area: "",
  kendaraan: "Motor",
  plat: "",
  password: "",
  konfirmasi: "",
};

export default function RegisterKurirPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState<FormState>(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleChange = (field: keyof FormState) => (event: ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [field]: event.target.value }));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!form.nama.trim() || !form.email.trim() || !form.telepon.trim() || !form.password) {
      setError("Nama, email, telepon, dan password wajib diisi.");
      return;
    }
    if (form.password.length < 6) {
      setError("Password minimal 6 karakter.");
      return;
    }
    if (form.password !== form.konfirmasi) {
      setError("Konfirmasi password tidak cocok.");
      return;
    }

    setSubmitting(true);
    const { data, error: signUpError } = await localAuth.auth.signUp({
      email: form.email.trim(),
      password: form.password,
      options: {
        data: {
          role: "courier",
          full_name: form.nama.trim(),
          phone: form.telepon.trim(),
          service_area: form.area.trim(),
          vehicle_type: form.kendaraan.trim(),
          plate_number: form.plat.trim(),
        },
      },
    });
    setSubmitting(false);

    if (signUpError) {
      setError(signUpError.message);
      return;
    }

    const pending = (data as { pending?: boolean }).pending;
    if (pending) {
      setSuccess(true);
      return;
    }

    router.push("/courier/dashboard");
  }

  return (
    <AuthLayout
      mode="buyer"
      heading="Daftar sebagai Kurir"
      headingSubtitle="Lengkapi data Anda. Akun kurir akan aktif setelah disetujui admin."
    >
      {success ? (
        <div className="space-y-5 text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-8 w-8" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-navy-900">Pendaftaran berhasil</h2>
            <p className="mt-2 text-sm text-slate-500">
              Akun kurir Anda sedang menunggu aktivasi admin. Anda akan dapat masuk setelah akun diaktifkan.
            </p>
          </div>
          <button
            type="button"
            onClick={() => router.push("/login")}
            className="w-full rounded-xl bg-brand-blue py-3 text-sm font-bold text-white hover:bg-navy-900"
          >
            Kembali ke Login
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <AuthField
            label="Nama lengkap"
            icon={<User className="h-[18px] w-[18px]" />}
            placeholder="Nama sesuai identitas"
            value={form.nama}
            onChange={handleChange("nama")}
            disabled={submitting}
          />
          <AuthField
            label="Email"
            icon={<Mail className="h-[18px] w-[18px]" />}
            placeholder="nama@email.com"
            type="email"
            value={form.email}
            onChange={handleChange("email")}
            disabled={submitting}
          />
          <AuthField
            label="Nomor HP"
            icon={<Phone className="h-[18px] w-[18px]" />}
            placeholder="08xxxxxxxxxx"
            value={form.telepon}
            onChange={handleChange("telepon")}
            disabled={submitting}
          />
          <AuthField
            label="Area layanan"
            icon={<MapPin className="h-[18px] w-[18px]" />}
            placeholder="Kota / kabupaten"
            value={form.area}
            onChange={handleChange("area")}
            disabled={submitting}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <AuthField
              label="Kendaraan"
              icon={<Truck className="h-[18px] w-[18px]" />}
              placeholder="Motor / Mobil"
              value={form.kendaraan}
              onChange={handleChange("kendaraan")}
              disabled={submitting}
            />
            <div>
              <label className="mb-1.5 block text-[13px] font-semibold text-navy-900">Nomor polisi</label>
              <input
                value={form.plat}
                onChange={handleChange("plat")}
                placeholder="L 1234 XY"
                disabled={submitting}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-navy-900 outline-none transition placeholder:text-slate-400 focus:border-brand-blue focus:bg-white focus:ring-4 focus:ring-brand-blue/10"
              />
            </div>
          </div>
          <AuthField
            label="Password"
            icon={<Lock className="h-[18px] w-[18px]" />}
            placeholder="Minimal 6 karakter"
            type={showPassword ? "text" : "password"}
            value={form.password}
            onChange={handleChange("password")}
            disabled={submitting}
            rightIcon={
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="text-slate-400 hover:text-navy-900"
                aria-label="Tampilkan password"
              >
                {showPassword ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
              </button>
            }
          />
          <AuthField
            label="Konfirmasi password"
            icon={<Lock className="h-[18px] w-[18px]" />}
            placeholder="Ulangi password"
            type={showPassword ? "text" : "password"}
            value={form.konfirmasi}
            onChange={handleChange("konfirmasi")}
            disabled={submitting}
          />

          {error ? (
            <p className="rounded-lg bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-600">{error}</p>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-brand-blue py-3.5 text-sm font-bold text-white shadow-lg shadow-brand-blue/25 transition hover:bg-navy-900 disabled:opacity-60"
          >
            {submitting ? "Mendaftarkan..." : "Daftar sebagai Kurir"}
          </button>

          <p className="text-center text-sm text-slate-500">
            Sudah punya akun?{" "}
            <Link href="/login" className="font-semibold text-brand-blue hover:underline">
              Masuk
            </Link>
          </p>
        </form>
      )}
    </AuthLayout>
  );
}
