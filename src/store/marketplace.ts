import { create } from "zustand";
import { auth } from "@/core";
import type {
  User,
  UserRole,
  ServiceTicket,
  Bid,
  Wallet,
  Notification,
  NearbyTicketEvent,
  NewBidEvent,
} from "@/types/marketplace";

// ============================================================================
// Data Connect Sync Helper
// ============================================================================

/**
 * Sync data to Firebase Data Connect (fire-and-forget).
 * After a successful REST API operation, this sends the same data
 * to Data Connect to keep both data stores in sync.
 */
async function syncToDataConnect(
  operation: string,
  variables: Record<string, unknown>,
  authToken?: string
): Promise<void> {
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (authToken) {
      headers['Authorization'] = `Bearer ${authToken}`;
    }
    await fetch('/api/dataconnect', {
      method: 'POST',
      headers,
      body: JSON.stringify({ operation, variables, isMutation: true }),
    });
  } catch (err) {
    // Data Connect sync is non-blocking — log but don't fail
    console.warn('[DataConnect Sync] Non-critical sync failed:', operation, err);
  }
}

// ============================================================================
// Auth Store
// ============================================================================

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  currentRole: UserRole;

  // Actions
  loginWithEmail: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  loginWithGoogle: () => Promise<{ success: boolean; error?: string }>;
  registerUser: (data: { email: string; password: string; name: string; phone?: string; role: UserRole }) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  initializeFromStorage: () => Promise<void>;
  switchRole: (role: UserRole) => void;
  setUser: (user: User) => void;

  // Token helpers (internal, but needs to be accessible)
  _setTokens: (accessToken: string, refreshToken: string) => void;
  _clearTokens: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  accessToken: null,
  refreshToken: null,
  isAuthenticated: false,
  isLoading: false,
  currentRole: "CLIENT",

  loginWithEmail: async (email: string, password: string) => {
    set({ isLoading: true });
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        set({ isLoading: false });
        return { success: false, error: body?.error || "Error al iniciar sesión" };
      }

      const data = await res.json();
      const { user, accessToken, refreshToken } = data.data || data;

      localStorage.setItem("anbay_access_token", accessToken);
      localStorage.setItem("anbay_refresh_token", refreshToken);

      set({
        user,
        accessToken,
        refreshToken,
        isAuthenticated: true,
        currentRole: (user.role as UserRole) || "CLIENT",
        isLoading: false,
      });

      return { success: true };
    } catch (err) {
      set({ isLoading: false });
      return {
        success: false,
        error: err instanceof Error ? err.message : "Error de conexión",
      };
    }
  },

  loginWithGoogle: async () => {
    set({ isLoading: true });
    try {
      // Dynamic import of Firebase Auth (client-side only)
      const { signInWithPopup, GoogleAuthProvider } = await import('firebase/auth');
      const provider = new GoogleAuthProvider();

      // Sign in with Google popup
      const result = await signInWithPopup(auth, provider);
      const idToken = await result.user.getIdToken();

      // Exchange Firebase ID token for our JWT via backend
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        set({ isLoading: false });
        return { success: false, error: body?.error || 'Error al iniciar sesión con Google' };
      }

      const data = await res.json();
      const { user, accessToken, refreshToken } = data.data || data;

      localStorage.setItem('anbay_access_token', accessToken);
      localStorage.setItem('anbay_refresh_token', refreshToken);

      set({
        user,
        accessToken,
        refreshToken,
        isAuthenticated: true,
        currentRole: (user.role as UserRole) || 'CLIENT',
        isLoading: false,
      });

      return { success: true };
    } catch (err: unknown) {
      set({ isLoading: false });

      // Handle Firebase Auth errors in Spanish
      const firebaseError = err as { code?: string; message?: string };
      if (firebaseError?.code) {
        switch (firebaseError.code) {
          case 'auth/popup-closed-by-user':
            return { success: false, error: 'Ventana cerrada. Intenta de nuevo.' };
          case 'auth/cancelled-popup-request':
            return { success: false, error: 'Solo se permite una ventana de inicio de sesión a la vez.' };
          case 'auth/popup-blocked':
            return { success: false, error: 'Ventana emergente bloqueada. Habilita las ventanas emergentes para este sitio.' };
          case 'auth/invalid-credential':
          case 'auth/wrong-password':
            return { success: false, error: 'Credenciales inválidas.' };
          case 'auth/too-many-requests':
            return { success: false, error: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.' };
          case 'auth/network-request-failed':
            return { success: false, error: 'Error de conexión. Verifica tu internet.' };
          default:
            console.error('[Auth:Google] Firebase error:', firebaseError.code, firebaseError.message);
            return { success: false, error: 'No se pudo conectar con Google. Intenta de nuevo.' };
        }
      }

      return {
        success: false,
        error: err instanceof Error ? err.message : 'Error de conexión',
      };
    }
  },

  registerUser: async (data) => {
    set({ isLoading: true });
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        set({ isLoading: false });
        return { success: false, error: body?.error || "Error al registrarse" };
      }

      const responseData = await res.json();
      const { user, accessToken, refreshToken } = responseData.data || responseData;

      localStorage.setItem("anbay_access_token", accessToken);
      localStorage.setItem("anbay_refresh_token", refreshToken);

      set({
        user,
        accessToken,
        refreshToken,
        isAuthenticated: true,
        currentRole: (user.role as UserRole) || "CLIENT",
        isLoading: false,
      });

      // ─── Sync to Firebase Data Connect ───────────────────────────────
      // Fire-and-forget: insert user into Data Connect for GraphQL queries
      syncToDataConnect(
        'insertUser',
        {
          email: data.email,
          phone: data.phone || '',
          name: data.name,
          displayName: data.name,
          role: data.role,
          geoHash: 'default',
          recaptchaToken: '',
        },
        accessToken,
      );

      return { success: true };
    } catch (err) {
      set({ isLoading: false });
      return {
        success: false,
        error: err instanceof Error ? err.message : "Error de conexión",
      };
    }
  },

  logout: () => {
    const { accessToken } = get();

    localStorage.removeItem("anbay_access_token");
    localStorage.removeItem("anbay_refresh_token");

    set({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      currentRole: "CLIENT",
    });

    // Fire-and-forget server logout
    if (accessToken) {
      fetch("/api/auth/logout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
      }).catch(() => {
        // Silently ignore errors on logout
      });
    }
  },

  initializeFromStorage: async () => {
    set({ isLoading: true });

    const storedAccessToken = localStorage.getItem("anbay_access_token");
    const storedRefreshToken = localStorage.getItem("anbay_refresh_token");

    if (!storedAccessToken) {
      set({ isLoading: false });
      return;
    }

    try {
      let token = storedAccessToken;

      // Try to fetch current user
      const meRes = await fetch("/api/users/me", {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (meRes.ok) {
        const meData = await meRes.json();
        set({
          user: meData,
          accessToken: token,
          refreshToken: storedRefreshToken,
          isAuthenticated: true,
          currentRole: (meData.role as UserRole) || "CLIENT",
          isLoading: false,
        });
        return;
      }

      // If 401, attempt token refresh
      if (meRes.status === 401 && storedRefreshToken) {
        const refreshRes = await fetch("/api/auth/refresh", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken: storedRefreshToken }),
        });

        if (refreshRes.ok) {
          const refreshData = await refreshRes.json();
          const { accessToken: newAccessToken, refreshToken: newRefreshToken } = refreshData;

          token = newAccessToken;
          localStorage.setItem("anbay_access_token", newAccessToken);
          localStorage.setItem("anbay_refresh_token", newRefreshToken);

          set({
            accessToken: newAccessToken,
            refreshToken: newRefreshToken,
          });

          // Retry /users/me with new token
          const retryRes = await fetch("/api/users/me", {
            headers: { Authorization: `Bearer ${token}` },
          });

          if (retryRes.ok) {
            const retryData = await retryRes.json();
            set({
              user: retryData,
              isAuthenticated: true,
              currentRole: (retryData.role as UserRole) || "CLIENT",
              isLoading: false,
            });
            return;
          }
        }
      }

      // Refresh failed or not possible — clear everything
      localStorage.removeItem("anbay_access_token");
      localStorage.removeItem("anbay_refresh_token");
      set({
        user: null,
        accessToken: null,
        refreshToken: null,
        isAuthenticated: false,
        currentRole: "CLIENT",
        isLoading: false,
      });
    } catch {
      // Network or unexpected error
      localStorage.removeItem("anbay_access_token");
      localStorage.removeItem("anbay_refresh_token");
      set({
        user: null,
        accessToken: null,
        refreshToken: null,
        isAuthenticated: false,
        currentRole: "CLIENT",
        isLoading: false,
      });
    }
  },

  switchRole: (role) => set({ currentRole: role }),

  setUser: (user) => set({ user }),

  _setTokens: (accessToken, refreshToken) => {
    localStorage.setItem("anbay_access_token", accessToken);
    localStorage.setItem("anbay_refresh_token", refreshToken);
    set({ accessToken, refreshToken });
  },

  _clearTokens: () => {
    localStorage.removeItem("anbay_access_token");
    localStorage.removeItem("anbay_refresh_token");
    set({ accessToken: null, refreshToken: null });
  },
}));

