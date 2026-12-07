/*
 * Chow Run service worker: alerts only.
 * Pushes arrive empty (nothing passes through the push service); we fetch the actual
 * messages from Chow Run, with this browser's cookies, and show them.
 */
self.addEventListener("push", (event) => {
  event.waitUntil(
    (async () => {
      let items = [];
      try {
        const res = await fetch("/api/notifications", { credentials: "include", cache: "no-store" });
        if (res.ok) items = (await res.json()).items || [];
      } catch (e) {
        // offline: fall through to a generic alert
      }
      if (items.length === 0) {
        // Browsers require a visible notification for every push.
        return self.registration.showNotification("Chow Run", { body: "Something changed on a run.", tag: "chowrun", data: { url: "/" } });
      }
      for (const item of items) {
        const url = typeof item.url === "string" && item.url.startsWith("/") && !item.url.startsWith("//") ? item.url : "/";
        await self.registration.showNotification(item.title, { body: item.body, tag: item.id, data: { url } });
      }
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of all) {
        if (new URL(client.url).pathname === url && "focus" in client) return client.focus();
      }
      return self.clients.openWindow(url);
    })(),
  );
});
