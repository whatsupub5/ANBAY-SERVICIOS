'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Star, CheckCircle, MapPin, Wallet, History, ShieldCheck, Settings, CreditCard, ChevronRight, Award, LogOut, Moon, Bell, Loader2, AlertCircle, RefreshCw, Upload, Camera, Fingerprint, Search, ExternalLink, Lock, CircleDollarSign, QrCode } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuthStore, useWalletStore } from '@/store/marketplace';
import type { Wallet as WalletType } from '@/types/marketplace';
import { toast } from 'sonner';
import { executeRecaptcha } from '@/lib/recaptcha';
import { useSearchParams } from 'next/navigation';

interface ProfileScreenProps {
  onSwitchRole: (role: 'CLIENT' | 'FREELANCE') => void;
  currentRole: 'CLIENT' | 'FREELANCE';
  onLogout?: () => void;
}

type ProfileTab = 'wallet' | 'history' | 'kyc' | 'settings';

type KycStatus = 'NOT_STARTED' | 'PENDING' | 'IN_REVIEW' | 'APPROVED' | 'REJECTED';

interface KycStep {
  documentUpload: boolean;
  livenessDetection: boolean;
  biometricMatch: boolean;
  review: boolean;
}

interface KycData {
  status: KycStatus;
  steps: KycStep;
  biometricMatchPercentage?: number;
  rejectionReason?: string;
}

