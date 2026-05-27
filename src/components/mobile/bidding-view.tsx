'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Star, MapPin, CheckCircle, Clock, Loader2, AlertTriangle, MessageCircle, Check, X, ThumbsUp, ExternalLink, Lock, ShieldCheck, QrCode, CircleDollarSign } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import type { ServiceTicket, Bid } from '@/types/marketplace';
import { toast } from 'sonner';
import { executeRecaptcha } from '@/lib/recaptcha';
import { useAuthStore } from '@/store/marketplace';

function formatCOP(amount: number) {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(amount);
}

function urgencyBadge(urgency: string) {
  switch (urgency) {
    case 'URGENT': return { label: 'Urgente', className: 'bg-red-50 text-red-600' };
    case 'HIGH': return { label: 'Alta', className: 'bg-amber-50 text-amber-600' };
    case 'NORMAL': return { label: 'Normal', className: 'bg-blue-50 text-blue-600' };
    default: return { label: 'Baja', className: 'bg-slate-100 text-slate-500' };
  }
}

function statusLabel(status: string) {
  switch (status) {
    case 'OPEN': return { label: 'Abierto', className: 'text-[#3B82F6] bg-blue-50' };
    case 'BIDDING_CLOSED': return { label: 'Licitación cerrada', className: 'text-amber-600 bg-amber-50' };
    case 'AWARDED': return { label: 'Adjudicado', className: 'text-blue-500 bg-blue-50' };
    case 'IN_PROGRESS': return { label: 'En progreso', className: 'text-violet-500 bg-violet-50' };
    case 'COMPLETED': return { label: 'Completado', className: 'text-slate-500 bg-slate-100' };
    default: return { label: status, className: 'text-slate-500 bg-slate-100' };
  }
}

interface BiddingViewProps {
  ticketId: string;
  clientId: string | undefined;
  onBack: () => void;
  onOpenChat: (ticket: ServiceTicket) => void;
}

