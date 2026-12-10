import { Suspense } from "react";
import OverviewPageContent from "@/components/overview/OverviewPageContent";

export default function HomePage() {
  return (
    <Suspense fallback={<p role="status">Carregando leituras…</p>}>
      <OverviewPageContent />
    </Suspense>
  );
}