interface Notification {
  id: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

const TABS: { id: ProfileTab; label: string; icon: typeof Wallet }[] = [
  { id: 'wallet', label: 'Billetera', icon: Wallet },
  { id: 'history', label: 'Historial', icon: History },
  { id: 'kyc', label: 'KYC', icon: ShieldCheck },
  { id: 'settings', label: 'Config', icon: Settings },
];

const CREDIT_PACKAGES = [
  { credits: 5, price: 15000, popular: false },
  { credits: 10, price: 25000, popular: true },
  { credits: 25, price: 55000, popular: false },
  { credits: 50, price: 99000, popular: false },
];

const KYC_STEP_LABELS: { key: keyof KycStep; label: string; icon: typeof Upload }[] = [
  { key: 'documentUpload', label: 'Documento de identidad', icon: Upload },
  { key: 'livenessDetection', label: 'Selfie / Liveness', icon: Camera },
  { key: 'biometricMatch', label: 'Comprobación biométrica', icon: Fingerprint },
  { key: 'review', label: 'Revisión final', icon: Search },
];

function formatCOP(amount: number) {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(amount);
}

export function ProfileScreen({ onSwitchRole, currentRole, onLogout }: ProfileScreenProps) {
  const { user } = useAuthStore();
  const { balance, updateBalance } = useWalletStore();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<ProfileTab>('wallet');
  const [walletData, setWalletData] = useState<WalletType | null>(null);

  // KYC state
  const [kycLoading, setKycLoading] = useState(false);
  const [kycData, setKycData] = useState<KycData | null>(null);
  const [kycStatus, setKycStatus] = useState<KycStatus | null>(null);
  const [kycUploading, setKycUploading] = useState(false);
  const [ocrProcessing, setOcrProcessing] = useState(false);
  const [ocrResult, setOcrResult] = useState<{ type?: string; number?: string; confidence?: number; message?: string } | null>(null);

  // Credit purchase state
  const [purchasing, setPurchasing] = useState<number | null>(null);

  // Notifications state
  const [notifications, setNotifications] = useState<Notification[]>([]);

  // ─── Handle Stripe redirect results ─────────────────────────
  useEffect(() => {
    const paymentStatus = searchParams.get('payment');
    if (paymentStatus === 'success') {
      toast.success('¡Compra exitosa!', {
        description: 'Tus créditos han sido cargados a tu billetera.',
      });
      fetchWallet();
      // Clean URL
      window.history.replaceState({}, '', '/');
    } else if (paymentStatus === 'cancelled') {
      toast.info('Compra cancelada', {
        description: 'No se realizó ningún cargo. Intenta de nuevo cuando estés listo.',
      });
      window.history.replaceState({}, '', '/');
    } else if (paymentStatus === 'escrow_success') {
      toast.success('¡Pago en custodia!', {
        description: 'Los fondos han sido retenidos. El técnico debe escanear el código QR al completar.',
      });
      window.history.replaceState({}, '', '/');
    } else if (paymentStatus === 'escrow_cancelled') {
      toast.info('Pago de custodia cancelado', {
        description: 'La cotización sigue aceptada. Puedes pagar más tarde.',
      });
      window.history.replaceState({}, '', '/');
    }
  }, [searchParams]);

  // ─── Fetch wallet ─────────────────────────────────────────────
  const fetchWallet = useCallback(() => {
    if (!user?.id) return;
    fetch(`/api/wallet?userId=${user.id}`)
      .then((res) => res.json())
      .then((json) => {
        if (json.success) {
          setWalletData((prev) => {
            const prevBalance = prev?.balance || 0;
            const newBalance = json.data.balance || 0;
            updateBalance(newBalance - prevBalance);
            return json.data;
          });
        }
      })
      .catch(console.error);
  }, [user?.id, updateBalance]);

  useEffect(() => {
    fetchWallet();
  }, [user?.id]);

  // ─── Fetch KYC ────────────────────────────────────────────────
  const fetchKyc = useCallback(() => {
    if (!user?.id) return;
    setKycLoading(true);
    fetch(`/api/kyc?userId=${user.id}`)
      .then((res) => res.json())
      .then((json) => {
        if (json.success && json.data) {
          setKycData(json.data);
          setKycStatus(json.data.status);
        }
      })
      .catch(console.error)
      .finally(() => setKycLoading(false));
  }, [user?.id]);

  useEffect(() => {
    fetchKyc();
  }, [fetchKyc]);

  // ─── KYC Document Upload + OCR Pipeline ───────────────────────
  const handleKycUpload = useCallback(async (file: File, purpose: 'document-front' | 'document-back' | 'liveness') => {
    if (!user?.id || kycUploading) return;

    setKycUploading(true);
    setOcrResult(null);

    try {
      // Step 1: Convert file to base64
      const reader = new FileReader();
      const base64Promise = new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const base64 = await base64Promise;

      // Step 2: Upload to get Firebase Storage URL
      const recaptchaToken = await executeRecaptcha('KYC_UPLOAD');
      const uploadRes = await fetch('/api/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          file: base64,
          purpose,
          fileName: file.name,
          recaptchaToken,
        }),
      });
      const uploadJson = await uploadRes.json();

      if (!uploadJson.success) {
        toast.error('Error al subir documento', { description: uploadJson.error });
        return;
      }

      const { storageUri, downloadUrl } = uploadJson.data;
      console.log(`[KYC] Uploaded to: ${storageUri}`);

      // Step 3: If front document, trigger OCR pipeline
      if (purpose === 'document-front') {
        setOcrProcessing(true);
        try {
          const ocrRes = await fetch('/api/ai/ocr', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId: user.id,
              imageBase64: base64,
              imageUri: storageUri,
            }),
          });
          const ocrJson = await ocrRes.json();

