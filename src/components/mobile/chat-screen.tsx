'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Send, Calendar, Phone, MoreVertical, Circle, Loader2 } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import type { ChatMessage } from '@/types/marketplace';

interface ChatScreenProps {
  ticketId?: string;
  contactName?: string;
  contactAvatar?: string;
  currentUserId?: string;
  onBack: () => void;
}

interface SenderInfo {
  id: string;
  name: string;
  avatarUrl?: string | null;
}

interface DemoMessage {
  id: string;
  roomId?: string;
  senderId: string;
  content: string;
  messageType: 'TEXT' | 'IMAGE' | 'FILE' | 'SYSTEM';
  isRead?: boolean;
  createdAt: string;
  /** Demo-only: simple string name */
  senderName?: string;
  /** API messages: full sender object */
  sender?: SenderInfo;
}

/** Helper to resolve the display name from either demo or API shape */
function getSenderName(msg: DemoMessage): string | undefined {
  return msg.sender?.name ?? msg.senderName;
}

function getSenderAvatar(msg: DemoMessage): string | undefined | null {
  return msg.sender?.avatarUrl;
}

const DEMO_MESSAGES: DemoMessage[] = [
  {
    id: 'sys-1',
    senderId: 'system',
    content: 'Cotización aceptada por $320.000. Chat habilitado para coordinar el servicio.',
    messageType: 'SYSTEM',
    createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'm-1',
    senderId: 'client',
    content: 'Hola Pedro, acepté tu cotización. ¿Cuándo puedes empezar?',
    messageType: 'TEXT',
    createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000 + 60000).toISOString(),
    senderName: 'María García',
  },
  {
    id: 'm-2',
    senderId: 'freelancer',
    content: '¡Hola María! Puedo pasar mañana a las 8am para preparar las paredes. ¿Te parece bien?',
    messageType: 'TEXT',
    createdAt: new Date(Date.now() - 2.5 * 60 * 60 * 1000).toISOString(),
    senderName: 'Pedro Jiménez',
  },
  {
    id: 'm-3',
    senderId: 'client',
    content: 'Perfecto, te espero a esa hora. La dirección es Calle 5 #12-34, Barrio San Luis.',
    messageType: 'TEXT',
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    senderName: 'María García',
  },
  {
    id: 'm-4',
    senderId: 'freelancer',
    content: 'Perfecto, llevo los materiales. ¿Ya tienes la pintura o prefieres que yo la consiga?',
    messageType: 'TEXT',
    createdAt: new Date(Date.now() - 1.5 * 60 * 60 * 1000).toISOString(),
    senderName: 'Pedro Jiménez',
  },
];

function formatTime(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return 'Hoy';
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return 'Ayer';
  return d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
}

