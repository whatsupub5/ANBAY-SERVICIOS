/**
 * ============================================================================
 * ANBAY Servicios — Design System Tokens (Fresh Minimalist)
 * ============================================================================
 *
 * INMUTABLE design tokens for the ANBAY application.
 * All components MUST use these tokens. Hardcoding colors is PROHIBITED.
 *
 * Reference: ARCHITECTURE.md Section 2
 * CSS Implementation: src/app/globals.css (:root variables)
 *
 * Usage in components:
 *   import { colors, spacing, typography } from '@/lib/design-system';
 *   // Or use Tailwind: bg-primary, text-foreground, etc.
 * ============================================================================
 */

// ============================================================================
// Color Palette — INMUTABLE
// ============================================================================

export const colors = {
  /** Background — #FFFFFF (White) */
  background: '#FFFFFF',

  /** Card/Surface — #F8FAFC (Ultra-soft blue-gray) */
  card: '#F8FAFC',

  /** Primary text — #0F172A (Dark slate blue, WCAG AA ✓) */
  foreground: '#0F172A',

  /** Secondary/disabled text — #64748B (Neutral gray) */
  mutedForeground: '#64748B',

  /** Accent/CTA — #3B82F6 (Vibrant blue) */
  primary: '#3B82F6',

  /** Text on primary buttons — #FFFFFF */
  primaryForeground: '#FFFFFF',

  /** Secondary surface — #F1F5F9 */
  secondary: '#F1F5F9',

  /** Destructive/error — #EF4444 */
  destructive: '#EF4444',

  /** Border — #E2E8F0 */
  border: '#E2E8F0',

  /** Input border — #E2E8F0 */
  input: '#E2E8F0',

  /** Ring/focus — #3B82F6 */
  ring: '#3B82F6',

  // Extended palette (charts, badges, accents)
  /** Success green */
  success: '#10B981',
  /** Warning amber */
  warning: '#F59E0B',
  /** Info cyan */
  info: '#06B6D4',
  /** Premium accent — #3B82F6 */
  premium: '#3B82F6',
  /** Chart colors */
  chart1: '#3B82F6',
  chart2: '#F59E0B',
  chart3: '#06B6D4',
  chart4: '#EC4899',
  chart5: '#14B8A6',
} as const;

/** Type for color keys */
export type ColorKey = keyof typeof colors;

// ============================================================================
// Typography — INMUTABLE
// ============================================================================

export const typography = {
  /** Font family — Inter (ONLY) */
  fontFamily: {
    sans: 'Inter, system-ui, -apple-system, sans-serif',
    mono: 'Geist Mono, monospace',
  },

  /** Font weights */
  fontWeight: {
    regular: 400,
    semibold: 600,
    bold: 700,
  },

  /** Font sizes (rem) */
  fontSize: {
    xs: '0.75rem',    // 12px
    sm: '0.875rem',   // 14px
    base: '1rem',     // 16px
    lg: '1.125rem',   // 18px
    xl: '1.25rem',    // 20px
    '2xl': '1.5rem',  // 24px
    '3xl': '1.75rem', // 28px
  },
} as const;

// ============================================================================
// Spacing — 4px grid system
// ============================================================================

export const spacing = {
  /** Standard padding for mobile cards */
  cardPaddingMobile: '1rem',    // p-4
  /** Standard padding for desktop cards */
  cardPaddingDesktop: '1.5rem', // p-6
  /** Standard gap between elements */
  gap: '1rem',                  // gap-4
  /** Section spacing */
  section: '2rem',              // 8 = 32px
  /** Page horizontal padding */
  pageHorizontal: '1rem',       // p-4 (mobile)
  /** Page horizontal padding (desktop) */
  pageHorizontalDesktop: '2rem', // p-8 (desktop)
} as const;

// ============================================================================
// Border Radius — INMUTABLE
// ============================================================================

export const borderRadius = {
  sm: 'calc(0.75rem - 4px)',   // 8px
  md: 'calc(0.75rem - 2px)',   // 10px
  base: '0.75rem',             // 12px
  lg: 'calc(0.75rem + 4px)',   // 16px
  xl: 'calc(0.75rem + 8px)',   // 20px
  full: '9999px',              // Pill/circle
} as const;

// ============================================================================
// Shadows
// ============================================================================

export const shadows = {
  /** Subtle shadow for cards */
  sm: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
  /** Medium shadow for modals, dropdowns */
  md: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
} as const;

// ============================================================================
// Animation Durations
// ============================================================================

export const animation = {
  fast: '150ms',
  normal: '300ms',
  slow: '500ms',
  /** Standard easing curve */
  easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
  /** Bounce easing for interactions */
  bounceEasing: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
} as const;

// ============================================================================
// Breakpoints (match Tailwind defaults)
// ============================================================================

export const breakpoints = {
  sm: '640px',
  md: '768px',
  lg: '1024px',
  xl: '1280px',
  /** Mobile-first breakpoint */
  mobile: '0px',
} as const;

// ============================================================================
// Z-Index layers
// ============================================================================

export const zIndex = {
  base: 0,
  dropdown: 50,
  sticky: 100,
  modal: 1000,
  popover: 1050,
  tooltip: 1100,
  toast: 1200,
  /** reCAPTCHA badge (auto-positioned by Google) */
  recaptcha: 9999,
} as const;

// ============================================================================
// Design Rules — Validation helpers
// ============================================================================

/**
 * Validate that a hex color is part of the ANBAY palette.
 * Use this in development to catch hardcoded colors.
 *
 * @param hex - Color hex string (e.g., "#3B82F6")
 * @returns true if the color is in the allowed palette
 */
export function isAllowedColor(hex: string): boolean {
  const normalized = hex.toUpperCase();
  return Object.values(colors).some(
    (c) => c.toUpperCase() === normalized
  );
}

/**
 * Get a Tailwind CSS class for a semantic color.
 *
 * @param semanticName - Semantic color name (e.g., 'primary', 'destructive')
 * @param type - Type of CSS property ('bg', 'text', 'border', 'ring')
 * @returns Tailwind class string (e.g., 'bg-primary')
 */
export function getSemanticClass(
  semanticName: string,
  type: 'bg' | 'text' | 'border' | 'ring'
): string {
  return `${type}-${semanticName}`;
}
