'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Briefcase, MapPin, Clock, ChevronRight, Star, Zap,
  Plus, Building2, Users, Loader2, X, Filter,
  CheckCircle2, Send, CalendarDays, DollarSign,
  AlertCircle, Inbox, ChevronDown,
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuthStore } from '@/store/marketplace';

// ─── Types ────────────────────────────────────────────────────────────────────

interface CorporateInfo {
  id: string;
  name: string;
  avatarUrl: string | null;
  corporateProfile: {
    companyName: string | null;
    logoUrl: string | null;
    industry: string | null;
  } | null;
}

interface Job {
  id: string;
  title: string;
  description: string;
  salary: number | null;
  salaryType: string;
  location: string | null;
  locationName: string | null;
  latitude: number | null;
  longitude: number | null;
  category: string | null;
  requiredSkills: string[];
  status: string;
  maxApplicants: number;
  currentApplicantCount: number;
  expiresAt: string | null;
  createdAt: string;
  corporate: CorporateInfo;
}

interface Application {
  id: string;
  jobPostingId: string;
  freelancerId: string;
  status: string;
  coverLetter: string | null;
  createdAt: string;
  updatedAt: string;
  jobPosting: {
    id: string;
    title: string;
    description: string;
    salary: number | null;
    salaryType: string;
    locationName: string | null;
    category: string | null;
    status: string;
    createdAt: string;
    corporate: CorporateInfo;
  };
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const JOB_TYPES = [
  { label: 'Todos', value: '' },
  { label: 'Tiempo completo', value: 'MONTHLY' },
  { label: 'Medio tiempo', value: 'BIWEEKLY' },
  { label: 'Por hora', value: 'HOURLY' },
  { label: 'Temporal', value: 'PROJECT' },
];

const SALARY_TYPE_LABELS: Record<string, string> = {
  MONTHLY: 'Mensual',
  BIWEEKLY: 'Quincenal',
  WEEKLY: 'Semanal',
  HOURLY: 'Por hora',
  PROJECT: 'Por proyecto',
};

const APPLICATION_STATUS: Record<string, { label: string; color: string }> = {
  SUBMITTED: { label: 'Enviada', color: 'text-amber-600' },
  INTERVIEWED: { label: 'Entrevista agendada', color: 'text-sky-600' },
  REJECTED: { label: 'Rechazada', color: 'text-red-500' },
  HIRED: { label: 'Contratado', color: 'text-emerald-600' },
};

const CATEGORY_COLORS: Record<string, string> = {
  alimentacion: 'bg-orange-100 text-orange-700',
  tecnologia: 'bg-cyan-100 text-cyan-700',
  construccion: 'bg-amber-100 text-amber-700',
  belleza: 'bg-pink-100 text-pink-700',
  salud: 'bg-emerald-100 text-emerald-700',
  educacion: 'bg-violet-100 text-violet-700',
  transporte: 'bg-slate-100 text-slate-700',
  ventas: 'bg-blue-100 text-blue-700',
  administracion: 'bg-indigo-100 text-indigo-700',
  limpieza: 'bg-teal-100 text-teal-700',
  servicios: 'bg-rose-100 text-rose-700',
  otros: 'bg-gray-100 text-gray-700',
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('anbay_access_token');
}

function formatSalary(salary: number | null, salaryType: string): string {
  if (!salary && salary !== 0) return 'A convenir';
  return `$${salary.toLocaleString('es-CO')} COP`;
}

function formatRelativeTime(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diffMs = now - then;
  const diffMin = Math.floor(diffMs / 60000);
  const diffHr = Math.floor(diffMs / 3600000);
  const diffDay = Math.floor(diffMs / 86400000);

  if (diffMin < 1) return 'Ahora';
  if (diffMin < 60) return `Hace ${diffMin}m`;
  if (diffHr < 24) return `Hace ${diffHr}h`;
  if (diffDay < 7) return `Hace ${diffDay}d`;
  return new Date(dateStr).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
}

function getCategoryColor(category: string | null): string {
  if (!category) return 'bg-slate-100 text-slate-600';
  const key = category.toLowerCase().trim();
  return CATEGORY_COLORS[key] || CATEGORY_COLORS.otros;
}

// ─── Loading Skeletons ────────────────────────────────────────────────────────

function JobCardSkeleton() {
  return (
    <div className="rounded-xl bg-[#F8FAFC] p-4">
      <div className="flex gap-3">
        <Skeleton className="h-12 w-12 rounded-xl shrink-0" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
          <div className="flex gap-2">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-3 w-16" />
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between">
        <div className="space-y-1">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-3 w-36" />
        </div>
        <Skeleton className="h-9 w-28 rounded-lg" />
      </div>
    </div>
  );
}

function ApplicationSkeleton() {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-[#F8FAFC] p-3">
      <Skeleton className="h-10 w-10 rounded-xl shrink-0" />
      <div className="flex-1 space-y-1.5">
        <Skeleton className="h-3.5 w-3/4" />
        <Skeleton className="h-2.5 w-1/2" />
      </div>
      <Skeleton className="h-5 w-24 rounded-full" />
    </div>
  );
}

// ─── Job Card ─────────────────────────────────────────────────────────────────

interface JobCardProps {
  job: Job;
  index: number;
  isApplied: boolean;
  isApplying: boolean;
  canApply: boolean;
  onApply: (jobId: string) => void;
}

function JobCard({ job, index, isApplied, isApplying, canApply, onApply }: JobCardProps) {
  const companyName = job.corporate?.corporateProfile?.companyName || job.corporate?.name || 'Empresa';
  const logoUrl = job.corporate?.corporateProfile?.logoUrl || job.corporate?.avatarUrl || '';
  const initial = companyName.charAt(0).toUpperCase();
  const locationName = job.locationName || job.location || 'Remoto';
  const salaryLabel = SALARY_TYPE_LABELS[job.salaryType] || job.salaryType;
  const isUrgent = job.maxApplicants > 0 && job.currentApplicantCount / job.maxApplicants > 0.7;

  const handleApply = () => {
    if (!isApplied && !isApplying && canApply) {
      onApply(job.id);
    }
  };

  const buttonDisabled = isApplied || isApplying || !canApply;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15 + index * 0.05 }}
      className="rounded-xl bg-[#F8FAFC] p-4 hover:bg-white transition-colors"
      role="article"
      aria-label={`Vacante: ${job.title}`}
    >
      <div className="flex gap-3">
        {/* Company Logo */}
        <div className="relative h-12 w-12 shrink-0 rounded-xl bg-slate-100 overflow-hidden">
          <Avatar className="h-12 w-12">
            <AvatarImage src={logoUrl} alt={companyName} />
            <AvatarFallback className="bg-amber-50 text-amber-600 font-bold">
              {initial}
            </AvatarFallback>
          </Avatar>
          {isUrgent && (
            <div className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500">
              <Zap className="h-2.5 w-2.5 text-white" />
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h3 className="text-sm font-bold text-[#0F172A] leading-tight line-clamp-1">{job.title}</h3>
          <p className="text-[11px] text-[#64748B]">{companyName}</p>
          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
            <span className="flex items-center gap-0.5 text-[10px] text-[#64748B]">
              <MapPin className="h-2.5 w-2.5 text-amber-500" />
              {locationName}
            </span>
            <span className="text-[10px] text-slate-400">·</span>
            <span className="text-[10px] text-[#64748B]">{salaryLabel}</span>
          </div>
        </div>
      </div>

      {/* Category Tag */}
      {job.category && (
        <div className="mt-2">
          <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-medium ${getCategoryColor(job.category)}`}>
            {job.category}
          </span>
        </div>
      )}

      {/* Salary + Apply */}
      <div className="mt-2.5 flex items-center justify-between">
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-bold text-amber-600">
            {formatSalary(job.salary, job.salaryType)}
            {job.salary !== null && job.salary > 0 && (
              <span className="text-[10px] font-normal text-amber-500/70 ml-1">{salaryLabel}</span>
            )}
          </span>
          <div className="flex items-center gap-2 text-[10px] text-[#64748B]">
            <span className="flex items-center gap-0.5">
              <Users className="h-2.5 w-2.5" />
              {job.currentApplicantCount} postulantes
            </span>
            <span>·</span>
            <span>{formatRelativeTime(job.createdAt)}</span>
          </div>
        </div>

        <motion.button
          whileTap={{ scale: 0.95 }}
          onClick={handleApply}
          disabled={buttonDisabled}
          title={!canApply && !isApplied ? 'Solo usuarios FREELANCE pueden postularse' : undefined}
          className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-all ${
            isApplied
              ? 'bg-amber-50 text-amber-600 ring-1 ring-amber-200'
              : buttonDisabled
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                : 'bg-amber-500 text-white active:bg-amber-600'
          }`}
        >
          {isApplying ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : isApplied ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5" />
              Postulado
            </>
          ) : (
            <>
              <Send className="h-3 w-3" />
              Postularme
            </>
          )}
        </motion.button>
      </div>
    </motion.div>
  );
}

