import { prisma } from "@/lib/prisma";
import { timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";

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

  // 「閉 → 開」に変わった瞬間だけ開いた時刻を記録する。開いたままなら元の時刻を残し、閉じたら消す
  const previous = await prisma.drawerState.findMany({
    where: { boxId: { in: entries.map((entry) => entry.boxId) } },
  });
  const previousById = new Map(previous.map((row) => [row.boxId, row]));

  await prisma.$transaction(
    entries.map((entry) => {
      const before = previousById.get(entry.boxId);
      const openedAt = !entry.isOpen
        ? null
        : before?.isOpen && before.openedAt
          ? before.openedAt
          : now;

      return prisma.drawerState.upsert({
        where: { boxId: entry.boxId },
        create: {
          boxId: entry.boxId,
          isOpen: entry.isOpen,
          lastSeenAt: now,
          openedAt,
        },
        update: { isOpen: entry.isOpen, lastSeenAt: now, openedAt },
      });
    }),
  );

  return NextResponse.json({ success: true });
}
