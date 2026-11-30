"use client";

// Kerangka navigasi dashboard dengan menu yang menyesuaikan role pengguna.
import { useState, type ReactNode } from "react";
import Link from "next/link";

type DashboardRole = "warga" | "admin" | "desa" | "camat";
type NavigationKey =
  | "beranda"
  | "buat-laporan"
  | "laporan-saya"
  | "profil"
  | "admin"
  | "pengguna"
  | "desa"
  | "camat";

type NavigationItem = {
  key: NavigationKey;
  label: string;
  href: string;
};

type DashboardShellProps = {
  active: NavigationKey;
  role?: DashboardRole;
  children: ReactNode;
};

const ROLE_DETAILS: Record<DashboardRole, { label: string; name: string }> = {
  warga: { label: "Warga · Gurgur Aek Raja", name: "aaa" },
  admin: { label: "Admin Kecamatan", name: "Admin TATA" },
  desa: { label: "Perangkat Desa · Tampahan", name: "Perangkat Desa" },
  camat: { label: "Camat Tampahan", name: "Camat" },
} as const;

const ROLE_LINKS: Record<DashboardRole, NavigationItem[]> = {
  warga: [
    { key: "beranda", label: "Beranda", href: "/beranda" },
    { key: "buat-laporan", label: "Buat laporan", href: "/buat-laporan" },
    { key: "laporan-saya", label: "Laporan saya", href: "/laporan-saya" },
    { key: "profil", label: "Profil", href: "/profil" },
  ],
  admin: [
    { key: "admin", label: "Laporan masuk", href: "/admin" },
    { key: "pengguna", label: "Pengguna", href: "/admin/pengguna" },
  ],
  desa: [{ key: "desa", label: "Dashboard desa", href: "/desa" }],
  camat: [{ key: "camat", label: "Dashboard camat", href: "/camat" }],
};

export function DashboardShell({
  active,
  role = "warga",
  children,
}: DashboardShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const details = ROLE_DETAILS[role];
  const navigation = ROLE_LINKS[role];

  return (
    <div
      className={`group flex min-h-screen bg-mist ${
        collapsed ? "is-collapsed" : ""
      }`}
    >
      <Sidebar
        active={active}
        collapsed={collapsed}
        navigation={navigation}
        roleLabel={details.label}
        onToggle={() => setCollapsed((isCollapsed) => !isCollapsed)}
      />
      <div className="flex min-w-0 flex-1 flex-col items-center">
        <TopBar roleLabel={details.label} userName={details.name} />
        {children}
      </div>
    </div>
  );
}

type SidebarProps = {
  active: NavigationKey;
  collapsed: boolean;
  navigation: NavigationItem[];
  roleLabel: string;
  onToggle: () => void;
};

function Sidebar({
  active,
  collapsed,
  navigation,
  roleLabel,
  onToggle,
}: SidebarProps) {
  const sidebarWidth = collapsed ? "w-[76px]" : "w-64";

  return (
    <aside
      className={`sticky top-0 flex h-screen shrink-0 flex-col bg-deep p-4 transition-[width] duration-200 ${sidebarWidth} max-[900px]:static max-[900px]:h-auto max-[900px]:w-full max-[900px]:p-3`}
    >
      <Link
        href="/beranda"
        className="block rounded-lg px-1 pb-8 max-[900px]:flex max-[900px]:items-center max-[900px]:justify-between max-[900px]:pb-3"
        aria-label="TATA, ke beranda"
      >
        <span className="flex flex-col gap-1.5">
          <span className="font-display text-[26px] font-bold leading-[26px] tracking-tight text-white group-[.is-collapsed]:text-lg">
            TATA
          </span>
          <span className="text-sm leading-none text-teal-100 group-[.is-collapsed]:hidden">
            TampahanTa
          </span>
        </span>
        <span className="mt-4 block truncate rounded-lg bg-white/10 px-3 py-2 text-sm text-teal-50 max-[900px]:mt-0 max-[900px]:max-w-[220px]">
          {roleLabel}
        </span>
      </Link>

      <nav
        className="flex flex-col gap-1 max-[900px]:flex-row max-[900px]:overflow-x-auto"
        aria-label="Menu dashboard"
      >
        {navigation.map((item) => (
          <Link
            key={item.key}
            href={item.href}
            aria-current={active === item.key ? "page" : undefined}
            className={`flex h-11 items-center gap-3 rounded-lg px-3 text-[15px] whitespace-nowrap transition-colors ${
              active === item.key
                ? "bg-white/15 font-semibold text-white"
                : "text-teal-50/80 hover:bg-white/10 hover:text-white"
            } max-[900px]:w-auto`}
          >
            <SidebarIcon item={item.key} />
            <span className="group-[.is-collapsed]:hidden">{item.label}</span>
          </Link>
        ))}
      </nav>

      <SidebarActions collapsed={collapsed} onToggle={onToggle} />
    </aside>
  );
}

