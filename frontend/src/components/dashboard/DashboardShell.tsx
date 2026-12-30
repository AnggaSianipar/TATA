"use client";

// Kerangka navigasi dashboard dengan menu yang menyesuaikan role pengguna.
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { NotificationBell } from "@/components/dashboard/NotificationBell";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api";

type DashboardRole = "warga" | "admin" | "desa" | "camat";
type NavigationKey =
  | "beranda"
  | "buat-laporan"
  | "laporan-saya"
  | "profil"
  | "admin"
  | "pengguna"
  | "desa"
  | "camat"
  | "riwayat-desa"
  | "riwayat-camat";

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
  warga: { label: "Warga · Gurgur Aek Raja", name: "Warga" },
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
  desa: [
    { key: "desa", label: "Laporan", href: "/desa" },
    { key: "riwayat-desa", label: "Riwayat", href: "/desa/riwayat" },
  ],
  camat: [
    { key: "camat", label: "Laporan", href: "/camat" },
    {
      key: "riwayat-camat",
      label: "Riwayat",
      href: "/camat/riwayat",
    },
  ],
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
        <TopBar role={role} roleLabel={details.label} userName={details.name} />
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
  role,
  roleLabel,
  userName,
}: {
  role: DashboardRole;
  roleLabel: string;
  userName: string;
}) {
  const [tanggal, setTanggal] = useState("");
  const [namaAkun, setNamaAkun] = useState(userName);
  const [labelAkun, setLabelAkun] = useState(roleLabel);
  const [errorProfil, setErrorProfil] = useState("");

  useEffect(() => {
    const perbaruiTanggal = () =>
      setTanggal(
        new Intl.DateTimeFormat("id-ID", {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
          timeZone: "Asia/Jakarta",
        }).format(new Date()),
      );

    void Promise.resolve().then(perbaruiTanggal);
    const interval = window.setInterval(perbaruiTanggal, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    let active = true;

    async function muatProfilAkun() {
      const token = sessionStorage.getItem("tata_token");
      if (!token) {
        if (active) setErrorProfil("Sesi login tidak ditemukan.");
        return;
      }

      try {
        const response = await fetch(`${API_BASE_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const json = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(json?.message ?? "Profil akun tidak dapat dimuat.");
        }

        const profil = json?.data;
        if (!active || typeof profil?.nama !== "string") return;
        setNamaAkun(profil.nama);
        if (profil.role === "perangkat_desa") {
          setLabelAkun(
            `Perangkat Desa · ${profil.desa?.nama_desa ?? "Desa belum ditetapkan"}`,
          );
        } else if (profil.role === "warga") {
          setLabelAkun(`Warga · ${profil.desa?.nama_desa ?? "Desa belum ditetapkan"}`);
        } else if (profil.role === "admin") {
          setLabelAkun("Admin Kecamatan");
        } else if (profil.role === "camat") {
          setLabelAkun("Camat Tampahan");
        }
        setErrorProfil("");
      } catch (caughtError) {
        if (active) {
          setErrorProfil(
            caughtError instanceof Error
              ? caughtError.message
              : "Profil akun tidak dapat dimuat.",
          );
        }
      }
    }

    void Promise.resolve().then(muatProfilAkun);
    return () => {
      active = false;
    };
  }, []);

  return (
    <header className="sticky top-0 z-10 flex h-16 w-full items-center gap-2 border-b border-slate-200 bg-white/95 px-8 backdrop-blur max-[900px]:px-5">
      <p className="truncate text-[15px] text-slate-600 max-[900px]:hidden">
        {tanggal && `${tanggal} · `}Kecamatan Tampahan, Kabupaten Toba
      </p>
      <div className="ml-auto flex items-center gap-1">
        <NotificationBell role={role} />
        <Link
          href="/profil"
          className="flex h-11 items-center gap-3 rounded-lg px-1.5 pr-3 text-left hover:bg-slate-100"
          aria-label={errorProfil ? `Menu akun: ${errorProfil}` : "Menu akun"}
          title={errorProfil || undefined}
        >
          <span className="grid h-9 w-9 place-items-center rounded-full bg-toba font-display text-sm font-semibold text-white">
            {namaAkun.charAt(0).toUpperCase()}
          </span>
          <span className="max-[600px]:hidden">
            <span className="block text-[15px] font-semibold">{namaAkun}</span>
            <span className="block text-xs text-slate-600">{labelAkun}</span>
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

  if (item === "desa" || item === "beranda") {
    return (
      <span className="grid h-5 w-5 shrink-0 place-items-center rounded bg-white/15 text-teal-50" aria-hidden="true">
        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="m3 10 9-7 9 7M5.5 9.5v10h13v-10M9 19.5v-6h6v6" />
        </svg>
      </span>
    );
  }

  if (item === "camat") {
    return (
      <span className="grid h-5 w-5 shrink-0 place-items-center rounded bg-white/15 text-teal-50" aria-hidden="true">
        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="m3 8 9-5 9 5M4 9h16M5 9v9m4-9v9m6-9v9m4-9v9M3 20h18" />
        </svg>
      </span>
    );
  }

  if (item === "riwayat-desa" || item === "riwayat-camat") {
    return (
      <span className="grid h-5 w-5 shrink-0 place-items-center rounded bg-white/15 text-teal-50" aria-hidden="true">
        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 12a9 9 0 1 0 2.64-6.36L3 8" />
          <path d="M3 3v5h5M12 7v5l4 2" />
        </svg>
      </span>
    );
  }

  if (item === "profil") {
    return (
      <span className="grid h-5 w-5 shrink-0 place-items-center rounded bg-white/15 text-teal-50" aria-hidden="true">
        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="8" r="3.5" />
          <path d="M5 20v-1.5a7 7 0 0 1 14 0V20" />
        </svg>
      </span>
    );
  }

  return (
    <span className="grid h-5 w-5 shrink-0 place-items-center rounded bg-white/15 text-xs" aria-hidden="true">
      {item === "buat-laporan" ? "+" : item === "laporan-saya" ? "≡" : "○"}
    </span>
  );
}
