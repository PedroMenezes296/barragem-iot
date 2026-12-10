import OverviewDashboard from "./OverviewDashboard";
import { dashboardService } from "@/services/dashboard.service";
import { getReadingData } from "@/services/readings.service";

export default async function OverviewPageContent() {
  const data = await getReadingData();
  return (
    <OverviewDashboard
      {...data}
      devices={dashboardService.getDevices()}
      reservoirDemoPct={dashboardService.getReservoirDemoPct()}
    />
  );
}
