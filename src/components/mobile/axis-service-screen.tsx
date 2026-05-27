'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Search, MapPin, ChevronRight, Zap, Droplets, HardHat, Paintbrush,
  Wrench, Sparkles, CookingPot, Truck, Monitor, ShieldCheck, TreePine,
  Video, AlertTriangle, Clock, Users, Loader2,
} from 'lucide-react';
import type { ServiceTicket } from '@/types/marketplace';

const CATEGORIES = [
  { id: 'electricidad', label: 'Electricidad', icon: Zap, color: 'text-yellow-500' },
  { id: 'plomeria', label: 'Plomería', icon: Droplets, color: 'text-blue-500' },
  { id: 'construccion', label: 'Construcción', icon: HardHat, color: 'text-orange-500' },
  { id: 'pintura', label: 'Pintura', icon: Paintbrush, color: 'text-pink-500' },
  { id: 'mecanica', label: 'Mecánica', icon: Wrench, color: 'text-slate-500' },
  { id: 'limpieza', label: 'Limpieza', icon: Sparkles, color: 'text-cyan-600' },
  { id: 'cocina', label: 'Cocina', icon: CookingPot, color: 'text-red-500' },
  { id: 'transporte', label: 'Transporte', icon: Truck, color: 'text-[#3B82F6]' },
  { id: 'tecnologia', label: 'Tecnología', icon: Monitor, color: 'text-violet-500' },
  { id: 'seguridad', label: 'Seguridad', icon: ShieldCheck, color: 'text-amber-500' },
  { id: 'jardineria', label: 'Jardinería', icon: TreePine, color: 'text-green-500' },
];

const categoryIcons: Record<string, { icon: typeof Zap; color: string }> = {};
CATEGORIES.forEach((c) => {
  categoryIcons[c.id] = { icon: c.icon, color: c.color };
});

function formatCOP(amount: number) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(amount);
}

function urgencyBadge(urgency: string) {
  switch (urgency) {
    case 'URGENT': return { label: 'Urgente', className: 'bg-red-50 text-red-600', icon: AlertTriangle };
    case 'HIGH': return { label: 'Alta', className: 'bg-amber-50 text-amber-600', icon: Clock };
    case 'NORMAL': return { label: 'Normal', className: 'bg-blue-50 text-blue-600', icon: Clock };
    default: return { label: 'Baja', className: 'bg-slate-100 text-slate-500', icon: Clock };
  }
}

// ─── Request CTA Card ───────────────────────────────────────────
function RequestCTA({ onTap }: { onTap: () => void }) {
  return (
    <motion.button
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.12 }}
      onClick={onTap}
      className="flex items-center gap-3 rounded-xl bg-gradient-to-r from-cyan-700 to-cyan-600 px-4 py-3.5 active:scale-[0.98] transition-transform"
    >
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/30">
        <Video className="h-5 w-5 text-white" />
      </div>
      <div className="text-left flex-1">
        <p className="text-sm font-bold text-white">Publicar mi Necesidad</p>
        <p className="text-[11px] text-cyan-100">Describe tu urgencia o sube un video de 10s del daño</p>
      </div>
      <ChevronRight className="h-5 w-5 text-white/70" aria-hidden="true" />
    </motion.button>
  );
}

// ─── Ticket Row (Licitación item) ──────────────────────────────
function TicketRow({
  ticket,
  index,
  onTap,
}: {
  ticket: ServiceTicket;
  index: number;
  onTap: (id: string) => void;
}) {
  const cat = categoryIcons[ticket.category];
  const CatIcon = cat?.icon || Wrench;
  const catColor = cat?.color || 'text-slate-500';
  const urgency = urgencyBadge(ticket.urgency);

  return (
    <motion.button
      key={ticket.id}
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: 0.25 + index * 0.06 }}
      onClick={() => onTap(ticket.id)}
      className="flex items-start gap-3 rounded-xl bg-[#F8FAFC] p-4 text-left transition-colors active:scale-[0.98] hover:bg-white hover:shadow-sm"
      aria-label={`Solicitud: ${ticket.title}`}
    >
      <div className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 ${catColor}`}>
        <CatIcon className="h-5 w-5" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#0F172A] leading-tight line-clamp-1">
            {ticket.title}
          </h3>
          <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
        </div>
        <div className="flex items-center gap-2 text-xs text-[#64748B]">
          <MapPin className="h-3 w-3" />
          <span className="truncate">{ticket.locationName || 'Cúcuta'}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-[#0F172A]">
            {ticket.budgetMin && ticket.budgetMax
              ? `${formatCOP(ticket.budgetMin)} — ${formatCOP(ticket.budgetMax)}`
              : 'Presupuesto por definir'}
          </span>
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${urgency.className}`}>
            <urgency.icon className="h-2.5 w-2.5" />
            {urgency.label}
          </span>
        </div>
        {ticket.currentBidCount > 0 && (
          <div className="flex items-center gap-2">
            <div className="h-1 flex-1 max-w-[80px] rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full rounded-full bg-cyan-600 transition-all"
                style={{ width: `${(ticket.currentBidCount / ticket.maxBids) * 100}%` }}
              />
            </div>
            <div className="flex items-center gap-1">
              <Users className="h-3 w-3 text-[#64748B]" />
              <span className="text-[10px] text-[#64748B]">
                {ticket.currentBidCount}/{ticket.maxBids} cotizaciones
              </span>
            </div>
          </div>
        )}
      </div>
    </motion.button>
  );
}