// ============================================================================
// Marketplace Store
// ============================================================================

interface MarketplaceState {
  tickets: ServiceTicket[];
  currentTicket: ServiceTicket | null;
  nearbyAlerts: NearbyTicketEvent[];
  isLoading: boolean;
  setTickets: (tickets: ServiceTicket[]) => void;
  setCurrentTicket: (ticket: ServiceTicket | null) => void;
  addNearbyAlert: (alert: NearbyTicketEvent) => void;
  clearAlerts: () => void;
  setLoading: (loading: boolean) => void;
  updateTicketBid: (ticketId: string, bid: Bid) => void;
}

export const useMarketplaceStore = create<MarketplaceState>((set) => ({
  tickets: [],
  currentTicket: null,
  nearbyAlerts: [],
  isLoading: false,
  setTickets: (tickets) => set({ tickets }),
  setCurrentTicket: (ticket) => set({ currentTicket: ticket }),
  addNearbyAlert: (alert) =>
    set((state) => ({ nearbyAlerts: [alert, ...state.nearbyAlerts].slice(0, 20) })),
  clearAlerts: () => set({ nearbyAlerts: [] }),
  setLoading: (loading) => set({ isLoading: loading }),
  updateTicketBid: (ticketId, bid) =>
    set((state) => ({
      tickets: state.tickets.map((t) =>
        t.id === ticketId
          ? { ...t, bids: [...(t.bids || []), bid], currentBidCount: (t.bids?.length || 0) + 1 }
          : t
      ),
      currentTicket:
        state.currentTicket?.id === ticketId
          ? {
              ...state.currentTicket,
              bids: [...(state.currentTicket.bids || []), bid],
              currentBidCount: (state.currentTicket.bids?.length || 0) + 1,
            }
          : state.currentTicket,
    })),
}));

