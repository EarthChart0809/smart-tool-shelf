// Smart Tool Shelf - Service Worker
// 段階1: PWAとして認識されるための最小構成(キャッシュはしない)

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// respondWith を呼ばないので、通信はそのままブラウザが処理する。
// 古いブラウザがインストール可能と判定するために、ハンドラ自体は置いておく
self.addEventListener("fetch", () => {});