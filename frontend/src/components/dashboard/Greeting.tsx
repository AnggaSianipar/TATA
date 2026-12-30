"use client";

import { useEffect, useState } from "react";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api";

type ProfilResponse = {
  data?: {
    nama?: unknown;
  };
  message?: string;
};

export function Greeting() {
  const [nama, setNama] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function muatNama() {
      const token = sessionStorage.getItem("tata_token");
      if (!token) {
        if (active) setError("Sesi login tidak ditemukan.");
        return;
      }

      try {
        const response = await fetch(`${API_BASE_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const json: ProfilResponse | null = await response
          .json()
          .catch(() => null);
        if (!response.ok) {
          throw new Error(json?.message ?? "Nama akun tidak dapat dimuat.");
        }

        if (typeof json?.data?.nama !== "string" || !json.data.nama.trim()) {
          throw new Error("Nama akun tidak tersedia.");
        }

        if (active) {
          setNama(json.data.nama.trim());
          setError("");
        }
      } catch (caughtError) {
        if (active) {
          setError(
            caughtError instanceof Error
              ? caughtError.message
              : "Nama akun tidak dapat dimuat.",
          );
        }
      }
    }

    void muatNama();
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <h1 className="font-display text-[32px] font-bold leading-10 text-deep">
        {nama ? `Horas, ${nama}` : "Horas!"}
      </h1>
      {error && (
        <p role="status" className="mt-1 text-sm text-slate-600">
          Nama akun belum dapat dimuat.
        </p>
      )}
    </>
  );
}
