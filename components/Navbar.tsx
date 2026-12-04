"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Search,
  MessageCircle,
  ShoppingCart,
  Menu,
  X,
  UserCircle,
  LayoutGrid,
  User as UserIcon,
  Home,
  Flame,
  CircleHelp,
  LogIn,
  LogOut,
} from "lucide-react";
import {
  localAuth,
  PROFILE_UPDATED_EVENT,
  type ProfileUpdateData,
} from "@/lib/localAuth";
import { getAllProducts } from "@/lib/data";
import { useLiveProducts } from "@/hooks/useLiveProducts";
import { useLanguage } from "@/lib/i18n";
import { useCart } from "@/lib/CartContext";
import LanguageSwitcher from "@/components/LanguageSwitcher";

function isNavActive(href: string, pathname: string) {
  if (href === "/beranda") return pathname === "/beranda" || pathname === "/";
  if (href.startsWith("/kategori")) return pathname.startsWith("/kategori");
  if (href.startsWith("/flash-sale")) return pathname.startsWith("/flash-sale");
  if (href.startsWith("/bantuan")) return pathname.startsWith("/bantuan");
  return pathname === href;
}

function navLinkClassName(href: string, pathname: string, mobile = false) {
  const active = isNavActive(href, pathname);
  const base = mobile
    ? "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange"
    : "transition-colors";

  if (active) {
    return mobile
      ? `${base} bg-brand-orange/15 font-semibold text-brand-orange`
      : `${base} font-semibold text-brand-orange`;
  }

  return mobile
    ? `${base} text-slate-200 hover:bg-white/10 hover:text-white`
    : `${base} text-slate-200 hover:text-white`;
}

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange focus-visible:ring-offset-2 focus-visible:ring-offset-navy-900";

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [userRole, setUserRole] = useState<"admin" | "seller" | "buyer" | "courier" | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchError, setSearchError] = useState("");
  const accountRef = useRef<HTMLDivElement>(null);
  const hamburgerRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  const router = useRouter();
  const liveProducts = useLiveProducts();
  const { language, t } = useLanguage();
  const { itemCount } = useCart();
  const navLinks = [
    { label: t("home"), href: "/beranda", icon: Home },
    { label: t("categories"), href: "/kategori/semua", icon: LayoutGrid },
    { label: t("flashSale"), href: "/flash-sale", icon: Flame },
    { label: t("help"), href: "/bantuan", icon: CircleHelp },
  ];

  const isAdmin = userRole === "admin" || userEmail === "esmodkeisya@gmail.com";
  const accountHref =
    isAdmin
      ? "/admin/dashboard"
      : userRole === "seller"
        ? "/seller/dashboard"
        : userRole === "courier"
          ? "/courier/dashboard"
          : "/profil";
  const accountLabel =
    userRole === "buyer" || userRole === "courier" ? t("profile") : t("dashboard");
  const roleLabel =
    userRole === "seller"
      ? t("auth.seller")
      : userRole === "admin"
        ? t("auth.admin")
        : userRole === "courier"
          ? "Kurir"
          : t("profile.roleBuyer");

  useEffect(() => {
    let mounted = true;
    let loadVersion = 0;
    async function loadUser() {
      const currentVersion = ++loadVersion;
      const { data } = await localAuth.auth.getUser();
      if (!mounted || currentVersion !== loadVersion) return;
      if (!data.user) {
        setUserName("");
        setUserEmail("");
        setUserRole(null);
        setAvatarUrl(null);
        return;
      }
      const email = data.user.email ?? "";
      setUserEmail(email);
      setUserName(data.user.user_metadata?.full_name || email.split("@")[0] || t("profile"));
      const { data: profile } = await localAuth.from("profiles").select("avatar_url, full_name, role").eq("id", data.user.id).maybeSingle();
      if (mounted && currentVersion === loadVersion) {
        setAvatarUrl(profile?.avatar_url ?? null);
        if (profile?.full_name) setUserName(profile.full_name);
        setUserRole(profile?.role === "admin" || profile?.role === "seller" || profile?.role === "buyer" || profile?.role === "courier" ? profile.role : null);
      }
    }
    void loadUser();
    const { data: listener } = localAuth.auth.onAuthStateChange(() => void loadUser());
    function handleProfileUpdated(event: Event) {
      const profile = (event as CustomEvent<ProfileUpdateData>).detail;
      if (profile?.full_name !== undefined) setUserName(profile.full_name || t("profile"));
      if (profile?.avatar_url !== undefined) setAvatarUrl(profile.avatar_url);
      if (profile?.full_name === undefined && profile?.avatar_url === undefined) void loadUser();
    }
    window.addEventListener(PROFILE_UPDATED_EVENT, handleProfileUpdated);
    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
      window.removeEventListener(PROFILE_UPDATED_EVENT, handleProfileUpdated);
    };
  }, [language, t]);

  useEffect(() => {
    setMenuOpen(false);
    setProfileOpen(false);
  }, [pathname]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (!accountRef.current?.contains(event.target as Node)) setProfileOpen(false);
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }

    document.addEventListener("keydown", handleEscape);
    drawerCloseRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleEscape);
      hamburgerRef.current?.focus();
    };
  }, [menuOpen]);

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
    setProfileOpen(false);
    setMenuOpen(false);
    setUserName("");
    setUserEmail("");
    setUserRole(null);
    setAvatarUrl(null);
  }

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    const term = searchQuery.trim().toLowerCase();
    if (!term) return;

    const liveMatch = liveProducts.find((product) =>
      (product.name || "").toLowerCase().includes(term),
    );
    if (liveMatch) {
      setSearchError("");
      setMenuOpen(false);
      router.push(`/produk/${liveMatch.id}`);
      return;
    }

    const mockMatch = getAllProducts().find((product) =>
      product.name.toLowerCase().includes(term),
    );
    if (mockMatch) {
      setSearchError("");
      setMenuOpen(false);
      router.push(`/produk/${mockMatch.id}`);
      return;
    }

    setSearchError(t("search.noResult"));
  }

  return (
    <header className="relative z-50 bg-navy-900/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-2 gap-y-2 px-3 py-3 sm:flex-nowrap sm:gap-x-4 sm:px-6 lg:gap-x-6 lg:px-8">
        <Link
          href="/beranda"
          className="order-1 flex shrink-0 items-center gap-2 sm:order-none"
          aria-label="ElektroMart"
        >
          <Image
            src="/Container.png"
            alt="ElektroMart"
            width={36}
            height={36}
            className="h-8 w-8 rounded-lg sm:h-9 sm:w-9"
          />
          <span className="text-[15px] font-bold text-white sm:text-base lg:text-lg">ElektroMart</span>
        </Link>

        <form
          onSubmit={handleSearch}
          className="relative order-3 w-full min-w-0 sm:order-none sm:w-auto sm:flex-1 md:max-w-md lg:order-2"
        >
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(event) => {
              setSearchQuery(event.target.value);
              if (searchError) setSearchError("");
            }}
            placeholder={t("search")}
            className="h-10 w-full rounded-lg border-0 bg-white py-2 pl-9 pr-3 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-orange sm:h-10"
          />
          {searchError && (
            <p className="absolute left-0 right-0 top-full z-30 mt-2 w-full rounded-lg bg-white px-3 py-2 text-xs font-medium text-red-600 shadow-lg">
              {searchError}
            </p>
          )}
        </form>

        <nav className="order-4 hidden items-center gap-6 text-sm font-medium lg:order-3 lg:flex">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={navLinkClassName(link.href, pathname)}
              aria-current={isNavActive(link.href, pathname) ? "page" : undefined}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="order-2 ml-auto flex shrink-0 items-center gap-0.5 sm:order-none sm:ml-0 sm:gap-2 lg:order-4 lg:gap-3">
          <span className="sm:hidden">
            <LanguageSwitcher variant="compact" />
          </span>
          <span className="hidden sm:block">
            <LanguageSwitcher variant="navbar" />
          </span>

          <div ref={accountRef} className="relative flex items-center gap-2">
            {userName ? (
              <>
                <button
                  type="button"
                  onClick={() => setProfileOpen((open) => !open)}
                  className={`flex h-11 min-w-11 items-center gap-2 rounded-full px-1 text-white hover:bg-white/10 sm:h-9 sm:min-w-0 sm:px-0.5 lg:px-1 ${focusRing}`}
                  aria-label={t("profile")}
                  aria-expanded={profileOpen}
                >
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
                  ) : (
                    <UserCircle className="h-6 w-6 sm:h-7 sm:w-7" />
                  )}
                  <span className="hidden max-w-24 truncate text-sm font-semibold md:block">{userName}</span>
                </button>
                {profileOpen ? (
                  <div className="absolute right-0 top-11 z-30 w-48 rounded-lg bg-white p-1.5 text-sm text-slate-700 shadow-lg">
                    <Link href={accountHref} onClick={() => setProfileOpen(false)} className="flex items-center gap-2 rounded px-3 py-2 hover:bg-slate-100">
                      {isAdmin || userRole === "seller" ? (
                        <LayoutGrid className="h-4 w-4 text-navy-700" />
                      ) : (
                        <UserIcon className="h-4 w-4 text-navy-700" />
                      )}
                      {accountLabel}
                    </Link>
                    <button type="button" onClick={logout} className="w-full rounded px-3 py-2 text-left hover:bg-slate-100">{t("logout")}</button>
                  </div>
                ) : null}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setProfileOpen((open) => !open)}
                  className={`flex h-11 w-11 items-center justify-center rounded-full text-white hover:bg-white/10 ${focusRing} sm:hidden`}
                  aria-label={`${t("login")} / ${t("register")}`}
                  aria-expanded={profileOpen}
                >
                  <UserCircle className="h-5 w-5" />
                </button>
                <Link href="/login" className="hidden text-sm font-semibold text-white sm:block">{t("login")}</Link>
                <Link href="/register-pembeli" className="hidden rounded-lg bg-white px-4 py-2 text-sm font-semibold text-navy-900 hover:bg-slate-100 sm:block">{t("register")}</Link>
                {profileOpen ? (
                  <div className="absolute right-0 top-11 z-30 w-44 rounded-lg bg-white p-1.5 text-sm text-slate-700 shadow-lg sm:hidden">
                    <Link href="/login" onClick={() => setProfileOpen(false)} className="block rounded px-3 py-2 font-semibold hover:bg-slate-100">{t("login")}</Link>
                    <Link href="/register-pembeli" onClick={() => setProfileOpen(false)} className="block rounded px-3 py-2 hover:bg-slate-100">{t("register")}</Link>
                  </div>
                ) : null}
              </>
            )}
          </div>

          <Link
            href="/chat"
            aria-label={t("chat")}
            className={`flex h-11 w-11 items-center justify-center rounded-full text-white hover:bg-white/10 sm:h-9 sm:w-9 ${focusRing}`}
          >
            <MessageCircle className="h-5 w-5" />
          </Link>

          <Link
            href="/keranjang"
            aria-label={t("cart")}
            className={`relative hidden h-11 w-11 items-center justify-center rounded-full text-white hover:bg-white/10 sm:flex sm:h-9 sm:w-9 ${focusRing}`}
          >
            <ShoppingCart className="h-5 w-5" />
            {itemCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-orange px-1 text-[10px] font-bold text-white">
                {itemCount > 99 ? "99+" : itemCount}
              </span>
            )}
          </Link>

          <button
            ref={hamburgerRef}
            type="button"
            aria-label={menuOpen ? "Tutup menu" : "Buka menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
            className={`flex h-11 w-11 items-center justify-center rounded-full text-white hover:bg-white/10 ${focusRing} lg:hidden`}
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </div>

      {menuOpen && typeof document !== "undefined"
        ? createPortal(
            <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
              <button
                type="button"
                aria-label="Tutup menu"
                onClick={() => setMenuOpen(false)}
                className="absolute inset-0 h-full w-full animate-backdrop-fade bg-navy-950/60"
              />

              <div
                ref={drawerRef}
                onKeyDown={trapDrawerFocus}
                className="absolute right-0 top-0 flex h-full w-[min(20rem,86vw)] animate-drawer-slide flex-col bg-navy-900 text-white shadow-2xl"
              >
                <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-5">
                  <span className="text-sm font-bold tracking-wide text-white/90">Menu</span>
                  <button
                    ref={drawerCloseRef}
                    type="button"
                    onClick={() => setMenuOpen(false)}
                    aria-label="Tutup menu"
                    className={`flex h-11 w-11 items-center justify-center rounded-full text-white hover:bg-white/10 ${focusRing}`}
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
                  {userName ? (
                    <div className="mb-4 flex items-center gap-3 rounded-2xl bg-white/8 p-3">
                      {avatarUrl ? (
                        <img src={avatarUrl} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" />
                      ) : (
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10">
                          <UserCircle className="h-6 w-6" />
                        </span>
                      )}
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-white">{userName}</span>
                        <span className="block text-xs text-white/60">{roleLabel}</span>
                      </span>
                    </div>
                  ) : null}

                  <nav className="space-y-1">
                    {navLinks.map((link) => {
                      const Icon = link.icon;
                      return (
                        <Link
                          key={link.href}
                          href={link.href}
                          onClick={() => setMenuOpen(false)}
                          className={navLinkClassName(link.href, pathname, true)}
                          aria-current={isNavActive(link.href, pathname) ? "page" : undefined}
                        >
                          <Icon className="h-5 w-5 shrink-0" />
                          {link.label}
                        </Link>
                      );
                    })}
                  </nav>

                  <div className="my-4 border-t border-white/10" />

                  <nav className="space-y-1">
                    <Link
                      href="/keranjang"
                      onClick={() => setMenuOpen(false)}
                      className={`${navLinkClassName("/keranjang", pathname, true)} justify-between`}
                    >
                      <span className="flex items-center gap-3">
                        <ShoppingCart className="h-5 w-5 shrink-0" />
                        {t("cart")}
                      </span>
                      {itemCount > 0 ? (
                        <span className="rounded-full bg-brand-orange px-2 py-0.5 text-[10px] font-bold text-white">
                          {itemCount > 99 ? "99+" : itemCount}
                        </span>
                      ) : null}
                    </Link>

                    {userName ? (
                      <>
                        <Link
                          href={accountHref}
                          onClick={() => setMenuOpen(false)}
                          className={navLinkClassName(accountHref, pathname, true)}
                        >
                          {isAdmin || userRole === "seller" ? (
                            <LayoutGrid className="h-5 w-5 shrink-0" />
                          ) : (
                            <UserIcon className="h-5 w-5 shrink-0" />
                          )}
                          {t("dashboard")}
                        </Link>
                        <button
                          type="button"
                          onClick={() => void logout()}
                          className={`${navLinkClassName("/logout", pathname, true)} w-full text-left`}
                        >
                          <LogOut className="h-5 w-5 shrink-0" />
                          {t("logout")}
                        </button>
                      </>
                    ) : (
                      <>
                        <Link
                          href="/login"
                          onClick={() => setMenuOpen(false)}
                          className={navLinkClassName("/login", pathname, true)}
                        >
                          <LogIn className="h-5 w-5 shrink-0" />
                          {t("login")}
                        </Link>
                        <Link
                          href="/register-pembeli"
                          onClick={() => setMenuOpen(false)}
                          className={navLinkClassName("/register-pembeli", pathname, true)}
                        >
                          <UserIcon className="h-5 w-5 shrink-0" />
                          {t("register")}
                        </Link>
                      </>
                    )}
                  </nav>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </header>
  );
}
