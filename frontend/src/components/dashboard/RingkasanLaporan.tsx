"use client";

// Kartu ringkasan jumlah laporan. Mengambil angka `total` dari endpoint daftar yang sudah ada.
import { useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api";

export type KartuRingkasan = {
  label: string;
  status: string;
  statuses?: string[];
};

type Props = {
  // Path daftar di backend: "admin", "petugas-desa", atau "camat".
  base: "admin" | "petugas-desa" | "camat";
  cards: KartuRingkasan[];
};

export function RingkasanLaporan({ base, cards }: Props) {
  const [totals, setTotals] = useState<Record<string, number | null>>({});

  useEffect(() => {
    const token = sessionStorage.getItem("tata_token");
    if (!token) return;

    cards.forEach(async (card) => {
      try {
        const totalsByStatus = await Promise.all(
          (card.statuses ?? [card.status]).map(async (status) => {
            const params = new URLSearchParams({
              status,
              page: "1",
              limit: "1",
            });
            const res = await fetch(`${API_BASE_URL}/${base}/laporan?${params}`, {
              headers: { Authorization: `Bearer ${token}` },
            });
            const json = await res.json().catch(() => null);
            return res.ok ? Number(json?.data?.total ?? 0) : null;
          }),
        );
        const total = totalsByStatus.some((value) => value === null)
          ? null
          : totalsByStatus.reduce<number>(
              (sum, value) => sum + (value ?? 0),
              0,
            );
        setTotals((prev) => ({ ...prev, [card.status]: total }));
      } catch {
        setTotals((prev) => ({ ...prev, [card.status]: null }));
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base]);

  return (
    <div className="mt-6 grid gap-5 md:grid-cols-3">
      {cards.map((card) => {
        const value = totals[card.status];
        return (
          <Card key={card.status} className="p-6">
            <p className="text-[15px] text-slate-600">{card.label}</p>
            <p className="mt-1 font-display text-4xl font-bold text-deep">
              {value === undefined ? "..." : value === null ? "-" : value}
            </p>
          </Card>
        );
      })}
    </div>
  );
}