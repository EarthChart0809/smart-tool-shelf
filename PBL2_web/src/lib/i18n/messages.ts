import ja from "@/locales/ja.json";
import en from "@/locales/en.json";
import th from "@/locales/th.json";
import { DEFAULT_LOCALE, type Locale } from "./config";

// ja.json を基準にキーの型を作る(存在しないキーは t() でコンパイルエラーになる)
export type MessageKey = keyof typeof ja;
export type Messages = Record<string, string>;

// 言語を追加するときは、JSONを作ってここに1行足す
const catalogs: Record<Locale, Partial<Record<MessageKey, string>>> = {
  ja,
  en,
  th,
};

// 日本語を土台にして、選択言語で上書きする(翻訳漏れは日本語にフォールバック)
export function getMessages(locale: Locale): Messages {
  return { ...catalogs[DEFAULT_LOCALE], ...catalogs[locale] } as Messages;
}