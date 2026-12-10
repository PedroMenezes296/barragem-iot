import { Suspense } from "react";
import HistoryPageContent from "@/components/history/HistoryPageContent";

export default function HistoryPage() {
  return (
    <Suspense fallback={<p role="status">Carregando histórico…</p>}>
      <HistoryPageContent />
    </Suspense>
  );
}
