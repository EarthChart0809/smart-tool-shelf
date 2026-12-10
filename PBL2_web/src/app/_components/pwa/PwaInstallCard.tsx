"use client";

import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n/client";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type Status = "checking" | "installed" | "installable" | "ios" | "manual";

export default function PwaInstallCard() {
  const t = useT();

  const [status, setStatus] = useState<Status>("checking");
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;

    if (isStandalone) {
      setStatus("installed");
      return;
    }

    // iPadOS 13以降は "Macintosh" と名乗るので、タッチ対応かどうかで見分ける
    const isIos =
      /iphone|ipad|ipod/i.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

    setStatus(isIos ? "ios" : "manual");

    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
      setStatus("installable");
    };

    const handleInstalled = () => {
      setDeferredPrompt(null);
      setStatus("installed");
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;

    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  return (
    <section className="mb-8 rounded-lg border bg-white p-5 shadow">
      <h2 className="mb-1 font-bold">{t("pwa.title")}</h2>
      <p className="mb-3 text-sm text-gray-500">{t("pwa.description")}</p>

      {status === "installed" && (
        <p className="text-sm text-green-700">{t("pwa.installed")}</p>
      )}

      {status === "installable" && (
        <button
          onClick={handleInstall}
          className="rounded bg-blue-700 px-4 py-2 text-sm text-white"
        >
          {t("pwa.installButton")}
        </button>
      )}

      {status === "ios" && (
        <p className="text-sm text-gray-700">{t("pwa.iosSteps")}</p>
      )}

      {status === "manual" && (
        <p className="text-sm text-gray-700">{t("pwa.manualSteps")}</p>
      )}
    </section>
  );
}