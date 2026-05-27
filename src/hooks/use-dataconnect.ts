/**
 * ============================================================================
 * ANBAY Servicios — React Hooks for Firebase Data Connect
 * ============================================================================
 *
 * Client-side hooks that consume Data Connect operations via the
 * Next.js API bridge route (/api/dataconnect).
 *
 * These hooks handle:
 *   - Loading state
 *   - Error state (in Spanish)
 *   - reCAPTCHA token injection for mutations
 *   - Auth token forwarding
 *
 * Usage:
 *   const { mutate, loading, error } = useInsertServiceRequest();
 *   await mutate({ title, description, category, ... });
 *
 * Reference: ARCHITECTURE.md Section 3.2
 * ============================================================================
 */

'use client';

import { useState, useCallback } from 'react';
import { executeRecaptcha, type RecaptchaAction } from '@/lib/recaptcha';

// ============================================================================
// Types
// ============================================================================

interface UseDataConnectState<T = unknown> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

interface UseDataConnectReturn<T = unknown> extends UseDataConnectState<T> {
  execute: (variables?: Record<string, unknown>, recaptchaAction?: RecaptchaAction) => Promise<T | null>;
  reset: () => void;
}

// ============================================================================
// Auth token helper
// ============================================================================

function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    // Get token from localStorage (set by auth store)
    return localStorage.getItem('anbay_access_token');
  } catch {
    return null;
  }
}

// ============================================================================
// Base hook factory
// ============================================================================

/**
 * Create a typed Data Connect hook for a specific operation.
 *
 * @param operationName - Key from ALL_MUTATIONS or ALL_QUERIES
 * @param isMutation - Whether this is a mutation (vs query)
 */
function useDataConnectOperation<T = unknown>(
  operationName: string,
  isMutation: boolean
): UseDataConnectReturn<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const execute = useCallback(
    async (
      variables?: Record<string, unknown>,
      recaptchaAction?: RecaptchaAction
    ): Promise<T | null> => {
      setLoading(true);
      setError(null);

      try {
        // Step 1: Execute reCAPTCHA if this is a protected mutation
        if (isMutation && recaptchaAction) {
          const recaptchaToken = await executeRecaptcha(recaptchaAction);
          if (variables) {
            variables.recaptchaToken = recaptchaToken;
          }
        }

        // Step 2: Call the API bridge route
        const authToken = getAuthToken();
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (authToken) {
          headers['Authorization'] = `Bearer ${authToken}`;
        }

        const response = await fetch('/api/dataconnect', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            operation: operationName,
            variables: variables || {},
            isMutation,
          }),
        });

        const json = await response.json();

        if (!json.success) {
          const errorMsg = json.error || 'Error al procesar la operación.';
          setError(errorMsg);
          return null;
        }

        setData(json.data as T);
        return json.data as T;
      } catch (err) {
        const errorMsg =
          err instanceof Error
            ? err.message
            : 'Error de conexión. Verifica tu internet e intenta de nuevo.';
        setError(errorMsg);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [operationName, isMutation]
  );

  const reset = useCallback(() => {
    setData(null);
    setLoading(false);
    setError(null);
  }, []);

  return { data, loading, error, execute, reset };
}

// ============================================================================
// Mutation Hooks — User
// ============================================================================

export function useInsertUser() {
  return useDataConnectOperation<{ id: string; email: string; role: string }>(
    'insertUser',
    true
  );
}

export function useUpdateUser() {
  return useDataConnectOperation<{ id: string; name: string; updatedAt: string }>(
    'updateUser',
    true
  );
}

// ============================================================================
// Mutation Hooks — FreelancerProfile
// ============================================================================

export function useInsertFreelancerProfile() {
  return useDataConnectOperation<{
    id: string;
    userId: string;
    category: string;
    rating: number;
  }>('insertFreelancerProfile', true);
}

export function useUpdateFreelancerProfile() {
  return useDataConnectOperation<{
    id: string;
    headline: string;
    availability: string;
    updatedAt: string;
  }>('updateFreelancerProfile', true);
}

