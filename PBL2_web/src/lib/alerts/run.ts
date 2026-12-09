import { checkDrawerOpen, checkReturnOverdue } from "./detect";

export async function runAlertChecks() {
  const returnOverdue = await checkReturnOverdue();
  const drawerOpen = await checkDrawerOpen();

  return { returnOverdue, drawerOpen };
}