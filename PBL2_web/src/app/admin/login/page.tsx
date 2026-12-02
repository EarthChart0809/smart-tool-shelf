"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Image from "next/image";
import { useI18n, useT } from "@/lib/i18n/client";
import {
  LOCALES,
  LOCALE_LABELS,
  LOGIN_LANG_COOKIE,
  isLocale,
} from "@/lib/i18n/config";

export default function AdminLoginPage() {
  const router = useRouter();
  const supabase = createClient();
  const { locale } = useI18n();
  const t = useT();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [resetMessage, setResetMessage] = useState("");

  // ログイン前だけで使う一時的な言語設定。
  // アカウントに保存される言語設定(DB)とは別のCookieに保存する
  const handleTempLanguageChange = (value: string) => {
    if (!isLocale(value)) return;

    document.cookie = `${LOGIN_LANG_COOKIE}=${value}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  };

  const handleLogin = async () => {
    setError("");

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setError(t("login.invalidCredentials"));
      return;
    }

    router.push("/admin/dashboard");
    router.refresh();
  };

  const handleResetRequest = async () => {
    setError("");
    setResetMessage("");

    if (!email) {
      setError(t("login.emailRequiredForReset"));
      return;
    }

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/admin/set-password`,
    });

    // メールの存在有無を外部から判別できないよう、成功時と同じ文言にする
    if (error) {
      console.error(error);
    }

    setResetMessage(t("login.resetSent"));
  };

  return (
    <main className="container-app flex min-h-[calc(100vh-3.5rem)] max-w-md items-center py-12">
      <div className="card relative w-full overflow-hidden p-8 sm:p-10">
        {/* 上端の赤いライン */}
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[var(--brand-bright)] to-[var(--brand)]" />

        <div className="text-center">
          <Image
            src="/icon-on-light.png"
            alt=""
            width={56}
            height={56}
            className="mx-auto mb-4"
          />
          <h1 className="page-title">{t("login.title")}</h1>
          <p className="page-desc">{t("login.description")}</p>
        </div>

        <div className="mt-8 space-y-4">
          <div>
            <label className="label">{t("login.email")}</label>
            <input
              className="input"
              placeholder="admin@example.com"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <label className="label">{t("login.password")}</label>
            <input
              className="input"
              placeholder="••••••••"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-between">
            <p className="text-xs text-gray-500">{t("login.languageNote")}</p>
            <select
              className="text-xs text-gray-500"
              aria-label={t("login.languageLabel")}
              value={locale}
              onChange={(e) => handleTempLanguageChange(e.target.value)}
            >
              {LOCALES.map((locale) => (
                <option key={locale} value={locale}>
                  {LOCALE_LABELS[locale]}
                </option>
              ))}
            </select>
          </div>

          {error && <p className="banner banner-error">{error}</p>}
          {resetMessage && <p className="banner banner-ok">{resetMessage}</p>}

          <button
            onClick={handleLogin}
            className="btn btn-primary btn-lg w-full"
          >
            {t("login.submit")}
          </button>

          <div className="text-center">
            <button onClick={handleResetRequest} className="text-link">
              {t("login.forgotPassword")}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
