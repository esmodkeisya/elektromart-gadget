"use client";

import Link from "next/link";
import { Inter } from "next/font/google";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  ClipboardList,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageSearch,
  Truck,
  UserCircle,
  X,
} from "lucide-react";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { useLanguage } from "@/lib/i18n";
import {
  localAuth,
  PROFILE_UPDATED_EVENT,
  type ProfileUpdateData,
} from "@/lib/localAuth";

const inter = Inter({ subsets: ["latin"] });

const navigation = [
  { href: "/courier/dashboard", label: "courier.dashboard", icon: LayoutDashboard },
  { href: "/courier/available", label: "courier.available", icon: PackageSearch },
  { href: "/courier/shipments", label: "courier.shipments", icon: ClipboardList },
  { href: "/courier/profile", label: "courier.profile", icon: UserCircle },
];

const pageTitles: Record<string, string> = {
  "/courier/dashboard": "courier.dashboard",
  "/courier/available": "courier.available",
  "/courier/shipments": "courier.shipments",
  "/courier/profile": "courier.profile",
};

export default function CourierShell({ children }: { children: ReactNode }) {
  const { t } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [checking, setChecking] = useState(true);
  const [allowed, setAllowed] = useState(false);
  const [name, setName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function check() {
      const { data } = await localAuth.auth.getUser();
      if (!mounted) return;
      if (!data.user) {
        router.replace("/login");
        return;
      }
      const { data: profile } = await localAuth
        .from("profiles")
        .select("role, full_name, avatar_url, account_status")
        .eq("id", data.user.id)
        .maybeSingle();
      if (!mounted) return;
      if (profile?.role !== "courier") {
        const target =
          profile?.role === "admin"
            ? "/admin/dashboard"
            : profile?.role === "seller"
              ? "/seller/dashboard"
              : "/beranda";
        router.replace(target);
        return;
      }
      if (profile.account_status && profile.account_status !== "active") {
        await localAuth.auth.signOut();
        router.replace("/login");
        return;
      }
      setName(profile.full_name || data.user.email?.split("@")[0] || "");
      setAvatarUrl(profile.avatar_url || null);
      setAllowed(true);
      setChecking(false);
    }
    void check();
    function handleProfileUpdated(event: Event) {
      const profile = (event as CustomEvent<ProfileUpdateData>).detail;
      if (profile?.full_name !== undefined) setName(profile.full_name || "");
      if (profile?.avatar_url !== undefined) setAvatarUrl(profile.avatar_url);
      if (profile?.full_name === undefined && profile?.avatar_url === undefined) void check();
    }
    window.addEventListener(PROFILE_UPDATED_EVENT, handleProfileUpdated);
    return () => {
      mounted = false;
      window.removeEventListener(PROFILE_UPDATED_EVENT, handleProfileUpdated);
    };
  }, [router]);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  async function logout() {
    await localAuth.auth.signOut();
    router.push("/beranda");
  }

  if (checking) {
    return (
      <div className={`${inter.className} flex min-h-screen items-center justify-center bg-seller-canvas`}>
        <div className="flex flex-col items-center gap-3 text-sm text-seller-muted">
          <Truck className="h-8 w-8 animate-pulse text-seller-navy" />
          {t("courier.loadingAccess")}
        </div>
      </div>
    );
  }

  if (!allowed) return null;

  const activeHref = navigation.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))?.href;
  const title = t(pageTitles[activeHref || ""] || "courier.dashboard");

  return (
    <div className={`${inter.className} flex min-h-screen bg-seller-canvas`}>
      {drawerOpen ? (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label={t("courier.menu")}>
          <button
            type="button"
            aria-label={t("courier.closeMenu")}
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-0 h-full w-full bg-slate-900/60"
          />
          <div className="absolute left-0 top-0 flex h-full w-[min(18rem,86vw)] flex-col bg-seller-navy text-white shadow-2xl">
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-5">
              <span>
                <span className="block text-[17px] font-bold leading-tight">ElektroMart</span>
              </span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label={t("courier.closeMenu")}
                className="flex h-11 w-11 items-center justify-center rounded-full text-white hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
              {navigation.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium ${
                      active ? "bg-seller-active text-white" : "text-white/70 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <Icon size={18} strokeWidth={1.8} />
                    {t(item.label)}
                  </Link>
                );
              })}
              <div className="my-3 border-t border-white/10" />
              <Link
                href="/beranda"
                className="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium text-white/70 hover:bg-white/10 hover:text-white"
              >
                <Home size={18} strokeWidth={1.8} /> {t("courier.backHome")}
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14px] font-medium text-white/70 hover:bg-white/10 hover:text-white"
              >
                <LogOut size={18} strokeWidth={1.8} /> {t("logout")}
              </button>
            </nav>
          </div>
        </div>
      ) : null}

      <aside className="hidden w-[240px] shrink-0 flex-col bg-seller-navy px-4 py-6 text-white lg:flex">
        <Link href="/courier/dashboard" className="mb-10 block px-3">
          <span className="block text-[20px] font-bold leading-tight tracking-tight">ElektroMart</span>
        </Link>
        <nav className="space-y-1">
          {navigation.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium transition-colors ${
                  active ? "bg-seller-active text-white" : "text-white/70 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon size={18} strokeWidth={1.8} />
                {t(item.label)}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto border-t border-white/10 pt-4">
          <Link
            href="/beranda"
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium text-white/70 hover:bg-white/10 hover:text-white"
          >
            <Home size={18} strokeWidth={1.8} /> {t("courier.backHome")}
          </Link>
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#E8ECF3] bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label={t("courier.menu")}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E4E8F1] text-seller-ink lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-lg font-bold text-seller-ink">{title}</h1>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <LanguageSwitcher variant="light" />
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-seller-ink">{name || t("courier.profile")}</p>
              <p className="text-[11px] text-seller-muted">{t("courier.role")}</p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-[#E8F0FE] text-seller-navy">
              {avatarUrl ? (
                <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <UserCircle className="h-6 w-6" />
              )}
            </span>
            <button
              type="button"
              onClick={() => void logout()}
              className="hidden h-10 items-center gap-2 rounded-xl border border-[#E4E8F1] px-3 text-[13px] font-semibold text-seller-ink hover:bg-slate-50 sm:flex"
            >
              <LogOut className="h-4 w-4" /> {t("logout")}
            </button>
          </div>
        </header>
        {children}
      </main>
    </div>
  );
}
