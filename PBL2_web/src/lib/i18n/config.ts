export const LOCALES = ["ja", "en", "th"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "ja";

// 言語選択の表示名は、それぞれの言語で書く(どの言語で表示中でも読めるように)
export const LOCALE_LABELS: Record<Locale, string> = {
  ja: "日本語",
  en: "English",
  th: "ไทย",
};

// 日付表示用。th-TH は既定で仏暦(2569年など)になるため、
// 西暦で表示したい場合は "th-TH-u-ca-gregory" に変更する
export const LOCALE_DATE_TAGS: Record<Locale, string> = {
  ja: "ja-JP",
  en: "en-US",
  th: "th-TH",
};

// ログイン前だけで使う一時的な言語設定のCookie名
// (アカウントに保存される言語設定とは別物)
export const LOGIN_LANG_COOKIE = "admin_login_lang";

export function isLocale(value: unknown): value is Locale {
  return (
    typeof value === "string" && (LOCALES as readonly string[]).includes(value)
  );
}

export function toLocale(value: unknown): Locale {
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

// 日時の表示に使うタイムゾーン(工場の所在地)
export const APP_TIME_ZONE = "Asia/Tokyo";