          if (ocrJson.success) {
            const result = ocrJson.data;
            setOcrResult({
              type: result.ocrResult?.fields?.documentType,
              number: result.ocrResult?.fields?.documentNumber,
              confidence: result.ocrResult?.confidence,
              message: result.message,
            });

            if (result.autoApproved) {
              toast.success('Verificación aprobada por IA', {
                description: `Documento ${result.ocrResult?.fields?.documentType} detectado con ${Math.round((result.ocrResult?.confidence || 0) * 100)}% de confianza.`,
              });
            } else {
              toast.info('Documento procesado', {
                description: 'Tu documento fue detectado. Se requiere verificación manual adicional.',
              });
            }
          } else {
            toast.warning('OCR no disponible', {
              description: ocrJson.error || 'El documento se guardó pero no se pudo procesar con IA.',
            });
          }
        } catch (ocrError) {
          console.warn('[KYC] OCR failed (non-blocking):', ocrError);
        } finally {
          setOcrProcessing(false);
        }
      } else {
        // Liveness or back document — just save to KYC
        const kycStep = purpose === 'liveness' ? 'liveness' : 'document';
        await fetch('/api/kyc', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: user.id,
            step: kycStep,
            [purpose === 'liveness' ? 'livenessPhotoUrl' : 'documentBackUrl']: downloadUrl,
          }),
        });
        toast.success('Archivo guardado');
      }

      // Refresh KYC status
      fetchKyc();
    } catch (error) {
      console.error('[KYC] Upload error:', error);
      toast.error('Error de conexión', { description: 'No se pudo subir el documento.' });
    } finally {
      setKycUploading(false);
    }
  }, [user?.id, kycUploading, fetchKyc]);

  // ─── Fetch notifications ──────────────────────────────────────
  useEffect(() => {
    if (!user?.id) return;
    fetch(`/api/notifications?userId=${user.id}&limit=3`)
      .then((res) => res.json())
      .then((json) => {
        if (json.success && json.data) {
          setNotifications(json.data.notifications ?? json.data ?? []);
        }
      })
      .catch(console.error);
  }, [user?.id]);

  // ─── Purchase credits via Stripe ──────────────────────────────
  const handlePurchaseCredits = async (pkg: typeof CREDIT_PACKAGES[number]) => {
    if (!user?.id || purchasing !== null) return;
    setPurchasing(pkg.credits);
    try {
      // Get reCAPTCHA token
      const recaptchaToken = await executeRecaptcha('BUY_CREDITS' as any);

      const res = await fetch('/api/payments/buy-credits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          credits: pkg.credits,
          amount: pkg.price,
          recaptchaToken,
        }),
      });
      const json = await res.json();

      if (json.success && json.data?.checkoutUrl) {
        toast.info('Redirigiendo a la pasarela de pagos…', {
          description: 'Serás redirigido a Stripe para completar el pago de forma segura.',
          duration: 4000,
        });
        // Redirect to Stripe Checkout
        window.location.href = json.data.checkoutUrl;
      } else {
        toast.error('Error al iniciar la compra', {
          description: json.error || 'No se pudo crear la sesión de pago. Intenta de nuevo.',
        });
      }
    } catch {
      toast.error('Error de conexión', { description: 'No se pudo conectar con la pasarela de pagos.' });
    } finally {
      setPurchasing(null);
    }
  };

  // ─── KYC helpers ─────────────────────────────────────────────
  const kycCompletedSteps = kycData?.steps
    ? Object.values(kycData.steps).filter(Boolean).length
    : 0;
  const kycProgress = kycData ? (kycCompletedSteps / KYC_STEP_LABELS.length) * 100 : 0;
  const unreadNotifications = notifications.filter((n) => !n.read).length;

  return (
    <div className="flex flex-col gap-4 px-4 pb-6 pt-4">
      {/* Profile Header */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center gap-3 py-4"
      >
        <div className="relative">
          <Avatar className="h-20 w-20 border-2 border-[#3B82F6]/20">
            <AvatarImage src={user?.avatarUrl || ''} alt={user?.name} />
            <AvatarFallback className="bg-blue-50 text-[#3B82F6] text-xl">
              {user?.name?.charAt(0) || '?'}
            </AvatarFallback>
          </Avatar>
          {unreadNotifications > 0 && (
            <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white" role="status" aria-label={`${unreadNotifications} notificaciones sin leer`}>
              {unreadNotifications > 9 ? '9+' : unreadNotifications}
            </span>
          )}
        </div>
        <div className="flex flex-col items-center gap-1">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-[#0F172A]">{user?.name || 'Usuario Demo'}</h1>
            {unreadNotifications > 0 && (
              <Bell className="h-4 w-4 text-red-500" />
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
              currentRole === 'CLIENT'
                ? 'bg-blue-50 text-[#3B82F6]'
                : 'bg-violet-50 text-violet-500'
            }`}>
              {currentRole === 'CLIENT' ? 'CLIENTE' : 'FREELANCER'}
            </span>
            {user?.isVerified && (
              <span className="flex items-center gap-1 text-[10px] text-[#3B82F6]">
                <CheckCircle className="h-3 w-3" />
                Verificado
              </span>
            )}
          </div>
        </div>

        {/* Stats */}
        <div className="flex items-center gap-4 mt-1">
          <div className="flex flex-col items-center">
            <span className="text-lg font-bold text-[#0F172A]">{(walletData as any)?.totalTransactions || 0}</span>
            <span className="text-[10px] text-[#64748B]">Servicios</span>
          </div>
          <div className="h-6 w-px bg-slate-200" aria-hidden="true" />
          <div className="flex flex-col items-center">
            <div className="flex items-center gap-0.5">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              <span className="text-lg font-bold text-[#0F172A]">{(user as any)?.rating?.toFixed(1) || '—'}</span>
            </div>
            <span className="text-[10px] text-[#64748B]">Valoración</span>
          </div>
          <div className="h-6 w-px bg-slate-200" aria-hidden="true" />
          <div className="flex flex-col items-center">
            <span className="text-lg font-bold text-[#0F172A]">{walletData?.balance ?? balance}</span>
            <span className="text-[10px] text-[#64748B]">Créditos</span>
          </div>
        </div>

        {/* Role Switcher */}
        <button
          onClick={() => onSwitchRole(currentRole === 'CLIENT' ? 'FREELANCE' : 'CLIENT')}
          className="mt-1 rounded-full bg-slate-100 px-4 py-1.5 text-xs text-slate-500 hover:bg-slate-200 transition-colors"
        >
          Cambiar a {currentRole === 'CLIENT' ? 'Freelancer' : 'Cliente'}
        </button>
      </motion.div>

      {/* Section Tabs */}
      <div className="flex gap-1 rounded-xl bg-[#F8FAFC] p-1" role="tablist">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-label={tab.label}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
                activeTab === tab.id
                  ? 'bg-[#3B82F6] text-white'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <motion.div
        key={activeTab}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-3"
      >
        {/* Wallet Tab */}
        {activeTab === 'wallet' && (
          <>
            {/* Wallet Balance Card */}
            <div className="rounded-xl bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] p-4">
              <p className="text-xs text-blue-200">Saldo de créditos</p>
              <p className="text-3xl font-bold text-white mt-1">{walletData?.balance ?? balance}</p>
              <p className="text-xs text-blue-200/60 mt-1">
                Ganados: {walletData?.totalEarned || 0} · Gastados: {walletData?.totalSpent || 0}
              </p>
            </div>

            {/* Stripe Secure Badge */}
            <div className="flex items-center justify-center gap-2 rounded-lg bg-[#F8FAFC] py-2">
              <Lock className="h-3.5 w-3.5 text-slate-400" />
              <span className="text-[10px] text-[#64748B]">Pagos seguros con Stripe · Modo prueba</span>
            </div>

            <h3 className="text-sm font-semibold text-[#64748B]">Comprar créditos</h3>

            {/* Credit Packages */}
            <div className="grid grid-cols-2 gap-2">
              {CREDIT_PACKAGES.map((pkg) => (
                <button
                  key={pkg.credits}
                  onClick={() => handlePurchaseCredits(pkg)}
                  disabled={purchasing !== null}
                  className={`relative rounded-xl p-3 text-center transition-all active:scale-95 disabled:opacity-60 disabled:active:scale-100 ${
                    pkg.popular
                      ? 'bg-blue-50 ring-1 ring-[#3B82F6]/30'
                      : 'bg-[#F8FAFC] hover:bg-white'
                  } ${purchasing === pkg.credits ? 'ring-2 ring-[#3B82F6]' : ''}`}
                >
                  {pkg.popular && (
                    <span className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full bg-[#3B82F6] px-2 py-0.5 text-[9px] font-bold text-white">
                      POPULAR
                    </span>
                  )}
                  {purchasing === pkg.credits ? (
                    <div className="flex flex-col items-center justify-center gap-1">
                      <Loader2 className="h-6 w-6 animate-spin text-[#3B82F6]" />
                      <p className="text-[10px] text-[#3B82F6]">Redirigiendo…</p>
                    </div>
                  ) : (
                    <>
                      <p className="text-xl font-bold text-[#0F172A]">{pkg.credits}</p>
                      <p className="text-[10px] text-[#64748B]">créditos</p>
                      <p className="text-xs font-semibold text-[#3B82F6] mt-1">{formatCOP(pkg.price)}</p>
                      <div className="flex items-center justify-center gap-1 mt-1">
                        <ExternalLink className="h-2.5 w-2.5 text-slate-400" />
                        <span className="text-[9px] text-slate-400">Pagar con Stripe</span>
                      </div>
                    </>
                  )}
                </button>
              ))}
            </div>

            {/* Escrow Info Card */}
            <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3 mt-2">
              <div className="flex items-center gap-2 mb-1.5">
                <CircleDollarSign className="h-4 w-4 text-[#3B82F6]" />
                <h4 className="text-xs font-semibold text-[#0F172A]">Sistema de Custodia (Escrow)</h4>
              </div>
              <p className="text-[10px] text-[#64748B] leading-relaxed">
                En el Eje 3 (Licitación), cuando aceptas un presupuesto, tu pago se retiene de forma segura.
                Los fondos se liberan al profesional solo cuando escaneas el código QR al completar el servicio.
              </p>
              <div className="flex items-center gap-1.5 mt-2">
                <QrCode className="h-3 w-3 text-[#3B82F6]" />
                <span className="text-[9px] font-medium text-[#3B82F6]">Pago protegido con Stripe Escrow</span>
              </div>
            </div>
          </>
        )}

        {/* History Tab */}
        {activeTab === 'history' && (
          <div className="flex flex-col gap-2">
            {walletData?.transactions?.length ? walletData.transactions.slice(0, 5).map((tx, i) => (
              <div key={tx.id} className="flex items-center gap-3 rounded-xl bg-[#F8FAFC] p-3">
                <div className={`flex h-8 w-8 items-center justify-center rounded-full ${
                  tx.amount > 0 ? 'bg-blue-50' : 'bg-red-50'
                }`}>
                  <CreditCard className={`h-4 w-4 ${tx.amount > 0 ? 'text-[#3B82F6]' : 'text-red-500'}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-[#0F172A] truncate">{tx.description}</p>
                  <p className="text-[10px] text-[#64748B]">
                    {new Date(tx.createdAt).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })}
                  </p>
                </div>
                <span className={`text-sm font-semibold ${tx.amount > 0 ? 'text-[#3B82F6]' : 'text-red-500'}`}>
                  {tx.amount > 0 ? '+' : ''}{tx.amount}
                </span>
              </div>
            )) : (
              <div className="flex flex-col items-center py-8">
                <History className="h-8 w-8 text-slate-400" />
                <p className="text-sm text-[#64748B] mt-2">Sin transacciones</p>
              </div>
            )}
          </div>
        )}

        {/* KYC Tab */}
        {activeTab === 'kyc' && (
          <div className="flex flex-col gap-4">
            <div className="rounded-xl bg-[#F8FAFC] p-4">
              <div className="flex items-center gap-2 mb-3">
                <ShieldCheck className="h-5 w-5 text-[#3B82F6]" />
                <h3 className="text-sm font-semibold text-[#0F172A]">Verificación KYC</h3>
                {/* Status badge */}
                {kycStatus && (
                  <span className={`ml-auto rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${
                    kycStatus === 'APPROVED'
                      ? 'bg-blue-50 text-[#3B82F6]'
                      : kycStatus === 'REJECTED'
                        ? 'bg-red-50 text-red-600'
                        : kycStatus === 'IN_REVIEW'
                          ? 'bg-amber-50 text-amber-600'
                          : kycStatus === 'PENDING'
                            ? 'bg-blue-50 text-blue-500'
                            : 'bg-slate-100 text-slate-500'
                  }`}>
                    {kycStatus === 'NOT_STARTED' ? 'No iniciada' : kycStatus === 'PENDING' ? 'Pendiente' : kycStatus === 'IN_REVIEW' ? 'En revisión' : kycStatus === 'APPROVED' ? 'Aprobada' : 'Rechazada'}
                  </span>
                )}
              </div>

              {kycLoading ? (
                <div className="flex flex-col gap-3 py-2" aria-busy="true">
                  <Skeleton className="h-2 w-full rounded-full" />
                  <Skeleton className="h-4 w-3/4 rounded" />
                  <Skeleton className="h-4 w-2/3 rounded" />
                  <Skeleton className="h-4 w-4/5 rounded" />
                  <Skeleton className="h-4 w-1/2 rounded" />
                </div>
              ) : kycData ? (
                <>
                  {/* Progress bar */}
                  {kycStatus !== 'NOT_STARTED' && (
                    <Progress value={kycProgress} className="h-2 mb-3" role="progressbar" aria-valuenow={kycProgress} aria-valuemin={0} aria-valuemax={100} aria-label="Progreso de verificación KYC" />
                  )}

                  {/* Steps list */}
                  <div className="space-y-2">
                    {KYC_STEP_LABELS.map(({ key, label, icon: StepIcon }) => {
                      const done = kycData.steps[key];
                      return (
                        <div key={key} className="flex items-center gap-2">
                          {done ? (
                            <CheckCircle className="h-4 w-4 text-[#3B82F6] shrink-0" />
                          ) : (
                            <div className="flex h-4 w-4 items-center justify-center shrink-0 rounded-full border border-slate-300">
                              <StepIcon className="h-2.5 w-2.5 text-slate-400" />
                            </div>
                          )}
                          <span className={`text-xs ${done ? 'text-[#0F172A]' : 'text-[#64748B]'}`}>{label}</span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Status-specific bottom message */}
                  <div className="mt-3">
                    {kycStatus === 'NOT_STARTED' && (
                      <div className="flex flex-col gap-2">
                        <button
                          onClick={() => {
                            const input = document.createElement('input');
                            input.type = 'file';
                            input.accept = 'image/jpeg,image/png,image/webp';
                            input.onchange = (e) => {
                              const file = (e.target as HTMLInputElement).files?.[0];
                              if (file) handleKycUpload(file, 'document-front');
                            };
                            input.click();
                          }}
                          disabled={kycUploading || ocrProcessing}
                          className="w-full rounded-lg bg-[#3B82F6] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#2563EB] active:scale-[0.98] transition-all disabled:opacity-60"
                        >
                          {kycUploading ? 'Subiendo documento…' : ocrProcessing ? 'Procesando con IA…' : '📷 Subir Documento de Identidad'}
                        </button>
                        <p className="text-[10px] text-slate-400 text-center">
                          Cédula de ciudadanía (COL) o cédula de identidad (VEN)
                        </p>
                      </div>
                    )}

                    {(kycStatus === 'PENDING' || kycStatus === 'IN_REVIEW') && (
                      <div className="flex flex-col gap-2">
                        {/* OCR Result display */}
                        {ocrResult && (
                          <div className="rounded-lg bg-blue-50 px-3 py-2">
                            <p className="text-[10px] text-[#3B82F6] font-semibold mb-1">
                              🤖 Resultado OCR
                            </p>
                            <div className="flex flex-col gap-0.5">
                              {ocrResult.type && (
                                <p className="text-[10px] text-[#0F172A]">
                                  <span className="font-medium">Tipo:</span> {ocrResult.type === 'CC' ? 'Cédula de Ciudadanía' : ocrResult.type === 'CE' ? 'Cédula de Extranjería' : ocrResult.type === 'PP' ? 'Pasaporte Venezolano' : ocrResult.type}
                                </p>
                              )}
                              {ocrResult.number && (
                                <p className="text-[10px] text-[#0F172A]">
                                  <span className="font-medium">Número:</span> {ocrResult.number}
                                </p>
                              )}
                              {ocrResult.confidence !== undefined && (
                                <p className="text-[10px] text-[#0F172A]">
                                  <span className="font-medium">Confianza:</span> {Math.round(ocrResult.confidence * 100)}%
                                </p>
                              )}
                            </div>
                          </div>
                        )}
                        <div className="rounded-lg bg-amber-50 px-3 py-2 flex items-center gap-2">
                          {(kycUploading || ocrProcessing) ? (
                            <Loader2 className="h-4 w-4 animate-spin text-amber-500 shrink-0" />
                          ) : (
                            <AlertCircle className="h-4 w-4 text-amber-500 shrink-0" />
                          )}
                          <p className="text-xs text-amber-700 font-medium">
                            {kycUploading
                              ? 'Subiendo documento…'
                              : ocrProcessing
                                ? 'Procesando documento con IA…'
                                : kycStatus === 'PENDING'
                                  ? `Completados ${kycCompletedSteps} de ${KYC_STEP_LABELS.length} pasos`
                                  : 'Tu verificación está siendo revisada'}
                          </p>
                        </div>
                        {/* Continue upload buttons */}
                        {!kycData?.steps.livenessDetection && !kycUploading && !ocrProcessing && (
                          <button
                            onClick={() => {
                              const input = document.createElement('input');
                              input.type = 'file';
                              input.accept = 'image/*';
                              input.capture = 'user';
                              input.onchange = (e) => {
                                const file = (e.target as HTMLInputElement).files?.[0];
                                if (file) handleKycUpload(file, 'liveness');
                              };
                              input.click();
                            }}
                            className="w-full rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-semibold text-white hover:bg-amber-600 active:scale-[0.98] transition-all"
                          >
                            📸 Selfie / Verificación de Vida
                          </button>
                        )}
                      </div>
                    )}

                    {kycStatus === 'APPROVED' && (
                      <div className="rounded-lg bg-blue-50 px-3 py-2">
                        <p className="text-xs text-[#3B82F6] font-medium">
                          ✓ Verificación completada — Match: {kycData.biometricMatchPercentage?.toFixed(1) ?? '—'}%
                        </p>
                      </div>
                    )}

                    {kycStatus === 'REJECTED' && (
                      <>
                        <div className="rounded-lg bg-red-50 px-3 py-2 flex items-start gap-2">
                          <AlertCircle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
                          <div>
                            <p className="text-xs text-red-600 font-medium">Verificación rechazada</p>
                            {kycData.rejectionReason && (
                              <p className="text-[10px] text-red-500 mt-0.5">{kycData.rejectionReason}</p>
                            )}
                          </div>
                        </div>
                        <button
                          onClick={() => fetchKyc()}
                          className="mt-2 w-full rounded-lg bg-red-50 ring-1 ring-red-200 px-4 py-2.5 text-xs font-semibold text-red-600 hover:bg-red-100 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Reintentar
                        </button>
                      </>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center py-4">
                  <ShieldCheck className="h-8 w-8 text-slate-400" />
                  <p className="text-sm text-[#64748B] mt-2">No se pudo cargar la información KYC</p>
                  <button
                    onClick={() => fetchKyc()}
                    className="mt-2 text-xs text-[#3B82F6] hover:underline"
                  >
                    Reintentar
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Settings Tab */}
        {activeTab === 'settings' && (
          <div className="flex flex-col gap-1">
            {[
              { icon: Settings, label: 'Notificaciones', value: unreadNotifications > 0 ? `${unreadNotifications} sin leer` : 'Sin novedades' },
              { icon: MapPin, label: 'Ubicación', value: 'Cúcuta' },
              { icon: Moon, label: 'Modo oscuro', value: 'Siempre' },
              { icon: Award, label: 'Mi plan', value: 'Gratuito' },
            ].map((item, i) => {
              const Icon = item.icon;
              return (
                <button
                  key={i}
                  className="flex items-center gap-3 rounded-xl bg-[#F8FAFC] p-3.5 active:scale-[0.98] transition-transform"
                >
                  <Icon className="h-4 w-4 text-slate-400" />
                  <span className="flex-1 text-sm text-slate-700 text-left">{item.label}</span>
                  <span className="text-xs text-[#64748B]">{item.value}</span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>
              );
            })}
            <button
              onClick={onLogout}
              className="flex items-center gap-3 rounded-xl p-3.5 mt-2 text-red-600 active:scale-[0.98] transition-transform"
              aria-label="Cerrar sesión"
            >
              <LogOut className="h-4 w-4" />
              <span className="text-sm font-medium">Cerrar sesión</span>
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
}