export function ChatScreen({
  ticketId,
  contactName: initialContactName = 'Pedro Jiménez',
  contactAvatar: initialContactAvatar,
  currentUserId,
  onBack,
}: ChatScreenProps) {
  const isApiMode = !!(ticketId && currentUserId);

  const [messages, setMessages] = useState<DemoMessage[]>(DEMO_MESSAGES);
  const [input, setInput] = useState('');
  const [showSchedule, setShowSchedule] = useState(false);
  const [loading, setLoading] = useState(isApiMode);
  const [sending, setSending] = useState(false);
  const [contactName, setContactName] = useState(initialContactName);
  const [contactAvatar, setContactAvatar] = useState(initialContactAvatar);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Load messages from API when ticketId and currentUserId are available
  useEffect(() => {
    if (!ticketId || !currentUserId) return;

    let cancelled = false;

    async function fetchMessages() {
      setLoading(true);
      try {
        const res = await fetch(`/api/chat/${ticketId}/messages?userId=${encodeURIComponent(currentUserId ?? "")}`);
        const json = await res.json();

        if (!res.ok || !json.success) {
          console.warn('[ChatScreen] Failed to load messages:', json.error);
          if (!cancelled) setMessages(DEMO_MESSAGES);
          return;
        }

        if (cancelled) return;

        const apiMessages: DemoMessage[] = (json.data.messages || []).map(
          (m: ChatMessage) => ({
            id: m.id,
            roomId: m.roomId,
            senderId: m.senderId,
            content: m.content,
            messageType: m.messageType as DemoMessage['messageType'],
            isRead: m.isRead,
            createdAt: m.createdAt,
            sender: m.sender
              ? { id: m.sender.id, name: m.sender.name, avatarUrl: m.sender.avatarUrl }
              : undefined,
          })
        );
        setMessages(apiMessages.length > 0 ? apiMessages : DEMO_MESSAGES);

        // Extract the other member's name / avatar from room info
        const room = json.data.room;
        if (room?.members) {
          const otherMember = room.members.find(
            (mem: { userId: string; user?: { id: string; name: string; avatarUrl?: string | null } }) =>
              mem.userId !== currentUserId
          );
          if (otherMember?.user) {
            setContactName(otherMember.user.name || initialContactName);
            if (otherMember.user.avatarUrl) {
              setContactAvatar(otherMember.user.avatarUrl);
            }
          }
        }
      } catch (err) {
        console.error('[ChatScreen] Error loading messages:', err);
        if (!cancelled) setMessages(DEMO_MESSAGES);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchMessages();
    return () => {
      cancelled = true;
    };
  }, [ticketId, currentUserId]);

  const scrollToBottom = useCallback(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const handleSend = async () => {
    if (!input.trim()) return;
    const trimmed = input.trim();

    // ---- Demo mode: local-only handling ----
    if (!isApiMode) {
      const newMsg: DemoMessage = {
        id: `m-${Date.now()}`,
        senderId: 'client',
        content: trimmed,
        messageType: 'TEXT',
        createdAt: new Date().toISOString(),
        senderName: 'María García',
      };
      setMessages((prev) => [...prev, newMsg]);
      setInput('');

      // Simulate reply
      setTimeout(() => {
        const reply: DemoMessage = {
          id: `m-${Date.now()}-reply`,
          senderId: 'freelancer',
          content: '¡Entendido! Me pongo en contacto contigo para confirmar.',
          messageType: 'TEXT',
          createdAt: new Date().toISOString(),
          senderName: contactName,
        };
        setMessages((prev) => [...prev, reply]);
      }, 1500);
      return;
    }

    // ---- API mode: send via backend ----
    if (!ticketId || !currentUserId) return;

    setSending(true);
    try {
      const res = await fetch(`/api/chat/${ticketId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ senderId: currentUserId, content: trimmed }),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        console.warn('[ChatScreen] Failed to send message:', json.error);
        return;
      }

      const created = json.data as ChatMessage;
      const newMsg: DemoMessage = {
        id: created.id,
        roomId: created.roomId,
        senderId: created.senderId,
        content: created.content,
        messageType: created.messageType as DemoMessage['messageType'],
        isRead: created.isRead,
        createdAt: created.createdAt,
        sender: created.sender
          ? { id: created.sender.id, name: created.sender.name, avatarUrl: created.sender.avatarUrl }
          : undefined,
      };
      setMessages((prev) => [...prev, newMsg]);
      setInput('');
    } catch (err) {
      console.error('[ChatScreen] Error sending message:', err);
    } finally {
      setSending(false);
    }
  };

  // Group messages by date
  const grouped: { date: string; messages: DemoMessage[] }[] = [];
  let lastDate = '';
  messages.forEach((msg) => {
    const d = formatDate(msg.createdAt);
    if (d !== lastDate) {
      grouped.push({ date: d, messages: [msg] });
      lastDate = d;
    } else {
      grouped[grouped.length - 1].messages.push(msg);
    }
  });

  return (
    <div className="flex h-full flex-col bg-white">
      {/* Chat Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center gap-3 border-b border-slate-200 bg-white/95 backdrop-blur-xl px-4 py-3"
      >
        <button onClick={onBack} className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 active:scale-95 transition-transform" aria-label="Volver al chat">
          <ArrowLeft className="h-4 w-4 text-slate-600" />
        </button>
        <Avatar className="h-10 w-10 border border-[#3B82F6]/20">
          <AvatarImage src={contactAvatar || `https://api.dicebear.com/9.x/avataaars/svg?seed=${encodeURIComponent(contactName)}`} alt={contactName} />
          <AvatarFallback className="bg-blue-50 text-[#3B82F6]">
            {contactName.charAt(0)}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-bold text-[#0F172A] truncate">{contactName}</h3>
          <div className="flex items-center gap-1">
            <Circle className="h-2 w-2 fill-[#3B82F6] text-[#3B82F6]" />
            <span className="text-[10px] text-[#3B82F6]">En línea</span>
          </div>
        </div>
        <button
          onClick={() => setShowSchedule(!showSchedule)}
          className="flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#3B82F6] active:scale-95 transition-transform"
          aria-expanded={showSchedule}
          aria-controls="schedule-bar"
        >
          <Calendar className="h-3.5 w-3.5" />
          Agendar
        </button>
      </motion.div>

      {/* Schedule Bar */}
      {showSchedule && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          className="overflow-hidden border-b border-slate-200 bg-[#F8FAFC] px-4 py-3"
          id="schedule-bar"
        >
          <div className="flex items-center gap-3">
            <Calendar className="h-4 w-4 text-[#3B82F6]" />
            <Input
              type="date"
              className="h-8 flex-1 bg-white border-slate-200 text-xs text-[#0F172A]"
            />
            <Input
              type="time"
              className="h-8 w-24 bg-white border-slate-200 text-xs text-[#0F172A]"
            />
            <button className="rounded-lg bg-[#3B82F6] px-3 py-1.5 text-xs font-semibold text-white active:scale-95 transition-transform">
              Enviar
            </button>
          </div>
        </motion.div>
      )}

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3">
        {/* Loading indicator */}
        {loading && (
          <div className="flex items-center justify-center py-8" aria-busy="true">
            <Loader2 className="h-5 w-5 animate-spin text-[#3B82F6]" aria-hidden="true" />
            <span className="ml-2 text-xs text-[#64748B]">Cargando mensajes...</span>
          </div>
        )}

        <div className="flex flex-col gap-3">
          {grouped.map((group) => (
            <div key={group.date}>
              {/* Date separator */}
              <div className="flex items-center justify-center py-2">
                <span className="rounded-full bg-slate-50 px-3 py-1 text-[10px] font-medium text-slate-400">
                  {group.date}
                </span>
              </div>

              {/* Messages */}
              {group.messages.map((msg) => {
                const isMine = isApiMode
                  ? msg.senderId === currentUserId
                  : msg.senderId === 'client';
                const isSystem = msg.messageType === 'SYSTEM';

                if (isSystem) {
                  return (
                    <div key={msg.id} className="flex justify-center py-1" role="status">
                      <span className="rounded-full bg-slate-50 px-3 py-1.5 text-[10px] italic text-slate-400 max-w-[85%] text-center">
                        {msg.content}
                      </span>
                    </div>
                  );
                }

                return (
                  <div
                    key={msg.id}
                    className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 ${
                        isMine
                          ? 'bg-[#3B82F6] text-white rounded-br-md'
                          : 'bg-slate-100 text-[#0F172A] rounded-bl-md'
                      }`}
                    >
                      {!isMine && (
                        <p className="text-[10px] font-semibold text-[#3B82F6] mb-0.5">
                          {getSenderName(msg)}
                        </p>
                      )}
                      <p className="text-sm leading-relaxed">{msg.content}</p>
                      <p className={`mt-1 text-[9px] ${isMine ? 'text-blue-200/60' : 'text-[#64748B]'} text-right`}>
                        {formatTime(msg.createdAt)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Input bar */}
      <div className="border-t border-slate-200 bg-white/95 backdrop-blur-xl px-4 py-3">
        <div className="flex items-center gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Escribe un mensaje..."
            className="flex-1 bg-[#F8FAFC] border-slate-200 text-sm text-[#0F172A] placeholder:text-slate-400 rounded-full"
            disabled={loading}
            aria-label="Escribe un mensaje"
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || sending || loading}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#3B82F6] text-white disabled:opacity-30 active:scale-95 transition-transform"
            aria-label="Enviar mensaje"
          >
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