// ─── Post Vacancy Sheet ───────────────────────────────────────────────────────

function PostVacancySheet({ open, onClose, onSuccess }: { open: boolean; onClose: () => void; onSuccess: () => void }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [salary, setSalary] = useState('');
  const [salaryType, setSalaryType] = useState('MONTHLY');
  const [locationName, setLocationName] = useState('');
  const [category, setCategory] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!title || !description) return;
    setError(null);
    setSubmitting(true);

    try {
      const token = getToken();
      if (!token) {
        setError('Debes iniciar sesión para publicar.');
        setSubmitting(false);
        return;
      }

      const body: Record<string, unknown> = {
        title,
        description,
        salaryType,
      };

      if (salary) body.salary = Number(salary);
      if (locationName) body.locationName = locationName;
      if (category) body.category = category;

      const res = await fetch('/api/jobs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(data.error || 'Error al publicar la vacante.');
        setSubmitting(false);
        return;
      }

      // Reset form and close
      setTitle('');
      setDescription('');
      setSalary('');
      setSalaryType('MONTHLY');
      setLocationName('');
      setCategory('');
      setSubmitting(false);
      onClose();
      onSuccess();
    } catch {
      setError('Error de conexión. Intenta de nuevo.');
      setSubmitting(false);
    }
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
            aria-labelledby="post-vacancy-title"
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-slate-300" aria-hidden="true" />

            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50">
                  <Building2 className="h-4 w-4 text-amber-500" />
                </div>
                <h2 id="post-vacancy-title" className="text-lg font-bold text-[#0F172A]">Publicar Vacante</h2>
              </div>
              <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100" aria-label="Cerrar">
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>

            <div className="flex flex-col gap-3">
              {error && (
                <div className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2" role="alert">
                  <AlertCircle className="h-4 w-4 text-red-500 shrink-0" />
                  <p className="text-xs text-red-600">{error}</p>
                </div>
              )}

              <input
                placeholder="Puesto de trabajo *"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="rounded-xl bg-[#F8FAFC] border border-slate-200 px-4 py-3 text-sm text-[#0F172A] placeholder:text-slate-400 outline-none focus:ring-1 focus:ring-amber-500/50"
              />

              <textarea
                placeholder="Describe la vacante (mínimo 20 caracteres) *"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className="rounded-xl bg-[#F8FAFC] border border-slate-200 px-4 py-3 text-sm text-[#0F172A] placeholder:text-slate-400 outline-none resize-none focus:ring-1 focus:ring-amber-500/50"
              />

              <div className="flex gap-2">
                <div className="relative flex-1">
                  <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    placeholder="Salario (COP)"
                    type="number"
                    value={salary}
                    onChange={(e) => setSalary(e.target.value)}
                    className="w-full rounded-xl bg-[#F8FAFC] border border-slate-200 pl-10 pr-4 py-3 text-sm text-[#0F172A] placeholder:text-slate-400 outline-none focus:ring-1 focus:ring-amber-500/50"
                  />
                </div>
                <select
                  value={salaryType}
                  onChange={(e) => setSalaryType(e.target.value)}
                  className="rounded-xl bg-[#F8FAFC] border border-slate-200 px-3 py-3 text-sm text-[#0F172A] outline-none appearance-none focus:ring-1 focus:ring-amber-500/50"
                >
                  <option value="MONTHLY">Mensual</option>
                  <option value="BIWEEKLY">Quincenal</option>
                  <option value="WEEKLY">Semanal</option>
                  <option value="HOURLY">Por hora</option>
                  <option value="PROJECT">Por proyecto</option>
                </select>
              </div>

              <div className="flex gap-2">
                <input
                  placeholder="Ubicación (ej: Cúcuta Centro)"
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                  className="flex-1 rounded-xl bg-[#F8FAFC] border border-slate-200 px-4 py-3 text-sm text-[#0F172A] placeholder:text-slate-400 outline-none focus:ring-1 focus:ring-amber-500/50"
                />
                <input
                  placeholder="Categoría (ej: Alimentación)"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="flex-1 rounded-xl bg-[#F8FAFC] border border-slate-200 px-4 py-3 text-sm text-[#0F172A] placeholder:text-slate-400 outline-none focus:ring-1 focus:ring-amber-500/50"
                />
              </div>

              <button
                onClick={handleSubmit}
                disabled={!title || description.length < 20 || submitting}
                className="flex items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-sm font-semibold text-white disabled:opacity-40 active:scale-[0.98] transition-transform"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CalendarDays className="h-4 w-4" />
                )}
                {submitting ? 'Publicando...' : 'Publicar Vacante Express'}
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

