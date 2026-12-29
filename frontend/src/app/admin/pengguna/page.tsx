"use client";

// Halaman pengguna admin: membuat akun pemerintah dan mengelola daftar pengguna.
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api";
const LIMIT = 20;
const ROLE_PEMERINTAH = [
  { value: "perangkat_desa", label: "Perangkat desa" },
  { value: "camat", label: "Camat" },
];

type Desa = { id_desa: number; nama_desa: string };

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
  const [desaList, setDesaList] = useState<Desa[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [role, setRole] = useState("");
  const [query, setQuery] = useState("");
  const [cari, setCari] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [namaBaru, setNamaBaru] = useState("");
  const [emailBaru, setEmailBaru] = useState("");
  const [passwordBaru, setPasswordBaru] = useState("");
  const [roleBaru, setRoleBaru] = useState("perangkat_desa");
  const [desaBaru, setDesaBaru] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);
  const [errorForm, setErrorForm] = useState("");
  const [noticeForm, setNoticeForm] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function muatDesa() {
      try {
        const response = await fetch(`${API_BASE_URL}/desa`);
        const json = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(json?.message ?? "Daftar desa tidak dapat dimuat.");
        }
        if (!cancelled) {
          setDesaList(Array.isArray(json?.data) ? json.data : []);
        }
      } catch (caughtError) {
        if (!cancelled) {
          setErrorForm(
            caughtError instanceof Error
              ? caughtError.message
              : "Daftar desa tidak dapat dimuat.",
          );
        }
      }
    }

    void muatDesa();
    return () => {
      cancelled = true;
    };
  }, []);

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
  }, [page, role, cari, refreshVersion]);

  async function buatAkunPemerintah(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = sessionStorage.getItem("tata_token");
    if (!token) {
      setErrorForm("Sesi login tidak ditemukan. Silakan login ulang.");
      return;
    }
    if (roleBaru === "perangkat_desa" && !desaBaru) {
      setErrorForm("Pilih desa untuk akun perangkat desa.");
      return;
    }

    setMenyimpan(true);
    setErrorForm("");
    setNoticeForm("");
    try {
      const payload: {
        nama: string;
        email: string;
        password: string;
        role: string;
        id_desa?: number;
      } = {
        nama: namaBaru.trim(),
        email: emailBaru.trim(),
        password: passwordBaru,
        role: roleBaru,
      };
      if (roleBaru === "perangkat_desa") payload.id_desa = Number(desaBaru);

      const response = await fetch(`${API_BASE_URL}/admin/pengguna`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
      const json = await response.json().catch(() => null);
      if (!response.ok) {
        setErrorForm(json?.message ?? "Akun pemerintah gagal dibuat.");
        return;
      }

      setNoticeForm(`Akun ${namaBaru.trim()} berhasil dibuat.`);
      setNamaBaru("");
      setEmailBaru("");
      setPasswordBaru("");
      setDesaBaru("");
      setRole(roleBaru);
      setPage(1);
      setQuery("");
      setCari("");
      setRefreshVersion((version) => version + 1);
    } catch {
      setErrorForm("Tidak dapat terhubung ke server. Akun belum dibuat.");
    } finally {
      setMenyimpan(false);
    }
  }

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

        <Card className="mt-6 p-5">
          <h2 className="font-display text-lg font-semibold text-deep">
            Buat akun pemerintah
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Tetapkan akun perangkat desa ke desa yang menjadi wilayah tugasnya.
          </p>
          {errorForm && (
            <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">
              {errorForm}
            </p>
          )}
          {noticeForm && (
            <p className="mt-4 rounded-lg bg-green-100 p-3 text-sm text-green-800" role="status">
              {noticeForm}
            </p>
          )}
          <form
            className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            onSubmit={buatAkunPemerintah}
          >
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Nama lengkap
              <input
                className="form-input"
                value={namaBaru}
                onChange={(event) => setNamaBaru(event.target.value)}
                maxLength={150}
                required
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Email akun
              <input
                className="form-input"
                type="email"
                value={emailBaru}
                onChange={(event) => setEmailBaru(event.target.value)}
                required
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Kata sandi awal
              <input
                className="form-input"
                type="password"
                value={passwordBaru}
                onChange={(event) => setPasswordBaru(event.target.value)}
                minLength={8}
                required
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Peran
              <select
                className="form-input"
                value={roleBaru}
                onChange={(event) => setRoleBaru(event.target.value)}
              >
                {ROLE_PEMERINTAH.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            {roleBaru === "perangkat_desa" && (
              <label className="flex flex-col gap-1.5 text-sm font-semibold">
                Desa tugas
                <select
                  className="form-input"
                  value={desaBaru}
                  onChange={(event) => setDesaBaru(event.target.value)}
                  required
                >
                  <option value="" disabled>
                    Pilih desa
                  </option>
                  {desaList.map((desa) => (
                    <option key={desa.id_desa} value={desa.id_desa}>
                      {desa.nama_desa}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="flex items-end">
              <Button
                type="submit"
                disabled={
                  menyimpan ||
                  (roleBaru === "perangkat_desa" && desaList.length === 0)
                }
              >
                {menyimpan ? "Membuat akun..." : "Buat akun"}
              </Button>
            </div>
          </form>
        </Card>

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