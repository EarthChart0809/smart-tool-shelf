"use client";

import { createContext, useCallback, useContext, useMemo } from "react";
import { DEFAULT_LOCALE, type Locale } from "./config";
import { translateWith, type TranslateParams } from "./translate";

// 型だけを参照する(辞書のJSON本体はクライアントに含めない)
import type { MessageKey } from "./messages";
export type { MessageKey } from "./messages";

interface I18nContextValue {
  locale: Locale;
  messages: Record<string, string>;
}

const I18nContext = createContext<I18nContextValue>({
  locale: DEFAULT_LOCALE,
  messages: {},
});

export function I18nProvider({
  locale,
  messages,
  children,
}: {
  locale: Locale;
  messages: Record<string, string>;
  children: React.ReactNode;
}) {
  const value = useMemo(() => ({ locale, messages }), [locale, messages]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}

export function useT() {
  const { messages } = useI18n();

  return useCallback(
    (key: MessageKey, params?: TranslateParams) =>
      translateWith(messages, key, params),
    [messages],
  );
}

// APIのエラー応答を、現在の言語のメッセージに変換する
//  1. code があれば errors.<code> を使う
//  2. 401 / 403 は code が無くても共通メッセージにする
//  3. それ以外はサーバーが返した message(Supabaseのエラーなど)をそのまま出す
export function useApiError() {
  const { messages } = useI18n();

  return useCallback(
    (
      status: number,
      data: { code?: string; message?: string } | null,
    ): string => {
      if (data?.code) {
        const translated = messages[`errors.${data.code}`];
        if (translated) return translated;
      }

      if (status === 401) return messages["errors.UNAUTHENTICATED"] ?? "";
      if (status === 403) return messages["errors.FORBIDDEN"] ?? "";

      return data?.message ?? messages["errors.generic"] ?? "";
    },
    [messages],
  );
}