import { prisma } from "@/lib/prisma";
import { getAlertSettings } from "@/lib/alerts/settings";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const [rows, settings] = await Promise.all([
    prisma.drawerState.findMany({ orderBy: { boxId: "asc" } }),
    getAlertSettings(),
  ]);

  const latest = rows.reduce(
    (max, row) => Math.max(max, row.lastSeenAt.getTime()),
    0,
  );

  return NextResponse.json({
    drawers: rows.map((row) => ({ boxId: row.boxId, isOpen: row.isOpen })),
    // 通信異常の判定と同じ基準(設定値)で、センサーが接続中かどうかを返す
    online:
      latest > 0 && Date.now() - latest < settings.sensorOfflineSeconds * 1000,
  });
}