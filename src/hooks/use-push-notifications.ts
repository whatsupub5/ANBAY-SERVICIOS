/**
 * ANBAY Servicios — usePushNotifications Hook
 *
 * Manages web push notification registration and lifecycle.
 * - Registers service worker
 * - Requests notification permission
 * - Subscribes to push with VAPID key
 * - Sends subscription to backend for storage
 * - Provides utility to check/support push
 */

import { useEffect, useState, useCallback } from "react";

interface PushState {
  isSupported: boolean;
  permission: NotificationPermission | "default";
  isSubscribed: boolean;
  isLoading: boolean;
  error: string | null;
}

export function usePushNotifications(userId?: string) {
  const [state, setState] = useState<PushState>({
    isSupported: false,
    permission: "default",
    isSubscribed: false,
    isLoading: false,
    error: null,
  });

  // Check support on mount
  useEffect(() => {
    const supported =
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window;

    setState((prev) => ({
      ...prev,
      isSupported: supported,
      permission: supported ? Notification.permission : "default",
    }));

    if (supported) {
      checkExistingSubscription();
    }
  }, []);

  // Register and subscribe
  const subscribe = useCallback(async (): Promise<boolean> => {
    if (!state.isSupported) {
      setState((prev) => ({ ...prev, error: "Push notifications no soportadas en este navegador." }));
      return false;
    }

    setState((prev) => ({ ...prev, isLoading: true, error: null }));

    try {
      // Step 1: Request permission
      const permission = await Notification.requestPermission();
      setState((prev) => ({ ...prev, permission }));

      if (permission !== "granted") {
        setState((prev) => ({
          ...prev,
          isLoading: false,
          error: `Permiso denegado (${permission}). Activa las notificaciones en la configuración del navegador.`,
        }));
        return false;
      }

      // Step 2: Register service worker
      const registration = await navigator.serviceWorker.register("/sw.js");
      console.log("[Push] Service worker registered:", registration.scope);

      // Step 3: Get VAPID public key from server
      const keyRes = await fetch("/api/push/vapid-key");
      const keyJson = await keyRes.json();
      if (!keyJson.success || !keyJson.data?.publicKey) {
        throw new Error("No se pudo obtener la VAPID public key.");
      }

      const publicKey = keyJson.data.publicKey;

      // Step 4: Subscribe to push
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey) as unknown as BufferSource,
      });

      console.log("[Push] Subscribed:", subscription.endpoint.substring(0, 50) + "...");

      // Step 5: Send subscription to backend
      if (userId) {
        const subRes = await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId,
            subscription: subscription.toJSON(),
          }),
        });

        if (!subRes.ok) {
          const subErr = await subRes.json();
          console.warn("[Push] Failed to register subscription with backend:", subErr.error);
        } else {
          console.log("[Push] ✅ Subscription registered with backend for user:", userId);
        }
      }

      setState((prev) => ({ ...prev, isLoading: false, isSubscribed: true }));
      return true;
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : "Error desconocido";
      console.error("[Push] Subscribe error:", errMsg);
      setState((prev) => ({ ...prev, isLoading: false, error: errMsg }));
      return false;
    }
  }, [state.isSupported, userId]);

  // Check existing subscription
  const checkExistingSubscription = useCallback(async () => {
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration) return;

      const subscription = await registration.pushManager.getSubscription();
      setState((prev) => ({
        ...prev,
        isSubscribed: !!subscription,
        permission: Notification.permission,
      }));
    } catch {
      // Ignore errors during check
    }
  }, []);

  // Unsubscribe
  const unsubscribe = useCallback(async () => {
    setState((prev) => ({ ...prev, isLoading: true }));

    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration) {
        setState((prev) => ({ ...prev, isLoading: false }));
        return;
      }

      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await subscription.unsubscribe();

        // Remove from backend
        if (userId) {
          await fetch(`/api/push/subscribe?userId=${encodeURIComponent(userId)}`, {
            method: "DELETE",
          });
        }

        console.log("[Push] Unsubscribed");
      }

      setState((prev) => ({ ...prev, isLoading: false, isSubscribed: false }));
    } catch (error) {
      console.error("[Push] Unsubscribe error:", error);
      setState((prev) => ({ ...prev, isLoading: false }));
    }
  }, [userId]);

  return {
    ...state,
    subscribe,
    unsubscribe,
    checkExistingSubscription,
  };
}

// ─── Utility: Convert VAPID key from URL-safe base64 to Uint8Array ─────────

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }

  return outputArray;
}
