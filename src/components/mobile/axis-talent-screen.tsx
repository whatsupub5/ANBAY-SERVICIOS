'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronRight, MapPin, Star, CheckCircle, Plus, Sparkles,
  Camera, Award, Zap, Loader2, X, Heart, MessageCircle,
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import type { FreelancerProfile, User } from '@/types/marketplace';

interface FreelancerWithUser extends FreelancerProfile {
  user: User;
}

// ─── Demo portfolio items ───────────────────────────────────────
const DEMO_PORTFOLIO_ITEMS = [
  { id: 'p1', title: 'Instalación eléctrica residencial', category: 'Electricidad', image: 'https://picsum.photos/seed/elec1/400/300', likes: 24 },
  { id: 'p2', title: 'Diseño de cocina moderna', category: 'Diseño', image: 'https://picsum.photos/seed/cocina1/400/300', likes: 18 },
  { id: 'p3', title: 'Pintura fachada comercial', category: 'Pintura', image: 'https://picsum.photos/seed/paint1/400/300', likes: 31 },
  { id: 'p4', title: 'Reparación de nevera LG', category: 'Mecánica', image: 'https://picsum.photos/seed/fix1/400/300', likes: 12 },
];

const SERVICE_TYPES = [
  'Electricidad', 'Plomería', 'Pintura', 'Mecánica', 'Limpieza',
  'Construcción', 'Cocina', 'Transporte', 'Tecnología', 'Jardinería',
];

function formatCOP(amount: number) {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(amount);
}

// ─── Portfolio Card (Milanuncios style) ─────────────────────────
function PortfolioCard({ item, index }: { item: typeof DEMO_PORTFOLIO_ITEMS[0]; index: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1 + index * 0.06 }}
      className="flex flex-col overflow-hidden rounded-xl bg-[#F8FAFC] active:scale-[0.98] transition-transform"
      role="article"
      aria-label={`Servicio: ${item.title}`}
    >
      {/* Image */}
      <div className="relative h-36 w-full bg-slate-100">
        <img src={item.image} alt={item.title} className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" aria-hidden="true" />
        <span className="absolute bottom-2 left-2 rounded-full bg-black/30 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
          {item.category}
        </span>
        <button className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/30 backdrop-blur-sm" aria-label="Agregar a favoritos">
          <Heart className="h-3.5 w-3.5 text-white/70" />
        </button>
      </div>
      {/* Content */}
      <div className="flex flex-col gap-2 p-3">
        <h3 className="text-xs font-semibold text-[#0F172A] line-clamp-1">{item.title}</h3>
        <div className="flex items-center gap-2 text-[10px] text-[#64748B]">
          <div className="flex items-center gap-1">
            <Heart className="h-3 w-3 text-slate-400" />
            {item.likes}
          </div>
          <span>·</span>
          <span>Hace 2h</span>
        </div>
      </div>
    </motion.div>
  );
}

// ─── Freelancer Service Card ────────────────────────────────────
function FreelancerServiceCard({ freelancer, index }: { freelancer: FreelancerWithUser; index: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15 + index * 0.05 }}
      className="rounded-xl bg-[#F8FAFC] p-3 hover:bg-white transition-colors"
      role="article"
      aria-label={`Freelancer: ${freelancer.user?.name}`}
    >
      <div className="flex gap-3">
        <Avatar className="h-12 w-12 border-2 border-[#3B82F6]/20">
          <AvatarImage src={freelancer.user?.avatarUrl || ''} alt={freelancer.user?.name} />
          <AvatarFallback className="bg-blue-50 text-[#3B82F6]">
            {freelancer.user?.name?.charAt(0) || '?'}
          </AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex items-center gap-1.5">
            <h3 className="text-sm font-bold text-[#0F172A] truncate">{freelancer.user?.name}</h3>
            {freelancer.isVerified && <CheckCircle className="h-3 w-3 shrink-0 text-[#3B82F6]" />}
          </div>
          <p className="text-[11px] text-[#64748B] truncate">{freelancer.headline}</p>
          <div className="flex items-center gap-2 text-[10px] text-[#64748B]">
            <div className="flex items-center gap-0.5">
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
              <span className="font-semibold text-amber-500">{freelancer.rating}</span>
            </div>
            <span>·</span>
            <span>{freelancer.totalJobs} trabajos</span>
            <span>·</span>
            <span className="flex items-center gap-0.5">
              <MapPin className="h-2.5 w-2.5 text-[#3B82F6]" />
              {freelancer.user?.locationName?.split(',')[0] || 'Cúcuta'}
            </span>
          </div>
        </div>
      </div>

      {/* Skills */}
      <div className="mt-2.5 flex flex-wrap gap-1">
        {(freelancer.skills || []).slice(0, 4).map((skill: string) => (
          <span key={skill} className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-[#64748B]">
            {skill}
          </span>
        ))}
      </div>

      {/* Price + Actions */}
      <div className="mt-2.5 flex items-center justify-between">
        <span className="text-xs font-semibold text-[#3B82F6]">
          {freelancer.hourlyRate ? `${formatCOP(freelancer.hourlyRate)}/h` : 'Precio por acuerdo'}
        </span>
        <div className="flex gap-2">
          <button className="flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-[10px] font-semibold text-slate-600 active:scale-95 transition-transform">
            <MessageCircle className="h-3 w-3" />
            Chat
          </button>
          <button className="rounded-lg bg-[#3B82F6] px-3 py-1.5 text-[10px] font-semibold text-white active:scale-95 transition-transform">
            Contratar
          </button>
        </div>
      </div>
    </motion.div>
  );
}