// ============================================================================
// Wallet Store
// ============================================================================

interface WalletState {
  wallet: Wallet | null;
  balance: number;
  setWallet: (wallet: Wallet) => void;
  updateBalance: (delta: number) => void;
}

export const useWalletStore = create<WalletState>((set) => ({
  wallet: null,
  balance: 0,
  setWallet: (wallet) => set({ wallet, balance: wallet.balance }),
  updateBalance: (delta) =>
    set((state) => ({ balance: state.balance + delta })),
}));

// ============================================================================
// Notification Store
// ============================================================================

interface NotificationState {
  notifications: Notification[];
  unreadCount: number;
  addNotification: (notification: Notification) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  setNotifications: (notifications: Notification[]) => void;
}

export const useNotificationStore = create<NotificationState>((set) => ({
  notifications: [],
  unreadCount: 0,
  addNotification: (notification) =>
    set((state) => ({
      notifications: [notification, ...state.notifications].slice(0, 50),
      unreadCount: state.unreadCount + 1,
    })),
  markAsRead: (id) =>
    set((state) => ({
      notifications: state.notifications.map((n) =>
        n.id === id ? { ...n, isRead: true } : n
      ),
      unreadCount: Math.max(0, state.unreadCount - 1),
    })),
  markAllAsRead: () =>
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, isRead: true })),
      unreadCount: 0,
    })),
  setNotifications: (notifications) =>
    set({
      notifications,
      unreadCount: notifications.filter((n) => !n.isRead).length,
    }),
}));

// ============================================================================
// UI Store (active view, modals, etc.)
// ============================================================================

interface UIState {
  activeView: string;
  sidebarOpen: boolean;
  createTicketModal: boolean;
  kycModal: boolean;
  chatDrawerOpen: boolean;
  setActiveView: (view: string) => void;
  setSidebarOpen: (open: boolean) => void;
  setCreateTicketModal: (open: boolean) => void;
  setKycModal: (open: boolean) => void;
  setChatDrawerOpen: (open: boolean) => void;
}

export const useUIStore = create<UIState>((set) => ({
  activeView: "dashboard",
  sidebarOpen: false,
  createTicketModal: false,
  kycModal: false,
  chatDrawerOpen: false,
  setActiveView: (view) => set({ activeView: view }),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  setCreateTicketModal: (open) => set({ createTicketModal: open }),
  setKycModal: (open) => set({ kycModal: open }),
  setChatDrawerOpen: (open) => set({ chatDrawerOpen: open }),
}));
