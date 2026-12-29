"use client";

// Halaman pengelolaan profil dan preferensi notifikasi warga.
import { useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api";

type Peran = "warga" | "admin" | "perangkat_desa" | "camat";
type Desa = { id_desa: number; nama_desa: string };
type Profil = {
  nama: string;
  email: string;
  nomor_hp: string;
  role: Peran;
  id_desa: number | null;
  status_akun: string;
  created_at: string;
  desa?: Desa | null;
};

const LABEL_PERAN: Record<Peran, string> = {
  warga: "Warga",
  admin: "Admin",
  perangkat_desa: "Perangkat desa",
  camat: "Camat",
};

/* ---------- Halaman ---------- */

export default function ProfilPage() {
  const [profil, setProfil] = useState<Profil | null>(null);
  const [desaList, setDesaList] = useState<Desa[]>([]);
  const [nama, setNama] = useState("");
  const [phone, setPhone] = useState("");
  const [idDesa, setIdDesa] = useState("");
  const [whatsappEnabled, setWhatsappEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function muatProfil() {
      const token = sessionStorage.getItem("tata_token");
      if (!token) {
        if (!cancelled) {
          setError("Sesi login tidak ditemukan. Silakan login ulang.");
          setLoading(false);
        }
        return;
      }

      try {
        const [resProfil, resDesa] = await Promise.all([
          fetch(`${API_BASE_URL}/auth/me`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${API_BASE_URL}/desa`),
        ]);
        const [jsonProfil, jsonDesa] = await Promise.all([
          resProfil.json().catch(() => null),
          resDesa.json().catch(() => null),
        ]);
        if (!resProfil.ok) {
          throw new Error(jsonProfil?.message ?? "Data profil tidak dapat dimuat.");
        }
        if (!resDesa.ok) {
          throw new Error(jsonDesa?.message ?? "Daftar desa tidak dapat dimuat.");
        }

        const data = jsonProfil?.data as Profil | undefined;
        if (!data || !(data.role in LABEL_PERAN)) {
          throw new Error("Data profil dari server tidak lengkap.");
        }
        if (!cancelled) {
          setProfil(data);
          setNama(data.nama);
          setPhone(data.nomor_hp ?? "");
          setIdDesa(data.id_desa ? String(data.id_desa) : "");
          setDesaList(Array.isArray(jsonDesa?.data) ? jsonDesa.data : []);
        }
      } catch (caughtError) {
        if (!cancelled) {
          setError(
            caughtError instanceof Error
              ? caughtError.message
              : "Data profil tidak dapat dimuat.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void Promise.resolve().then(muatProfil);
    return () => {
      cancelled = true;
    };
  }, []);

  async function simpanProfil(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profil) return;

    const token = sessionStorage.getItem("tata_token");
    if (!token) {
      setError("Sesi login tidak ditemukan. Silakan login ulang.");
      return;
    }
    if (profil.role === "warga" && !idDesa) {
      setError("Pilih desa tempat Anda terdaftar.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");
    try {
      const body: { nama: string; nomor_hp: string; id_desa?: number } = {
        nama: nama.trim(),
        nomor_hp: phone.trim(),
      };
      if (profil.role === "warga") body.id_desa = Number(idDesa);

      const response = await fetch(`${API_BASE_URL}/auth/me`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      const json = await response.json().catch(() => null);
      if (!response.ok) {
        setError(json?.message ?? "Perubahan profil gagal disimpan.");
        return;
      }

      const data = json?.data as Profil;
      setProfil(data);
      setNama(data.nama);
      setPhone(data.nomor_hp ?? "");
      setIdDesa(data.id_desa ? String(data.id_desa) : "");
      setNotice("Data profil berhasil diperbarui.");
    } catch {
      setError("Tidak dapat terhubung ke server. Perubahan profil belum tersimpan.");
    } finally {
      setSaving(false);
    }
  }

  const isWhatsappReady = phone.replace(/\D/g, "").length >= 10;
  const role = profil?.role ?? "warga";
  const dashboardRole = role === "perangkat_desa" ? "desa" : role;

  return (
    <DashboardShell active="profil" role={dashboardRole}>
      <main className="w-full max-w-[1200px] px-8 py-8 max-[900px]:px-5 max-[900px]:py-6">
        <div>
          <h1 className="font-display text-[32px] font-bold leading-10 text-deep">
            Profil akun
          </h1>
          <p className="mt-1 text-base text-slate-600">
            Kelola data diri dan pemberitahuan.
          </p>
        </div>

        {error && (
          <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="mt-4 rounded-lg bg-green-100 p-3 text-sm text-green-800" role="status">
            {notice}
          </p>
        )}

        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[616fr_320fr]">
          <div className="flex flex-col gap-6">
            <PersonalDataCard
              profil={profil}
              desaList={desaList}
              nama={nama}
              phone={phone}
              idDesa={idDesa}
              loading={loading}
              saving={saving}
              onNamaChange={setNama}
              onPhoneChange={setPhone}
              onIdDesaChange={setIdDesa}
              onSubmit={simpanProfil}
            />
            <ChangePasswordCard />
            <NotificationCard
              phone={phone}
              email={profil?.email ?? ""}
              whatsappEnabled={whatsappEnabled}
              whatsappReady={isWhatsappReady}
              onWhatsappChange={setWhatsappEnabled}
            />
          </div>

          {profil && <ProfileSummaryCard profil={profil} />}
        </div>
      </main>
    </DashboardShell>
  );
}

/* ---------- Kartu-kartu ---------- */

type PersonalDataCardProps = {
  profil: Profil | null;
  desaList: Desa[];
  nama: string;
  phone: string;
  idDesa: string;
  loading: boolean;
  saving: boolean;
  onNamaChange: (nama: string) => void;
  onPhoneChange: (phone: string) => void;
  onIdDesaChange: (idDesa: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

function PersonalDataCard({
  profil,
  desaList,
  nama,
  phone,
  idDesa,
  loading,
  saving,
  onNamaChange,
  onPhoneChange,
  onIdDesaChange,
  onSubmit,
}: PersonalDataCardProps) {
  return (
    <Card className="p-6">
      <h2 className="font-display text-lg font-semibold text-deep">
        Data diri
      </h2>

      {loading && <p className="mt-4 text-sm text-slate-600">Memuat data profil...</p>}
      <form className="mt-5 grid gap-5 sm:grid-cols-2" onSubmit={onSubmit}>
        <Field label="Nama lengkap">
          <input
            className="form-input"
            value={nama}
            onChange={(event) => onNamaChange(event.target.value)}
            maxLength={150}
            required
            disabled={!profil || loading || saving}
          />
        </Field>

        <Field label="Email" hint="Email tidak dapat diubah.">
          <input
            className="form-input bg-slate-100 text-slate-500"
            value={profil?.email ?? ""}
            readOnly
          />
        </Field>

        <Field
          label={
            <span className="inline-flex items-center gap-1.5">
              <span>Nomor HP</span>
              <span className="font-normal text-slate-500">(opsional)</span>
            </span>
          }
        >
          <input
            className="form-input"
            value={phone}
            onChange={(event) => onPhoneChange(event.target.value)}
            placeholder="08xx xxxx xxxx"
            maxLength={30}
            disabled={!profil || loading || saving}
          />
        </Field>

        {profil?.role === "warga" && (
          <Field label="Desa terdaftar">
            <select
              className="form-input"
              value={idDesa}
              onChange={(event) => onIdDesaChange(event.target.value)}
              required
              disabled={loading || saving}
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
          </Field>
        )}

        {profil?.role === "perangkat_desa" && (
          <Field label="Desa tugas" hint="Penempatan desa hanya dapat diubah oleh admin.">
            <input
              className="form-input bg-slate-100 text-slate-500"
              value={profil.desa?.nama_desa ?? "Belum ditetapkan"}
              readOnly
            />
          </Field>
        )}

        <div>
          <Button type="submit" disabled={!profil || loading || saving}>
            {saving ? "Menyimpan..." : "Simpan perubahan"}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function ChangePasswordCard() {
  return (
    <Card className="p-6">
      <h2 className="font-display text-lg font-semibold text-deep">
        Ganti kata sandi
      </h2>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <Field label="Kata sandi lama">
          <input className="form-input" type="password" />
        </Field>

        <Field label="Kata sandi baru" hint="Minimal 8 karakter.">
          <input className="form-input" type="password" />
        </Field>

        <Button type="button" variant="secondary">
          Ganti kata sandi
        </Button>
      </div>
    </Card>
  );
}

type NotificationCardProps = {
  phone: string;
  email: string;
  whatsappEnabled: boolean;
  whatsappReady: boolean;
  onWhatsappChange: (enabled: boolean) => void;
};

function NotificationCard({
  phone,
  email,
  whatsappEnabled,
  whatsappReady,
  onWhatsappChange,
}: NotificationCardProps) {
  return (
    <Card className="p-6">
      <h2 className="border-b border-slate-100 pb-3 font-display text-lg font-semibold text-deep">
        Pemberitahuan
      </h2>

      <Toggle
        label="Email setiap status berubah"
        description={`Dikirim ke ${email || "email akun Anda"}`}
        checked
      />
      <Toggle
        label="Pesan WhatsApp"
        description={
          whatsappReady ? `Dikirim ke ${phone}` : "Isi nomor HP terlebih dahulu"
        }
        checked={whatsappEnabled}
        disabled={!whatsappReady}
        onChange={onWhatsappChange}
      />
    </Card>
  );
}

function ProfileSummaryCard({ profil }: { profil: Profil }) {
  const initial = profil.nama.charAt(0).toLocaleUpperCase("id-ID");
  const desa = profil.desa?.nama_desa;
  const sejak = new Date(profil.created_at).toLocaleDateString("id-ID", {
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });

  return (
    <Card className="p-5 text-center">
      <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-toba font-display text-2xl font-semibold text-white">
        {initial}
      </span>

      <p className="mt-3 font-display text-lg font-semibold text-deep">
        {profil.nama}
      </p>
      <p className="text-[15px] text-slate-600">
        {profil.role === "warga"
          ? `Warga${desa ? ` Desa ${desa}` : ""}`
          : profil.role === "perangkat_desa"
            ? `Perangkat Desa${desa ? ` ${desa}` : ""}`
            : LABEL_PERAN[profil.role]}
      </p>

      <span className="mt-4 inline-flex rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-800">
        ✓ {profil.status_akun === "aktif" ? "Akun aktif dan terverifikasi" : profil.status_akun}
      </span>

      <dl className="mt-5 grid grid-cols-2 border-t border-slate-100 pt-4">
        <Stat label="Peran" value={LABEL_PERAN[profil.role]} />
        <Stat label="Bergabung" value={sejak} bordered />
      </dl>
    </Card>
  );
}

type StatProps = {
  label: string;
  value: string | number;
  bordered?: boolean;
};

function Stat({ label, value, bordered }: StatProps) {
  return (
    <div className={bordered ? "border-l border-slate-100" : undefined}>
      <dt className="text-sm text-slate-600">{label}</dt>
      <dd className="font-display text-xl font-semibold">{value}</dd>
    </div>
  );
}

/* ---------- Komponen pendukung form ---------- */

type FieldProps = {
  label: ReactNode;
  hint?: string;
  children: ReactNode;
};

function Field({ label, hint, children }: FieldProps) {
  return (
    <label className="flex flex-col gap-1.5 text-[15px] font-semibold">
      {label}
      {children}
      {hint && (
        <span className="text-sm font-normal text-slate-600">{hint}</span>
      )}
    </label>
  );
}

type ToggleProps = {
  label: string;
  description: string;
  checked?: boolean;
  disabled?: boolean;
  onChange?: (value: boolean) => void;
};

const TOGGLE_CLASS =
  "h-7 w-12 appearance-none rounded-full bg-slate-300 p-1 transition checked:bg-toba disabled:cursor-not-allowed disabled:opacity-50 [&::after]:block [&::after]:h-5 [&::after]:w-5 [&::after]:rounded-full [&::after]:bg-white [&::after]:content-[''] checked:[&::after]:translate-x-5";

function Toggle({
  label,
  description,
  checked,
  disabled,
  onChange,
}: ToggleProps) {
  return (
    <label className="flex items-center justify-between gap-4 border-t border-slate-100 py-3">
      <span>
        <span className="block font-semibold">{label}</span>
        <span className="block text-sm text-slate-600">{description}</span>
      </span>

      <input
        className={TOGGLE_CLASS}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange?.(event.target.checked)}
      />
    </label>
  );
}