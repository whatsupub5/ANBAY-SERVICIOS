'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MessageCircle,
  Clock,
  ChevronRight,
  ClipboardList,
  Loader2,
  Bell,
  BellRing,
  ArrowLeft,
  LogOut,
} from 'lucide-react';
import { useAuthStore, useMarketplaceStore, useWalletStore, useNotificationStore } from '@/store/marketplace';
import { useWebSocket } from '@/lib/websocket';
import { usePushNotifications } from '@/hooks/use-push-notifications';
import { useGeolocation } from '@/hooks/use-geolocation';
import { BottomTabBar, type TabId } from '@/components/mobile/bottom-tab-bar';
import { HomeScreen } from '@/components/mobile/home-screen';
import { AxisTalentScreen } from '@/components/mobile/axis-talent-screen';
import { AxisJobsScreen } from '@/components/mobile/axis-jobs-screen';
import { AxisServiceScreen } from '@/components/mobile/axis-service-screen';
import { CreateRequestDialog } from '@/components/mobile/create-request-dialog';
import { MyTicketsScreen } from '@/components/mobile/my-tickets-screen';
import { BiddingView } from '@/components/mobile/bidding-view';
import { ChatScreen } from '@/components/mobile/chat-screen';
import { ProfileScreen } from '@/components/mobile/profile-screen';
import { LoginScreen, RegisterScreen } from '@/components/mobile/auth-screens';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ErrorBoundary } from '@/components/error-boundary';
import type { ServiceTicket, FreelancerProfile, User } from '@/types/marketplace';

// ============================================================================
// Types
// ============================================================================

type AxisId = 'talent' | 'jobs' | 'service' | null;
type AuthView = 'login' | 'register' | null;

interface ChatRoomPreview {
  id: string;
  ticketId: string;
  ticketTitle: string | null;
  ticketStatus: string | null;
  otherMember: { id: string; name: string; avatarUrl: string | null } | null;
  lastMessage: {
    id: string;
    content: string;
    messageType: string;
    senderId: string;
    senderName: string | null;
    createdAt: string;
    isRead: boolean;
  } | null;
  unreadCount: number;
  createdAt: string;
  updatedAt: string;
}

type SubScreen =
  | { type: 'bidding'; ticketId: string }
  | { type: 'chat'; ticketId: string; contactName?: string; contactAvatar?: string }
  | { type: 'tickets' }
  | null;

// ============================================================================
// Boot Screen
// ============================================================================

function BootScreen({ onComplete }: { onComplete: () => void }) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const timers = [
      setTimeout(() => setProgress(30), 400),
      setTimeout(() => setProgress(60), 900),
      setTimeout(() => setProgress(90), 1400),
      setTimeout(() => setProgress(100), 1800),
      setTimeout(() => onComplete(), 2200),
    ];
    return () => timers.forEach(clearTimeout);
  }, [onComplete]);

  return (
    <motion.div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-white"
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
      role="status"
      aria-live="polite"
    >
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 200, damping: 20 }}
        className="text-center"
      >
        <h1 className="text-3xl font-bold tracking-tight text-[#0F172A]">
          ANBAY<span className="text-[#3B82F6]"> Servicios</span>
        </h1>
        <p className="mt-2 text-sm text-[#64748B]">Marketplace de Servicios</p>
        <div className="mx-auto mt-8 h-1 w-48 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Cargando aplicación">
          <motion.div
            className="h-full rounded-full bg-[#3B82F6]"
            initial={{ width: '0%' }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            aria-hidden="true"
          />
        </div>
      </motion.div>
    </motion.div>
  );
}

// ============================================================================
// Toast Notification
// ============================================================================

function ToastNotification({
  message,
  onClose,
}: {
  message: string;
  onClose: () => void;
}) {
  useEffect(() => {
    const t = setTimeout(onClose, 4000);
    return () => clearTimeout(t);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0, y: -40, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -40, scale: 0.95 }}
      className="fixed left-4 right-4 top-4 z-[60] mx-auto max-w-md rounded-xl bg-white shadow-lg border border-slate-200 px-4 py-3 flex items-center gap-3"
      role="status"
      aria-live="polite"
    >
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50">
        <BellRing className="h-4 w-4 text-[#3B82F6]" />
      </div>
      <p className="flex-1 text-sm text-[#0F172A] truncate">{message}</p>
      <button onClick={onClose} className="text-[#64748B] text-xs shrink-0" aria-label="Cerrar notificación">Cerrar</button>
    </motion.div>
  );
}

