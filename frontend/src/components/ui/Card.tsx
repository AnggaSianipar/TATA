// Kartu dasar reusable untuk membungkus konten dengan border dan latar.
import type { HTMLAttributes, ReactNode } from "react";

type CardProps = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
};

export function Card({ className = "", children, ...props }: CardProps) {
  return (
    <div
      className={`rounded-xl border border-slate-200 bg-white p-5 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
