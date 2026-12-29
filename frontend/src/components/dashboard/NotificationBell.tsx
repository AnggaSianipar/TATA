"use client";

import { useEffect, useRef, useState } from "react";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api";

type NotificationRole = "warga" | "admin" | "desa" | "camat";
type Notifikasi = {
  id_notifikasi: number;
  id_laporan: number;
  judul: string;
  pesan: string;
  sudah_dibaca: boolean;
  created_at: string;
  laporan?: {
    nomor_tiket: string;
    desa?: { nama_desa: string } | null;
  } | null;
};

function formatTanggal(iso: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date(iso));
}

function tautanLaporan(role: NotificationRole, id: number) {
  switch (role) {
    case "warga":
      return `/laporan-saya/${id}`;
    case "admin":
      return `/admin?laporan=${id}`;
    case "desa":
      return `/desa?laporan=${id}`;
    case "camat":
      return `/camat?laporan=${id}`;
  }
}

export function NotificationBell({ role }: { role: NotificationRole }) {
  const [items, setItems] = useState<Notifikasi[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;

    async function muatNotifikasi() {
      const token = sessionStorage.getItem("tata_token");
      if (!token) {
        if (active) {
          setError("Sesi login tidak ditemukan.");
          setLoading(false);
        }
        return;
      }

      try {
        const response = await fetch(`${API_BASE_URL}/notifikasi`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const json = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(json?.message ?? "Notifikasi tidak dapat dimuat.");
        }
        if (active) {
          setItems(Array.isArray(json?.data?.items) ? json.data.items : []);
          setUnreadCount(Number(json?.data?.belum_dibaca ?? 0));
          setError("");
        }
      } catch (caughtError) {
        if (active) {
          setError(
            caughtError instanceof Error
              ? caughtError.message
              : "Notifikasi tidak dapat dimuat.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void Promise.resolve().then(muatNotifikasi);
    const interval = window.setInterval(() => {
      void muatNotifikasi();
    }, 30_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    function tutupDiLuar(event: MouseEvent) {
      if (
        rootRef.current &&
        event.target instanceof Node &&
        !rootRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", tutupDiLuar);
    return () => document.removeEventListener("mousedown", tutupDiLuar);
  }, [open]);

  async function tandaiSemuaDibaca() {
    const token = sessionStorage.getItem("tata_token");
    if (!token) {
      setError("Sesi login tidak ditemukan. Silakan login ulang.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const response = await fetch(`${API_BASE_URL}/notifikasi/dibaca-semua`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await response.json().catch(() => null);
      if (!response.ok) {
        setError(json?.message ?? "Notifikasi gagal ditandai dibaca.");
        return;
      }
      setItems((current) =>
        current.map((item) => ({ ...item, sudah_dibaca: true })),
      );
      setUnreadCount(0);
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setBusy(false);
    }
  }

  async function bukaNotifikasi(item: Notifikasi) {
    const token = sessionStorage.getItem("tata_token");
    if (!token) {
      setError("Sesi login tidak ditemukan. Silakan login ulang.");
      return;
    }

    if (!item.sudah_dibaca) {
      setBusy(true);
      setError("");
      try {
        const response = await fetch(
          `${API_BASE_URL}/notifikasi/${item.id_notifikasi}/dibaca`,
          {
            method: "PATCH",
            headers: { Authorization: `Bearer ${token}` },
          },
        );
        const json = await response.json().catch(() => null);
        if (!response.ok) {
          setError(json?.message ?? "Notifikasi gagal ditandai dibaca.");
          return;
        }
        setItems((current) =>
          current.map((currentItem) =>
            currentItem.id_notifikasi === item.id_notifikasi
              ? { ...currentItem, sudah_dibaca: true }
              : currentItem,
          ),
        );
        setUnreadCount((current) => Math.max(0, current - 1));
      } catch {
        setError("Tidak dapat terhubung ke server.");
        return;
      } finally {
        setBusy(false);
      }
    }

    window.location.assign(tautanLaporan(role, item.id_laporan));
  }

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        className="relative grid h-11 w-11 place-items-center rounded-lg text-slate-600 hover:bg-slate-100"
        aria-label={
          unreadCount > 0
            ? `Notifikasi, ${unreadCount} belum dibaca`
            : "Notifikasi"
        }
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <svg
          className="h-5 w-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
          <path d="M10 21h4" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-ulos ring-2 ring-white" />
        )}
      </button>

      {open && (
        <section
          className="absolute right-0 top-full z-30 mt-2 w-[360px] max-w-[calc(100vw-24px)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
          aria-label="Notifikasi laporan"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
            <h2 className="font-display font-semibold text-deep">Notifikasi</h2>
            {unreadCount > 0 ? (
              <button
                type="button"
                className="min-h-9 text-xs font-semibold text-toba hover:underline disabled:opacity-50"
                onClick={() => void tandaiSemuaDibaca()}
                disabled={busy}
              >
                Tandai semua dibaca
              </button>
            ) : (
              <span className="text-xs text-slate-500">Semua sudah dibaca</span>
            )}
          </div>

          {error && (
            <p className="border-b border-red-100 bg-red-50 px-4 py-2 text-xs text-red-700" role="alert">
              {error}
            </p>
          )}

          <div className="max-h-[65vh] overflow-y-auto">
            {loading ? (
              <p className="p-5 text-center text-sm text-slate-600">
                Memuat notifikasi...
              </p>
            ) : items.length === 0 ? (
              <p className="p-5 text-center text-sm text-slate-600">
                Belum ada notifikasi laporan.
              </p>
            ) : (
              <ul>
                {items.map((item) => (
                  <li key={item.id_notifikasi}>
                    <button
                      type="button"
                      className={`flex min-h-20 w-full gap-3 border-b border-slate-100 px-4 py-3 text-left last:border-0 hover:bg-mist ${
                        item.sudah_dibaca ? "bg-white" : "bg-sky-50/70"
                      }`}
                      onClick={() => void bukaNotifikasi(item)}
                      disabled={busy}
                    >
                      <span
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                          item.sudah_dibaca ? "bg-transparent" : "bg-ulos"
                        }`}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block text-sm text-ink ${
                            item.sudah_dibaca ? "font-medium" : "font-bold"
                          }`}
                        >
                          {item.judul}
                        </span>
                        <span className="mt-1 block text-xs leading-4 text-slate-600">
                          {item.pesan}
                        </span>
                        <span className="mt-1 block text-[11px] text-slate-500">
                          {item.laporan?.desa?.nama_desa
                            ? `${item.laporan.desa.nama_desa} · `
                            : ""}
                          {formatTanggal(item.created_at)}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
