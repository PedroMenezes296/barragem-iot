import { Suspense, type ReactNode } from "react";
import AppShell from "@/components/layout/AppShell";
import RuntimeShell from "@/components/layout/RuntimeShell";

export default function MonitoringLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <AppShell sourceLabel="Carregando dados">
          <p>Carregando painel…</p>
        </AppShell>
      }
    >
      <RuntimeShell>{children}</RuntimeShell>
    </Suspense>
  );
}