// ============================================================================
// Axis Screen Wrapper (with back header)
// ============================================================================

function AxisScreenWrapper({
  axisId,
  onBack,
  children,
}: {
  axisId: AxisId;
  onBack: () => void;
  children: React.ReactNode;
}) {
  const axisLabels: Record<string, string> = {
    talent: 'Ofrezco mi Talento',
    jobs: 'Busco Empleo',
    service: 'Necesito un Servicio',
  };

  return (
    <div className="flex flex-col">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center gap-3 px-4 py-3"
      >
        <button
          onClick={onBack}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 active:scale-95 transition-transform"
          aria-label="Volver"
        >
          <ArrowLeft className="h-4 w-4 text-slate-600" />
        </button>
        <span className="text-xs font-medium text-slate-500">
          {axisLabels[axisId || ''] || 'Inicio'}
        </span>
      </motion.div>
      <div className="flex-1" role="main">
        {children}
      </div>
    </div>
  );
}

// ============================================================================
// Chat List Screen
// ============================================================================

function ChatListScreen({
  userId,
  onRoomTap,
}: {
  userId?: string;
  onRoomTap: (room: ChatRoomPreview) => void;
}) {
  const [rooms, setRooms] = useState<ChatRoomPreview[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalUnread, setTotalUnread] = useState(0);

  const fetchRooms = useCallback(async () => {
    if (!userId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const token = localStorage.getItem('anbay_access_token');
      const res = await fetch(`/api/chat/rooms?userId=${encodeURIComponent(userId)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      const json = await res.json();
      if (json.success) {
        const mapped = (json.data.rooms || []).map((r: Record<string, unknown>) => ({
          id: r.id,
          ticketId: r.ticketId,
          ticketTitle: (r.ticket as any)?.title || null,
          ticketStatus: (r.ticket as any)?.status || null,
          otherMember: r.otherMember || null,
          lastMessage: r.lastMessage
            ? {
                id: (r.lastMessage as any).id,
                content: (r.lastMessage as any).content,
                messageType: (r.lastMessage as Record<string, unknown>).messageType || 'TEXT',
                senderId: (r.lastMessage as any).senderId,
                senderName: (r.lastMessage as Record<string, unknown>).senderName || null,
                createdAt: (r.lastMessage as any).createdAt,
                isRead: (r.lastMessage as Record<string, unknown>).isRead ?? true,
              }
            : null,
          unreadCount: r.unreadCount || 0,
          createdAt: r.createdAt,
          updatedAt: r.updatedAt || r.createdAt,
        }));
        setRooms(mapped as unknown as ChatRoomPreview[]);
        setTotalUnread(json.data.totalUnread || 0);
      }
    } catch (err) {
      console.error('[ChatListScreen] Error fetching rooms:', err);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  const refreshTimerRef = useRef<ReturnType<typeof setInterval>>(undefined);
  useEffect(() => {
    refreshTimerRef.current = setInterval(fetchRooms, 15000);
    return () => {
      if (refreshTimerRef.current) clearInterval(refreshTimerRef.current);
    };
  }, [fetchRooms]);

  function formatTimeAgo(dateStr: string): string {
    const d = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    const diffHr = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHr / 24);

    if (diffMin < 1) return 'Ahora';
    if (diffMin < 60) return `Hace ${diffMin}m`;
    if (diffHr < 24) return `Hace ${diffHr}h`;
    if (diffDay < 7) return `Hace ${diffDay}d`;
    return d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-4 px-4 pb-6 pt-4" aria-busy="true">
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Mensajes<span className="text-[#3B82F6]">.</span></h1>
        <div className="flex flex-col items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-[#3B82F6]" aria-hidden="true" />
          <p className="mt-3 text-sm text-[#64748B]">Cargando conversaciones...</p>
        </div>
      </div>
    );
  }

  if (rooms.length === 0) {
    return (
      <div className="flex flex-col gap-4 px-4 pb-6 pt-4">
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Mensajes<span className="text-[#3B82F6]">.</span></h1>
        <p className="text-sm text-[#64748B] mt-1">Centro de mensajes</p>
        <div className="flex flex-col items-center justify-center py-16" role="status">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F8FAFC]">
            <MessageCircle className="h-7 w-7 text-slate-400" aria-hidden="true" />
          </div>
          <p className="mt-4 text-sm font-medium text-[#64748B]">Sin conversaciones</p>
          <p className="mt-1 text-xs text-[#64748B] max-w-[240px] text-center">
            Las conversaciones se crearán automáticamente cuando aceptes una cotización
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 px-4 pb-6 pt-4">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Mensajes<span className="text-[#3B82F6]">.</span></h1>
        <p className="text-sm text-[#64748B] mt-1">
          {rooms.length} conversaci{rooms.length === 1 ? 'ón' : 'ones'}
          {totalUnread > 0 && (
            <span className="ml-2 inline-flex items-center gap-1 text-[#3B82F6]" role="status" aria-label={`${totalUnread} mensajes sin leer`}>
              <Bell className="h-3 w-3" aria-hidden="true" />
              {totalUnread} sin leer
            </span>
          )}
        </p>
      </motion.div>

      <div className="flex flex-col gap-2">
        <AnimatePresence>
          {rooms.map((room, i) => {
            const displayName = room.otherMember?.name || 'Usuario';
            const avatarUrl =
              room.otherMember?.avatarUrl ||
              `https://api.dicebear.com/9.x/avataaars/svg?seed=${encodeURIComponent(displayName)}`;
            const lastMsg = room.lastMessage;
            const lastMsgPreview = lastMsg
              ? lastMsg.messageType === 'SYSTEM'
                ? lastMsg.content
                : lastMsg.senderId === userId
                  ? `Tú: ${lastMsg.content}`
                  : lastMsg.content
              : 'Sin mensajes aún';
            const lastMsgTime = lastMsg ? formatTimeAgo(lastMsg.createdAt) : '';

            return (
              <motion.button
                key={room.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ delay: 0.05 + i * 0.05 }}
                onClick={() => onRoomTap(room)}
                className="flex items-center gap-3 rounded-xl bg-[#F8FAFC] p-3 text-left active:scale-[0.98] transition-transform hover:bg-white hover:shadow-sm"
              >
                <div className="relative shrink-0">
                  <Avatar className="h-12 w-12 border border-[#3B82F6]/20">
                    <AvatarImage src={avatarUrl} alt={displayName} />
                    <AvatarFallback className="bg-blue-50 text-[#3B82F6]">
                      {displayName.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  {room.unreadCount > 0 && (
                    <div className="absolute -right-0.5 -top-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#3B82F6] px-1 text-[10px] font-bold text-white shadow-sm" role="status" aria-label={`${room.unreadCount} mensajes sin leer`}>
                      {room.unreadCount > 99 ? '99+' : room.unreadCount}
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold truncate text-[#0F172A]">
                      {displayName}
                    </h3>
                    {lastMsgTime && (
                      <span className={`text-[10px] shrink-0 ${room.unreadCount > 0 ? 'text-[#3B82F6] font-medium' : 'text-[#64748B]'}`}>
                        {lastMsgTime}
                      </span>
                    )}
                  </div>
                  {room.ticketTitle && (
                    <p className="text-[10px] text-[#3B82F6]/60 truncate mt-0.5">
                      📋 {room.ticketTitle}
                    </p>
                  )}
                  <p className="text-xs truncate mt-0.5 text-[#64748B]">
                    {lastMsgPreview}
                  </p>
                </div>

                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              </motion.button>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}

// ============================================================================
// Main Application
// ============================================================================

export default function Home() {
  const [booting, setBooting] = useState(true);
  const [authView, setAuthView] = useState<AuthView>(null); // null = check storage
  const [initialized, setInitialized] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [activeAxis, setActiveAxis] = useState<AxisId>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [subScreen, setSubScreen] = useState<SubScreen>(null);

  const [toast, setToast] = useState<string | null>(null);

  const [freelancers, setFreelancers] = useState<(FreelancerProfile & { user: User })[]>([]);
  const [freelancersLoading, setFreelancersLoading] = useState(false);

  const { user, isAuthenticated, isLoading: authLoading, accessToken, currentRole, logout, switchRole, initializeFromStorage } = useAuthStore();
  const { tickets, setTickets, setLoading } = useMarketplaceStore();
  const { setWallet } = useWalletStore();
  const { notifications, unreadCount, addNotification } = useNotificationStore();

  const geo = useGeolocation();
  const { isConnected, onTicketNearby, onBidAccepted } = useWebSocket();
  const push = usePushNotifications(user?.id);

  const handleBootComplete = useCallback(() => setBooting(false), []);

  // ─── Auth Initialization ──────────────────────────────────────

  useEffect(() => {
    if (booting) return;

    async function initAuth() {
      await initializeFromStorage();
      setInitialized(true);
    }

    initAuth();
  }, [booting, initializeFromStorage]);

  // After initialization, determine auth view
  useEffect(() => {
    if (!initialized) return;

    if (isAuthenticated) {
      setAuthView(null); // authenticated → show app
    } else {
      setAuthView('login'); // not authenticated → show login
    }
  }, [initialized, isAuthenticated]);

  // ─── Load app data after authentication ──────────────────────

  useEffect(() => {
    if (!isAuthenticated || !accessToken) return;

    async function loadAppData() {
      setLoading(true);

      const headers: Record<string, string> = {
        Authorization: `Bearer ${accessToken}`,
      };

      try {
        // Load seed data (creates demo tickets)
        await fetch('/api/seed', { method: 'POST' });

        // Load tickets
        const ticketsRes = await fetch('/api/tickets', { headers });
        const ticketsJson = await ticketsRes.json();
        if (ticketsJson.success) {
          setTickets(ticketsJson.data.tickets);
        }
      } catch (err) {
        console.error('[App] Error loading data:', err);
      } finally {
        setLoading(false);
      }
    }

    loadAppData();
  }, [isAuthenticated, accessToken, setTickets, setLoading]);

  // Load wallet
  useEffect(() => {
    if (!isAuthenticated || !accessToken || !user?.id) return;

    async function loadWallet() {
      try {
        const res = await fetch('/api/wallet', {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const json = await res.json();
        if (json.success) setWallet(json.data);
      } catch {}
    }

    loadWallet();
  }, [isAuthenticated, accessToken, user?.id, setWallet]);

  // Auto-subscribe to push notifications after login
  useEffect(() => {
    if (user?.id && push.isSupported && !push.isSubscribed && !push.isLoading) {
      push.subscribe().then((ok) => {
        if (ok) console.log('[App] Push notifications enabled');
      });
    }
  }, [user?.id, push.isSupported, push.isSubscribed, push.isLoading]);

  // Load freelancers
  useEffect(() => {
    if (freelancers.length === 0 && !freelancersLoading && isAuthenticated) {
      setFreelancersLoading(true);
      fetch('/api/freelancers?limit=20')
        .then((r) => r.json())
        .then((json) => {
          if (json.success) setFreelancers(json.data || []);
        })
        .catch(console.error)
        .finally(() => setFreelancersLoading(false));
    }
  }, [freelancers.length, freelancersLoading, isAuthenticated]);

  // Update user location via GPS
  useEffect(() => {
    if (!isAuthenticated || !geo.isWatching || !accessToken) return;

    // Update user profile with new location (debounced)
    const timer = setTimeout(async () => {
      try {
        await fetch('/api/users/me', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            latitude: geo.latitude,
            longitude: geo.longitude,
            locationName: geo.locationName,
          }),
        });
      } catch {}
    }, 5000);

    return () => clearTimeout(timer);
  }, [geo.latitude, geo.longitude, geo.locationName, geo.isWatching, isAuthenticated, accessToken]);

  // WebSocket handlers
  useEffect(() => {
    const cleanup = onTicketNearby((event) => {
      console.log('[WebSocket] ticket:nearby:', event.title);
      refreshTickets();
      setToast(`Nuevo servicio cerca: ${event.title}`);
    });
    return cleanup;
  }, [onTicketNearby]);

  useEffect(() => {
    const cleanup = onBidAccepted((event) => {
      console.log('[WebSocket] bid:accepted:', event.ticketId, event.amount);
      refreshTickets();
      addNotification({
        id: `ws-bid-${Date.now()}`,
        userId: user?.id || '',
        type: 'BID_ACCEPTED',
        title: '¡Cotización aceptada!',
        message: `Tu cotización de $${event.amount.toLocaleString()} ha sido aceptada.`,
        isRead: false,
        createdAt: event.timestamp,
      });
      setToast(`¡Tu cotización de $${event.amount.toLocaleString()} fue aceptada!`);
    });
    return cleanup;
  }, [onBidAccepted, user?.id, addNotification]);

  // ─── Auth Handlers ──────────────────────────────────────

  const handleLoginSuccess = useCallback(() => {
    setAuthView(null);
  }, []);

  const handleRegisterSuccess = useCallback(() => {
    setAuthView(null);
  }, []);

  const handleLogout = useCallback(() => {
    logout();
    setAuthView('login');
    setActiveAxis(null);
    setSubScreen(null);
    setActiveTab('home');
  }, [logout]);

  // ─── Navigation Handlers ──────────────────────────────────────

  const handleTabChange = (tab: TabId) => {
    if (activeAxis) {
      setActiveAxis(null);
      return;
    }
    setSubScreen(null);
    setActiveTab(tab);
  };

  const handleAxisSelect = (axis: AxisId) => {
    setActiveAxis(axis);
    setSubScreen(null);
  };

  const handleBackToHome = () => {
    setActiveAxis(null);
    setSubScreen(null);
  };

  const handleTicketTap = (ticketId: string) => {
    setSubScreen({ type: 'bidding', ticketId });
  };

  const handleOpenChat = (ticket: ServiceTicket) => {
    const winnerBid = ticket.bids?.find((b) => b.status === 'ACCEPTED');
    setSubScreen({
      type: 'chat',
      ticketId: ticket.id,
      contactName: winnerBid?.freelancer?.name,
      contactAvatar: winnerBid?.freelancer?.avatarUrl,
    });
  };

  const handleOpenChatFromRoom = (room: ChatRoomPreview) => {
    setSubScreen({
      type: 'chat',
      ticketId: room.ticketId,
      contactName: room.otherMember?.name,
      contactAvatar: room.otherMember?.avatarUrl || undefined,
    });
  };

  const handleMyTicketsTap = () => {
    setSubScreen({ type: 'tickets' });
  };

  const handleRoleSwitch = (role: 'CLIENT' | 'FREELANCE') => {
    switchRole(role);
    setActiveTab('home');
    setActiveAxis(null);
    setSubScreen(null);
  };

  const refreshTickets = async () => {
    if (!accessToken) return;
    try {
      const res = await fetch('/api/tickets', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const json = await res.json();
      if (json.success) setTickets(json.data.tickets);
    } catch {}
  };

  // Active ticket count for home
  const activeTicketCount = tickets.filter(
    (t) => !['COMPLETED', 'CANCELLED'].includes(t.status)
  ).length;

  // ─── Loading / Auth Check ────────────────────────────────────

  if (booting || !initialized || authLoading) {
    return (
      <AnimatePresence>
        <BootScreen onComplete={handleBootComplete} />
      </AnimatePresence>
    );
  }

  // ─── Auth Screens ────────────────────────────────────────────

  if (authView === 'login') {
    return (
      <AnimatePresence>
        {!booting && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
          >
            <LoginScreen
              onLoginSuccess={handleLoginSuccess}
              onGoToRegister={() => setAuthView('register')}
            />
          </motion.div>
        )}
      </AnimatePresence>
    );
  }

  if (authView === 'register') {
    return (
      <AnimatePresence>
        {!booting && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
          >
            <RegisterScreen
              onRegisterSuccess={handleRegisterSuccess}
              onGoToLogin={() => setAuthView('login')}
            />
          </motion.div>
        )}
      </AnimatePresence>
    );
  }

  // ─── Render ──────────────────────────────────────────────────

  const renderScreen = () => {
    // Sub-screens (full-screen overlays)
    if (subScreen?.type === 'bidding') {
      return (
        <BiddingView
          ticketId={subScreen.ticketId}
          clientId={user?.id}
          onBack={() => setSubScreen(null)}
          onOpenChat={handleOpenChat}
        />
      );
    }

    if (subScreen?.type === 'chat') {
      return (
        <ChatScreen
          ticketId={subScreen.ticketId}
          contactName={subScreen.contactName}
          contactAvatar={subScreen.contactAvatar}
          currentUserId={user?.id}
          onBack={() => setSubScreen(null)}
        />
      );
    }

    if (subScreen?.type === 'tickets') {
      return (
        <MyTicketsScreen
          tickets={tickets}
          onTicketTap={(ticketId) => setSubScreen({ type: 'bidding', ticketId })}
        />
      );
    }

    // ─── Axis Screens ──────────────────────────────────────────
    if (activeAxis === 'talent') {
      return (
        <AxisScreenWrapper axisId="talent" onBack={handleBackToHome}>
          <AxisTalentScreen
            freelancers={freelancers as (FreelancerProfile & { user: User })[]}
            loading={freelancersLoading}
          />
        </AxisScreenWrapper>
      );
    }

    if (activeAxis === 'jobs') {
      return (
        <AxisScreenWrapper axisId="jobs" onBack={handleBackToHome}>
          <AxisJobsScreen />
        </AxisScreenWrapper>
      );
    }

    if (activeAxis === 'service') {
      return (
        <AxisScreenWrapper axisId="service" onBack={handleBackToHome}>
          <AxisServiceScreen
            tickets={tickets}
            onTicketTap={handleTicketTap}
            onSolicitarTap={() => setShowCreate(true)}
          />
        </AxisScreenWrapper>
      );
    }

    // ─── Tab Screens ───────────────────────────────────────────
    switch (activeTab) {
      case 'home':
        return (
          <HomeScreen
            onAxisSelect={handleAxisSelect}
            activeTicketCount={activeTicketCount}
            onMyTicketsTap={handleMyTicketsTap}
            locationName={geo.locationName}
          />
        );
      case 'mensajes':
        return (
          <ChatListScreen
            userId={user?.id}
            onRoomTap={handleOpenChatFromRoom}
          />
        );
      case 'perfil':
        return (
          <ProfileScreen
            onSwitchRole={handleRoleSwitch}
            currentRole={currentRole as 'CLIENT' | 'FREELANCE'}
            onLogout={handleLogout}
          />
        );
      default:
        return (
          <HomeScreen
            onAxisSelect={handleAxisSelect}
            activeTicketCount={activeTicketCount}
            onMyTicketsTap={handleMyTicketsTap}
            locationName={geo.locationName}
          />
        );
    }
  };

  return (
    <ErrorBoundary>
      {/* Boot screen */}
      <AnimatePresence>
        {booting && <BootScreen onComplete={handleBootComplete} />}
      </AnimatePresence>

      {/* Toast notification */}
      <AnimatePresence>
        {toast && (
          <ToastNotification
            message={toast}
            onClose={() => setToast(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {!booting && isAuthenticated && (
          <motion.div
            className="flex min-h-screen flex-col bg-white"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4 }}
          >
            <div className="mx-auto flex min-h-screen w-full max-w-md flex-col relative">
              <div className="h-2 shrink-0" />

              {/* Sub-screen back header */}
              {subScreen?.type === 'tickets' && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-center gap-3 border-b border-slate-200 bg-white/95 backdrop-blur-xl px-4 py-3"
                >
                  <button
                    onClick={() => setSubScreen(null)}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 active:scale-95 transition-transform"
                    aria-label="Volver a Mis Solicitudes"
                  >
                    <ChevronRight className="h-4 w-4 text-slate-600 rotate-180" />
                  </button>
                  <h2 className="text-sm font-bold text-[#0F172A]">Mis Solicitudes</h2>
                </motion.div>
              )}

              {/* Main scrollable content */}
              <main className={`flex-1 overflow-y-auto ${subScreen?.type === 'chat' ? '' : 'pb-20'}`}>
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${activeTab}-${activeAxis}-${subScreen?.type}-${subScreen?.type === 'bidding' ? subScreen.ticketId : subScreen?.type === 'chat' ? subScreen.ticketId : ''}`}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.15 }}
                  >
                    {renderScreen()}
                  </motion.div>
                </AnimatePresence>
              </main>

              {/* Bottom Tab Bar */}
              <BottomTabBar
                activeTab={activeTab}
                onTabChange={handleTabChange}
                unreadCount={unreadCount}
                showBack={!!activeAxis}
                onBack={handleBackToHome}
                axisLabel={
                  activeAxis === 'talent' ? 'Inicio' :
                  activeAxis === 'jobs' ? 'Inicio' :
                  activeAxis === 'service' ? 'Inicio' : undefined
                }
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Create Request Dialog */}
      <CreateRequestDialog
        open={showCreate}
        onClose={() => setShowCreate(false)}
        clientId={user?.id}
        onCreated={refreshTickets}
        userLatitude={geo.latitude}
        userLongitude={geo.longitude}
        userLocationName={geo.locationName}
      />
    </ErrorBoundary>
  );
}