// ============================================================================
// Mutation Hooks — ServiceRequest (Eje 3)
// ============================================================================

export function useInsertServiceRequest() {
  return useDataConnectOperation<{
    id: string;
    title: string;
    status: string;
    urgency: string;
    maxBids: number;
    createdAt: string;
  }>('insertServiceRequest', true);
}

// ============================================================================
// Mutation Hooks — Bid (Eje 3)
// ============================================================================

export function useInsertBid() {
  return useDataConnectOperation<{
    id: string;
    requestId: string;
    freelancerId: string;
    amount: number;
    status: string;
    createdAt: string;
  }>('insertBid', true);
}

// ============================================================================
// Mutation Hooks — JobVacancy (Eje 2)
// ============================================================================

export function useInsertJobVacancy() {
  return useDataConnectOperation<{
    id: string;
    title: string;
    status: string;
    postedAt: string;
    createdAt: string;
  }>('insertJobVacancy', true);
}

// ============================================================================
// Query Hooks — User
// ============================================================================

export function useGetUserById() {
  return useDataConnectOperation<{
    id: string;
    email: string;
    name: string;
    role: string;
    kycStatus: string;
  }>('getUserById', false);
}

// ============================================================================
// Query Hooks — FreelancerProfile
// ============================================================================

export function useGetFreelancerById() {
  return useDataConnectOperation<{
    id: string;
    userId: string;
    headline: string;
    skills: string[];
    category: string;
    rating: number;
    isVerified: boolean;
    serviceLocation: {
      lat: number;
      lng: number;
      cityName: string;
    };
  }>('getFreelancerById', false);
}

export function useFindFreelancersByGeohash() {
  return useDataConnectOperation<Array<{
    id: string;
    headline: string;
    skills: string[];
    category: string;
    hourlyRate: number;
    rating: number;
    isVerified: boolean;
    serviceLocation: { lat: number; lng: number; cityName: string };
  }>>('findFreelancersByGeohash', false);
}

// ============================================================================
// Query Hooks — ServiceRequest (Eje 3)
// ============================================================================

export function useGetServiceRequestById() {
  return useDataConnectOperation<{
    id: string;
    title: string;
    description: string;
    category: string;
    urgency: string;
    status: string;
    budgetMin: number;
    budgetMax: number;
    maxBids: number;
    currentBidCount: number;
  }>('getServiceRequestById', false);
}

export function useFindOpenRequestsByGeohash() {
  return useDataConnectOperation<Array<{
    id: string;
    title: string;
    description: string;
    category: string;
    urgency: string;
    status: string;
    budgetMin: number;
    budgetMax: number;
    maxBids: number;
    currentBidCount: number;
    createdAt: string;
  }>>('findOpenRequestsByGeohash', false);
}

// ============================================================================
// Query Hooks — Bid
// ============================================================================

export function useGetBidsByRequestId() {
  return useDataConnectOperation<Array<{
    id: string;
    freelancerId: string;
    freelancerName: string;
    amount: number;
    description: string;
    estimatedHours: number;
    estimatedDays: number;
    status: string;
    distance: number;
    createdAt: string;
  }>>('getBidsByRequestId', false);
}

// ============================================================================
// Query Hooks — JobVacancy (Eje 2)
// ============================================================================

export function useFindOpenJobVacancies() {
  return useDataConnectOperation<Array<{
    id: string;
    companyName: string;
    title: string;
    category: string;
    jobType: string;
    locationName: string;
    salaryMin: number;
    salaryMax: number;
    isUrgent: boolean;
    applicantCount: number;
    maxApplicants: number;
    status: string;
    postedAt: string;
  }>>('findOpenJobVacancies', false);
}

export function useFindJobVacanciesByGeohash() {
  return useDataConnectOperation<Array<{
    id: string;
    companyName: string;
    title: string;
    category: string;
    jobType: string;
    locationName: string;
    salaryMin: number;
    salaryMax: number;
    isUrgent: boolean;
    applicantCount: number;
    postedAt: string;
  }>>('findJobVacanciesByGeohash', false);
}
