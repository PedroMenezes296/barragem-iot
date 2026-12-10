import type { Metadata } from "next";
import AlarmTestPageContent from "@/components/alerts/AlarmTestPageContent";

export const metadata: Metadata = { title: "Testes de alertas | BarragemIot" };

export default function TestsPage() {
  return <AlarmTestPageContent />;
}
