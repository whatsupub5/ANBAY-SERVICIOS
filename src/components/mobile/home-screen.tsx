'use client';

import { motion } from 'framer-motion';
import Image from 'next/image';
import { ChevronRight, Sparkles, Briefcase, Search, MapPin, ShieldCheck, Star } from 'lucide-react';

const AXES = [
  {
    id: 'talent' as const,
    title: 'Ofrezco mi Talento',
    subtitle: 'Presto un Servicio',
    description: 'Publica tu portafolio, muestra tus trabajos y consigue clientes cerca de ti',
    icon: Sparkles,
    gradient: 'from-[#2563EB]/15 via-[#3B82F6]/5 to-transparent',
    border: 'border-[#3B82F6]/20',
    accent: 'text-[#3B82F6]',
    image: '/axis-talent.png',
    tag: 'MODELO MILANUNCIOS',
  },
  {
    id: 'jobs' as const,
    title: 'Busco Empleo',
    subtitle: 'Contrato Personal',
    description: 'Vacantes express, postulación con un clic y entrevistas agendadas en <24h',
    icon: Briefcase,
    gradient: 'from-amber-500/10 via-amber-500/5 to-transparent',
    border: 'border-amber-500/20',
    accent: 'text-amber-500',
    image: '/axis-jobs.png',
    tag: 'MODELO JOBTODAY',
  },
  {
    id: 'service' as const,
    title: 'Necesito un Servicio',
    subtitle: 'Licitación Inversa',
    description: 'Publica tu urgencia, recibe hasta 5 cotizaciones y elige al mejor postor',
    icon: Search,
    gradient: 'from-cyan-600/10 via-cyan-600/5 to-transparent',
    border: 'border-cyan-600/20',
    accent: 'text-cyan-600',
    image: '/axis-service.png',
    tag: 'MARKETPLACE INVERSO',
  },
];

interface HomeScreenProps {
  onAxisSelect: (axis: 'talent' | 'jobs' | 'service') => void;
  activeTicketCount?: number;
  onMyTicketsTap?: () => void;
  locationName?: string;
}

export function HomeScreen({ onAxisSelect, activeTicketCount = 0, onMyTicketsTap, locationName }: HomeScreenProps) {
  return (
    <div className="flex flex-col gap-5 px-4 pb-8 pt-4">
      {/* Logo & Greeting */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex flex-col gap-2"
      >
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
              ANBAY<span className="text-[#3B82F6]"> Servicios</span>
            </h1>
            <p className="text-sm text-[#64748B] mt-0.5">Tu marketplace de servicios local</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50">
            <ShieldCheck className="h-5 w-5 text-[#3B82F6]" />
          </div>
        </div>
      </motion.div>

      {/* Location Badge */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.1 }}
      >
        <button className="flex w-fit items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs text-[#64748B] transition-colors hover:bg-slate-200">
          <MapPin className="h-3 w-3 text-[#3B82F6]" />
          {locationName || 'Cúcuta, Colombia'}
          <span className="text-[10px] text-slate-400">·</span>
          <span className="text-[#3B82F6]/60 font-medium">Activo</span>
        </button>
      </motion.div>

      {/* Hero Question */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.15 }}
        className="flex flex-col gap-1"
      >
        <h2 className="text-lg font-semibold text-[#0F172A]">¿Qué viniste a hacer?</h2>
        <p className="text-xs text-[#64748B]">Elige tu intención para personalizar tu experiencia</p>
      </motion.div>

      {/* ─── 3 AXIS CARDS ─── */}
      <div className="flex flex-col gap-3">
        {AXES.map((axis, i) => {
          const Icon = axis.icon;
          return (
            <motion.button
              key={axis.id}
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.4, delay: 0.2 + i * 0.1 }}
              onClick={() => onAxisSelect(axis.id)}
              className={`group relative flex items-stretch gap-4 overflow-hidden rounded-2xl border ${axis.border} bg-[#F8FAFC] p-4 text-left transition-all active:scale-[0.98] hover:bg-white hover:shadow-sm`}
            >
              {/* Gradient overlay */}
              <div className={`absolute inset-0 bg-gradient-to-r ${axis.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-500`} aria-hidden="true" />

              {/* Content */}
              <div className="relative flex flex-1 flex-col justify-between gap-2 min-w-0">
                {/* Tag */}
                <span className={`self-start rounded-full px-2 py-0.5 text-[9px] font-bold tracking-wider ${axis.accent} bg-slate-100`}>
                  {axis.tag}
                </span>

                {/* Title & Description */}
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100`}>
                      <Icon className={`h-4 w-4 ${axis.accent}`} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[#0F172A] leading-tight">{axis.title}</h3>
                      <p className="text-[10px] text-[#64748B] font-medium">{axis.subtitle}</p>
                    </div>
                  </div>
                  <p className="text-xs text-[#64748B] leading-relaxed line-clamp-2">{axis.description}</p>
                </div>

                {/* CTA */}
                <div className="flex items-center gap-1.5">
                  <span className={`text-xs font-semibold ${axis.accent}`}>Entrar</span>
                  <ChevronRight className={`h-3.5 w-3.5 ${axis.accent} group-hover:translate-x-1 transition-transform`} />
                </div>
              </div>

              {/* Image Thumbnail */}
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl opacity-100 group-hover:opacity-100 transition-opacity">
                <Image
                  src={axis.image}
                  alt={axis.title}
                  fill
                  className="object-cover"
                  sizes="80px"
                />
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Active Tickets Quick Access */}
      {activeTicketCount > 0 && onMyTicketsTap && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
        >
          <button
            onClick={onMyTicketsTap}
            className="flex w-full items-center gap-3 rounded-xl bg-gradient-to-r from-[#3B82F6]/15 to-[#3B82F6]/5 border border-[#3B82F6]/20 px-4 py-3 active:scale-[0.98] transition-transform"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50">
              <Star className="h-4 w-4 text-[#3B82F6]" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-[#3B82F6]">
                  Mis Solicitudes Activas
                </span>
                <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-blue-100 px-1.5 text-[10px] font-bold text-[#3B82F6]" role="status" aria-label={`${activeTicketCount} solicitudes activas`}>
                  {activeTicketCount}
                </span>
              </div>
              <p className="text-[11px] text-[#3B82F6]/60 truncate">
                Revisa el estado de tus servicios
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#3B82F6]/50" />
          </button>
        </motion.div>
      )}

      {/* Stats Banner */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.7 }}
        className="flex items-center justify-center gap-6 py-2"
      >
        {[
          { value: '2,400+', label: 'Profesionales' },
          { value: '850+', label: 'Servicios/mes' },
          { value: '4.8★', label: 'Valoración' },
        ].map((stat) => (
          <div key={stat.label} className="flex flex-col items-center">
            <span className="text-sm font-bold text-[#0F172A]">{stat.value}</span>
            <span className="text-[10px] text-[#64748B]">{stat.label}</span>
          </div>
        ))}
        <span className="sr-only">Métricas de la plataforma ANBAY</span>
      </motion.div>
    </div>
  );
}
