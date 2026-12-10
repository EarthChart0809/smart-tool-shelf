"use client";

import { useCallback, useEffect, useState } from "react";
import { useApiError, useI18n, useT } from "@/lib/i18n/client";
import { LOCALE_DATE_TAGS } from "@/lib/i18n/config";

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
    <section className="mb-8 rounded-lg border bg-white p-5 shadow">
      <h2 className="mb-1 font-bold">{t("push.title")}</h2>
      <p className="mb-3 text-sm text-gray-500">{t("push.description")}</p>

      {support === "unsupported" && (
        <p className="text-sm text-orange-700">{t("push.unsupported")}</p>
      )}

      {support === "supported" && !VAPID_PUBLIC_KEY && (
        <p className="text-sm text-red-600">{t("push.notConfigured")}</p>
      )}

      {support === "supported" && VAPID_PUBLIC_KEY && (
        <>
          <p className="mb-3 text-sm">
            {t("push.statusLabel")}:{" "}
            <span
              className={
                isEnabled
                  ? "font-bold text-green-700"
                  : isDenied
                    ? "font-bold text-red-700"
                    : "font-bold text-gray-700"
              }
            >
              {isEnabled
                ? t("push.statusEnabled")
                : isDenied
                  ? t("push.statusDenied")
                  : t("push.statusDisabled")}
            </span>
          </p>

          {isDenied && (
            <p className="mb-3 text-sm text-gray-600">{t("push.deniedHelp")}</p>
          )}

          {!isEnabled && !isDenied && (
            <button
              onClick={handleEnable}
              disabled={busy}
              className="rounded bg-blue-700 px-4 py-2 text-sm text-white disabled:opacity-50"
            >
              {t("push.enable")}
            </button>
          )}

          {isEnabled && (
            <button
              onClick={handleDisable}
              disabled={busy}
              className="rounded bg-gray-600 px-4 py-2 text-sm text-white disabled:opacity-50"
            >
              {t("push.disable")}
            </button>
          )}

          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          {message && <p className="mt-3 text-sm text-green-700">{message}</p>}

            {isEnabled && (
            <div className="mt-5 border-t pt-4">
              <h3 className="mb-1 text-sm font-bold">
                {t("push.testSectionTitle")}
              </h3>
              <p className="mb-3 text-xs text-gray-500">{t("push.testHelp")}</p>

              <div className="flex flex-wrap gap-3">
                <button
                  onClick={() => handleTest(0)}
                  disabled={testing}
                  className="rounded bg-green-700 px-4 py-2 text-sm text-white disabled:opacity-50"
                >
                  {t("push.testSendNow")}
                </button>

                <button
                  onClick={() => handleTest(10)}
                  disabled={testing}
                  className="rounded bg-purple-700 px-4 py-2 text-sm text-white disabled:opacity-50"
                >
                  {t("push.testSendDelayed")}
                </button>
              </div>

              {testMessage && (
                <p className="mt-3 text-sm text-green-700">{testMessage}</p>
              )}
            </div>
          )}

          <div className="mt-5 border-t pt-4">
            <h3 className="mb-2 text-sm font-bold">{t("push.devicesTitle")}</h3>

            {devices.length === 0 && (
              <p className="text-sm text-gray-500">{t("push.devicesEmpty")}</p>
            )}

            <ul className="space-y-2">
              {devices.map((device) => (
                <li
                  key={device.id}
                  className="rounded border p-3 text-xs text-gray-600"
                >
                  {device.endpoint === currentEndpoint && (
                    <span className="mb-1 inline-block rounded bg-green-100 px-2 py-0.5 text-green-800">
                      {t("push.thisDevice")}
                    </span>
                  )}
                  <p className="break-all">
                    {device.userAgent?.slice(0, 80) ?? "-"}
                  </p>
                  <p className="text-gray-400">
                    {t("push.registeredAt")}:{" "}
                    {new Date(device.createdAt).toLocaleString(
                      LOCALE_DATE_TAGS[locale],
                    )}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </section>
  );
}