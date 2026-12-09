import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/authorization";
import { createAlertOnce, resolveAlertsByPrefix } from "@/lib/alerts/service";
import {
  isAlertType,
  type AlertParams,
  type AlertType,
} from "@/lib/alerts/types";
import { NextRequest, NextResponse } from "next/server";

function authErrorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : "認証エラー";
  const status = message === "ログインしてください" ? 401 : 403;
  return NextResponse.json({ success: false, message }, { status });
}

const TEST_PREFIX = "TEST:";

function samplePayload(type: AlertType): AlertParams {
  const minutesAgo = (minutes: number) =>
    new Date(Date.now() - minutes * 60_000).toISOString();

  switch (type) {
    case "RETURN_OVERDUE":
      return {
        toolName: "Sample Tool",
        userName: "Sample User",
        eventAt: minutesAgo(480),
        elapsedMinutes: 480,
      };
    case "DRAWER_OPEN":
      return { drawerNo: 1, eventAt: minutesAgo(2), elapsedMinutes: 2 };
    case "SENSOR_OFFLINE":
      return { eventAt: minutesAgo(5), elapsedMinutes: 5 };
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
  } catch (error) {
    return authErrorResponse(error);
  }

  const body = await request.json().catch(() => null);
  const action = body?.action;

  if (action === "create") {
    if (!isAlertType(body?.type)) {
      return NextResponse.json({ success: false }, { status: 400 });
    }

    const result = await createAlertOnce({
      type: body.type,
      dedupeKey: `${TEST_PREFIX}${body.type}:${Date.now()}`,
      params: samplePayload(body.type),
    });

    return NextResponse.json({ success: true, ...result });
  }

  // 同じ警告を2回続けて作り、2回目が無視されることを確認する
  if (action === "dedupe") {
    const dedupeKey = `${TEST_PREFIX}dedupe:${Date.now()}`;
    const params = samplePayload("RETURN_OVERDUE");

    const first = await createAlertOnce({
      type: "RETURN_OVERDUE",
      dedupeKey,
      params,
    });

    const second = await createAlertOnce({
      type: "RETURN_OVERDUE",
      dedupeKey,
      params,
    });

    return NextResponse.json({
      success: true,
      first: first.created,
      second: second.created,
    });
  }

  if (action === "resolve") {
    const count = await resolveAlertsByPrefix(TEST_PREFIX);
    return NextResponse.json({ success: true, count });
  }

  if (action === "cleanup") {
    const result = await prisma.alert.deleteMany({
      where: { dedupeKey: { startsWith: TEST_PREFIX } },
    });

    return NextResponse.json({ success: true, count: result.count });
  }

  return NextResponse.json({ success: false }, { status: 400 });
}