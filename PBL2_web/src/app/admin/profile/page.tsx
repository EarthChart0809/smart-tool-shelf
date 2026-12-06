"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PwaInstallCard from "@/app/_components/pwa/PwaInstallCard";
import PushNotificationCard from "@/app/_components/pwa/PushNotificationCard";
import {
  useApiError,
  useI18n,
  useT,
  type MessageKey,
} from "@/lib/i18n/client";
import {
  LOCALES,
  LOCALE_DATE_TAGS,
  LOCALE_LABELS,
  isLocale,
  type Locale,
} from "@/lib/i18n/config";

interface Profile {
  id: string;
  name: string;
  email: string;
  role: string;
  language: string;
  createdAt: string;
}

export default function AdminProfilePage() {
  const router = useRouter();
  const t = useT();
  const apiError = useApiError();
  const { locale } = useI18n();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState("");
  const [nameMessage, setNameMessage] = useState<MessageKey | "">("");
  const [nameError, setNameError] = useState("");

  const [languageSaving, setLanguageSaving] = useState(false);
  const [languageMessage, setLanguageMessage] = useState<MessageKey | "">("");
  const [languageError, setLanguageError] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordMessage, setPasswordMessage] = useState<MessageKey | "">("");
  const [passwordError, setPasswordError] = useState("");

  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    const response = await fetch("/api/admin/profile");
    const data = await response.json();

    if (response.ok) {
      setProfile(data);
      setName(data.name);
    }
  };

  const handleUpdateName = async () => {
    setNameError("");
    setNameMessage("");

    const response = await fetch("/api/admin/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });

    const data = await response.json();

    if (!data.success) {
      setNameError(apiError(response.status, data));
      return;
    }

    setNameMessage("profile.nameUpdated");
    await load();
  };

  const handleChangeLanguage = async (language: Locale) => {
    setLanguageError("");
    setLanguageMessage("");
    setLanguageSaving(true);

    try {
      const response = await fetch("/api/admin/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language }),
      });

      const data = await response.json();

      if (!data.success) {
        setLanguageError(apiError(response.status, data));
        return;
      }

      setLanguageMessage("profile.languageSaved");
      await load();
      router.refresh();
    } catch {
      setLanguageError(t("errors.network"));
    } finally {
      setLanguageSaving(false);
    }
  };

  const handleChangePassword = async () => {
    setPasswordError("");
    setPasswordMessage("");

    if (newPassword !== confirmPassword) {
      setPasswordError(t("profile.passwordMismatch"));
      return;
    }

    const response = await fetch("/api/admin/profile/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });

    const data = await response.json();

    if (!data.success) {
      setPasswordError(apiError(response.status, data));
      return;
    }

    setPasswordMessage("profile.passwordChanged");
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  };

  if (!profile) {
    return (
      <p className="text-muted flex items-center justify-center gap-2 py-24 text-sm">
        <span className="spinner" />
        {t("common.loading")}
      </p>
    );
  }

  return (
    <main className="container-app max-w-3xl py-8">
      <h1 className="page-title">{t("profile.title")}</h1>
      <p className="page-desc">{t("profile.description")}</p>
      <PwaInstallCard />
      <PushNotificationCard />

      <section className="panel mt-6">
        <div className="panel-head">
          <h2 className="section-title">{t("profile.sectionProfile")}</h2>
        </div>
        <div className="panel-body">
          <dl className="mb-5 grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-muted text-xs">{t("profile.email")}</dt>
              <dd className="break-all">{profile.email}</dd>
            </div>
            <div>
              <dt className="text-muted text-xs">{t("profile.role")}</dt>
              <dd>
                {profile.role === "ADMIN"
                  ? t("profile.roleAdmin")
                  : profile.role}
              </dd>
            </div>
            <div>
              <dt className="text-muted text-xs">{t("profile.createdAt")}</dt>
              <dd>
                {new Date(profile.createdAt).toLocaleDateString(
                  LOCALE_DATE_TAGS[locale],
                )}
              </dd>
            </div>
          </dl>

          <label className="label">{t("profile.displayName")}</label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <button
              onClick={handleUpdateName}
              className="btn btn-primary flex-none"
            >
              {t("profile.updateName")}
            </button>
          </div>

          {nameError && <p className="banner banner-error mt-3">{nameError}</p>}
          {nameMessage && (
            <p className="banner banner-ok mt-3">{t(nameMessage)}</p>
          )}
        </div>
      </section>

      <section className="panel mt-5">
        <div className="panel-head">
          <h2 className="section-title">{t("profile.sectionLanguage")}</h2>
        </div>
        <div className="panel-body">
          <p className="mb-3 text-sm text-gray-500">
            {t("profile.languageHelp")}
          </p>

          <select
            aria-label={t("profile.sectionLanguage")}
            value={profile.language}
            disabled={languageSaving}
            onChange={(e) => {
              if (isLocale(e.target.value)) {
                void handleChangeLanguage(e.target.value);
              }
            }}
            className="w-full rounded border p-2 disabled:opacity-50"
          >
            {LOCALES.map((code) => (
              <option key={code} value={code}>
                {LOCALE_LABELS[code]}
              </option>
            ))}
          </select>

          {languageError && (
            <p className="mt-2 text-sm text-red-600">{languageError}</p>
          )}
          {languageMessage && (
            <p className="mt-2 text-sm text-green-700">
              {t(languageMessage)}
            </p>
          )}
        </div>
      </section>

      <section className="panel mt-5">
        <div className="panel-head">
          <h2 className="section-title">{t("profile.sectionPassword")}</h2>
        </div>
        <div className="panel-body space-y-3">
          <div>
            <label className="label">{t("profile.currentPassword")}</label>
            <input
              className="input"
              placeholder={t("profile.currentPassword")}
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">{t("profile.newPassword")}</label>
              <input
                className="input"
                placeholder={t("profile.newPassword")}
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <div>
              <label className="label">
                {t("profile.confirmNewPassword")}
              </label>
              <input
                className="input"
                placeholder={t("profile.confirmNewPassword")}
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
          </div>

          {passwordError && (
            <p className="banner banner-error">{passwordError}</p>
          )}
          {passwordMessage && (
            <p className="banner banner-ok">{t(passwordMessage)}</p>
          )}

          <button onClick={handleChangePassword} className="btn btn-primary">
            {t("profile.changePassword")}
          </button>
        </div>
      </section>
    </main>
  );
}
