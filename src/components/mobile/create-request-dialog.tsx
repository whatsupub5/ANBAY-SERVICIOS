'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, MapPin, Zap, Droplets, HardHat, Paintbrush, Wrench, Sparkles, CookingPot, Truck, Monitor, ShieldCheck, TreePine, Loader2 } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAuthStore } from '@/store/marketplace';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Star } from 'lucide-react';
import { executeRecaptcha, type RecaptchaAction } from '@/lib/recaptcha';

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

const URGENCY_OPTIONS = [
  { id: 'LOW' as const, label: 'Baja', color: 'bg-slate-100 text-slate-500 border-slate-300' },
  { id: 'NORMAL' as const, label: 'Normal', color: 'bg-blue-50 text-blue-600 border-blue-200' },
  { id: 'HIGH' as const, label: 'Alta', color: 'bg-amber-50 text-amber-600 border-amber-200' },
  { id: 'URGENT' as const, label: 'Urgente', color: 'bg-red-50 text-red-600 border-red-200' },
];

interface NearbyFreelancer {
  profileId: string;
  userId: string;
  name?: string;
  avatarUrl?: string;
  rating: number;
  totalJobs: number;
  distance: number;
  headline?: string;
}

interface CreateRequestDialogProps {
  open: boolean;
  onClose: () => void;
  clientId: string | undefined;
  onCreated: () => void;
  userLatitude?: number | null;
  userLongitude?: number | null;
  userLocationName?: string;
}

