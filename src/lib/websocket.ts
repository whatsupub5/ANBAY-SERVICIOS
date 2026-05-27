/**
 * ANBAY Servicios — WebSocket Client Hook
 *
 * Custom hook for connecting to the notification service via Socket.io.
 * Handles freelancer registration, nearby ticket alerts, bid acceptance,
 * KYC status updates, and auto-reconnect.
 *
 * IMPORTANT: Uses gateway proxy — never direct port in URL.
 */

import { useEffect, useRef, useState, useCallback } from "react";
import { io, Socket } from "socket.io-client";
import type { NearbyTicketEvent } from "@/types/marketplace";

// ============================================================================
// Types
// ============================================================================

export interface RegisterFreelancerData {
  userId: string;
  latitude: number;
  longitude: number;
  skills: string[];
  isVerified: boolean;
}

export interface BidAcceptedEvent {
  ticketId: string;
  amount: number;
  message: string;
  timestamp: string;
}

export interface KycUpdatedEvent {
  status: string;
  message: string;
  timestamp: string;
}

export interface UseWebSocketReturn {
  /** Whether the socket is currently connected. */
  isConnected: boolean;
  /** Register this user as an online freelancer with location and skills. */
  registerFreelancer: (data: RegisterFreelancerData) => void;
  /** Subscribe to nearby ticket alerts (returns cleanup function). */
  onTicketNearby: (callback: (event: NearbyTicketEvent) => void) => () => void;
  /** Subscribe to bid acceptance notifications (returns cleanup function). */
  onBidAccepted: (callback: (event: BidAcceptedEvent) => void) => () => void;
  /** Manually disconnect and clean up the socket. */
  disconnect: () => void;
}

// ============================================================================
// Hook
// ============================================================================

/**
 * `useWebSocket` — connects to the ANBAY Servicios notification service.
 *
 * The hook lazily creates a singleton socket on first use, automatically
 * reconnects on failure, and tears down on unmount.
 */
export function useWebSocket(): UseWebSocketReturn {
  const [isConnected, setIsConnected] = useState(false);

  // Use a ref so the same socket instance is shared across renders
  const socketRef = useRef<Socket | null>(null);
  const listenersRef = useRef<{
    "ticket:nearby": Set<(event: NearbyTicketEvent) => void>;
    "bid:accepted": Set<(event: BidAcceptedEvent) => void>;
  }>({
    "ticket:nearby": new Set(),
    "bid:accepted": new Set(),
  });

  // ---- Lazy socket initialisation ----
  const getSocket = useCallback((): Socket => {
    if (socketRef.current) return socketRef.current;

    const socket: Socket = io("/?XTransformPort=3004", {
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 30000,
    });

    // ---- Core lifecycle events ----
    socket.on("connect", () => {
      setIsConnected(true);
      console.log("[useWebSocket] Connected", socket.id);
    });

    socket.on("disconnect", (reason) => {
      setIsConnected(false);
      console.log("[useWebSocket] Disconnected:", reason);
    });

    socket.on("connect_error", (err) => {
      setIsConnected(false);
      console.error("[useWebSocket] Connection error:", err.message);
    });

    // ---- Persistent listeners: ticket:nearby ----
    socket.on("ticket:nearby", (event: NearbyTicketEvent) => {
      for (const cb of listenersRef.current["ticket:nearby"]) {
        try {
          cb(event);
        } catch (e) {
          console.error("[useWebSocket] ticket:nearby callback error:", e);
        }
      }
    });

    // ---- Persistent listeners: bid:accepted ----
    socket.on("bid:accepted", (event: BidAcceptedEvent) => {
      for (const cb of listenersRef.current["bid:accepted"]) {
        try {
          cb(event);
        } catch (e) {
          console.error("[useWebSocket] bid:accepted callback error:", e);
        }
      }
    });

    // ---- Persistent listeners: kyc:updated ----
    socket.on(
      "kyc:updated",
      (event: KycUpdatedEvent) => {
        console.log("[useWebSocket] KYC updated:", event);
      }
    );

    socketRef.current = socket;
    return socket;
  }, []);

  // ---- Connect on mount, disconnect on unmount ----
  useEffect(() => {
    const socket = getSocket();

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      listenersRef.current["ticket:nearby"].clear();
      listenersRef.current["bid:accepted"].clear();
    };
  }, [getSocket]);

  // ---- Actions ----

  const registerFreelancer = useCallback(
    (data: RegisterFreelancerData) => {
      const socket = getSocket();
      if (socket.connected) {
        socket.emit("freelancers:register", data);
      } else {
        // Queue the registration for when the socket connects
        socket.once("connect", () => {
          socket.emit("freelancers:register", data);
        });
      }
    },
    [getSocket]
  );

  const onTicketNearby = useCallback(
    (callback: (event: NearbyTicketEvent) => void) => {
      listenersRef.current["ticket:nearby"].add(callback);
      // Return cleanup function
      return () => {
        listenersRef.current["ticket:nearby"].delete(callback);
      };
    },
    []
  );

  const onBidAccepted = useCallback(
    (callback: (event: BidAcceptedEvent) => void) => {
      listenersRef.current["bid:accepted"].add(callback);
      return () => {
        listenersRef.current["bid:accepted"].delete(callback);
      };
    },
    []
  );

  const disconnect = useCallback(() => {
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
      setIsConnected(false);
    }
  }, []);

  return {
    isConnected,
    registerFreelancer,
    onTicketNearby,
    onBidAccepted,
    disconnect,
  };
}
