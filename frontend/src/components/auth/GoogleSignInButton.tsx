"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GoogleLogin } from "@react-oauth/google";
import type { CredentialResponse } from "@react-oauth/google";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api"
).replace(/\/+$/, "");

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function GoogleSignInButton() {
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const router = useRouter();
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  async function handleSuccess(response: CredentialResponse) {
    if (isSubmitting) return;
    if (!response.credential) {
      setError("Google tidak mengirim token login. Silakan coba lagi.");
      return;
    }

    setError("");
    setIsSubmitting(true);
    try {
      const apiResponse = await fetch(`${API_BASE_URL}/auth/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id_token: response.credential }),
      });

      let result: unknown;
      try {
        result = await apiResponse.json();
      } catch {
        setError("Respons dari server tidak valid. Silakan coba lagi.");
        return;
      }

      if (
        !isRecord(result) ||
        typeof result.message !== "string" ||
        !("data" in result)
      ) {
        setError("Respons dari server tidak valid. Silakan coba lagi.");
        return;
      }
      if (!apiResponse.ok || result.status !== "success") {
        setError(result.message);
        return;
      }

      const data = result.data;
      if (
        !isRecord(data) ||
        typeof data.token !== "string" ||
        !isRecord(data.pengguna) ||
        data.pengguna.role !== "warga"
      ) {
        setError("Data login Google dari server tidak lengkap.");
        return;
      }

      try {
        sessionStorage.setItem("tata_token", data.token);
      } catch {
        setError("Login berhasil, tetapi sesi tidak dapat disimpan di browser.");
        return;
      }
      router.push("/beranda");
    } catch {
      setError("Tidak dapat terhubung ke server. Pastikan backend berjalan.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mt-5 flex flex-col items-center gap-2">
      {error && (
        <p
          className="w-full rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
          role="alert"
        >
          {error}
        </p>
      )}
      {clientId ? (
        <>
          <GoogleLogin
            onSuccess={(response) => void handleSuccess(response)}
            onError={() => setError("Login Google dibatalkan atau gagal.")}
            text="continue_with"
            shape="rectangular"
            theme="outline"
          />
          {isSubmitting && (
            <p className="text-sm text-slate-600" aria-live="polite">
              Menghubungkan akun Google...
            </p>
          )}
        </>
      ) : (
        <p className="text-sm text-slate-600">
          Login Google belum dikonfigurasi.
        </p>
      )}
    </div>
  );
}