function SidebarActions({
  collapsed,
  onToggle,
}: {
  collapsed: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="mt-auto flex flex-col gap-1 border-t border-white/10 pt-3 max-[900px]:hidden">
      <button
        type="button"
        className="flex h-11 items-center gap-3 rounded-lg px-3 text-left text-[15px] text-teal-50/80 hover:bg-white/10 hover:text-white"
        onClick={onToggle}
        aria-expanded={!collapsed}
        aria-label={collapsed ? "Buka menu" : "Ciutkan menu"}
      >
        <span className="grid h-5 w-5 shrink-0 place-items-center rounded bg-white/15 text-xs">
          {collapsed ? ">" : "<"}
        </span>
        <span className="group-[.is-collapsed]:hidden">
          {collapsed ? "Buka menu" : "Ciutkan menu"}
        </span>
      </button>
      <Link
        href="/login"
        className="flex h-11 items-center gap-3 rounded-lg px-3 text-[15px] text-teal-50/80 hover:bg-white/10 hover:text-white"
      >
        <span className="grid h-5 w-5 shrink-0 place-items-center rounded bg-white/15 text-xs">
          ↪
        </span>
        <span className="group-[.is-collapsed]:hidden">Keluar</span>
      </Link>
    </div>
  );
}

function TopBar({
  roleLabel,
  userName,
}: {
  roleLabel: string;
  userName: string;
}) {
  return (
    <header className="sticky top-0 z-10 flex h-16 w-full items-center gap-2 border-b border-slate-200 bg-white/95 px-8 backdrop-blur max-[900px]:px-5">
      <p className="truncate text-[15px] text-slate-600 max-[900px]:hidden">
        Sabtu, 14 November 2026 · Kecamatan Tampahan, Kabupaten Toba
      </p>
      <div className="ml-auto flex items-center gap-1">
        <button
          type="button"
          className="grid h-11 w-11 place-items-center rounded-lg text-lg hover:bg-slate-100"
          aria-label="Notifikasi"
        >
          ♧
        </button>
        <Link
          href="/profil"
          className="flex h-11 items-center gap-3 rounded-lg px-1.5 pr-3 text-left hover:bg-slate-100"
          aria-label="Menu akun"
        >
          <span className="grid h-9 w-9 place-items-center rounded-full bg-toba font-display text-sm font-semibold text-white">
            {userName.charAt(0).toUpperCase()}
          </span>
          <span className="max-[600px]:hidden">
            <span className="block text-[15px] font-semibold">{userName}</span>
            <span className="block text-xs text-slate-600">{roleLabel}</span>
          </span>
        </Link>
      </div>
    </header>
  );
}

function SidebarIcon({ item }: { item: NavigationKey }) {
  if (item === "admin") {
    return (
      <svg className="h-6 w-6 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 9.5h16v9.25A1.25 1.25 0 0 1 18.75 20H5.25A1.25 1.25 0 0 1 4 18.75V9.5Z" />
        <path d="m4 9.5 2.4-5h11.2l2.4 5M4 9.5l4.3 4h7.4l4.3-4" />
      </svg>
    );
  }

  if (item === "pengguna") {
    return (
      <svg className="h-6 w-6 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="9" cy="7" r="3" />
        <path d="M3.5 20v-1.5A4.5 4.5 0 0 1 8 14h2a4.5 4.5 0 0 1 4.5 4.5V20M16 4.5a3 3 0 0 1 0 5.8M16 14a4.5 4.5 0 0 1 4.5 4.5V20" />
      </svg>
    );
  }

  return (
    <span className="grid h-5 w-5 shrink-0 place-items-center rounded bg-white/15 text-xs" aria-hidden="true">
      {item === "beranda" ? "⌂" : item === "buat-laporan" ? "+" : item === "laporan-saya" ? "≡" : "○"}
    </span>
  );
}
