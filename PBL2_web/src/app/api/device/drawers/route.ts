import { prisma } from "@/lib/prisma";
import { resolveAlertsByPrefix } from "@/lib/alerts/service";
import { drawerOpenPrefix } from "@/lib/alerts/keys";
import { timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getAlertSettings } from "@/lib/alerts/settings";
import { SENSOR_OFFLINE_PREFIX } from "@/lib/alerts/keys";

function isValidDeviceKey(provided: string | null) {
  const expected = process.env.DEVICE_API_KEY;

  // キーが未設定のときは全て拒否する(設定漏れで無認証にならないように)
  if (!expected || !provided) return false;

  const a = Buffer.from(provided);
  const b = Buffer.from(expected);

  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  if (!isValidDeviceKey(request.headers.get("x-device-key"))) {
    return NextResponse.json(
      { success: false, message: "認証に失敗しました。" },
      { status: 401 },
    );
  }

  const body = await request.json().catch(() => null);
  const drawers = body?.drawers as Record<string, unknown> | undefined;

  if (!drawers || typeof drawers !== "object") {
    return NextResponse.json(
      { success: false, message: "drawers が必要です。" },
      { status: 400 },
    );
  }

  const entries = Object.entries(drawers)
    .map(([key, value]) => ({ boxId: Number(key), isOpen: value === true }))
    .filter((entry) => Number.isInteger(entry.boxId) && entry.boxId > 0)
    .slice(0, 50);

  if (entries.length === 0) {
    return NextResponse.json(
      { success: false, message: "有効な引き出し番号がありません。" },
      { status: 400 },
    );
  }

  const now = new Date();

  const previousRows = await prisma.drawerState.findMany({
    where: { boxId: { in: entries.map((entry) => entry.boxId) } },
  });

  const previous = new Map(previousRows.map((row) => [row.boxId, row]));

  await prisma.$transaction(
    entries.map((entry) => {
      const prev = previous.get(entry.boxId);

      // 開いた時刻は「閉→開に変わった瞬間」だけ記録する。
      // 開いている間の定期報告では更新しないので、経過時間を正しく数えられる
      let openedAt: Date | null;

      if (!entry.isOpen) {
        openedAt = null;
      } else if (prev?.isOpen && prev.openedAt) {
        openedAt = prev.openedAt;
      } else {
        openedAt = now;
      }

      return prisma.drawerState.upsert({
        where: { boxId: entry.boxId },
        create: {
          boxId: entry.boxId,
          isOpen: entry.isOpen,
          openedAt,
          lastSeenAt: now,
        },
        update: { isOpen: entry.isOpen, openedAt, lastSeenAt: now },
      });
    }),
  );

    // 通信が途絶えていた状態から復旧した場合は、通信異常の警告をすぐに解消する
  // (失敗しても受信自体は成功させる。取りこぼしは次回の検知で解消される)
  try {
    if (previousRows.length > 0) {
      const settings = await getAlertSettings();

      const previousLatest = Math.max(
        ...previousRows.map((row) => row.lastSeenAt.getTime()),
      );

      if (now.getTime() - previousLatest > settings.sensorOfflineSeconds * 1000) {
        await resolveAlertsByPrefix(SENSOR_OFFLINE_PREFIX);
      }
    }
  } catch (error) {
    console.error("[alert] 通信異常の解消に失敗しました", error);
  }

  // 開→閉に変わった引き出しの警告を、その場で解消する
  // (失敗しても受信自体は成功させる。取りこぼしは次回の検知で解消される)
  for (const entry of entries) {
    if (!entry.isOpen && previous.get(entry.boxId)?.isOpen) {
      try {
        await resolveAlertsByPrefix(drawerOpenPrefix(entry.boxId));
      } catch (error) {
        console.error("[alert] 警告の解消に失敗しました", error);
      }
    }
  }

  return NextResponse.json({ success: true });
}