import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAction } from "@/lib/audit";
import { DEFAULT_LOCALE, isLocale } from "@/lib/i18n/config";
import { NextRequest, NextResponse } from "next/server";

function authErrorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : "認証エラー";
  const status = message === "ログインしてください" ? 401 : 403;
  return NextResponse.json({ success: false, message }, { status });
}

export async function GET() {
  try {
    await requireAdmin();
  } catch (error) {
    return authErrorResponse(error);
  }

  const admins = await prisma.userProfile.findMany({
    where: { role: "ADMIN" },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      language: true,
      passwordSet: true,
      createdAt: true,
    },
  });

  return NextResponse.json(admins);
}

export async function POST(request: NextRequest) {
  let currentAdmin;

  try {
    currentAdmin = await requireAdmin();
  } catch (error) {
    return authErrorResponse(error);
  }

  const { name, email, language } = await request.json();

  if (!name || !email) {
    return NextResponse.json(
      {
        success: false,
        code: "INVITE_FIELDS_REQUIRED",
        message: "氏名とメールアドレスを入力してください。",
      },
      { status: 400 },
    );
  }

  const selectedLanguage = language ?? DEFAULT_LOCALE;

  if (!isLocale(selectedLanguage)) {
    return NextResponse.json(
      {
        success: false,
        code: "INVALID_LANGUAGE",
        message: "無効な言語が指定されました。",
      },
      { status: 400 },
    );
  }

  const supabaseAdmin = createAdminClient();
  const origin = request.nextUrl.origin;

  const { data, error } = await supabaseAdmin.auth.admin.inviteUserByEmail(
    email,
    {
      redirectTo: `${origin}/admin/set-password`,
      data: { name },
    },
  );

  if (error || !data.user) {
    return NextResponse.json(
      { success: false, message: error?.message ?? "招待に失敗しました。" },
      { status: 400 },
    );
  }

  await prisma.userProfile.create({
    data: {
      id: data.user.id,
      email,
      name,
      role: "ADMIN",
      language: selectedLanguage,
      passwordSet: false,
    },
  });

  await logAction({
    actorType: "ADMIN",
    actorId: currentAdmin.id,
    actorName: currentAdmin.name,
    action: "ADMIN_INVITE",
    targetType: "UserProfile",
    targetId: data.user.id,
    detail: { email, name, language: selectedLanguage },
  });

  return NextResponse.json({ success: true });
}