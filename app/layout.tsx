import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Clamor Conecta | Clamor en el Barrio Panamá",
  description: "Clamor Conecta: registro y acompañamiento de personas de Clamor en el Barrio Panamá.",
  icons: { icon: "/clamor-en-el-barrio-panama.png", shortcut: "/clamor-en-el-barrio-panama.png", apple: "/clamor-en-el-barrio-panama.png" },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es"><body>{children}</body></html>;
}
