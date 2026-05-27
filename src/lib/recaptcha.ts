/**
 * ANBAY Servicios — reCAPTCHA Enterprise Client Utility
 *
 * Uses the Enterprise API namespace: grecaptcha.enterprise.execute()
 * No widget rendering needed — Enterprise uses token-based assessment.
 *
 * The script is loaded globally via layout.tsx:
 *   https://www.google.com/recaptcha/enterprise.js?render=SITE_KEY&hl=es
 *
 * Badge is automatically rendered in the bottom-right corner.
 */

const RECAPTCHA_ENTERPRISE_SITE_KEY = "6LfV6_0sAAAAAHPKVYnVNDkjy_66fvTBo_ytecWF";

// reCAPTCHA Enterprise assessment actions
export const RECAPTCHA_ACTIONS = {
  LOGIN: "LOGIN",
  REGISTER: "REGISTER",
  KYC_UPLOAD: "KYC_UPLOAD",
  CREATE_REQUEST: "CREATE_REQUEST",
  WALLET_CREDITS: "WALLET_CREDITS",
  BID_SUBMIT: "BID_SUBMIT",
} as const;

export type RecaptchaAction = (typeof RECAPTCHA_ACTIONS)[keyof typeof RECAPTCHA_ACTIONS];

/**
 * Execute reCAPTCHA Enterprise and return an assessment token.
 *
 * Uses grecaptcha.enterprise.execute(siteKey, {action}) — no widget needed.
 * The badge is shown automatically by the Enterprise script.
 *
 * @param action - The action name for this assessment (e.g., "LOGIN")
 * @returns Token string or null if Enterprise is not loaded
 */
export async function executeRecaptcha(action: RecaptchaAction): Promise<string | null> {
  if (typeof window === "undefined") return null;

  const enterprise = window.grecaptcha?.enterprise;
  if (!enterprise) {
    console.warn("[reCAPTCHA Enterprise] grecaptcha.enterprise not loaded");
    return null;
  }

  try {
    const token: string = await enterprise.execute(RECAPTCHA_ENTERPRISE_SITE_KEY, { action });
    return token;
  } catch (err) {
    console.error("[reCAPTCHA Enterprise] Execute error:", err);
    return null;
  }
}

// ─── TypeScript declarations for Enterprise ─────────────────────────────────

declare global {
  interface Window {
    grecaptcha?: {
      enterprise: {
        ready: (callback: () => void) => void;
        execute: (siteKey: string, options: { action: string }) => Promise<string>;
        render: (
          container: HTMLElement | string,
          options: {
            sitekey: string;
            action?: string;
            size?: "normal" | "compact" | "invisible";
            badge?: "bottomright" | "bottomleft" | "inline";
            callback?: (token: string) => void;
          }
        ) => number;
      };
    };
  }
}
