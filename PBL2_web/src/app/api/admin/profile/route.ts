import { prisma } from "@/lib/prisma";
import { getCurrentUserProfile } from "@/lib/current-profile";
import { isLocale } from "@/lib/i18n/config";
import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  const profile = await getCurrentUserProfile();

  if (!profile) {
    return NextResponse.json(
      { success: false, message: "ログインしてください。" },
      { status: 401 },
    );
  }

  return NextResponse.json({
    id: profile.id,
    name: profile.name,
    email: profile.email,
    role: profile.role,
    language: profile.language,
    createdAt: profile.createdAt,
  });
}

export async function PATCH(request: NextRequest) {
  const profile = await getCurrentUserProfile();

  if (!profile) {
    return NextResponse.json(
      { success: false, message: "ログインしてください。" },
      { status: 401 },
    );
  }

  const body = await request.json();
  const data: { name?: string; language?: string } = {};

  if (body.name !== undefined) {
    const name = String(body.name).trim();

    if (!name) {
      return NextResponse.json(
        {
          success: false,
          code: "NAME_REQUIRED",
          message: "氏名を入力してください。",
        },
        { status: 400 },
      );
    }

    data.name = name;
  }

  if (body.language !== undefined) {
    if (!isLocale(body.language)) {
      return NextResponse.json(
        {
          success: false,
          code: "INVALID_LANGUAGE",
          message: "無効な言語が指定されました。",
        },
        { status: 400 },
      );
    }

    data.language = body.language;
  }

  // 更新対象は常に「ログイン中の本人」のidに固定する。
  // リクエストにidを指定できないので、他の管理者の設定は変更できない
  await prisma.userProfile.update({
    where: { id: profile.id },
    data,
  });

  return NextResponse.json({ success: true });
}