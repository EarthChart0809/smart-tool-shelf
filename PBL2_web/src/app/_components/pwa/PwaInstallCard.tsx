"use client";

import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n/client";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCircleCheck, faDownload } from "@fortawesome/free-solid-svg-icons";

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
    <section className="panel mt-6">
      <div className="panel-head">
        <h2 className="section-title">{t("pwa.title")}</h2>
        {status === "installed" && (
          <span className="badge badge-ok">
            <FontAwesomeIcon icon={faCircleCheck} />
            {t("pwa.installed")}
          </span>
        )}
      </div>

      <div className="panel-body">
        <p className="text-muted text-sm">{t("pwa.description")}</p>

        {status === "installable" && (
          <button onClick={handleInstall} className="btn btn-primary mt-4">
            <FontAwesomeIcon icon={faDownload} />
            {t("pwa.installButton")}
          </button>
        )}

        {status === "ios" && (
          <p className="mt-3 rounded-[var(--radius-sm)] bg-[var(--surface-2)] p-3 text-sm">
            {t("pwa.iosSteps")}
          </p>
        )}

        {status === "manual" && (
          <p className="mt-3 rounded-[var(--radius-sm)] bg-[var(--surface-2)] p-3 text-sm">
            {t("pwa.manualSteps")}
          </p>
        )}
      </div>
    </section>
  );
}