export function CreateRequestDialog({ open, onClose, clientId, onCreated, userLatitude, userLongitude, userLocationName }: CreateRequestDialogProps) {
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{
    ticket: { id: string };
    geospatial: { nearbyFreelancers: NearbyFreelancer[] };
    message: string;
    aiClassification?: {
      category: string;
      categoryId: string;
      urgency: string;
      confidence: number;
      reasoning?: string;
    };
  } | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [urgency, setUrgency] = useState<'LOW' | 'NORMAL' | 'HIGH' | 'URGENT'>('NORMAL');
  const [budgetMin, setBudgetMin] = useState('');
  const [budgetMax, setBudgetMax] = useState('');
  const [locationName, setLocationName] = useState(userLocationName || 'Cúcuta, Colombia');

  const resetForm = () => {
    setStep(0);
    setTitle('');
    setDescription('');
    setCategory('');
    setUrgency('NORMAL');
    setBudgetMin('');
    setBudgetMax('');
    setLocationName(userLocationName || 'Cúcuta, Colombia');
    setSubmitting(false);
    setResult(null);
    setAiStatus('');
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const canProceed = () => {
    switch (step) {
      case 0: return title.trim().length >= 5 && description.trim().length >= 10 && category;
      case 1: return budgetMin && budgetMax;
      case 2: return true;
      default: return false;
    }
  };

  const [aiStatus, setAiStatus] = useState<string>('');

  const handleSubmit = async () => {
    if (!clientId) return;
    setSubmitting(true);
    setAiStatus('Verificando seguridad...');
    try {
      // Step 0: Execute reCAPTCHA
      const recaptchaToken = await executeRecaptcha('CREATE_REQUEST');

      // Step 1: Create the ticket via existing API
      setAiStatus('Creando solicitud...');
      const res = await fetch('/api/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId,
          title,
          description,
          category,
          urgency,
          budgetMin: parseFloat(budgetMin) || null,
          budgetMax: parseFloat(budgetMax) || null,
          latitude: userLatitude ?? 7.8939,
          longitude: userLongitude ?? -72.5076,
          locationName,
          maxBids: 5,
          recaptchaToken,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        console.error('[CreateRequest] Failed:', json.error);
        return;
      }

      const ticketData = json.data || json;

      // ─── Sync to Firebase Data Connect ───────────────────────────────
      // Fire-and-forget: insert service request into Data Connect
      try {
        await fetch('/api/dataconnect', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localStorage.getItem('anbay_access_token') || ''}`,
          },
          body: JSON.stringify({
            operation: 'insertServiceRequest',
            isMutation: true,
            variables: {
              clientId,
              clientName: useAuthStore.getState().user?.name || 'Cliente',
              title,
              description,
              category,
              urgency,
              locationLat: userLatitude ?? 7.8939,
              locationLng: userLongitude ?? -72.5076,
              locationGeohash: 'default',
              locationName,
              locationNeighborHashes: [],
              budgetMin: parseFloat(budgetMin) || null,
              budgetMax: parseFloat(budgetMax) || null,
              maxBids: 5,
              mediaUrls: [],
            },
          }),
        });
      } catch (dcErr) {
        console.warn('[CreateRequest] Data Connect sync failed (non-critical):', dcErr);
      }

      // Step 2: AI Classification (FASE 3 — Gemini)
      setAiStatus('Clasificando con IA...');
      try {
        const aiRes = await fetch('/api/ai/classify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title,
            description,
            category,
            latitude: userLatitude ?? 7.8939,
            longitude: userLongitude ?? -72.5076,
          }),
        });
        const aiJson = await aiRes.json();

        if (aiJson.success && aiJson.data) {
          // Merge AI results with ticket data
          const classification = aiJson.data.classification;
          const geospatial = aiJson.data.geospatial;

          setResult({
            ticket: ticketData.ticket,
            geospatial: geospatial || ticketData.geospatial,
            message: aiJson.data.message || ticketData.message,
            aiClassification: classification,
          });
        } else {
          // AI failed — use ticket data as fallback
          setResult(ticketData);
        }
      } catch (aiErr) {
        console.warn('[CreateRequest] AI classification failed, using fallback:', aiErr);
        setResult(ticketData);
      }

      setAiStatus('');
      setStep(3);
      onCreated();
    } catch (err) {
      console.error(err);
      setAiStatus('');
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center"
      >
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/20 backdrop-blur-sm"
          onClick={handleClose}
        />

        {/* Sheet */}
        <motion.div
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', damping: 30, stiffness: 300 }}
          className="relative z-10 mx-auto w-full max-w-md max-h-[92vh] overflow-hidden rounded-t-2xl sm:rounded-2xl bg-white flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-request-title"
        >
          {/* Handle */}
          <div className="flex justify-center pt-3 pb-1">
            <div className="h-1 w-10 rounded-full bg-slate-300" aria-hidden="true" />
          </div>

          {/* Header */}
          <div className="flex items-center gap-3 px-4 py-3">
            {step > 0 && step < 3 && (
              <button onClick={() => setStep(step - 1)} className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 active:scale-95 transition-transform" aria-label="Paso anterior">
                <ArrowLeft className="h-4 w-4 text-slate-600" />
              </button>
            )}
            <div className="flex-1">
              <h2 id="create-request-title" className="text-lg font-bold text-[#0F172A]">
                {step === 3 ? '¡Solicitud creada!' : `Paso ${step + 1} de 3`}
              </h2>
              {step < 3 && (
                <div className="mt-1 flex gap-1" role="progressbar" aria-valuenow={step + 1} aria-valuemin={1} aria-valuemax={3} aria-label={`Paso ${step + 1} de 3`}>
                  {[0, 1, 2].map((s) => (
                    <div
                      key={s}
                      className={`h-0.5 flex-1 rounded-full transition-colors ${
                        s <= step ? 'bg-[#3B82F6]' : 'bg-slate-200'
                      }`}
                      aria-hidden="true"
                    />
                  ))}
                </div>
              )}
            </div>
            {step < 3 && (
              <button onClick={handleClose} className="text-xs text-[#64748B] hover:text-[#0F172A]">
                Cancelar
              </button>
            )}
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto px-4 pb-6">
            <AnimatePresence mode="wait">
              {/* STEP 1: Title + Description + Category */}
              {step === 0 && (
                <motion.div
                  key="step-0"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="flex flex-col gap-4 mt-2"
                >
                  <div>
                    <label className="text-xs font-medium text-[#64748B] mb-1.5 block">Título del servicio</label>
                    <Input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Ej: Reparación de nevera"
                      className="bg-[#F8FAFC] border-slate-200 text-[#0F172A] placeholder:text-slate-400"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[#64748B] mb-1.5 block">Describe lo que necesitas</label>
                    <Textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Describe el problema, ubicación específica, detalles técnicos..."
                      rows={4}
                      className="bg-[#F8FAFC] border-slate-200 text-[#0F172A] placeholder:text-slate-400 resize-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[#64748B] mb-1.5 block">Categoría</label>
                    <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-labelledby="category-label">
                      {CATEGORIES.map((cat) => {
                        const Icon = cat.icon;
                        const active = category === cat.id;
                        return (
                          <button
                            key={cat.id}
                            onClick={() => setCategory(cat.id)}
                            role="radio"
                            aria-checked={active}
                            aria-label={cat.label}
                            className={`flex flex-col items-center gap-1.5 rounded-xl p-2.5 transition-all ${
                              active
                                ? 'bg-blue-50 ring-1 ring-[#3B82F6]/30'
                                : 'bg-[#F8FAFC] hover:bg-slate-100'
                            }`}
                          >
                            <Icon className={`h-4 w-4 ${active ? 'text-[#3B82F6]' : cat.color}`} />
                            <span className={`text-[10px] font-medium ${active ? 'text-[#3B82F6]' : 'text-[#64748B]'}`}>
                              {cat.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              )}

              {/* STEP 2: Budget + Urgency */}
              {step === 1 && (
                <motion.div
                  key="step-1"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="flex flex-col gap-4 mt-2"
                >
                  <div>
                    <label className="text-xs font-medium text-[#64748B] mb-1.5 block">Presupuesto (COP)</label>
                    <div className="flex items-center gap-3">
                      <Input
                        type="number"
                        value={budgetMin}
                        onChange={(e) => setBudgetMin(e.target.value)}
                        placeholder="Mínimo"
                        className="bg-[#F8FAFC] border-slate-200 text-[#0F172A] placeholder:text-slate-400"
                      />
                      <span className="text-[#64748B]">—</span>
                      <Input
                        type="number"
                        value={budgetMax}
                        onChange={(e) => setBudgetMax(e.target.value)}
                        placeholder="Máximo"
                        className="bg-[#F8FAFC] border-slate-200 text-[#0F172A] placeholder:text-slate-400"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[#64748B] mb-2 block" id="urgency-label">Nivel de urgencia</label>
                    <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-labelledby="urgency-label">
                      {URGENCY_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          onClick={() => setUrgency(opt.id)}
                          role="radio"
                          aria-checked={urgency === opt.id}
                          aria-label={opt.label}
                          className={`rounded-xl border p-3 text-center transition-all ${
                            urgency === opt.id
                              ? opt.color
                              : 'border-slate-200 bg-[#F8FAFC] text-[#64748B]'
                          }`}
                        >
                          <span className="text-sm font-semibold">{opt.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}

              {/* STEP 3: Location (auto) */}
              {step === 2 && (
                <motion.div
                  key="step-2"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="flex flex-col gap-4 mt-2"
                >
                  <div className="rounded-xl bg-[#F8FAFC] p-4">
                    <div className="flex items-center gap-2 text-[#3B82F6] mb-2">
                      <MapPin className="h-4 w-4" />
                      <span className="text-xs font-semibold">Ubicación detectada</span>
                    </div>
                    <p className="text-sm text-[#0F172A] font-medium">{userLocationName || 'Cúcuta, Norte de Santander'}</p>
                    <p className="text-xs text-[#64748B] mt-1">Lat: {userLatitude?.toFixed(4) ?? '7.8939'} · Lon: {userLongitude?.toFixed(4) ?? '-72.5076'}</p>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[#64748B] mb-1.5 block">Dirección específica (opcional)</label>
                    <Input
                      value={locationName}
                      onChange={(e) => setLocationName(e.target.value)}
                      placeholder="Barrio, calle, referencia..."
                      className="bg-[#F8FAFC] border-slate-200 text-[#0F172A] placeholder:text-slate-400"
                    />
                  </div>

                  {/* Summary */}
                  <div className="rounded-xl bg-[#F8FAFC] p-4 space-y-2">
                    <h3 className="text-xs font-semibold text-[#64748B]">Resumen</h3>
                    <div className="space-y-1.5 text-sm">
                      <div className="flex justify-between">
                        <span className="text-[#64748B]">Título</span>
                        <span className="text-[#0F172A] font-medium truncate ml-4">{title}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#64748B]">Categoría</span>
                        <span className="text-[#3B82F6] capitalize">{category}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#64748B]">Presupuesto</span>
                        <span className="text-[#0F172A] font-medium">
                          {budgetMin && budgetMax
                            ? `$${Number(budgetMin).toLocaleString()} — $${Number(budgetMax).toLocaleString()}`
                            : 'Por definir'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#64748B]">Urgencia</span>
                        <span className="text-[#0F172A] capitalize">{urgency === 'LOW' ? 'Baja' : urgency === 'HIGH' ? 'Alta' : urgency === 'URGENT' ? 'Urgente' : 'Normal'}</span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* STEP 4: Success */}
              {step === 3 && result && (
                <motion.div
                  key="step-3"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex flex-col gap-4 mt-2"
                  role="status"
                  aria-live="polite"
                >
                  <div className="flex flex-col items-center gap-2 py-4">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-50">
                      <Check className="h-8 w-8 text-[#3B82F6]" />
                    </div>
                    <h3 className="text-lg font-bold text-[#3B82F6]">¡Publicado!</h3>
                    <p className="text-sm text-[#64748B] text-center px-4">
                      {result.message || 'Tu solicitud está activa'}
                    </p>
                  </div>

                  {/* AI Classification Badge */}
                  {result.aiClassification && result.aiClassification.category && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.2 }}
                      className="rounded-xl bg-[#F8FAFC] p-3 border border-blue-100"
                    >
                      <div className="flex items-center gap-2 text-xs">
                        <Sparkles className="h-3.5 w-3.5 text-[#3B82F6]" />
                        <span className="font-semibold text-[#3B82F6]">Clasificado por IA</span>
                        <span className="ml-auto text-[#64748B]">
                          {Math.round(result.aiClassification.confidence * 100)}% confianza
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#0F172A] capitalize">
                          {result.aiClassification.category}
                        </span>
                        {result.aiClassification.urgency !== 'NORMAL' && (
                          <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                            result.aiClassification.urgency === 'URGENT'
                              ? 'bg-red-50 text-red-600'
                              : result.aiClassification.urgency === 'HIGH'
                                ? 'bg-amber-50 text-amber-600'
                                : 'bg-slate-100 text-slate-500'
                          }`}>
                            {result.aiClassification.urgency === 'LOW' ? 'Baja' :
                             result.aiClassification.urgency === 'HIGH' ? 'Alta' :
                             result.aiClassification.urgency === 'URGENT' ? 'Urgente' : 'Normal'}
                          </span>
                        )}
                      </div>
                      {result.aiClassification.reasoning && (
                        <p className="text-[11px] text-[#64748B] mt-1">
                          {result.aiClassification.reasoning}
                        </p>
                      )}
                    </motion.div>
                  )}

                  {/* Nearby freelancers found */}
                  {result.geospatial?.nearbyFreelancers && result.geospatial.nearbyFreelancers.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold text-[#64748B] mb-2">
                        Técnicos verificados cerca de ti ({result.geospatial.nearbyFreelancers.length})
                      </h4>
                      <div className="flex flex-col gap-2">
                        {result.geospatial.nearbyFreelancers.map((fl, i) => (
                          <motion.div
                            key={fl.profileId}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.1 }}
                            className="flex items-center gap-3 rounded-xl bg-[#F8FAFC] p-3"
                          >
                            <Avatar className="h-10 w-10 border border-[#3B82F6]/20">
                              <AvatarImage src={fl.avatarUrl || ''} alt={fl.name} />
                              <AvatarFallback className="bg-blue-50 text-[#3B82F6] text-xs">
                                {fl.name?.charAt(0) || '?'}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-sm font-semibold text-[#0F172A] truncate">{fl.name}</span>
                                <Check className="h-3 w-3 text-[#3B82F6] shrink-0" />
                              </div>
                              <div className="flex items-center gap-2 text-xs text-[#64748B]">
                                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                                {fl.rating}
                                <span>·</span>
                                {fl.totalJobs} trabajos
                                <span>·</span>
                                {fl.distance} km
                              </div>
                            </div>
                          </motion.div>
                        ))}
                      </div>
                    </div>
                  )}

                  <button
                    onClick={handleClose}
                    className="mt-2 w-full rounded-xl bg-[#3B82F6] py-3 text-sm font-semibold text-white active:scale-[0.98] transition-transform"
                  >
                    Entendido
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Footer button */}
          {step < 3 && (
            <div className="border-t border-slate-200 px-4 py-3">
              {step < 2 ? (
                <button
                  onClick={() => canProceed() && setStep(step + 1)}
                  disabled={!canProceed()}
                  className="w-full rounded-xl bg-[#3B82F6] py-3 text-sm font-semibold text-white disabled:opacity-30 active:scale-[0.98] transition-transform flex items-center justify-center gap-2"
                >
                  Continuar
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  onClick={handleSubmit}
                  disabled={submitting}
                  className="w-full rounded-xl bg-[#3B82F6] py-3 text-sm font-semibold text-white disabled:opacity-50 active:scale-[0.98] transition-transform flex items-center justify-center gap-2"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {aiStatus || 'Publicando...'}
                    </>
                  ) : (
                    <>
                      <Check className="h-4 w-4" />
                      Publicar solicitud
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
