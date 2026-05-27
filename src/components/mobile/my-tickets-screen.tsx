'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Zap, Droplets, HardHat, Paintbrush, Wrench, Sparkles, CookingPot, Truck, Monitor, ShieldCheck, TreePine, ChevronRight } from 'lucide-react';
import type { ServiceTicket } from '@/types/marketplace';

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

function statusBadge(status: string) {
  switch (status) {
    case 'OPEN': return { label: 'Abierto', className: 'bg-blue-50 text-[#3B82F6]' };
    case 'BIDDING_CLOSED': return { label: 'Cerrado', className: 'bg-amber-50 text-amber-600' };
    case 'AWARDED': return { label: 'Adjudicado', className: 'bg-blue-50 text-blue-500' };
    case 'IN_PROGRESS': return { label: 'En Progreso', className: 'bg-violet-50 text-violet-500' };
    case 'COMPLETED': return { label: 'Completado', className: 'bg-slate-100 text-slate-500' };
    default: return { label: status, className: 'bg-slate-100 text-slate-500' };
  }
}

interface MyTicketsScreenProps {
  tickets: ServiceTicket[];
  onTicketTap: (ticketId: string) => void;
}

const TABS = [
  { id: 'active', label: 'Activos', statuses: ['OPEN', 'BIDDING_CLOSED'] },
  { id: 'progress', label: 'En Progreso', statuses: ['AWARDED', 'IN_PROGRESS'] },
  { id: 'completed', label: 'Completados', statuses: ['COMPLETED', 'CANCELLED'] },
];

export function MyTicketsScreen({ tickets, onTicketTap }: MyTicketsScreenProps) {
  const [activeTab, setActiveTab] = useState('active');

  const filtered = tickets.filter((t) => {
    const tab = TABS.find((tb) => tb.id === activeTab);
    return tab ? tab.statuses.includes(t.status) : false;
  });

  return (
    <div className="flex flex-col gap-4 px-4 pb-6 pt-4">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Mis Solicitudes<span className="text-[#3B82F6]">.</span>
        </h1>
      </motion.div>

      {/* Tabs */}
      <div className="flex gap-1 rounded-xl bg-[#F8FAFC] p-1" role="tablist">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors ${
              activeTab === tab.id
                ? 'bg-[#3B82F6] text-white'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tickets */}
      <div className="flex flex-col gap-2">
        <AnimatePresence mode="popLayout">
          {filtered.map((ticket, i) => {
            const cat = categoryIcons[ticket.category];
            const CatIcon = cat?.icon || Wrench;
            const catColor = cat?.color || 'text-slate-500';
            const status = statusBadge(ticket.status);
            const hasBids = (ticket.bids?.length || 0) > 0;

            return (
              <motion.button
                key={ticket.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ delay: i * 0.05 }}
                onClick={() => onTicketTap(ticket.id)}
                className="flex items-start gap-3 rounded-xl bg-[#F8FAFC] p-4 text-left transition-colors active:scale-[0.98] hover:bg-white hover:shadow-sm"
              >
                <div className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 ${catColor}`}>
                  <CatIcon className="h-5 w-5" />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#0F172A] leading-tight line-clamp-1">{ticket.title}</h3>
                    <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  </div>
                  <span className={`inline-flex w-fit rounded-full px-2 py-0.5 text-[10px] font-semibold ${status.className}`}>
                    {status.label}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#64748B]">
                      {ticket.budgetMin && ticket.budgetMax
                        ? `${formatCOP(ticket.budgetMin)} — ${formatCOP(ticket.budgetMax)}`
                        : 'Presupuesto abierto'}
                    </span>
                  </div>
                  {hasBids && (
                    <div className="flex items-center gap-2">
                      <div className="h-1 flex-1 max-w-[80px] rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#3B82F6] transition-all"
                          style={{ width: `${(ticket.currentBidCount / ticket.maxBids) * 100}%` }}
                        />
                      </div>
                      <span className="text-[10px] text-[#64748B]">
                        {ticket.currentBidCount}/{ticket.maxBids} cotizaciones
                      </span>
                    </div>
                  )}
                </div>
              </motion.button>
            );
          })}
        </AnimatePresence>

        {filtered.length === 0 && (
          <div className="flex flex-col items-center gap-2 py-12" role="status">
            <p className="text-sm text-[#64748B]">No hay solicitudes en esta categoría</p>
          </div>
        )}
      </div>
    </div>
  );
}