// ─── Vacantes Tab ────────────────────────────────────────────────────────────

interface VacantesTabProps {
  filter: string;
  onApplied: (jobId: string) => void;
  appliedJobs: Set<string>;
  applyingJobs: Set<string>;
}

function VacantesTab({ filter, onApplied, appliedJobs, applyingJobs }: VacantesTabProps) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const currentRole = useAuthStore((s) => s.currentRole);
  const canApply = currentRole === 'FREELANCE';

  const fetchJobs = useCallback(async (page: number = 1, append: boolean = false) => {
    const isFirstPage = page === 1;
    if (isFirstPage) setLoading(true);
    else setLoadingMore(true);
    setError(null);

    try {
      const params = new URLSearchParams({ status: 'OPEN', page: String(page), limit: '20' });
      if (filter) params.set('salaryType', filter);

      const token = getToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(`/api/jobs?${params.toString()}`, { headers });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(data.error || 'Error al cargar vacantes.');
        return;
      }

      const newJobs: Job[] = data.data.jobs || [];
      const newPagination: Pagination = data.data.pagination;

      if (append) {
        setJobs((prev) => [...prev, ...newJobs]);
      } else {
        setJobs(newJobs);
      }
      setPagination(newPagination);
    } catch {
      setError('Error de conexión. Intenta de nuevo.');
    } finally {
      if (isFirstPage) setLoading(false);
      else setLoadingMore(false);
    }
  }, [filter]);

  // Fetch on mount and when filter changes
  useEffect(() => {
    fetchJobs(1);
  }, [fetchJobs]);

  const handleApply = async (jobId: string) => {
    const token = getToken();
    if (!token) return;

    // Optimistic UI
    const prevAppliedJobs = new Set(appliedJobs);
    const prevApplyingJobs = new Set(applyingJobs);
    appliedJobs.add(jobId);
    applyingJobs.add(jobId);
    onApplied(jobId); // trigger re-render via parent state

    try {
      const res = await fetch(`/api/jobs/${jobId}/apply`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ coverLetter: '' }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        // Revert optimistic update
        appliedJobs.delete(jobId);
        onApplied(jobId);
      } else {
        // Update applicant count in the jobs list
        setJobs((prev) =>
          prev.map((j) =>
            j.id === jobId
              ? { ...j, currentApplicantCount: j.currentApplicantCount + 1 }
              : j
          )
        );
      }
    } catch {
      appliedJobs.delete(jobId);
      onApplied(jobId);
    } finally {
      applyingJobs.delete(jobId);
    }
  };

  // Loading state
  if (loading) {
    return (
      <div className="flex flex-col gap-2" aria-busy="true">
        {Array.from({ length: 3 }).map((_, i) => (
          <JobCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="flex flex-col items-center gap-3 py-12">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50">
          <AlertCircle className="h-6 w-6 text-red-500" />
        </div>
        <p className="text-sm text-slate-600">{error}</p>
        <button
          onClick={() => fetchJobs(1)}
          className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-white"
        >
          Reintentar
        </button>
      </div>
    );
  }

  // Empty state
  if (jobs.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-12" role="status">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-50">
          <Inbox className="h-6 w-6 text-amber-500" />
        </div>
        <p className="text-sm font-medium text-slate-600">No hay vacantes disponibles</p>
        <p className="text-xs text-slate-400">Pronto habrá nuevas oportunidades aquí</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {jobs.map((job, i) => (
        <JobCard
          key={job.id}
          job={job}
          index={i}
          isApplied={appliedJobs.has(job.id)}
          isApplying={applyingJobs.has(job.id)}
          canApply={canApply}
          onApply={handleApply}
        />
      ))}

      {/* Load More */}
      {pagination && pagination.page < pagination.totalPages && (
        <motion.button
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          onClick={() => fetchJobs(pagination.page + 1, true)}
          disabled={loadingMore}
          className="flex items-center justify-center gap-2 rounded-xl bg-amber-50 border border-amber-200 py-3 text-xs font-semibold text-amber-700 disabled:opacity-50 active:scale-[0.98] transition-transform"
        >
          {loadingMore ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Cargando...
            </>
          ) : (
            <>
              <ChevronDown className="h-4 w-4" />
              Cargar más ({pagination.total - jobs.length} restantes)
            </>
          )}
        </motion.button>
      )}

      {/* Pagination info */}
      {pagination && (
        <p className="text-center text-[10px] text-slate-400 pb-2">
          Mostrando {jobs.length} de {pagination.total} vacantes
        </p>
      )}
    </div>
  );
}

// ─── Mis Postulaciones Tab ────────────────────────────────────────────────────

function MyApplicationsTab() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchApplications = useCallback(async (page: number = 1, append: boolean = false) => {
    const isFirstPage = page === 1;
    if (isFirstPage) setLoading(true);
    else setLoadingMore(true);
    setError(null);

    try {
      const token = getToken();
      if (!token) {
        setError('Debes iniciar sesión para ver tus postulaciones.');
        setLoading(false);
        setLoadingMore(false);
        return;
      }

      const params = new URLSearchParams({ view: 'applications', page: String(page), limit: '20' });
      const res = await fetch(`/api/jobs/my?${params.toString()}`, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(data.error || 'Error al cargar postulaciones.');
        return;
      }

      const newApps: Application[] = data.data.applications || [];
      const newPagination: Pagination | undefined = data.data.applicationsPagination;

      if (append) {
        setApplications((prev) => [...prev, ...newApps]);
      } else {
        setApplications(newApps);
      }
      if (newPagination) setPagination(newPagination);
    } catch {
      setError('Error de conexión. Intenta de nuevo.');
    } finally {
      if (isFirstPage) setLoading(false);
      else setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    fetchApplications(1);
  }, [fetchApplications]);

  // Loading state
  if (loading) {
    return (
      <div className="flex flex-col gap-2" aria-busy="true">
        {Array.from({ length: 3 }).map((_, i) => (
          <ApplicationSkeleton key={i} />
        ))}
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="flex flex-col items-center gap-3 py-12">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50">
          <AlertCircle className="h-6 w-6 text-red-500" />
        </div>
        <p className="text-sm text-slate-600" role="alert">{error}</p>
        <button
          onClick={() => fetchApplications(1)}
          className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-white"
        >
          Reintentar
        </button>
      </div>
    );
  }

  // Empty state
  if (applications.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-12" role="status">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-50">
          <Send className="h-6 w-6 text-amber-500" />
        </div>
        <p className="text-sm font-medium text-slate-600">Aún no has postulado</p>
        <p className="text-xs text-slate-400">Explora las vacantes disponibles y postúlate</p>
      </div>
    );
  }

  const statusInfo = APPLICATION_STATUS;

  return (
    <div className="flex flex-col gap-2">
      {applications.map((app, i) => {
        const job = app.jobPosting;
        const companyName = job?.corporate?.corporateProfile?.companyName || job?.corporate?.name || 'Empresa';
        const status = statusInfo[app.status] || { label: app.status, color: 'text-slate-500' };

        return (
          <motion.div
            key={app.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className="flex items-center gap-3 rounded-xl bg-[#F8FAFC] p-3"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50">
              <Briefcase className="h-5 w-5 text-amber-500" />
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="text-xs font-semibold text-[#0F172A] truncate">{job?.title || 'Vacante'}</h4>
              <p className="text-[10px] text-[#64748B]">{companyName} · {formatRelativeTime(app.createdAt)}</p>
            </div>
            <span className={`shrink-0 text-[10px] font-medium ${status.color}`}>{status.label}</span>
          </motion.div>
        );
      })}

      {/* Load More */}
      {pagination && pagination.page < pagination.totalPages && (
        <motion.button
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          onClick={() => fetchApplications(pagination.page + 1, true)}
          disabled={loadingMore}
          className="flex items-center justify-center gap-2 rounded-xl bg-amber-50 border border-amber-200 py-3 text-xs font-semibold text-amber-700 disabled:opacity-50 active:scale-[0.98] transition-transform"
        >
          {loadingMore ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Cargando...
            </>
          ) : (
            <>
              <ChevronDown className="h-4 w-4" />
              Cargar más
            </>
          )}
        </motion.button>
      )}
    </div>
  );
}

