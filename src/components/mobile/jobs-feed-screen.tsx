'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { MapPin, Zap, Droplets, HardHat, Paintbrush, Wrench, Sparkles, CookingPot, Truck, Monitor, ShieldCheck, TreePine, Loader2 } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import type { ServiceTicket, FreelancerProfile, User } from '@/types/marketplace';

const categoryIcons: Record<string, { icon: typeof Zap; color: string }> = {
  electricidad: { icon: Zap, color: 'text-yellow-500' },
  plomeria: { icon: Droplets, color: 'text-blue-500' },
  construccion: { icon: HardHat, color: 'text-orange-500' },
  pintura: { icon: Paintbrush, color: 'text-pink-500' },
  mecanica: { icon: Wrench, color: 'text-slate-500' },
  limpieza: { icon: Sparkles, color: 'text-cyan-600' },
  cocina: { icon: CookingPot, color: 'text-red-500' },
  transporte: { icon: Truck, color: 'text-[#3B82F6]' },
  tecnologia: { icon: Monitor, color: 'text-violet-500' },
  seguridad: { icon: ShieldCheck, color: 'text-amber-500' },
  jardineria: { icon: TreePine, color: 'text-green-500' },
};

function formatCOP(amount: number) {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(amount);
}

function urgencyColor(urgency: string) {
  switch (urgency) {
    case 'URGENT': return 'bg-red-50 text-red-600';
    case 'HIGH': return 'bg-amber-50 text-amber-600';
    default: return 'bg-slate-100 text-slate-500';
  }
}

interface JobsFeedScreenProps {
  freelancerId?: string;
  onTicketTap?: (ticketId: string) => void;
}

const CATEGORIES = [
  { id: '', label: 'Todos' },
  { id: 'electricidad', label: 'Electricidad' },
  { id: 'plomeria', label: 'Plomería' },
  { id: 'construccion', label: 'Construcción' },
  { id: 'pintura', label: 'Pintura' },
  { id: 'mecanica', label: 'Mecánica' },
  { id: 'limpieza', label: 'Limpieza' },
  { id: 'transporte', label: 'Transporte' },
];

export function JobsFeedScreen({ freelancerId }: JobsFeedScreenProps) {
  const [tickets, setTickets] = useState<ServiceTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('');
  const [biddingTicket, setBiddingTicket] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await fetch('/api/tickets?status=OPEN');
        const json = await res.json();
        if (json.success) setTickets(json.data.tickets || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const filtered = category ? tickets.filter((t) => t.category === category) : tickets;

  const handleBid = async (ticketId: string) => {
    if (!freelancerId) return;
    setBiddingTicket(ticketId);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/bids`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          freelancerId,
          amount: Math.round((Math.random() * 100000 + 50000) / 10000) * 10000,
          description: 'Experiencia comprobada. Disponible para iniciar de inmediato.',
          estimatedHours: Math.floor(Math.random() * 6 + 1),
        }),
      });
      const json = await res.json();
      if (json.success) {
        // Refresh
        const refreshRes = await fetch('/api/tickets?status=OPEN');
        const refreshJson = await refreshRes.json();
        if (refreshJson.success) setTickets(refreshJson.data.tickets || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setBiddingTicket(null);
    }
  };

  return (
    <div className="flex flex-col gap-4 px-4 pb-6 pt-4">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Trabajos cerca de ti<span className="text-[#3B82F6]">.</span>
        </h1>
        <p className="text-sm text-[#64748B] mt-1">
          {filtered.length} solicitudes disponibles
        </p>
      </motion.div>

      {/* Category filter chips */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.1 }}
        className="flex gap-2 overflow-x-auto pb-1"
      >
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setCategory(cat.id)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
              category === cat.id
                ? 'bg-[#3B82F6] text-white'
                : 'bg-[#F8FAFC] text-slate-500 hover:bg-slate-200'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </motion.div>

      {/* Jobs list */}
      <div className="flex flex-col gap-3">
        {loading ? (
          [1, 2, 3].map((i) => (
            <div key={i} className="rounded-xl bg-[#F8FAFC] p-4">
              <div className="flex gap-3">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                  <Skeleton className="h-8 w-24 rounded-lg" />
                </div>
              </div>
            </div>
          ))
        ) : (
          filtered.map((ticket, i) => {
            const cat = categoryIcons[ticket.category];
            const CatIcon = cat?.icon || Wrench;
            const catColor = cat?.color || 'text-slate-500';
            const clientName = ticket.client?.name || 'Cliente';
            const maskedName = clientName.length > 2
              ? clientName.charAt(0) + '***' + clientName.charAt(clientName.length - 1)
              : clientName;

            return (
              <motion.div
                key={ticket.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 + i * 0.05 }}
                className="rounded-xl bg-[#F8FAFC] p-4 hover:bg-white transition-colors"
              >
                <div className="flex gap-3">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 ${catColor}`}>
                    <CatIcon className="h-5 w-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-semibold text-[#0F172A] leading-tight line-clamp-1">{ticket.title}</h3>
                    <div className="flex items-center gap-2 text-xs text-[#64748B] mt-0.5">
                      <span>{maskedName}</span>
                      {ticket.locationName && (
                        <>
                          <span>·</span>
                          <span className="flex items-center gap-0.5">
                            <MapPin className="h-3 w-3" />
                            {ticket.locationName.split(',')[0]}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-2">
                  <span className="text-sm font-semibold text-[#0F172A]">
                    {ticket.budgetMin && ticket.budgetMax
                      ? `${formatCOP(ticket.budgetMin)} — ${formatCOP(ticket.budgetMax)}`
                      : 'Presupuesto abierto'}
                  </span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${urgencyColor(ticket.urgency)}`}>
                    {ticket.urgency === 'URGENT' ? 'Urgente' : ticket.urgency === 'HIGH' ? 'Alta' : 'Normal'}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <span className="text-[10px] text-[#64748B]">
                    {ticket.currentBidCount}/{ticket.maxBids} cotizaciones · 1 crédito
                  </span>
                  <button
                    onClick={() => handleBid(ticket.id)}
                    disabled={biddingTicket === ticket.id || ticket.currentBidCount >= ticket.maxBids}
                    className="flex items-center gap-1.5 rounded-lg bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white disabled:opacity-40 active:scale-95 transition-transform"
                  >
                    {biddingTicket === ticket.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : null}
                    COTIZAR
                  </button>
                </div>
              </motion.div>
            );
          })
        )}

        {!loading && filtered.length === 0 && (
          <div className="flex flex-col items-center gap-2 py-12">
            <p className="text-sm text-[#64748B]">No hay trabajos disponibles</p>
          </div>
        )}
      </div>
    </div>
  );
}
