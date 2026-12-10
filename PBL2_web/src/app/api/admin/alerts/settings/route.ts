import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/authorization";
import { logAction } from "@/lib/audit";
import { getAlertSettings } from "@/lib/alerts/settings";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function authErrorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : "認証エラー";
  const status = message === "ログインしてください" ? 401 : 403;
  return NextResponse.json({ success: false, message }, { status });
}

// 設定できる範囲。センサー通信異常は、ESP32が10秒ごとに報告するため、
// 30秒未満にすると、少し遅れただけで通信異常になってしまう
const RANGES = {
  returnOverdueMinutes: { min: 1, max: 43200 }, // 1分〜30日
  drawerOpenSeconds: { min: 30, max: 86400 }, // 30秒〜24時間
  sensorOfflineSeconds: { min: 30, max: 3600 }, // 30秒〜60分
} as const;

type SettingKey = keyof typeof RANGES;

export async function GET() {
  try {
    await requireAdmin();
  } catch (error) {
    return authErrorResponse(error);
  }

  const settings = await getAlertSettings();

  return NextResponse.json({
    returnOverdueMinutes: settings.returnOverdueMinutes,
    drawerOpenSeconds: settings.drawerOpenSeconds,
    sensorOfflineSeconds: settings.sensorOfflineSeconds,
  });
}

export async function PATCH(request: NextRequest) {
  let admin;

  try {
    admin = await requireAdmin();
  } catch (error) {
    return authErrorResponse(error);
  }

  const body = await request.json().catch(() => null);
  const data: Partial<Record<SettingKey, number>> = {};

  for (const key of Object.keys(RANGES) as SettingKey[]) {
    if (body?.[key] === undefined) continue;

    const value = body[key];
    const { min, max } = RANGES[key];

    if (!Number.isInteger(value) || value < min || value > max) {
      return NextResponse.json(
        {
          success: false,
          code: "INVALID_SETTINGS",
          message: "設定値が範囲外です。",
        },
        { status: 400 },
      );
    }

    data[key] = value;
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json(
      {
        success: false,
        code: "INVALID_SETTINGS",
        message: "設定値が範囲外です。",
      },
      { status: 400 },
    );
  }

  const before = await getAlertSettings();

  await prisma.alertSettings.update({ where: { id: 1 }, data });

  await logAction({
    actorType: "ADMIN",
    actorId: admin.id,
    actorName: admin.name,
    action: "ALERT_SETTINGS_UPDATE",
    targetType: "AlertSettings",
    detail: {
      before: {
        returnOverdueMinutes: before.returnOverdueMinutes,
        drawerOpenSeconds: before.drawerOpenSeconds,
        sensorOfflineSeconds: before.sensorOfflineSeconds,
      },
      after: data,
    },
  });

  return NextResponse.json({ success: true });
}