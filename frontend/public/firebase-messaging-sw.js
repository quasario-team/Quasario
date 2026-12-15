/* Firebase Cloud Messaging service worker of Quasario.
   Laravel sends data-only messages: { title, body, link, type, notification_id, profile_id }.
   This file shows them and opens their page on click (no Firebase library needed here). */

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

function readPayload(event) {
  try {
    const json = event.data ? event.data.json() : {};
    return json.data || json;
  } catch {
    return {};
  }
}

self.addEventListener("push", (event) => {
  const data = readPayload(event);
  const title = data.title || "Quasario";

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      windows.forEach((client) => client.postMessage({ type: "quasario-push", data }));

      await self.registration.showNotification(title, {
        body: data.body || "",
        icon: "/favicon.svg",
        badge: "/favicon.svg",
        tag: data.notification_id ? `quasario-${data.notification_id}` : undefined,
        data: { link: data.link || "/notifications" },
      });
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const link = (event.notification.data && event.notification.data.link) || "/notifications";
  const url = new URL(link, self.location.origin).href;

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const open = windows.find((client) => new URL(client.url).origin === self.location.origin);
      if (open) {
        await open.focus();
        open.postMessage({ type: "quasario-open", link });
        return;
      }
      await self.clients.openWindow(url);
    })(),
  );
});
