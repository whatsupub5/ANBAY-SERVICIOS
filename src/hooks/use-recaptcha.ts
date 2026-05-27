/**
 * ANBAY Servicios — useRecaptcha Enterprise Hook
 *
 * React hook for managing reCAPTCHA Enterprise lifecycle.
 * - Monitors script loading state
 * - Provides typed execute() for getting assessment tokens
 * - Provides typed action constants
 *
 * Note: Enterprise uses grecaptcha.enterprise.execute(siteKey, {action})
 * — no widget rendering needed. The badge appears automatically.
 */

import { useEffect, useState, useCallback } from "react";

export type RecaptchaAction =
  | "LOGIN"
  | "REGISTER"
  | "KYC_UPLOAD"
  | "CREATE_REQUEST"
  | "WALLET_CREDITS"
  | "BID_SUBMIT";

const RECAPTCHA_ACTIONS: RecaptchaAction[] = [
  "LOGIN",
  "REGISTER",
  "KYC_UPLOAD",
  "CREATE_REQUEST",
  "WALLET_CREDITS",
  "BID_SUBMIT",
];

interface RecaptchaState {
  isLoaded: boolean;
  isReady: boolean;
  error: string | null;
}

export function useRecaptcha() {
  const [state, setState] = useState<RecaptchaState>({
    isLoaded: false,
    isReady: false,
    error: null,
  });

  // Check if Enterprise script is loaded
  useEffect(() => {
    const checkInterval = setInterval(() => {
      if (typeof window !== "undefined" && window.grecaptcha?.enterprise) {
        setState({ isLoaded: true, isReady: true, error: null });
        clearInterval(checkInterval);
      }
    }, 200);

    // Timeout after 10s
    const timeout = setTimeout(() => {
      clearInterval(checkInterval);
      setState((prev) => ({
        ...prev,
        isLoaded: false,
        error: "reCAPTCHA Enterprise no se pudo cargar.",
      }));
    }, 10000);

    return () => {
      clearInterval(checkInterval);
      clearTimeout(timeout);
    };
  }, []);

  /**
   * Execute reCAPTCHA Enterprise and get an assessment token.
   * Uses grecaptcha.enterprise.execute(siteKey, {action}).
   */
  const execute = useCallback(async (action: RecaptchaAction): Promise<string | null> => {
    if (typeof window === "undefined") return null;

    const enterprise = window.grecaptcha?.enterprise;
    if (!enterprise) {
      console.warn("[useRecaptcha Enterprise] Not loaded");
      return null;
    }

    try {
      const token: string = await enterprise.execute(
        "6LfV6_0sAAAAAHPKVYnVNDkjy_66fvTBo_ytecWF",
        { action }
      );
      return token;
    } catch (err) {
      console.error("[useRecaptcha Enterprise] Execute error:", err);
      return null;
    }
  }, []);

  return {
    ...state,
    execute,
    actions: RECAPTCHA_ACTIONS,
  };
}
