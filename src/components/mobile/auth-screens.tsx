'use client';

import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Mail,
  Lock,
  Eye,
  EyeOff,
  User,
  Phone,
  ShoppingBag,
  Briefcase,
  Building2,
  Loader2,
} from 'lucide-react';
import { useAuthStore } from '@/store/marketplace';
import type { UserRole } from '@/types/marketplace';

// ─── Shared animation variants ───────────────────────────────────────────────

const fadeInUp = {
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.45, ease: 'easeOut' as const },
};

const staggerContainer = {
  animate: {
    transition: { staggerChildren: 0.08 },
  },
};

// ─── Shared styles ───────────────────────────────────────────────────────────

const inputBase =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 pl-11 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/20 transition-colors';

const btnPrimary =
  'w-full rounded-xl bg-[#3B82F6] px-4 py-3 text-sm font-semibold text-white transition-all active:scale-[0.98] disabled:opacity-50 hover:bg-[#2563EB]';

// ─── Google SVG Icon ─────────────────────────────────────────────────────────

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  );
}

// ─── Forgot Password Dialog ──────────────────────────────────────────────────

function ForgotPasswordDialog({
  onClose,
}: {
  onClose: () => void;
}) {
  const [resetEmail, setResetEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!resetEmail.includes('@')) {
        setError('Ingresa un correo electrónico válido.');
        return;
      }

      setLoading(true);
      setError('');

      try {
        const res = await fetch('/api/auth/reset-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: resetEmail.trim().toLowerCase() }),
        });

        const data = await res.json();

        if (!res.ok) {
          setError(data.error || 'No se pudo enviar el correo.');
          setLoading(false);
          return;
        }

        setSent(true);
      } catch {
        setError('Error de conexión. Intenta de nuevo.');
      } finally {
        setLoading(false);
      }
    },
    [resetEmail],
  );

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm px-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        transition={{ duration: 0.25 }}
        className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-slate-200"
        role="dialog"
        aria-modal="true"
        aria-labelledby="forgot-title"
      >
        {sent ? (
          <div className="flex flex-col items-center text-center gap-3 py-2">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50">
              <Mail className="h-6 w-6 text-emerald-500" aria-hidden="true" />
            </div>
            <h2 id="forgot-title" className="text-lg font-bold text-[#0F172A]">
              Correo enviado
            </h2>
            <p className="text-sm text-[#64748B]">
              Revisa tu bandeja de entrada en <strong>{resetEmail}</strong>.
              Si no lo encuentras, revisa la carpeta de spam.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-2 w-full rounded-xl bg-[#3B82F6] px-4 py-2.5 text-sm font-semibold text-white transition-all hover:bg-[#2563EB] active:scale-[0.98]"
            >
              Entendido
            </button>
          </div>
        ) : (
          <>
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50">
                <Lock className="h-5 w-5 text-[#3B82F6]" aria-hidden="true" />
              </div>
              <div>
                <h2 id="forgot-title" className="text-lg font-bold text-[#0F172A]">
                  Recuperar contraseña
                </h2>
                <p className="text-xs text-[#64748B]">
                  Te enviaremos un enlace de restablecimiento
                </p>
              </div>
            </div>

            {error && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600"
                role="alert"
              >
                {error}
              </motion.div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-3">
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <label htmlFor="reset-email" className="sr-only">
                  Correo electrónico
                </label>
                <input
                  id="reset-email"
                  type="email"
                  placeholder="Correo electrónico"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  className={inputBase}
                  autoComplete="email"
                  autoFocus
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-[#0F172A] transition-colors hover:bg-slate-50 active:scale-[0.98]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 rounded-xl bg-[#3B82F6] px-4 py-2.5 text-sm font-semibold text-white transition-all hover:bg-[#2563EB] active:scale-[0.98] disabled:opacity-50"
                >
                  {loading ? (
                    <span className="flex items-center justify-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Enviando…
                    </span>
                  ) : (
                    'Enviar enlace'
                  )}
                </button>
              </div>
            </form>
          </>
        )}
      </motion.div>
    </motion.div>
  );
}

// ─── LoginScreen ─────────────────────────────────────────────────────────────

interface LoginScreenProps {
  onLoginSuccess: () => void;
  onGoToRegister: () => void;
}

export function LoginScreen({ onLoginSuccess, onGoToRegister }: LoginScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [showForgotPassword, setShowForgotPassword] = useState(false);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setError('');

      // Validation
      if (!email.includes('@')) {
        setError('Ingresa un correo electrónico válido.');
        return;
      }
      if (password.length < 1) {
        setError('Ingresa tu contraseña.');
        return;
      }

      setLoading(true);
      const result = await useAuthStore.getState().loginWithEmail(email.trim().toLowerCase(), password);
      setLoading(false);

      if (!result.success) {
        setError(result.error || 'Error al iniciar sesión.');
        return;
      }

      onLoginSuccess();
    },
    [email, password, onLoginSuccess],
  );

  const handleGoogleSignIn = useCallback(async () => {
    setError('');
    setGoogleLoading(true);

    const result = await useAuthStore.getState().loginWithGoogle();
    setGoogleLoading(false);

    if (!result.success) {
      setError(result.error || 'Error al iniciar sesión con Google.');
      return;
    }

    onLoginSuccess();
  }, [onLoginSuccess]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-white px-4">
      <motion.div
        className="w-full max-w-md"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
      >
        {/* ── Brand area ── */}
        <motion.div className="mb-8 text-center" {...fadeInUp}>
          <h1 id="login-title" className="text-3xl font-extrabold tracking-tight text-[#0F172A]">
            ANBAY{' '}
            <span className="text-[#3B82F6]">Servicios</span>
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Tu marketplace de servicios local
          </p>
        </motion.div>

        {/* ── Error ── */}
        {error && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600"
            role="alert"
            id="login-error"
          >
            {error}
          </motion.div>
        )}

        {/* ── Form ── */}
        <motion.form
          onSubmit={handleSubmit}
          className="flex flex-col gap-4"
          variants={staggerContainer}
          initial="initial"
          animate="animate"
          role="form"
          aria-labelledby="login-title"
          aria-describedby={error ? 'login-error' : undefined}
        >
          {/* Email */}
          <motion.div {...fadeInUp}>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <label htmlFor="login-email" className="sr-only">Correo electrónico</label>
              <input
                id="login-email"
                type="email"
                placeholder="Correo electrónico"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputBase}
                autoComplete="email"
              />
            </div>
          </motion.div>

          {/* Password */}
          <motion.div {...fadeInUp}>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <label htmlFor="login-password" className="sr-only">Contraseña</label>
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Contraseña"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputBase}
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                tabIndex={-1}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </motion.div>

          {/* Forgot password link */}
          <motion.div className="flex justify-end" {...fadeInUp}>
            <button
              type="button"
              onClick={() => setShowForgotPassword(true)}
              className="text-xs font-medium text-[#64748B] transition-colors hover:text-[#3B82F6] focus:text-[#3B82F6]"
            >
              ¿Olvidaste tu contraseña?
            </button>
          </motion.div>

          {/* Submit */}
          <motion.div {...fadeInUp}>
            <button
              type="submit"
              disabled={loading || googleLoading}
              className={btnPrimary}
              aria-busy={loading}
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Iniciando sesión…
                </span>
              ) : (
                'Iniciar sesión'
              )}
            </button>
          </motion.div>

          {/* Divider */}
          <motion.div className="flex items-center gap-3" {...fadeInUp}>
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-xs text-[#94A3B8]">o continúa con</span>
            <div className="h-px flex-1 bg-slate-200" />
          </motion.div>

          {/* Google Sign-in Button */}
          <motion.div {...fadeInUp}>
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading || googleLoading}
              className="flex w-full items-center justify-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-3 text-sm font-medium text-[#0F172A] transition-all hover:bg-slate-50 hover:border-slate-300 active:scale-[0.98] disabled:opacity-50 shadow-sm"
              aria-busy={googleLoading}
            >
              {googleLoading ? (
                <Loader2 className="h-5 w-5 animate-spin text-[#0F172A]" aria-hidden="true" />
              ) : (
                <GoogleIcon className="h-5 w-5" />
              )}
              {googleLoading ? 'Conectando con Google…' : 'Iniciar sesión con Google'}
            </button>
          </motion.div>

          {/* Register link */}
          <motion.p
            {...fadeInUp}
            className="text-center text-sm text-[#64748B]"
          >
            ¿No tienes cuenta?{' '}
            <button
              type="button"
              onClick={onGoToRegister}
              className="font-semibold text-[#3B82F6] hover:underline"
            >
              Regístrate
            </button>
          </motion.p>
        </motion.form>
      </motion.div>

      {/* ── Forgot Password Dialog ── */}
      <AnimatePresence>
        {showForgotPassword && (
          <ForgotPasswordDialog onClose={() => setShowForgotPassword(false)} />
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── RegisterScreen ──────────────────────────────────────────────────────────

interface RegisterScreenProps {
  onRegisterSuccess: () => void;
  onGoToLogin: () => void;
}

type RoleOption = { value: UserRole; label: string; description: string; icon: typeof ShoppingBag; color: string; ring: string };

const ROLES: RoleOption[] = [
  {
    value: 'CLIENT',
    label: 'Cliente',
    description: 'Busco servicios',
    icon: ShoppingBag,
    color: 'border-[#3B82F6] bg-[#3B82F6]/5',
    ring: 'ring-2 ring-[#3B82F6]/30',
  },
  {
    value: 'FREELANCE',
    label: 'Freelance',
    description: 'Ofrezco talento',
    icon: Briefcase,
    color: 'border-amber-500 bg-amber-500/5',
    ring: 'ring-2 ring-amber-500/30',
  },
  {
    value: 'CORPORATE',
    label: 'Empresa',
    description: 'Somos empresa',
    icon: Building2,
    color: 'border-emerald-500 bg-emerald-500/5',
    ring: 'ring-2 ring-emerald-500/30',
  },
];

function getPasswordStrength(pw: string): { level: 'weak' | 'medium' | 'strong'; width: string; bg: string } {
  const hasUpper = /[A-Z]/.test(pw);
  const hasNumber = /\d/.test(pw);
  const hasSpecial = /[^A-Za-z0-9]/.test(pw);

  if (pw.length >= 8 && hasUpper && hasNumber && hasSpecial) {
    return { level: 'strong', width: 'w-full', bg: 'bg-emerald-500' };
  }
  if (pw.length >= 8 && hasUpper && hasNumber) {
    return { level: 'medium', width: 'w-2/3', bg: 'bg-amber-500' };
  }
  return { level: 'weak', width: 'w-1/3', bg: 'bg-red-500' };
}

export function RegisterScreen({ onRegisterSuccess, onGoToLogin }: RegisterScreenProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [selectedRole, setSelectedRole] = useState<UserRole>('CLIENT');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const strength = getPasswordStrength(password);

  const validate = useCallback((): boolean => {
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = 'El nombre es obligatorio.';
    if (!email.includes('@')) errs.email = 'Ingresa un correo electrónico válido.';
    if (password.length < 8) {
      errs.password = 'La contraseña debe tener al menos 8 caracteres.';
    } else if (!/[A-Z]/.test(password) || !/\d/.test(password)) {
      errs.password = 'Debe incluir al menos una mayúscula y un número.';
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }, [name, email, password]);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setError('');
      setFieldErrors({});

      if (!validate()) return;

      setLoading(true);
      const result = await useAuthStore.getState().registerUser({
        email: email.trim().toLowerCase(),
        password,
        name: name.trim(),
        phone: phone.trim() || undefined,
        role: selectedRole,
      });
      setLoading(false);

      if (!result.success) {
        setError(result.error || 'Error al crear la cuenta.');
        return;
      }

      onRegisterSuccess();
    },
    [name, email, phone, password, selectedRole, validate, onRegisterSuccess],
  );

  const handleGoogleSignUp = useCallback(async () => {
    setError('');
    setGoogleLoading(true);

    const result = await useAuthStore.getState().loginWithGoogle();
    setGoogleLoading(false);

    if (!result.success) {
      setError(result.error || 'Error al registrarse con Google.');
      return;
    }

    onRegisterSuccess();
  }, [onRegisterSuccess]);

  const strengthLabels: Record<string, { label: string; cls: string }> = {
    weak: { label: 'Débil', cls: 'text-red-500' },
    medium: { label: 'Media', cls: 'text-amber-500' },
    strong: { label: 'Fuerte', cls: 'text-emerald-500' },
  };

  return (
    <div className="flex min-h-screen justify-center bg-white px-4 py-6">
      <motion.div
        className="w-full max-w-md"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
      >
        {/* ── Back button ── */}
        <motion.button
          onClick={onGoToLogin}
          className="mb-4 flex items-center gap-1 text-sm text-[#64748B] hover:text-[#0F172A] transition-colors"
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.3 }}
        >
          <ArrowLeft className="h-4 w-4" />
          Volver
        </motion.button>

        {/* ── Title ── */}
        <motion.div className="mb-6" {...fadeInUp}>
          <h1 id="register-title" className="text-2xl font-extrabold tracking-tight text-[#0F172A]">
            Crear cuenta
          </h1>
          <p className="mt-0.5 text-sm text-[#64748B]">
            Únete a ANBAY Servicios
          </p>
        </motion.div>

        {/* ── Error ── */}
        {error && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600"
            role="alert"
            id="register-error"
          >
            {error}
          </motion.div>
        )}

        {/* ── Google Sign-up (top of register form) ── */}
        <motion.div {...fadeInUp}>
          <button
            type="button"
            onClick={handleGoogleSignUp}
            disabled={loading || googleLoading}
            className="flex w-full items-center justify-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-3 text-sm font-medium text-[#0F172A] transition-all hover:bg-slate-50 hover:border-slate-300 active:scale-[0.98] disabled:opacity-50 shadow-sm"
            aria-busy={googleLoading}
          >
            {googleLoading ? (
              <Loader2 className="h-5 w-5 animate-spin text-[#0F172A]" aria-hidden="true" />
            ) : (
              <GoogleIcon className="h-5 w-5" />
            )}
            {googleLoading ? 'Conectando con Google…' : 'Registrarse con Google'}
          </button>
        </motion.div>

        {/* ── Divider ── */}
        <motion.div className="flex items-center gap-3 my-5" {...fadeInUp}>
          <div className="h-px flex-1 bg-slate-200" />
          <span className="text-xs text-[#94A3B8]">o regístrate con email</span>
          <div className="h-px flex-1 bg-slate-200" />
        </motion.div>

        {/* ── Form ── */}
        <motion.form
          onSubmit={handleSubmit}
          className="flex flex-col gap-4"
          variants={staggerContainer}
          initial="initial"
          animate="animate"
          role="form"
          aria-labelledby="register-title"
          aria-describedby={error ? 'register-error' : undefined}
        >
          {/* Full name */}
          <motion.div {...fadeInUp}>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <label htmlFor="register-name" className="sr-only">Nombre completo</label>
              <input
                id="register-name"
                type="text"
                placeholder="Nombre completo"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputBase}
                autoComplete="name"
              />
            </div>
            {fieldErrors.name && (
              <p className="mt-1 text-xs text-red-500" role="alert">{fieldErrors.name}</p>
            )}
          </motion.div>

          {/* Email */}
          <motion.div {...fadeInUp}>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <label htmlFor="register-email" className="sr-only">Correo electrónico</label>
              <input
                id="register-email"
                type="email"
                placeholder="Correo electrónico"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputBase}
                autoComplete="email"
              />
            </div>
            {fieldErrors.email && (
              <p className="mt-1 text-xs text-red-500" role="alert">{fieldErrors.email}</p>
            )}
          </motion.div>

          {/* Phone */}
          <motion.div {...fadeInUp}>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <label htmlFor="register-phone" className="sr-only">Teléfono (opcional)</label>
              <input
                id="register-phone"
                type="tel"
                placeholder="Teléfono (opcional)"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={inputBase}
                autoComplete="tel"
              />
            </div>
          </motion.div>

          {/* Password */}
          <motion.div {...fadeInUp}>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <label htmlFor="register-password" className="sr-only">Contraseña</label>
              <input
                id="register-password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Contraseña"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputBase}
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                tabIndex={-1}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="mt-1 text-xs text-red-500" role="alert">{fieldErrors.password}</p>
            )}
            {/* Password requirements hint */}
            {password.length > 0 && (
              <p className="mt-1 text-[11px] text-[#94A3B8]">
                Mín. 8 caracteres, 1 mayúscula, 1 número
              </p>
            )}
            {/* Password strength bar */}
            {password.length > 0 && (
              <div className="mt-1.5 flex items-center gap-2">
                <div className="h-1.5 flex-1 rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${strength.bg} ${strength.width}`}
                  />
                </div>
                <span className={`text-[11px] font-medium ${strengthLabels[strength.level].cls}`}>
                  {strengthLabels[strength.level].label}
                </span>
              </div>
            )}
          </motion.div>

          {/* Role selector */}
          <motion.div {...fadeInUp}>
            <p className="mb-2 text-xs font-medium text-[#64748B]" id="role-selector-label">¿Cómo te registras?</p>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-labelledby="role-selector-label">
              {ROLES.map((role) => {
                const Icon = role.icon;
                const isSelected = selectedRole === role.value;
                return (
                  <motion.button
                    key={role.value}
                    type="button"
                    onClick={() => setSelectedRole(role.value)}
                    whileTap={{ scale: 0.96 }}
                    role="radio"
                    aria-checked={isSelected}
                    aria-label={role.label}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border-2 px-2 py-3 transition-all ${
                      isSelected
                        ? `${role.color} ${role.ring}`
                        : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                    }`}
                  >
                    <Icon
                      className={`h-5 w-5 ${
                        isSelected
                          ? role.value === 'CLIENT'
                            ? 'text-[#3B82F6]'
                            : role.value === 'FREELANCE'
                              ? 'text-amber-500'
                              : 'text-emerald-500'
                          : 'text-slate-400'
                      }`}
                    />
                    <span
                      className={`text-xs font-semibold ${
                        isSelected ? 'text-[#0F172A]' : 'text-[#64748B]'
                      }`}
                    >
                      {role.label}
                    </span>
                    <span className="text-[10px] text-[#94A3B8] leading-tight text-center">
                      {role.description}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </motion.div>

          {/* Submit */}
          <motion.div {...fadeInUp}>
            <button
              type="submit"
              disabled={loading || googleLoading}
              className={btnPrimary}
              aria-busy={loading}
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Creando cuenta…
                </span>
              ) : (
                'Crear cuenta'
              )}
            </button>
          </motion.div>

          {/* Login link */}
          <motion.p
            {...fadeInUp}
            className="text-center text-sm text-[#64748B]"
          >
            ¿Ya tienes cuenta?{' '}
            <button
              type="button"
              onClick={onGoToLogin}
              className="font-semibold text-[#3B82F6] hover:underline"
            >
              Inicia sesión
            </button>
          </motion.p>
        </motion.form>
      </motion.div>
    </div>
  );
}
