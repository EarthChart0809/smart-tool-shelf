// Smart Tool Shelf - Service Worker
// 段階3: プッシュ通知の受信と、通知をタップしたときの画面遷移

// 通知に表示するアイコン(実際に配置したアイコンのパスに合わせて変更する)
const NOTIFICATION_ICON = "@/app/favicon.ico";
const DEFAULT_URL = "/admin/dashboard";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {});

// 遷移先を同じサイト内のURLに限定する(他サイトへ飛ばされないように)
function resolveTargetUrl(rawUrl) {
  try {
    const url = new URL(rawUrl || DEFAULT_URL, self.location.origin);
    if (url.origin === self.location.origin) {
      return url.href;
    }
  } catch (error) {
    // 不正なURLは下のデフォルトにフォールバックする
  }

  return new URL(DEFAULT_URL, self.location.origin).href;
}

// サーバーからプッシュを受信したとき(アプリが閉じていても呼ばれる)
self.addEventListener("push", (event) => {
  let data = {};

  try {
    data = event.data ? event.data.json() : {};
  } catch (error) {
    data = { body: event.data ? event.data.text() : "" };
  }

  const title = data.title || "Smart Tool Shelf";

  const options = {
    body: data.body || "",
    icon: NOTIFICATION_ICON,
    data: { url: data.url || DEFAULT_URL },
  };

  // 同じtagの通知は、積み重ならずに置き換わる
  if (data.tag) {
    options.tag = data.tag;
    options.renotify = true;
  }

  // iPhoneは、受信したら必ず通知を表示することが必須(表示しないと購読が取り消される)
  event.waitUntil(self.registration.showNotification(title, options));
});

// 通知をタップしたとき
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const targetUrl = resolveTargetUrl(event.notification.data?.url);

  event.waitUntil(
    (async () => {
      const windowClients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });

      // すでに開いている画面があれば、それを使って移動する
      for (const client of windowClients) {
        if (new URL(client.url).origin === self.location.origin) {
          await client.focus();

          if ("navigate" in client) {
            try {
              await client.navigate(targetUrl);
            } catch (error) {
              // 移動に失敗しても、フォーカスだけで十分
            }
          }

          return;
        }
      }

      // 開いている画面がなければ、新しく開く
      await self.clients.openWindow(targetUrl);
    })(),
  );
});