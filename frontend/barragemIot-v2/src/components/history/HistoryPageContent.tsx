import ReadingHistory from "./ReadingHistory";
import { getReadingData } from "@/services/readings.service";

export default async function HistoryPageContent() {
  return <ReadingHistory {...await getReadingData()} />;
}
