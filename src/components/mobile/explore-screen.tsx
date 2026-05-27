'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Search, Star, MapPin, CheckCircle, Filter } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import type { FreelancerProfile, User } from '@/types/marketplace';

interface FreelancerWithUser extends FreelancerProfile {
  user: User;
}

function formatCOP(amount: number) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(amount);
}

interface ExploreScreenProps {
  freelancers: FreelancerWithUser[];
  loading: boolean;
}

const FILTERS = [
  { id: 'all', label: 'Todos' },
  { id: 'verified', label: 'Verificados' },
  { id: 'top', label: 'Mejor valorados' },
];

export function ExploreScreen({ freelancers: initialFreelancers, loading }: ExploreScreenProps) {
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [freelancers, setFreelancers] = useState<FreelancerWithUser[]>(initialFreelancers);

  useEffect(() => {
    setFreelancers(initialFreelancers);
  }, [initialFreelancers]);

  const filtered = freelancers
    .filter((f) => {
      if (activeFilter === 'verified' && !f.isVerified) return false;
      if (activeFilter === 'top' && f.rating < 4.7) return false;
      if (search) {
        const q = search.toLowerCase();
        const nameMatch = f.user?.name?.toLowerCase().includes(q);
        const skillMatch = f.skills?.some((s: string) => s.toLowerCase().includes(q));
        const headlineMatch = f.headline?.toLowerCase().includes(q);
        return nameMatch || skillMatch || headlineMatch;
      }
      return true;
    });

  if (loading) {
    return (
      <div className="flex flex-col gap-3 px-4 pt-4 pb-6">
        <Skeleton className="h-8 w-full rounded-lg" />
        <div className="flex gap-2">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-8 w-24 rounded-full" />
          ))}
        </div>
        {[1, 2, 3].map((i) => (
          <div key={i} className="rounded-xl bg-[#F8FAFC] p-4">
            <div className="flex gap-3">
              <Skeleton className="h-14 w-14 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-48" />
                <Skeleton className="h-3 w-20" />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 px-4 pb-6 pt-4">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-3"
      >
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Explorar<span className="text-[#3B82F6]">.</span>
        </h1>
        <p className="text-sm text-[#64748B]">
          {filtered.length} profesionales encontrados
        </p>
      </motion.div>

      {/* Search */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        <div className="flex items-center gap-2 rounded-xl bg-[#F8FAFC] px-4 py-3">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por nombre, habilidad..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 bg-transparent text-sm text-[#0F172A] placeholder:text-slate-400 outline-none"
          />
          <Filter className="h-4 w-4 text-slate-400" />
        </div>
      </motion.div>

      {/* Filter Chips */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.15 }}
        className="flex gap-2 overflow-x-auto pb-1"
      >
        {FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => setActiveFilter(f.id)}
            className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
              activeFilter === f.id
                ? 'bg-[#3B82F6] text-white'
                : 'bg-[#F8FAFC] text-slate-500 hover:bg-slate-200'
            }`}
          >
            {f.label}
          </button>
        ))}
      </motion.div>

      {/* Freelancer Cards */}
      <div className="flex flex-col gap-3">
        {filtered.map((f, i) => (
          <motion.div
            key={f.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 + i * 0.06 }}
            className="rounded-xl bg-[#F8FAFC] p-4 hover:bg-white transition-colors"
          >
            <div className="flex gap-3">
              <Avatar className="h-14 w-14 border-2 border-[#3B82F6]/20">
                <AvatarImage src={f.user?.avatarUrl || ''} alt={f.user?.name} />
                <AvatarFallback className="bg-blue-50 text-[#3B82F6]">
                  {f.user?.name?.charAt(0) || '?'}
                </AvatarFallback>
              </Avatar>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-[#0F172A] truncate">{f.user?.name}</h3>
                  {f.isVerified && (
                    <CheckCircle className="h-3.5 w-3.5 shrink-0 text-[#3B82F6]" />
                  )}
                </div>
                <p className="text-xs text-[#64748B] truncate">{f.headline}</p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  <span className="text-xs font-semibold text-amber-500">{f.rating}</span>
                  <span className="text-xs text-[#64748B]">· {f.totalJobs} trabajos</span>
                </div>
              </div>
            </div>

            {/* Skills */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {(f.skills || []).slice(0, 4).map((skill: string) => (
                <span
                  key={skill}
                  className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-medium text-[#64748B]"
                >
                  {skill}
                </span>
              ))}
            </div>

            {/* Info row + buttons */}
            <div className="mt-3 flex items-center justify-between">
              <div className="flex items-center gap-3 text-xs text-[#64748B]">
                {f.user?.locationName && (
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3 w-3 text-[#3B82F6]" />
                    {f.user.locationName.split(',')[0]}
                  </span>
                )}
                {f.hourlyRate && (
                  <span className="font-semibold text-[#3B82F6]">
                    {formatCOP(f.hourlyRate)}/h
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <button className="rounded-lg bg-slate-100 px-3 py-1.5 text-[11px] font-semibold text-slate-600 transition-colors hover:bg-slate-200 active:scale-95">
                  VER PERFIL
                </button>
                <button className="rounded-lg bg-[#3B82F6] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#2563EB] active:scale-95">
                  CONTACTAR
                </button>
              </div>
            </div>
          </motion.div>
        ))}

        {filtered.length === 0 && (
          <div className="flex flex-col items-center gap-2 py-12">
            <Search className="h-8 w-8 text-slate-400" />
            <p className="text-sm text-[#64748B]">Sin resultados</p>
          </div>
        )}
      </div>
    </div>
  );
}
