"use client";

import { useCallback, useEffect, useState } from "react";
import { useApiError, useI18n, useT } from "@/lib/i18n/client";
import { LOCALE_DATE_TAGS } from "@/lib/i18n/config";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBell,
  faBellSlash,
  faMobileScreen,
  faPaperPlane,
} from "@fortawesome/free-solid-svg-icons";

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

interface RegisteredDevice {
  id: number;
  endpoint: string;
  userAgent: string | null;
  createdAt: string;
}

type Support = "checking" | "supported" | "unsupported";

// VAPID公開鍵(base64url)を、subscribe()が受け取れる形式に変換する
function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);

  const buffer = new ArrayBuffer(raw.length);
  const output = new Uint8Array(buffer);

  for (let i = 0; i < raw.length; i++) {
    output[i] = raw.charCodeAt(i);
  }

  return output;
}

function postSubscription(subscription: PushSubscription) {
  const json = subscription.toJSON();

  return fetch("/api/admin/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys }),
  });
}

export default function PushNotificationCard() {
  const t = useT();
  const apiError = useApiError();
  const { locale } = useI18n();

  const [support, setSupport] = useState<Support>("checking");
  const [permission, setPermission] =
    useState<NotificationPermission>("default");
  const [currentEndpoint, setCurrentEndpoint] = useState<string | null>(null);
  const [devices, setDevices] = useState<RegisteredDevice[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [testing, setTesting] = useState(false);
  const [testMessage, setTestMessage] = useState("");
  const [error, setError] = useState("");

  const loadDevices = useCallback(async () => {
    const response = await fetch("/api/admin/push/subscribe");

    if (response.ok) {
      setDevices(await response.json());
    }
  }, []);

  // この端末の購読状態を調べ、サーバーの記録と揃える
  const refresh = useCallback(async () => {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();

    setPermission(Notification.permission);
    setCurrentEndpoint(subscription?.endpoint ?? null);

    // 端末には購読があるのにサーバーに無い場合に備えて、毎回登録し直す(同じ内容なら上書きされるだけ)
    if (subscription && Notification.permission === "granted") {
      await postSubscription(subscription);
    }

    await loadDevices();
  }, [loadDevices]);

  useEffect(() => {
    const supported =
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window;

    if (!supported) {
      setSupport("unsupported");
      return;
    }

    setSupport("supported");
    refresh().catch((e) => console.error("[Push] 状態の取得に失敗", e));
  }, [refresh]);

  const handleEnable = async () => {
    setError("");
    setMessage("");
    setBusy(true);

    try {
      // 必ずボタン操作の中で呼ぶ(ここで許可の画面が出る)
      const result = await Notification.requestPermission();
      setPermission(result);

      if (result !== "granted") {
        setError(t("push.permissionNotGranted"));
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();

      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY!),
        });
      }

      const response = await postSubscription(subscription);
      const data = await response.json();

      if (!response.ok) {
        setError(apiError(response.status, data));
        return;
      }

      setMessage(t("push.enabledMessage"));
      await refresh();
    } catch (e) {
      console.error("[Push] 有効化に失敗", e);
      setError(t("errors.generic"));
    } finally {
      setBusy(false);
    }
  };

  const handleDisable = async () => {
    setError("");
    setMessage("");
    setBusy(true);

    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();

      if (subscription) {
        await fetch("/api/admin/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });

        await subscription.unsubscribe();
      }

      setMessage(t("push.disabledMessage"));
      await refresh();
    } catch (e) {
      console.error("[Push] 無効化に失敗", e);
      setError(t("errors.generic"));
    } finally {
      setBusy(false);
    }
  };

  const handleTest = async (delaySeconds: 0 | 10) => {
    setError("");
    setTestMessage("");
    setTesting(true);

    try {
      const response = await fetch("/api/admin/push/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ delaySeconds }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(apiError(response.status, data));
        return;
      }

      setTestMessage(
        delaySeconds > 0
          ? t("push.testScheduled", { seconds: delaySeconds })
          : t("push.testSent", { count: data.sent }),
      );
    } catch {
      setError(t("errors.network"));
    } finally {
      setTesting(false);
    }
  };

  const isEnabled = permission === "granted" && currentEndpoint !== null;
  const isDenied = permission === "denied";

  return (
    <section className="panel mt-6">
      <div className="panel-head">
        <h2 className="section-title">{t("push.title")}</h2>
        {support === "supported" && VAPID_PUBLIC_KEY && (
          <span
            className={`badge ${
              isEnabled ? "badge-ok" : isDenied ? "badge-out" : "badge-muted"
            }`}
          >
            {isEnabled
              ? t("push.statusEnabled")
              : isDenied
                ? t("push.statusDenied")
                : t("push.statusDisabled")}
          </span>
        )}
      </div>

      <div className="panel-body">
        <p className="text-muted text-sm">{t("push.description")}</p>

        {support === "unsupported" && (
          <p className="banner banner-warn mt-3">{t("push.unsupported")}</p>
        )}

        {support === "supported" && !VAPID_PUBLIC_KEY && (
          <p className="banner banner-error mt-3">{t("push.notConfigured")}</p>
        )}

        {support === "supported" && VAPID_PUBLIC_KEY && (
          <>
            {isDenied && (
              <p className="banner banner-warn mt-3">{t("push.deniedHelp")}</p>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-3">
              {!isEnabled && !isDenied && (
                <button
                  onClick={handleEnable}
                  disabled={busy}
                  className="btn btn-primary"
                >
                  <FontAwesomeIcon icon={faBell} />
                  {t("push.enable")}
                </button>
              )}

              {isEnabled && (
                <button
                  onClick={handleDisable}
                  disabled={busy}
                  className="btn btn-outline"
                >
                  <FontAwesomeIcon icon={faBellSlash} />
                  {t("push.disable")}
                </button>
              )}
            </div>

            {error && <p className="banner banner-error mt-3">{error}</p>}
            {message && <p className="banner banner-ok mt-3">{message}</p>}
          </>
        )}
      </div>

      {support === "supported" && VAPID_PUBLIC_KEY && isEnabled && (
        <div className="panel-body border-t border-[var(--line)]">
          <h3 className="text-sm font-bold">{t("push.testSectionTitle")}</h3>
          <p className="text-muted mt-0.5 text-xs">{t("push.testHelp")}</p>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              onClick={() => handleTest(0)}
              disabled={testing}
              className="btn btn-outline btn-sm"
            >
              <FontAwesomeIcon icon={faPaperPlane} />
              {t("push.testSendNow")}
            </button>
            <button
              onClick={() => handleTest(10)}
              disabled={testing}
              className="btn btn-outline btn-sm"
            >
              <FontAwesomeIcon icon={faPaperPlane} />
              {t("push.testSendDelayed")}
            </button>
          </div>

          {testMessage && (
            <p className="banner banner-ok mt-3">{testMessage}</p>
          )}
        </div>
      )}

      {support === "supported" && VAPID_PUBLIC_KEY && (
        <div className="border-t border-[var(--line)]">
          <h3 className="px-5 pt-4 pb-1 text-sm font-bold sm:px-[1.35rem]">
            {t("push.devicesTitle")}
            <span className="count ml-2">{devices.length}</span>
          </h3>

          {devices.length === 0 && (
            <p className="text-muted px-5 pb-4 text-sm sm:px-[1.35rem]">
              {t("push.devicesEmpty")}
            </p>
          )}

          <ul>
            {devices.map((device) => (
              <li key={device.id} className="panel-row flex items-start gap-3">
                <FontAwesomeIcon
                  icon={faMobileScreen}
                  className="text-muted mt-1 w-4"
                />
                <div className="min-w-0 flex-1 text-xs">
                  {device.endpoint === currentEndpoint && (
                    <span className="badge badge-ok mb-1">
                      {t("push.thisDevice")}
                    </span>
                  )}
                  <p className="break-all">
                    {device.userAgent?.slice(0, 80) ?? "-"}
                  </p>
                  <p className="text-muted mt-0.5">
                    {t("push.registeredAt")}:{" "}
                    {new Date(device.createdAt).toLocaleString(
                      LOCALE_DATE_TAGS[locale],
                    )}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
