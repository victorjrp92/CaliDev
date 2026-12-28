import "@/app/globals.css";
import "@/styles/senal.css";
import type { Metadata } from "next";
import { Archivo } from "next/font/google";

/** Página pública de baja: misma paleta que contratos y citas, sin navegación. */
const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo", display: "swap" });

export const metadata: Metadata = {
  title: "Dejar de recibir correos de Calidev",
  robots: { index: false, follow: false, nocache: true },
};

export default function BajaLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={archivo.variable}>
      <body className="senal bg-[var(--hueso)] font-[family-name:var(--font-archivo)] text-[var(--tinta)] antialiased">{children}</body>
    </html>
  );
}
