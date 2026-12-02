import { cookies } from "next/headers";
import { getCurrentUserProfile } from "@/lib/current-profile";
import { LOGIN_LANG_COOKIE, toLocale, type Locale } from "./config";
import { getMessages, type MessageKey } from "./messages";
import { translateWith, type TranslateParams } from "./translate";

export async function getAdminLocale(): Promise<Locale> {
  const profile = await getCurrentUserProfile();

  // ログイン中は、アカウントに保存された言語を常に優先する
  if (profile) {
    return toLocale(profile.language);
  }

  // 未ログイン(ログイン画面)のときだけ、一時設定のCookieを参照する
  const cookieStore = await cookies();
  return toLocale(cookieStore.get(LOGIN_LANG_COOKIE)?.value);
}

// サーバーコンポーネント用の翻訳関数
export function getTranslator(locale: Locale) {
  const messages = getMessages(locale);

  return (key: MessageKey, params?: TranslateParams) =>
    translateWith(messages, key, params);
}