// ─── Create Portfolio Sheet ─────────────────────────────────────
function CreatePortfolioSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [price, setPrice] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!title || !category) return;
    setSubmitting(true);
    await new Promise((r) => setTimeout(r, 1200));
    setSubmitting(false);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[55] bg-black/20 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="fixed inset-x-0 bottom-0 z-[56] mx-auto max-w-md rounded-t-2xl bg-white px-4 pt-4 pb-8"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-portfolio-title"
          >
            {/* Handle */}
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-slate-300" aria-hidden="true" />

            <div className="flex items-center justify-between mb-4">
              <h2 id="create-portfolio-title" className="text-lg font-bold text-[#0F172A]">Publicar Servicio</h2>
              <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100" aria-label="Cerrar">
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>

            {/* Form */}
            <div className="flex flex-col gap-3">
              {/* Photo upload area */}
              <button className="flex h-32 w-full items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 transition-colors hover:border-[#3B82F6]/30 hover:bg-blue-50">
                <div className="flex flex-col items-center gap-2">
                  <Camera className="h-6 w-6 text-slate-400" />
                  <span className="text-xs text-slate-400">Sube fotos de tu trabajo</span>
                </div>
              </button>

              <input
                placeholder="Título del servicio"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="rounded-xl bg-[#F8FAFC] border border-slate-200 px-4 py-3 text-sm text-[#0F172A] placeholder:text-slate-400 outline-none focus:ring-1 focus:ring-[#3B82F6]/30"
              />

              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-xl bg-[#F8FAFC] border border-slate-200 px-4 py-3 text-sm text-[#0F172A] outline-none appearance-none"
              >
                <option value="">Categoría</option>
                {SERVICE_TYPES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>

              <div className="flex gap-2">
                <input
                  placeholder="Precio"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="flex-1 rounded-xl bg-[#F8FAFC] border border-slate-200 px-4 py-3 text-sm text-[#0F172A] placeholder:text-slate-400 outline-none"
                />
                <span className="flex items-center px-3 text-xs text-slate-400">COP</span>
              </div>

              <textarea
                placeholder="Describe tu servicio..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className="rounded-xl bg-[#F8FAFC] border border-slate-200 px-4 py-3 text-sm text-[#0F172A] placeholder:text-slate-400 outline-none resize-none"
              />

              <button
                onClick={handleSubmit}
                disabled={!title || !category || submitting}
                className="flex items-center justify-center gap-2 rounded-xl bg-[#3B82F6] py-3 text-sm font-semibold text-white disabled:opacity-40 active:scale-[0.98] transition-transform"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {submitting ? 'Publicando...' : 'Publicar Servicio'}
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

// ─── MAIN AXIS 1 SCREEN ────────────────────────────────────────
interface AxisTalentScreenProps {
  freelancers: FreelancerWithUser[];
  loading: boolean;
}

export function AxisTalentScreen({ freelancers, loading }: AxisTalentScreenProps) {
  const [showCreate, setShowCreate] = useState(false);

  return (
    <div className="flex flex-col gap-5 px-4 pb-8 pt-4">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center gap-2 mb-1">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50">
            <Sparkles className="h-4 w-4 text-[#3B82F6]" />
          </div>
          <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[9px] font-bold tracking-wider text-[#3B82F6]">
            EJE 1
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Ofrezco mi Talento<span className="text-[#3B82F6]">.</span>
        </h1>
        <p className="text-sm text-[#64748B] mt-1">
          Publica tus servicios y consigue clientes
        </p>
      </motion.div>

      {/* Publish CTA */}
      <motion.button
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        onClick={() => setShowCreate(true)}
        className="flex items-center gap-3 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#3B82F6] px-4 py-3.5 active:scale-[0.98] transition-transform"
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/30">
          <Plus className="h-5 w-5 text-white" />
        </div>
        <div className="text-left">
          <p className="text-sm font-bold text-white">Publicar mi Servicio</p>
          <p className="text-[11px] text-blue-100">Sube fotos, describe tu trabajo y pon tu precio</p>
        </div>
      </motion.button>

      {/* Services Gallery (Milanuncios horizontal cards) */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.2 }}
        className="flex flex-col gap-3"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#0F172A]">Servicios Destacados</h2>
          <button className="text-xs text-[#3B82F6] font-medium flex items-center gap-0.5">
            Ver todos <ChevronRight className="h-3 w-3" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {DEMO_PORTFOLIO_ITEMS.map((item, i) => (
            <PortfolioCard key={item.id} item={item} index={i} />
          ))}
        </div>
      </motion.div>

      {/* Top Freelancers in this axis */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
        className="flex flex-col gap-3"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-[#0F172A]">Profesionales Cerca</h2>
            <Award className="h-4 w-4 text-amber-400" />
          </div>
          <span className="text-xs text-[#64748B]">{freelancers.length} disponibles</span>
        </div>

        {loading ? (
          <div className="flex flex-col gap-2">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-28 w-full rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {freelancers.slice(0, 5).map((f, i) => (
              <FreelancerServiceCard key={f.id} freelancer={f} index={i} />
            ))}
          </div>
        )}

        {freelancers.length === 0 && !loading && (
          <div className="flex flex-col items-center gap-2 py-8">
            <Zap className="h-8 w-8 text-slate-400" />
            <p className="text-sm text-[#64748B]">Sé el primero en publicar tu servicio</p>
          </div>
        )}
      </motion.div>

      {/* Create Portfolio Sheet */}
      <CreatePortfolioSheet open={showCreate} onClose={() => setShowCreate(false)} />
    </div>
  );
}
