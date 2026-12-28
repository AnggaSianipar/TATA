"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { Button } from "@/components/ui/Button";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api"
).replace(/\/+$/, "");

const ROUTE_BY_ROLE: Record<string, string> = {
  warga: "/beranda",
  admin: "/admin",
  perangkat_desa: "/desa",
  camat: "/camat",
};

type ApiResponse = {
  status: "success" | "error";
  message: string;
  data: unknown;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isApiResponse(value: unknown): value is ApiResponse {
  return (
    isRecord(value) &&
    (value.status === "success" || value.status === "error") &&
    typeof value.message === "string" &&
    "data" in value
  );
}
function isLoginData(
  value: unknown,
): value is { token: string; pengguna: { role: string } } {
  return (
    isRecord(value) &&
    typeof value.token === "string" &&
    isRecord(value.pengguna) &&
    typeof value.pengguna.role === "string"
  );
}

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const router = useRouter();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
      });

      let result: unknown;
      try {
        result = await response.json();
      } catch {
        setError("Respons dari server tidak valid. Silakan coba lagi.");
        return;
      }

      if (!isApiResponse(result)) {
        setError("Respons dari server tidak valid. Silakan coba lagi.");
        return;
      }
      if (!response.ok || result.status !== "success") {
        setError(result.message);
        return;
      }
      if (!isLoginData(result.data)) {
        setError("Data login dari server tidak lengkap.");
        return;
      }

      const route = ROUTE_BY_ROLE[result.data.pengguna.role];
      if (!route) {
        setError("Peran akun tidak dikenali.");
        return;
      }

      try {
        sessionStorage.setItem("tata_token", result.data.token);
      } catch {
        setError("Login berhasil, tetapi sesi tidak dapat disimpan di browser.");
        return;
      }
      router.push(route);
    } catch {
      setError("Tidak dapat terhubung ke server. Pastikan backend berjalan.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthShell tagline="Satu laporan, dipantau sampai jalan kembali mulus.">
      <h1 className="font-display text-3xl font-bold leading-9 text-deep sm:text-[32px] sm:leading-10">
        Masuk ke TATA
      </h1>
      <p className="mt-2 text-base text-slate-600">
        Gunakan email dan kata sandi yang Anda daftarkan.
      </p>

      <VerificationNotice />

      {error && (
        <p
          className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4 text-[15px] text-red-800"
          role="alert"
        >
          {error}
        </p>
      )}

      <form className="mt-6 flex flex-col gap-4 sm:mt-7 sm:gap-5" onSubmit={handleSubmit}>
        <label className="flex flex-col gap-1.5 text-[15px] font-semibold">
          Email
          <input
            className="form-input"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>

        <PasswordField
          value={password}
          visible={showPassword}
          onChange={setPassword}
          onToggleVisible={() => setShowPassword((visible) => !visible)}
        />

        <div className="text-right">
          <a
            href="#"
            className="inline-flex min-h-10 items-center px-2 text-sm font-semibold text-toba hover:underline"
          >
            Lupa kata sandi?
          </a>
        </div>

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Memproses..." : "Masuk"}
        </Button>

        <div className="flex items-center gap-3 text-sm text-slate-500">
          <span className="h-px flex-1 bg-slate-200" />
          <span>atau</span>
          <span className="h-px flex-1 bg-slate-200" />
        </div>
        <GoogleSignInButton />

        <p className="text-center text-[15px] text-slate-600">
          Belum punya akun?{" "}
          <a
            href="/register"
            className="font-semibold text-toba hover:underline"
          >
            Daftar sebagai warga
          </a>
        </p>
      </form>
    </AuthShell>
  );
}

/* ---------- Komponen pendukung ---------- */

function VerificationNotice() {
  return (
    <div className="mt-5 flex gap-3 rounded-[10px] border border-green-200 bg-green-50 p-4 text-green-900">
      <span className="text-xl">✓</span>
      <div>
        <p className="font-semibold">Verifikasi berhasil</p>
        <p className="mt-0.5 text-[15px]">
          Akun Anda sudah aktif. Silakan masuk untuk mulai melapor.
        </p>
      </div>
    </div>
  );
}

type PasswordFieldProps = {
  value: string;
  visible: boolean;
  onChange: (value: string) => void;
  onToggleVisible: () => void;
};

function PasswordField({
  value,
  visible,
  onChange,
  onToggleVisible,
}: PasswordFieldProps) {
  return (
    <label className="flex flex-col gap-1.5 text-[15px] font-semibold">
      Kata sandi
      <span className="relative">
        <input
          className="form-input pr-12"
          type={visible ? "text" : "password"}
          placeholder="Masukkan kata sandi"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          required
        />
        <button
          type="button"
          className="absolute right-1 top-1 grid h-10 w-10 place-items-center rounded text-slate-600 hover:bg-slate-100"
          onClick={onToggleVisible}
          aria-label={
            visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
          }
        >
          {visible ? "◉" : "◌"}
        </button>
      </span>
    </label>
  );
}
