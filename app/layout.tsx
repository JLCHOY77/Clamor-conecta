import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Registro · Personas y sucursales",
  description: "Expedientes de personas y control de ingresos y salidas por sucursal.",
  icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es"><body>{children}</body></html>;
}
