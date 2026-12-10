import {
  checkDrawerOpen,
  checkReturnOverdue,
  checkSensorOffline,
} from "./detect";

export async function runAlertChecks() {
  const sensorOffline = await checkSensorOffline();
  const drawerOpen = await checkDrawerOpen();
  const returnOverdue = await checkReturnOverdue();

  return { returnOverdue, drawerOpen, sensorOffline };
}