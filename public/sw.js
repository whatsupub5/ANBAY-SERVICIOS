/**
 * ANBAY Servicios — Service Worker (Web Push)
 *
 * Handles push notification events in the browser.
 * - Shows notification with title, body, icon, and click action
 * - Handles notification click to navigate to the relevant screen
 * - Manages notification badge updates
 */

const ANBAY_ICON = "/favicon.ico";
const FIREBASE_PROJECT = "anbay-servicios";
const STORAGE_BUCKET = "anbay-servicios.firebasestorage.app";

// Install event — cache essential assets
self.addEventListener("install", (event) => {
  console.log("[ANBAY SW] Installed");
  self.skipWaiting();
});

// Activate event — take control immediately
self.addEventListener("activate", (event) => {
  console.log("[ANBAY SW] Activated");
  event.waitUntil(clients.claim());
});

// Push notification event
self.addEventListener("push", (event) => {
  console.log("[ANBAY SW] Push received");

  let data: {
    title?: string;
    body?: string;
    icon?: string;
    badge?: string;
    url?: string;
    [key: string]: unknown;
  } = {};

  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "Nueva notificación" };
  }

  const title = data.title || "ANBAY Servicios";
  const options: NotificationOptions = {
    body: data.body || "Tienes una nueva actualización",
    icon: data.icon || ANBAY_ICON,
    badge: data.badge || ANBAY_ICON,
    tag: data.type || "anbay-notification",
    data: {
      url: data.url || "/",
      type: data.type || "GENERAL",
      requestId: data.requestId,
      ticketId: data.ticketId,
    },
    vibrate: [100, 50, 100],
    actions: data.type === "NEW_REQUEST" ? [
      { action: "view", title: "Ver solicitud" },
      { action: "dismiss", title: "Cerrar" },
    ] : data.type === "BID_RECEIVED" ? [
      { action: "view", title: "Ver cotización" },
      { action: "dismiss", title: "Cerrar" },
    ] : data.type === "BID_ACCEPTED" ? [
      { action: "view", title: "Ver detalles" },
      { action: "dismiss", title: "Cerrar" },
    ] : [
      { action: "open", title: "Abrir" },
      { action: "dismiss", title: "Cerrar" },
    ],
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

// Notification click event
self.addEventListener("notificationclick", (event) => {
  console.log("[ANBAY SW] Notification clicked:", event.action);

  event.notification.close();

  if (event.action === "dismiss") return;

  // Get the target URL from notification data or default
  const notificationData = event.notification.data || {};
  const targetUrl = notificationData.url || "/";

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true })
      .then((windowClients) => {
        // Focus existing window if available
        for (const client of windowClients) {
          if (client.url.includes("localhost:3000") && "focus" in client) {
            client.navigate(targetUrl);
            return client.focus();
          }
        }

        // Open new window if no existing one
        return clients.openWindow(targetUrl);
      })
  );
});

// Push subscription change event
self.addEventListener("pushsubscriptionchange", (event) => {
  console.log("[ANBAY SW] Push subscription changed");

  event.waitUntil(
    (async () => {
      try {
        const subscription = await self.registration.pushManager.subscribe({
          userVisibleOnly: true,
        });

        // Re-register with server
        const response = await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: "current-user", // In production, get from auth state
            subscription: subscription.toJSON(),
          }),
        });

        if (response.ok) {
          console.log("[ANBAY SW] Push subscription re-registered");
        }
      } catch (error) {
        console.error("[ANBAY SW] Failed to re-subscribe:", error);
      }
    })()
  );
});
