"use client";

// Halaman pengguna admin: daftar akun dari API dengan filter role dan pencarian (hanya tampilan, belum ubah status).
import { useEffect, useState } from "react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Card } from "@/components/ui/Card";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api";
const LIMIT = 20;

const ROLE_OPTIONS = [
  { value: "", label: "Semua peran" },
  { value: "warga", label: "Warga" },
  { value: "perangkat_desa", label: "Perangkat desa" },
  { value: "camat", label: "Camat" },
  { value: "admin", label: "Admin" },
];

const LABEL_ROLE: Record<string, string> = {
  warga: "Warga",
  admin: "Admin",
  perangkat_desa: "Perangkat desa",
  camat: "Camat",
};

const LABEL_STATUS_AKUN: Record<string, string> = {
  belum_verifikasi: "Belum verifikasi",
  aktif: "Aktif",
  nonaktif: "Nonaktif",
};

type Pengguna = {
  id_pengguna: number;
  nama: string;
  email: string;
  role: string;
  status_akun: string;
  desa?: { nama_desa: string } | null;
  created_at: string;
};

function formatTanggal(iso: string) {
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function AdminPenggunaPage() {
  const [items, setItems] = useState<Pengguna[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [role, setRole] = useState("");
  const [query, setQuery] = useState("");
  const [cari, setCari] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Pencarian ditunda sedikit supaya tidak mengirim request setiap huruf.
  useEffect(() => {
    const timer = setTimeout(() => {
      setCari(query.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    async function muat() {
      const token = sessionStorage.getItem("tata_token");
      if (!token) {
        setError("Sesi login tidak ditemukan. Silakan login ulang.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(LIMIT),
        });
        if (role) params.set("role", role);
        if (cari) params.set("q", cari);

        const res = await fetch(`${API_BASE_URL}/admin/pengguna?${params}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const json = await res.json().catch(() => null);

        if (!res.ok) {
          setError(json?.message ?? "Daftar pengguna tidak dapat dimuat.");
          return;
        }
        setItems(Array.isArray(json?.data?.items) ? json.data.items : []);
        setTotal(json?.data?.total ?? 0);
      } catch {
        setError("Tidak dapat terhubung ke server.");
      } finally {
        setLoading(false);
      }
    }
    muat();
  }, [page, role, cari]);

  const totalHalaman = Math.max(1, Math.ceil(total / LIMIT));

  return (
    <DashboardShell active="pengguna" role="admin">
      <main className="w-full max-w-[1200px] px-8 py-8 max-[900px]:px-5 max-[900px]:py-6">
        <div>
          <h1 className="font-display text-[32px] font-bold leading-10 text-deep">
            Pengguna
          </h1>
          <p className="mt-1 text-base text-slate-600">
            {total} akun terdaftar.
          </p>
        </div>

        <div className="mt-6 grid gap-3 md:grid-cols-[1fr_220px]">
          <input
            className="h-11 w-full rounded-lg border border-slate-300 bg-white px-4 text-base outline-none focus:border-toba focus:ring-4 focus:ring-toba/15"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Cari nama atau email"
            aria-label="Cari pengguna"
          />
          <select
            className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-base outline-none focus:border-toba"
            value={role}
            onChange={(event) => {
              setRole(event.target.value);
              setPage(1);
            }}
            aria-label="Filter peran"
          >
            {ROLE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <Card className="mt-4 overflow-hidden p-0">
          {loading ? (
            <p className="p-10 text-center text-slate-600">Memuat pengguna...</p>
          ) : items.length === 0 ? (
            <p className="p-10 text-center text-slate-600">
              Tidak ada pengguna yang sesuai.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[15px]">
                <thead className="border-b border-slate-200 bg-slate-50 text-sm text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Nama</th>
                    <th className="px-3 py-3 font-semibold">Email</th>
                    <th className="px-3 py-3 font-semibold">Peran</th>
                    <th className="px-3 py-3 font-semibold">Desa</th>
                    <th className="px-3 py-3 font-semibold">Status akun</th>
                    <th className="px-3 py-3 font-semibold">Dibuat</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr
                      key={item.id_pengguna}
                      className="border-b border-slate-100 last:border-0"
                    >
                      <td className="px-4 py-4 font-semibold">{item.nama}</td>
                      <td className="px-3 py-4">{item.email}</td>
                      <td className="px-3 py-4">
                        {LABEL_ROLE[item.role] ?? item.role}
                      </td>
                      <td className="px-3 py-4">{item.desa?.nama_desa ?? "-"}</td>
                      <td className="px-3 py-4">
                        {LABEL_STATUS_AKUN[item.status_akun] ?? item.status_akun}
                      </td>
                      <td className="whitespace-nowrap px-3 py-4">
                        {formatTanggal(item.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="mt-4 flex items-center justify-between text-sm text-slate-600">
          <span>
            Halaman {page} dari {totalHalaman}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="h-11 rounded-lg px-4 font-semibold text-slate-600 disabled:opacity-40"
            >
              ‹ Sebelumnya
            </button>
            <button
              type="button"
              disabled={page >= totalHalaman}
              onClick={() => setPage((p) => p + 1)}
              className="h-11 rounded-lg px-4 font-semibold text-slate-600 disabled:opacity-40"
            >
              Berikutnya ›
            </button>
          </div>
        </div>
      </main>
    </DashboardShell>
  );
}