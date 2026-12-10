import type { Metadata } from "next";
import ThemeRegistry from "@/components/layout/ThemeRegistry";
import "./globals.css";

export const metadata: Metadata = {
  title: "BarragemIot | Monitoramento hídrico",
  description: "Dashboard de monitoramento hídrico do BarragemIot.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>
        <ThemeRegistry>{children}</ThemeRegistry>
      </body>
    </html>
  );
}
