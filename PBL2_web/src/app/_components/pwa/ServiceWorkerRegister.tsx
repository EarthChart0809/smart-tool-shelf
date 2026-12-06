"use client";

import { useEffect } from "react";

export default function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then((registration) => {
        console.log("[PWA] Service Worker 登録:", registration.scope);
      })
      .catch((error) => {
        console.error("[PWA] Service Worker の登録に失敗しました", error);
      });
  }, []);

  return null;
}