// ─── MAIN AXIS 2 SCREEN ──────────────────────────────────────────────────────

export function AxisJobsScreen() {
  const [showPost, setShowPost] = useState(false);
  const [activeTab, setActiveTab] = useState<'vacantes' | 'mis'>('vacantes');
  const [typeFilter, setTypeFilter] = useState('');
  const [appliedJobs, setAppliedJobs] = useState<Set<string>>(new Set());
  const [applyingJobs, setApplyingJobs] = useState<Set<string>>(new Set());

  // Key to force remount VacantesTab when filter changes
  const [vacantesKey, setVacantesKey] = useState(0);

  const handleFilterChange = (value: string) => {
    setTypeFilter(value);
    setAppliedJobs(new Set());
    setApplyingJobs(new Set());
    setVacantesKey((k) => k + 1);
  };

  const handleApplied = useCallback((jobId: string) => {
    setAppliedJobs((prev) => new Set(prev));
    setApplyingJobs((prev) => new Set(prev));
  }, []);

  const handlePostSuccess = () => {
    // Refresh jobs list after posting
    setVacantesKey((k) => k + 1);
  };

  return (
    <div className="flex flex-col gap-4 px-4 pb-8 pt-4">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center gap-2 mb-1">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50">
            <Briefcase className="h-4 w-4 text-amber-500" />
          </div>
          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[9px] font-bold tracking-wider text-amber-500">
            EJE 2
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Busco Empleo<span className="text-amber-500">.</span>
        </h1>
        <p className="text-sm text-[#64748B] mt-1">
          Contratación express en tu zona
        </p>
      </motion.div>

      {/* Tab Switcher: Vacantes / Mis Postulaciones */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="flex rounded-xl bg-[#F8FAFC] p-1"
        role="tablist"
      >
        <button
          onClick={() => setActiveTab('vacantes')}
          role="tab"
          aria-selected={activeTab === 'vacantes'}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-semibold transition-all ${
            activeTab === 'vacantes' ? 'bg-amber-500 text-white' : 'text-slate-500'
          }`}
        >
          <Building2 className="h-3.5 w-3.5" />
          Vacantes
        </button>
        <button
          onClick={() => setActiveTab('mis')}
          role="tab"
          aria-selected={activeTab === 'mis'}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-semibold transition-all ${
            activeTab === 'mis' ? 'bg-amber-500 text-white' : 'text-slate-500'
          }`}
        >
          <Send className="h-3.5 w-3.5" />
          Mis Postulaciones
        </button>
      </motion.div>

      {activeTab === 'vacantes' ? (
        <>
          {/* Post Vacancy CTA */}
          <motion.button
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12 }}
            onClick={() => setShowPost(true)}
            className="flex items-center gap-3 rounded-xl bg-gradient-to-r from-amber-600 to-amber-500 px-4 py-3.5 active:scale-[0.98] transition-transform"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/30">
              <Plus className="h-5 w-5 text-white" />
            </div>
            <div className="text-left">
              <p className="text-sm font-bold text-white">Publicar Vacante</p>
              <p className="text-[11px] text-amber-100">Contrata personal en menos de 24 horas</p>
            </div>
          </motion.button>

          {/* Info Banner */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.15 }}
            className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2.5"
          >
            <div className="flex items-start gap-2">
              <Clock className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <p className="text-[11px] text-amber-700 leading-relaxed">
                <span className="font-semibold text-amber-600">Postulación con un clic.</span> Sin CV densos.
                Usa tu perfil digital + chat integrado para agendar entrevistas.
              </p>
            </div>
          </motion.div>

          {/* Type Filter Chips */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.18 }}
            className="flex gap-2 overflow-x-auto pb-1 scrollbar-none"
            role="tablist"
          >
            {JOB_TYPES.map((type) => (
              <button
                key={type.value}
                onClick={() => handleFilterChange(type.value)}
                role="tab"
                aria-selected={typeFilter === type.value}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                  typeFilter === type.value
                    ? 'bg-amber-500 text-white'
                    : 'bg-[#F8FAFC] text-slate-500 hover:bg-slate-200'
                }`}
              >
                {type.label}
              </button>
            ))}
          </motion.div>

          {/* Jobs List */}
          <VacantesTab
            key={vacantesKey}
            filter={typeFilter}
            onApplied={handleApplied}
            appliedJobs={appliedJobs}
            applyingJobs={applyingJobs}
          />
        </>
      ) : (
        <MyApplicationsTab />
      )}

      {/* Post Vacancy Sheet */}
      <PostVacancySheet
        open={showPost}
        onClose={() => setShowPost(false)}
        onSuccess={handlePostSuccess}
      />
    </div>
  );
}