export function BiddingView({ ticketId, clientId, onBack, onOpenChat }: BiddingViewProps) {
  const { user } = useAuthStore();
  const [ticket, setTicket] = useState<ServiceTicket | null>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState<string | null>(null);
  const [completing, setCompleting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [releasingEscrow, setReleasingEscrow] = useState(false);

  const refreshTicket = async () => {
    try {
      const res = await fetch(`/api/tickets/${ticketId}`);
      const json = await res.json();
      if (json.success) setTicket(json.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        await refreshTicket();
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [ticketId]);

  /**
   * Accept bid — Flow B: Stripe Escrow Hold
   * Redirects client to Stripe Checkout for secure payment.
   */
  const handleAccept = async (bid: Bid) => {
    if (!clientId) return;
    setAccepting(bid.id);
    setActionMessage(null);
    try {
      const recaptchaToken = await executeRecaptcha('HOLD_ESCROW' as any);

      const res = await fetch('/api/payments/hold-escrow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId,
          ticketId,
          bidId: bid.id,
          recaptchaToken,
        }),
      });
      const json = await res.json();

      if (json.success && json.data?.checkoutUrl) {
        toast.info('Redirigiendo a pasarela de pagos…', {
          description: `Completa el pago de ${formatCOP(bid.amount)} para retener en custodia.`,
          duration: 4000,
        });
        // Redirect to Stripe Checkout
        window.location.href = json.data.checkoutUrl;
      } else {
        setActionMessage({
          text: json.error || 'Error al procesar la cotización.',
          type: 'error',
        });
        toast.error('Error al aceptar cotización', {
          description: json.error || 'Intenta de nuevo.',
        });
      }
    } catch (err) {
      console.error(err);
      setActionMessage({
        text: 'Error de conexión con la pasarela de pagos.',
        type: 'error',
      });
    } finally {
      setAccepting(null);
    }
  };

  /**
   * Release escrow via QR scan — Flow C
   * Simulates QR scan by freelancer to release held funds.
   */
  const handleReleaseEscrow = async () => {
    if (!ticket?.awardedBid) return;
    setReleasingEscrow(true);
    setActionMessage(null);

    try {
      const res = await fetch('/api/payments/release-escrow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketId,
          freelancerId: ticket.awardedBid.freelancerId,
        }),
      });
      const json = await res.json();

      if (json.success) {
        setActionMessage({
          text: `Custodia liberada — ${formatCOP(json.data.amount)} transferidos al profesional.`,
          type: 'success',
        });
        toast.success('¡Custodia liberada!', {
          description: `${formatCOP(json.data.amount)} pagados + 1 crédito de bonificación.`,
        });
        await refreshTicket();
      } else {
        setActionMessage({
          text: json.error || 'Error al liberar la custodia.',
          type: 'error',
        });
        toast.error('Error al liberar custodia', {
          description: json.error || 'Intenta de nuevo.',
        });
      }
    } catch (err) {
      console.error(err);
      setActionMessage({
        text: 'Error de conexión al liberar custodia.',
        type: 'error',
      });
    } finally {
      setReleasingEscrow(false);
    }
  };

  const handleComplete = async () => {
    if (!clientId) return;
    setCompleting(true);
    setActionMessage(null);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId }),
      });
      const json = await res.json();
      if (json.success) {
        await refreshTicket();
        setActionMessage({ text: 'Servicio completado exitosamente', type: 'success' });
      } else {
        setActionMessage({ text: json.error || 'Error al completar el servicio', type: 'error' });
      }
    } catch (err) {
      console.error(err);
      setActionMessage({ text: 'Error de conexión al completar', type: 'error' });
    } finally {
      setCompleting(false);
    }
  };

  const handleCancel = async () => {
    if (!clientId) return;
    setCancelling(true);
    setActionMessage(null);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId, reason: 'Cliente canceló' }),
      });
      const json = await res.json();
      if (json.success) {
        await refreshTicket();
        setActionMessage({ text: 'Ticket cancelado', type: 'info' });
      } else {
        setActionMessage({ text: json.error || 'Error al cancelar el ticket', type: 'error' });
      }
    } catch (err) {
      console.error(err);
      setActionMessage({ text: 'Error de conexión al cancelar', type: 'error' });
    } finally {
      setCancelling(false);
    }
  };

  const handleReview = async () => {
    if (!clientId || reviewRating === 0) return;
    setCompleting(true);
    setActionMessage(null);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId, rating: reviewRating, comment: reviewComment }),
      });
      const json = await res.json();
      if (json.success) {
        setReviewSubmitted(true);
        setActionMessage({ text: '¡Gracias por tu reseña!', type: 'success' });
      } else {
        setActionMessage({ text: json.error || 'Error al enviar la reseña', type: 'error' });
      }
    } catch (err) {
      console.error(err);
      setActionMessage({ text: 'Error de conexión al enviar reseña', type: 'error' });
    } finally {
      setCompleting(false);
    }
  };

  // Determine if current user is the awarded freelancer (can scan QR)
  const isAwardedFreelancer = ticket?.awardedBid && user?.id === ticket.awardedBid.freelancerId;
  const isTicketClient = clientId && ticket && clientId === ticket.clientId;

  if (loading) {
    return (
      <div className="flex flex-col gap-3 px-4 pt-4 pb-6" aria-busy="true">
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-40 w-full rounded-xl" />
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="flex flex-col items-center gap-2 py-12 px-4">
        <p className="text-sm text-[#64748B]">Ticket no encontrado</p>
        <button onClick={onBack} className="text-sm text-[#3B82F6]">Volver</button>
      </div>
    );
  }

  const status = statusLabel(ticket.status);
  const urgency = urgencyBadge(ticket.urgency);
  const bids = ticket.bids || [];
  const winnerBid = bids.find((b) => b.status === 'ACCEPTED');
  const isBiddingClosed = ticket.status === 'BIDDING_CLOSED';
  const isAwarded = ticket.status === 'AWARDED' || ticket.status === 'IN_PROGRESS';
  const isCompleted = ticket.status === 'COMPLETED';
  const isOpenOrBiddingClosed = ticket.status === 'OPEN' || ticket.status === 'BIDDING_CLOSED';

  return (
    <div className="flex flex-col gap-4 px-4 pb-6 pt-2">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <button onClick={onBack} className="flex items-center gap-1 text-sm text-[#64748B] mb-3 active:scale-95 transition-transform" aria-label="Volver">
          <ArrowLeft className="h-4 w-4" />
          Volver
        </button>
      </motion.div>

      {/* Ticket Header */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="rounded-xl bg-[#F8FAFC] p-4"
      >
        <div className="flex items-start justify-between gap-2">
          <h1 className="text-lg font-bold text-[#0F172A] leading-tight">{ticket.title}</h1>
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${status.className}`}>
            {status.label}
          </span>
        </div>
        <p className="mt-2 text-sm text-[#64748B] leading-relaxed">{ticket.description}</p>

        <div className="mt-3 flex flex-wrap gap-2">
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${urgency.className}`}>
            {urgency.label}
          </span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-[#64748B] capitalize">
            {ticket.category}
          </span>
          {ticket.locationName && (
            <span className="flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-[#64748B]">
              <MapPin className="h-3 w-3" /> {ticket.locationName}
            </span>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between">
          <span className="text-sm font-bold text-[#0F172A]">
            {ticket.budgetMin && ticket.budgetMax
              ? `${formatCOP(ticket.budgetMin)} — ${formatCOP(ticket.budgetMax)}`
              : 'Presupuesto abierto'}
          </span>
          <span className="flex items-center gap-1 text-xs text-[#64748B]">
            <Clock className="h-3 w-3" />
            {new Date(ticket.createdAt).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })}
          </span>
        </div>

        {/* Bid progress */}
        <div className="mt-3 flex items-center gap-2">
          <div className="h-1.5 flex-1 max-w-[120px] rounded-full bg-slate-200 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#3B82F6] transition-all"
              style={{ width: `${(ticket.currentBidCount / ticket.maxBids) * 100}%` }}
            />
          </div>
          <span className="text-xs text-[#64748B]">
            {bids.length}/{ticket.maxBids} cotizaciones
          </span>
        </div>
      </motion.div>

      {/* Action Message */}
      {actionMessage && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className={`flex items-center justify-between rounded-xl px-4 py-3 border ${
            actionMessage.type === 'success'
              ? 'bg-blue-50 border-blue-100'
              : actionMessage.type === 'error'
                ? 'bg-red-50 border-red-100'
                : 'bg-amber-50 border-amber-100'
          }`}
        >
          <p className="text-xs text-[#0F172A]">{actionMessage.text}</p>
          <button onClick={() => setActionMessage(null)} className="text-[#64748B] hover:text-[#0F172A] transition-colors ml-2" aria-label="Descartar mensaje">
            <X className="h-3.5 w-3.5" />
          </button>
        </motion.div>
      )}

      {/* Escrow Status Panel — Shows when ticket is AWARDED or IN_PROGRESS */}
      {isAwarded && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl border border-blue-100 bg-gradient-to-br from-blue-50 to-white p-4"
        >
          <div className="flex items-center gap-2 mb-3">
            <ShieldCheck className="h-4 w-4 text-[#3B82F6]" />
            <h3 className="text-xs font-semibold text-[#0F172A]">Estado de la Custodia</h3>
          </div>

          <div className="flex flex-col gap-2">
            {/* Escrow amount */}
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#64748B]">Monto retenido</span>
              <span className="text-sm font-bold text-[#0F172A]">
                {winnerBid ? formatCOP(winnerBid.amount) : '—'}
              </span>
            </div>

            {/* Status indicator */}
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#64748B]">Estado</span>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                ticket.status === 'AWARDED'
                  ? 'bg-amber-50 text-amber-600'
                  : 'bg-blue-50 text-[#3B82F6]'
              }`}>
                {ticket.status === 'AWARDED' ? '⏳ Pago pendiente' : '🔒 En custodia'}
              </span>
            </div>

            {/* Freelancer: QR Release Button */}
            {isAwardedFreelancer && (
              <div className="mt-2 pt-3 border-t border-blue-100">
                <button
                  onClick={handleReleaseEscrow}
                  disabled={releasingEscrow}
                  className="flex items-center justify-center gap-2 w-full rounded-lg bg-[#3B82F6] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50 active:scale-[0.98] transition-transform"
                >
                  {releasingEscrow ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <QrCode className="h-4 w-4" />
                  )}
                  {releasingEscrow ? 'Liberando custodia…' : 'Escanear QR — Liberar Custodia'}
                </button>
                <p className="text-[9px] text-[#64748B] text-center mt-1.5">
                  Simula el escaneo del código QR del cliente para liberar el pago
                </p>
              </div>
            )}

            {/* Client: Info message */}
            {isTicketClient && (
              <div className="mt-2 pt-3 border-t border-blue-100">
                <div className="flex items-start gap-2">
                  <Lock className="h-4 w-4 text-[#3B82F6] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[10px] text-[#64748B] leading-relaxed">
                      Tus fondos están protegidos. El pago se liberará automáticamente cuando el profesional escanee tu código QR al completar el servicio.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      )}

      {/* Client Actions: Complete / Cancel */}
      {(ticket.status === 'AWARDED' || ticket.status === 'IN_PROGRESS') && isTicketClient && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex gap-2"
        >
          <button
            onClick={handleComplete}
            disabled={completing}
            className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-[#F8FAFC] border border-blue-100 px-4 py-2.5 text-xs font-semibold text-[#3B82F6] disabled:opacity-50 active:scale-[0.98] transition-transform"
          >
            {completing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle className="h-4 w-4" />
            )}
            Completar Servicio
          </button>
          <button
            onClick={handleCancel}
            disabled={cancelling}
            className="flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-medium text-red-600 hover:bg-red-50 active:scale-[0.98] transition-all disabled:opacity-50"
          >
            {cancelling ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}
            Cancelar
          </button>
        </motion.div>
      )}

      {/* Cancelar Ticket (pre-award) */}
      {isOpenOrBiddingClosed && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex justify-center"
        >
          <button
            onClick={handleCancel}
            disabled={cancelling}
            className="flex items-center gap-1.5 text-xs font-medium text-red-600 hover:text-red-700 active:scale-95 transition-all disabled:opacity-50"
          >
            {cancelling ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <X className="h-3.5 w-3.5" />
            )}
            Cancelar ticket
          </button>
        </motion.div>
      )}

      {/* Bidding Closed Warning */}
      {isBiddingClosed && !isAwarded && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3"
        >
          <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
          <p className="text-xs text-amber-700">
            La licitación está cerrada. Se recibieron {bids.length} cotizaciones. Selecciona la mejor opción.
          </p>
        </motion.div>
      )}

      {/* Review Section */}
      {isCompleted && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl bg-[#F8FAFC] p-4"
        >
          {reviewSubmitted ? (
            <div className="flex flex-col items-center gap-2 py-2">
              <div className="flex items-center gap-1">
                <ThumbsUp className="h-5 w-5 text-[#3B82F6]" />
                <span className="text-sm font-semibold text-[#3B82F6]">Reseña enviada ✓</span>
              </div>
              {reviewRating > 0 && (
                <div className="flex items-center gap-0.5 mt-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`h-4 w-4 ${s <= reviewRating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
              <h3 className="text-sm font-semibold text-[#0F172A] mb-3">¿Cómo fue tu experiencia?</h3>

              <div className="flex items-center gap-1 mb-3">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    onClick={() => setReviewRating(star)}
                    className="active:scale-110 transition-transform p-0.5"
                    aria-label={`${star} estrella${star > 1 ? 's' : ''}`}
                  >
                    <Star
                      className={`h-7 w-7 transition-colors ${
                        star <= reviewRating
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-300 hover:text-amber-400/50'
                      }`}
                    />
                  </button>
                ))}
                {reviewRating > 0 && (
                  <span className="ml-2 text-xs text-[#64748B]">
                    {reviewRating === 1 && 'Malo'}
                    {reviewRating === 2 && 'Regular'}
                    {reviewRating === 3 && 'Bueno'}
                    {reviewRating === 4 && 'Muy bueno'}
                    {reviewRating === 5 && 'Excelente'}
                  </span>
                )}
              </div>

              <textarea
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Deja un comentario opcional..."
                rows={3}
                className="w-full rounded-lg bg-white border border-slate-200 px-3 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 resize-none focus:outline-none focus:ring-1 focus:ring-[#3B82F6]/30 focus:border-[#3B82F6]/30 transition-colors"
              />

              <button
                onClick={handleReview}
                disabled={completing || reviewRating === 0}
                className="flex items-center justify-center gap-2 w-full mt-3 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 active:scale-[0.98] transition-transform"
              >
                {completing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Star className="h-4 w-4" />
                )}
                Enviar Reseña
              </button>
            </>
          )}
        </motion.div>
      )}

      {/* Bids Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-[#0F172A]">Cotizaciones ({bids.length})</h2>
      </div>

      {/* Bid Cards */}
      <div className="flex flex-col gap-3">
        {bids.map((bid, i) => {
          const isWinner = bid.status === 'ACCEPTED';
          const isPending = bid.status === 'PENDING';
          const fp = bid.freelancerProfile;

          return (
            <motion.div
              key={bid.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + i * 0.08 }}
              className={`rounded-xl p-4 ${
                isWinner
                  ? 'bg-blue-50 ring-1 ring-[#3B82F6]/20'
                  : 'bg-[#F8FAFC]'
              }`}
            >
              <div className="flex gap-3">
                <Avatar className="h-12 w-12 border border-slate-200">
                  <AvatarImage src={bid.freelancer?.avatarUrl || ''} alt={bid.freelancer?.name} />
                  <AvatarFallback className="bg-blue-50 text-[#3B82F6]">
                    {bid.freelancer?.name?.charAt(0) || '?'}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-[#0F172A] truncate">{bid.freelancer?.name}</h3>
                    {(bid.freelancerProfile?.isVerified || bid.freelancer?.isVerified) && (
                      <CheckCircle className="h-3.5 w-3.5 shrink-0 text-[#3B82F6]" />
                    )}
                    {isWinner && (
                      <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-[#3B82F6]">
                        GANADOR
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-[#64748B] mt-0.5">
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                    <span>{fp?.rating || 'N/A'}</span>
                    <span>·</span>
                    <span>{fp?.totalJobs || 0} trabajos</span>
                    {bid.distance && (
                      <>
                        <span>·</span>
                        <MapPin className="h-3 w-3" />
                        <span>{bid.distance} km</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Price */}
              <div className="mt-3">
                <span className="text-xl font-bold text-[#3B82F6]">
                  {formatCOP(bid.amount)}
                </span>
                {(bid.estimatedHours || bid.estimatedDays) && (
                  <span className="ml-2 text-xs text-[#64748B]">
                    {bid.estimatedHours ? `~${bid.estimatedHours}h` : ''}
                    {bid.estimatedDays ? `~${bid.estimatedDays}d` : ''}
                  </span>
                )}
              </div>

              {/* Description */}
              <p className="mt-2 text-xs text-[#64748B] leading-relaxed">
                {bid.description}
              </p>

              {/* Action buttons */}
              <div className="mt-3 flex justify-end gap-2">
                {isWinner && (
                  <button
                    onClick={() => onOpenChat(ticket)}
                    className="flex items-center gap-1.5 rounded-lg bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white active:scale-95 transition-transform"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Chat
                  </button>
                )}
                {isPending && !isBiddingClosed && !isAwarded && (
                  <button
                    onClick={() => handleAccept(bid)}
                    disabled={accepting === bid.id}
                    className="flex items-center gap-1.5 rounded-lg bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 active:scale-95 transition-transform"
                  >
                    {accepting === bid.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Check className="h-3.5 w-3.5" />
                    )}
                    Aceptar y Pagar
                  </button>
                )}
              </div>
            </motion.div>
          );
        })}

        {bids.length === 0 && (
          <div className="flex flex-col items-center gap-2 py-8 rounded-xl bg-[#F8FAFC]" role="status">
            <p className="text-sm text-[#64748B]">Aún no hay cotizaciones</p>
            <p className="text-xs text-slate-400">Los freelancers verificados recibirán tu solicitud</p>
          </div>
        )}
      </div>
    </div>
  );
}
