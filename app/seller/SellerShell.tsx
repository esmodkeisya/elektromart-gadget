"use client";

import Link from "next/link";
import { Inter } from "next/font/google";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import {
  CircleHelp,
  LayoutGrid,
  Home,
  Package,
  ShoppingCart,
  Wallet,
  Flag,
  MessageCircle,
  Menu,
  X,
  UserCircle,
  LogOut,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { localAuth } from "@/lib/localAuth";
import TopBar from "./components/TopBar";

const inter = Inter({ subsets: ["latin"] });

const navigation = [
  { href: "/seller/dashboard", labelKey: "home", icon: LayoutGrid },
  { href: "/seller/produk", labelKey: "products", icon: Package },
  { href: "/seller/pesanan", labelKey: "admin.orders", icon: ShoppingCart },
  { href: "/seller/chat", labelKey: "chat.messages", icon: MessageCircle },
  { href: "/seller/laporan", labelKey: "report.notifications", icon: Flag },
  { href: "/seller/finance", labelKey: "seller.finance", icon: Wallet },
];

const drawerNavigation = [
  { href: "/seller/dashboard", labelKey: "seller.dashboardHome", icon: LayoutGrid },
  { href: "/seller/produk", labelKey: "products", icon: Package },
  { href: "/seller/pesanan", labelKey: "admin.orders", icon: ShoppingCart },
  { href: "/seller/chat", labelKey: "chat.messages", icon: MessageCircle },
  { href: "/seller/laporan", labelKey: "report.notifications", icon: Flag },
  { href: "/seller/finance", labelKey: "seller.finance", icon: Wallet },
  { href: "/seller/profile", labelKey: "profile", icon: UserCircle },
];

const drawerLinkClass =
  "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange";

export default function SellerShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useLanguage();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);

  const pageTitle = pathname === "/seller/dashboard" || pathname === "/seller"
    ? t("seller.dashboardHome")
    : pathname.startsWith("/seller/produk")
      ? t("products")
      : pathname.startsWith("/seller/pesanan")
        ? t("admin.orders")
        : pathname.startsWith("/seller/chat")
          ? t("chat.messages")
          : pathname.startsWith("/seller/laporan")
            ? t("report.notifications")
            : pathname.startsWith("/seller/finance")
              ? t("seller.finance")
              : pathname.startsWith("/seller/profile")
                ? t("profile")
                : t("seller.sellerCentral");

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setDrawerOpen(false);
    }

    document.addEventListener("keydown", handleEscape);
    drawerCloseRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleEscape);
      menuButtonRef.current?.focus();
    };
  }, [drawerOpen]);

  function trapDrawerFocus(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab") return;
    const focusable = drawerRef.current?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    if (!focusable || focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  async function logout() {
    await localAuth.auth.signOut();
    setDrawerOpen(false);
    router.push("/beranda");
  }

  return (
    <div className={`${inter.className} flex min-h-screen flex-col bg-seller-canvas lg:h-screen lg:flex-row lg:overflow-hidden`}>
      {drawerOpen ? (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu seller">
          <button
            type="button"
            aria-label="Tutup menu"
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-0 h-full w-full animate-backdrop-fade bg-slate-900/60"
          />

          <div
            ref={drawerRef}
            onKeyDown={trapDrawerFocus}
            className="absolute left-0 top-0 flex h-full w-[min(18rem,86vw)] animate-drawer-slide-left flex-col bg-seller-navy text-white shadow-2xl"
          >
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-5">
              <span>
                <span className="block text-[17px] font-bold leading-tight">ElektroMart</span>
                <span className="block text-[11px] font-medium text-white/60">{t("seller.sellerCentral")}</span>
              </span>
              <button
                ref={drawerCloseRef}
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Tutup menu"
                className="flex h-11 w-11 items-center justify-center rounded-full text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
              <nav className="space-y-1">
                {drawerNavigation.map((item) => {
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setDrawerOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={`${drawerLinkClass} ${active ? "bg-seller-active text-white" : "text-white/70 hover:bg-white/8 hover:text-white"}`}
                    >
                      <Icon size={18} strokeWidth={1.8} />
                      {t(item.labelKey)}
                    </Link>
                  );
                })}
              </nav>

              <div className="my-4 border-t border-white/10" />

              <nav className="space-y-1">
                <Link
                  href="/beranda"
                  onClick={() => setDrawerOpen(false)}
                  className={`${drawerLinkClass} text-white/70 hover:bg-white/8 hover:text-white`}
                >
                  <Home size={18} strokeWidth={1.8} />
                  {t("seller.backToStore")}
                </Link>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className={`${drawerLinkClass} w-full text-left text-white/70 hover:bg-white/8 hover:text-white`}
                >
                  <LogOut size={18} strokeWidth={1.8} />
                  {t("logout")}
                </button>
              </nav>
            </div>
          </div>
        </div>
      ) : null}

      <aside className="hidden h-full w-[240px] shrink-0 flex-col bg-seller-navy px-4 py-6 text-white lg:flex">
        <Link href="/seller/dashboard" className="mb-10 block px-3">
          <span className="block text-[20px] font-bold leading-tight tracking-tight">ElektroMart</span>
          <span className="mt-1 block text-[12px] font-medium text-white/55">{t("seller.sellerCentral")}</span>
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
                  active ? "bg-seller-active text-white" : "text-white/70 hover:bg-white/8 hover:text-white"
                }`}
              >
                <Icon size={18} strokeWidth={1.8} />
                {t(item.labelKey)}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto border-t border-white/10 pt-4">
          <Link href="/bantuan-penjual" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium text-white/70 hover:bg-white/8 hover:text-white">
            <CircleHelp size={18} strokeWidth={1.8} /> {t("helpCenter")}
          </Link>
          <Link href="/beranda" className="mt-0.5 flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium text-white/70 hover:bg-white/8 hover:text-white">
            <Home size={18} strokeWidth={1.8} /> {t("admin.backHome")}
          </Link>
        </div>
      </aside>

      <main className="min-w-0 flex-1 lg:overflow-y-auto">
        <TopBar
          title={pageTitle}
          drawerOpen={drawerOpen}
          onMenuClick={() => setDrawerOpen((open) => !open)}
          menuButtonRef={menuButtonRef}
        />
        {children}
      </main>
    </div>
  );
}
