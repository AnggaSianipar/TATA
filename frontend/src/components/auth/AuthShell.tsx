// Kerangka bersama untuk halaman masuk, pendaftaran, dan verifikasi.
import type { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";

type AuthShellProps = {
  tagline: string;
  children: ReactNode;
};

export function AuthShell({ tagline, children }: AuthShellProps) {
  return (
    <main className="grid min-h-screen bg-mist lg:grid-cols-[609fr_670fr]">
      <aside className="relative min-h-[220px] overflow-hidden bg-deep max-sm:min-h-[172px] lg:sticky lg:top-0 lg:h-screen">
        <Image
          src="/images/danau-toba.png"
          alt=""
          fill
          priority
          sizes="(max-width: 1024px) 100vw, 45vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-deep/55" />
        <div className="relative z-10 flex h-full flex-col justify-between p-12 max-lg:gap-12 max-lg:p-6 max-sm:gap-5 max-sm:p-5">
          <Link
            href="/"
            className="flex items-center gap-2.5"
            aria-label="Kembali ke beranda"
          >
            <span className="font-display text-[22px] font-bold text-white">
              TATA
            </span>
            <span className="h-5 w-px bg-white/30" aria-hidden="true" />
            <span className="text-[15px] font-semibold text-teal-100">
              TampahanTa
            </span>
          </Link>
          <div>
            <p className="max-w-md font-display text-3xl font-semibold leading-10 text-white max-sm:text-xl max-sm:leading-7">
              {tagline}
            </p>
            <p className="mt-4 text-base text-teal-50/85 max-sm:hidden">
              Kecamatan Tampahan · Kabupaten Toba · Sumatera Utara
            </p>
          </div>
        </div>
      </aside>
      <section className="flex items-center justify-center px-4 py-8 sm:px-5 sm:py-12">
        <div className="w-full max-w-[440px]">{children}</div>
      </section>
    </main>
  );
}
