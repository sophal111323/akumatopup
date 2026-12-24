"use client";

import siteLogo from "@/public/akuma-ui.webp";
import { SOCIAL_LINKS } from "@/lib/brand";
import Image from "next/image";
import { UserRound } from "lucide-react";
import GoogleAccount from "@/components/GoogleAccount";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

type NavItem = {
  href: string;
  label: string;
  icon: ReactNode;
  helper: string;
};

const NAV: NavItem[] = [
  {
    href: "/",
    label: "ទំព័រដើម",
    helper: "Home",
    icon: (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5.5 9.5V20h13V9.5" />
        <path d="M9.5 20v-5h5v5" />
      </svg>
    ),
  },
  {
    href: "/#games",
    label: "ហ្គេម",
    helper: "Games",
    icon: (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6.5 9h11a3.5 3.5 0 0 1 3.23 4.84l-1.27 3.1A3.5 3.5 0 0 1 16.23 19H7.77a3.5 3.5 0 0 1-3.23-2.06l-1.27-3.1A3.5 3.5 0 0 1 6.5 9Z" />
        <path d="M8 12h3" />
        <path d="M9.5 10.5v3" />
        <path d="M15.5 11.5h.01" />
        <path d="M17.5 13.5h.01" />
      </svg>
    ),
  },
  {
    href: "/spin",
    label: "កងបង្វិល",
    helper: "Lucky Wheel",
    icon: (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <path d="m12 2 4 10-4 10" />
        <path d="m12 12 10-4" />
        <path d="m12 12-10 4" />
        <path d="m12 12 8 6" />
        <path d="m12 12-8-6" />
      </svg>
    ),
  },
  {
    href: "/order",
    label: "តាមដានការបញ្ជាទិញ",
    helper: "Track order",
    icon: (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="6.5" />
        <path d="m20 20-3.2-3.2" />
        <path d="M11 8.5v2.7l1.7 1.7" />
      </svg>
    ),
  },
];