// ─── MAIN AXIS 3 SCREEN ────────────────────────────────────────
interface AxisServiceScreenProps {
  tickets: ServiceTicket[];
  onTicketTap: (ticketId: string) => void;
  onSolicitarTap: () => void;
}

export function AxisServiceScreen({ tickets, onTicketTap, onSolicitarTap }: AxisServiceScreenProps) {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const openTickets = tickets.filter(
    (t) => t.status === 'OPEN' || t.status === 'BIDDING_CLOSED'
  );
  const filteredTickets = selectedCategory
    ? openTickets.filter((t) => t.category === selectedCategory)
    : openTickets;
  const displayTickets = filteredTickets.slice(0, 8);

  return (
    <div className="flex flex-col gap-5 px-4 pb-8 pt-4">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center gap-2 mb-1">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-50">
            <Search className="h-4 w-4 text-cyan-600" />
          </div>
          <span className="rounded-full bg-cyan-50 px-2 py-0.5 text-[9px] font-bold tracking-wider text-cyan-600">
            EJE 3
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Necesito un Servicio<span className="text-cyan-600">.</span>
        </h1>
        <p className="text-sm text-[#64748B] mt-1">
          Publica, recibe cotizaciones y elige al mejor
        </p>
      </motion.div>

      {/* Publish Request CTA */}
      <RequestCTA onTap={onSolicitarTap} />

      {/* How it works */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.15 }}
        className="rounded-xl bg-cyan-50 border border-cyan-200 px-3 py-2.5"
      >
        <p className="text-[11px] text-cyan-700 leading-relaxed">
          <span className="font-semibold text-cyan-600">Marketplace Inverso:</span> Publicas tu necesidad →
          Recibes alerta geográfica a técnicos cercanos → Máximo 5 cotizaciones →
          Eliges al mejor postor → Escrow + Pago seguro.
        </p>
      </motion.div>

      {/* Category Filter Chips */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.18 }}
        className="flex gap-2 overflow-x-auto pb-1"
        role="tablist"
      >
        <button
          onClick={() => setSelectedCategory(null)}
          role="tab"
          aria-selected={!selectedCategory}
          className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
            !selectedCategory
              ? 'bg-cyan-600 text-white'
              : 'bg-[#F8FAFC] text-slate-500 hover:bg-slate-200'
          }`}
        >
          Todos
        </button>
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setSelectedCategory(selectedCategory === cat.id ? null : cat.id)}
            role="tab"
            aria-selected={selectedCategory === cat.id}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
              selectedCategory === cat.id
                ? 'bg-cyan-600 text-white'
                : 'bg-[#F8FAFC] text-slate-500 hover:bg-slate-200'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </motion.div>

      {/* Open Tickets / Licitaciones */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.22 }}
        className="flex flex-col gap-3"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#0F172A]">Solicitudes Abiertas</h2>
          <span className="text-xs text-cyan-600">{displayTickets.length} activos</span>
        </div>

        {displayTickets.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-8" role="status">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F8FAFC]">
              <Search className="h-7 w-7 text-slate-400" />
            </div>
            <p className="text-sm text-[#64748B]">
              {selectedCategory
                ? `No hay solicitudes de ${selectedCategory}`
                : 'No hay servicios activos aún'}
            </p>
            <button
              onClick={onSolicitarTap}
              className="rounded-full bg-cyan-600 px-5 py-2 text-sm font-semibold text-white active:scale-95 transition-transform"
            >
              Crear solicitud
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {displayTickets.map((ticket, i) => (
              <TicketRow
                key={ticket.id}
                ticket={ticket}
                index={i}
                onTap={onTicketTap}
              />
            ))}
          </div>
        )}
      </motion.div>
    </div>
  );
}