function isNavActive(pathname: string | null, href: string) {
  if (href === "/") return pathname === "/";
  return pathname?.startsWith(href.replace(/#.*/, ""));
}

export default function Header() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loginResult, setLoginResult] = useState<string | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    const result = url.searchParams.get("googleLogin");
    if (result && ["success", "cancelled", "error"].includes(result)) {
      url.searchParams.delete("googleLogin");
      setLoginResult(result);
      setMobileOpen(pathname !== "/profile" || result !== "success");
      const timer = window.setTimeout(() => window.history.replaceState(window.history.state, "", url.href), 0);
      return () => window.clearTimeout(timer);
    } else {
      setMobileOpen(false);
    }
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [mobileOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  return (
    <>
      <header
        className={`store-nav sticky top-0 z-50 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          scrolled
            ? "border-b border-pink-200/80 bg-white/90 shadow-lg shadow-pink-200/40"
            : "border-b border-transparent bg-white/75"
        }`}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-purple-400 to-transparent opacity-90 shadow-[0_0_12px_rgba(201,178,0,0.8)]" />

        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-2 sm:px-6 sm:py-2.5 lg:px-8">
          <Link href="/" className="group flex items-center gap-2.5 sm:gap-3">
            <Image
              src={siteLogo}
              alt="Akuma Topup Logo"
              unoptimized
              width={56}
              height={56}
              className="!h-11 sm:!h-14 !w-auto object-contain transition-transform duration-300 group-hover:scale-105"
              loading="eager"
            />
            <div className="flex flex-col justify-center leading-tight">
              <span className="font-display text-lg sm:text-xl font-black tracking-tight text-purple-950">
                Akuma<span className="text-purple-600 drop-shadow-[0_0_8px_rgba(201,178,0,0.45)]">Topup</span>
              </span>
              <span className="text-[8.5px] sm:text-[10px] font-extrabold uppercase tracking-widest text-purple-600">
                Top Up · Instant · 24/7
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 rounded-full border border-purple-200 bg-purple-50/80 px-2 py-1.5 shadow-inner shadow-white/60 md:flex">
            {NAV.map((item) => {
              const active = isNavActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative overflow-hidden rounded-full px-4 py-1.5 text-sm font-bold transition-all duration-300 ${
                    active ? "text-white" : "text-purple-800 hover:text-purple-600"
                  }`}
                >
                  {active && (
                    <span
                      className="absolute inset-0 -z-0 rounded-full shadow-md shadow-purple-400/40"
                      style={{ background: "#000" }}
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <Link href="/profile" aria-label="Profile" title="Profile" className="hidden size-10 shrink-0 place-items-center rounded-full border border-teal-200 bg-white text-teal-800 hover:bg-teal-50 md:grid">
              <UserRound size={19} />
            </Link>
            <Link
              href="/order"
              className="hidden items-center gap-2 rounded-full border border-pink-300 bg-white px-4 py-2 text-sm font-bold text-pink-600 shadow-sm shadow-pink-100 transition-all duration-300 hover:-translate-y-0.5 hover:border-pink-500 hover:bg-pink-50 hover:shadow-md hover:shadow-pink-200/60 sm:inline-flex"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <circle cx="11" cy="11" r="7" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              តាមដានការបញ្ជាទិញ
            </Link>

            <button
              type="button"
              onClick={() => { setLoginResult(null); setMobileOpen((value) => !value); }}
              className={`group relative inline-flex h-11 w-11 items-center justify-center overflow-hidden rounded-2xl border bg-white text-pink-600 shadow-md shadow-pink-200/50 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95 md:hidden ${
                mobileOpen
                  ? "border-pink-400 bg-pink-50 shadow-pink-300/60"
                  : "border-pink-200 hover:border-pink-400 hover:bg-pink-50"
              }`}
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
            >
              <span className="absolute inset-0 bg-gradient-to-br from-white via-pink-50 to-pink-100 opacity-90" />
              <span className="relative flex h-5 w-5 flex-col items-center justify-center gap-1.5">
                <span
                  className={`h-0.5 w-5 rounded-full bg-current transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    mobileOpen ? "translate-y-2 rotate-45" : ""
                  }`}
                />
                <span
                  className={`h-0.5 w-5 rounded-full bg-current transition-all duration-300 ${
                    mobileOpen ? "scale-x-0 opacity-0" : "opacity-100"
                  }`}
                />
                <span
                  className={`h-0.5 w-5 rounded-full bg-current transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    mobileOpen ? "-translate-y-2 -rotate-45" : ""
                  }`}
                />
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* ── Overlay backdrop with smooth fade & blur ── */}
      <div
        className={`fixed inset-0 z-[55] bg-black/40 backdrop-blur-sm transition-opacity duration-300 md:hidden ${
          mobileOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        onClick={() => setMobileOpen(false)}
        aria-hidden="true"
      />

      {/* ── Drawer Shell with smooth spring slide-in ── */}
      <aside
        className={`fixed right-0 top-0 z-[60] h-dvh w-[84vw] max-w-[340px] border-l border-white/80 bg-white/95 shadow-[-20px_0_60px_rgba(201,178,0,0.18)] backdrop-blur-2xl transition-all duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] md:hidden ${
          mobileOpen ? "translate-x-0 opacity-100" : "pointer-events-none translate-x-full opacity-0"
        }`}
        aria-hidden={!mobileOpen}
      >
        <div className="absolute inset-0 bg-gradient-to-b from-pink-50/70 via-pink-950/80 to-pink-50/50 pointer-events-none" />

        <div className="relative flex h-full flex-col px-4 pb-4 pt-4 overflow-y-auto">
          {/* Top header card inside drawer */}
          <div
            className={`rounded-[1.45rem] border border-white/90 bg-white/85 p-3.5 shadow-[0_16px_40px_rgba(201,178,0,0.10)] backdrop-blur-xl transition-all duration-400 ease-out ${
              mobileOpen ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"
            }`}
            style={{ transitionDelay: mobileOpen ? "60ms" : "0ms" }}
          >
            <div className="flex items-center justify-between gap-2.5">
              <Link href="/" onClick={() => setMobileOpen(false)} className="flex min-w-0 items-center gap-2.5">
                <Image
                  src={siteLogo}
                  alt="Akuma Topup Logo"
                  unoptimized
                  width={48}
                  height={48}
                  className="!h-11 !w-auto object-contain"
                />
                <span className="min-w-0 flex flex-col justify-center leading-tight">
                  <span className="block truncate text-[1.05rem] font-black tracking-tight text-purple-950">AkumaTopup</span>
                  <span className="block text-[8.5px] font-extrabold uppercase tracking-[0.22em] text-purple-600">Top Up · Instant · 24/7</span>
                </span>
              </Link>

              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="group relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[1rem] border border-pink-200 bg-white text-pink-600 shadow-sm shadow-pink-200/50 transition-all duration-300 hover:-rotate-6 hover:border-pink-400 hover:bg-pink-50 active:scale-95"
                aria-label="Close menu"
              >
                <span className="absolute inset-0 bg-gradient-to-br from-white via-pink-50 to-pink-100 opacity-90" />
                <span className="relative text-lg font-black leading-none transition-transform duration-300 group-hover:scale-110">×</span>
              </button>
            </div>

            {mobileOpen && <GoogleAccount result={loginResult} onProfile={() => setMobileOpen(false)} />}
          </div>

          {/* Navigation Links with staggered smooth slide-in */}
          <nav className="mt-3.5 grid gap-2.5">
            {NAV.map((item, index) => {
              const active = isNavActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`group flex items-center justify-between overflow-hidden rounded-[1.35rem] border border-pink-300/80 bg-gradient-to-r from-black via-pink-800 to-black px-3.5 py-3 text-white shadow-[0_16px_32px_rgba(201,178,0,0.24)] transition-all duration-400 ease-out active:scale-[0.98] ${
                    active ? "ring-2 ring-white/70" : ""
                  } ${
                    mobileOpen ? "translate-x-0 opacity-100" : "translate-x-6 opacity-0"
                  }`}
                  style={{ transitionDelay: mobileOpen ? `${100 + index * 45}ms` : "0ms" }}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[1rem] border border-white/15 bg-white/16 text-white shadow-inner shadow-white/10 transition-all duration-500 group-hover:scale-105 group-hover:bg-white/22">
                      {item.icon}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] font-black tracking-tight">{item.label}</span>
                      <span className="mt-0.5 block text-[10px] font-semibold text-white/80">
                        {item.helper}
                      </span>
                    </span>
                  </span>

                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/16 text-white transition-all duration-500 group-hover:translate-x-0.5 group-hover:bg-white/24">
                    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12h13" />
                      <path d="m12 5 7 7-7 7" />
                    </svg>
                  </span>
                </Link>
              );
            })}
          </nav>

          {/* Helper / Support card with smooth entry */}
          <div
            className={`mt-3 rounded-[1.35rem] border border-pink-100/90 bg-white/85 p-3.5 shadow-[0_10px_24px_rgba(201,178,0,0.08)] backdrop-blur-md transition-all duration-400 ease-out ${
              mobileOpen ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
            }`}
            style={{ transitionDelay: mobileOpen ? "280ms" : "0ms" }}
          >
            <div className="flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-pink-400">Helper</p>
                <p className="mt-1 text-[12px] font-bold leading-relaxed text-pink-900">ត្រូវការជំនួយ? ទាក់ទងយើងបានរហ័ស</p>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[1rem] bg-gradient-to-br from-pink-100 to-white text-pink-500 shadow-inner shadow-white">
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 5 3 12.5l7 2.2L12.5 21 21 5Z" />
                  <path d="m10 14.7 5.5-5.2" />
                </svg>
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              <a
                href={SOCIAL_LINKS.telegram.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileOpen(false)}
                className="group rounded-[1rem] border border-pink-100 bg-gradient-to-br from-pink-50 via-white to-white px-3 py-2.5 text-left transition-all duration-300 hover:-translate-y-0.5 hover:border-pink-200 hover:shadow-md hover:shadow-pink-100/80 active:scale-[0.99]"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-purple-100 to-white text-purple-500 shadow-inner shadow-white">
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 5 3 12.4l6.7 2.1L12 20l3.1-4.1L21 5Z" />
                    <path d="m9.7 14.5 5.8-5.1" />
                  </svg>
                </span>
                <span className="mt-2 block text-[12px] font-black text-pink-800">Telegram</span>
                <span className="mt-0.5 block truncate text-[10px] font-bold text-pink-400">{SOCIAL_LINKS.telegram.label}</span>
              </a>

              <a
                href={SOCIAL_LINKS.tiktok.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileOpen(false)}
                className="group rounded-[1rem] border border-pink-100 bg-gradient-to-br from-pink-50 via-white to-white px-3 py-2.5 text-left transition-all duration-300 hover:-translate-y-0.5 hover:border-pink-200 hover:shadow-md hover:shadow-pink-100/80 active:scale-[0.99]"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-pink-100 to-white text-pink-600 shadow-inner shadow-white">
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 4v10.2a4.2 4.2 0 1 1-4.2-4.2" />
                    <path d="M14 4c1.1 2.8 3 4.4 6 4.7" />
                  </svg>
                </span>
                <span className="mt-2 block text-[12px] font-black text-pink-800">TikTok</span>
                <span className="mt-0.5 block truncate text-[10px] font-bold text-pink-400">{SOCIAL_LINKS.tiktok.label}</span>
              </a>

              <a
                href={SOCIAL_LINKS.facebook.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileOpen(false)}
                className="group col-span-2 flex items-center gap-3 rounded-[1rem] border border-pink-100 bg-gradient-to-br from-pink-50 via-white to-white px-3 py-2.5 text-left transition-all duration-300 hover:-translate-y-0.5 hover:border-pink-200 hover:shadow-md hover:shadow-pink-100/80 active:scale-[0.99]"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-pink-100 to-white text-pink-600 shadow-inner shadow-white">
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.9.3-1.5 1.5-1.5h1.7V4.9c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3V11H7.3v3H10v8h3.5Z" />
                  </svg>
                </span>
                <span className="min-w-0">
                  <span className="block text-[12px] font-black text-pink-800">Facebook</span>
                  <span className="mt-0.5 block truncate text-[10px] font-bold text-pink-400">{SOCIAL_LINKS.facebook.label}</span>
                </span>
              </a>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
