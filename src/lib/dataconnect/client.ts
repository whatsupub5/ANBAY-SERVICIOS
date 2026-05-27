/**
 * ============================================================================
 * ANBAY Servicios — Firebase Data Connect Client
 * ============================================================================
 *
 * Server-side client for executing GraphQL operations against
 * Firebase Data Connect. Uses the Data Connect REST endpoint
 * (or the @firebase/data-connect SDK when available).
 *
 * This client is designed for use in:
 *   - API Routes (src/app/api/dataconnect/route.ts)
 *   - Server Actions
 *   - Cloud Functions
 *
 * DO NOT import this in client components.
 * Use the hooks in src/hooks/use-dataconnect.ts instead.
 *
 * Reference: ARCHITECTURE.md Section 4
 * ============================================================================
 */

import type { RequestStatus, UrgencyLevel } from '@/types/firestore-schema';

// ============================================================================
// Configuration
// ============================================================================

const DATA_CONNECT_CONFIG = {
  /** Firebase project ID */
  projectId: process.env.FIREBASE_PROJECT_ID || 'anbay-servicios',
  /** Data Connect service location */
  location: process.env.GOOGLE_CLOUD_LOCATION || 'southamerica-east1',
  /** Data Connect service ID */
  serviceId: process.env.FIREBASE_DATACONNECT_SERVICE || 'anbay-servicios',
  /** Connector name (matches the deployed connector) */
  connector: 'anbay-connector',
} as const;

/**
 * Build the Data Connect endpoint URL.
 *
 * Format: https://{location}-{projectId}.firebasedatabase.app/a/{serviceId}/{connector}/graphql
 */
function getEndpoint(): string {
  return `https://${DATA_CONNECT_CONFIG.location}-${DATA_CONNECT_CONFIG.projectId}.firebasedatabase.app/a/${DATA_CONNECT_CONFIG.serviceId}/${DATA_CONNECT_CONFIG.connector}/graphql`;
}

// ============================================================================
// Data Connect Client
// ============================================================================

/**
 * Response type from Data Connect GraphQL execution.
 */
export interface DataConnectResponse<T = Record<string, unknown>> {
  data: T;
  errors?: Array<{
    message: string;
    locations?: Array<{ line: number; column: number }>;
    path?: string[];
    extensions?: Record<string, unknown>;
  }>;
}

/**
 * Options for executing a Data Connect operation.
 */
export interface ExecuteOptions {
  /** JWT token for authentication (optional for public queries) */
  authToken?: string;
  /** Variables to pass to the GraphQL operation */
  variables?: Record<string, unknown>;
}

/**
 * Execute a GraphQL mutation against Firebase Data Connect.
 *
 * @param mutation - GraphQL mutation string
 * @param variables - Mutation variables
 * @param authToken - Optional JWT token
 * @returns Parsed response data
 */
export async function executeMutation<
  TResult = Record<string, unknown>,
>(
  mutation: string,
  variables: Record<string, unknown>,
  authToken?: string
): Promise<{ data: TResult | null; error: string | null }> {
  try {
    const response = await fetch(getEndpoint(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: JSON.stringify({
        query: mutation,
        variables,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[DataConnect] Mutation HTTP ${response.status}:`, errorText);
      return {
        data: null,
        error: `Error del servidor (${response.status}). Intenta de nuevo.`,
      };
    }

    const result: DataConnectResponse<TResult> = await response.json();

    if (result.errors && result.errors.length > 0) {
      const message = result.errors[0]?.message || 'Error desconocido en la operación.';
      console.error('[DataConnect] Mutation error:', message);
      return { data: null, error: message };
    }

    return { data: result.data, error: null };
  } catch (error) {
    console.error('[DataConnect] Network error:', error);
    return {
      data: null,
      error: 'Error de conexión. Verifica tu internet e intenta de nuevo.',
    };
  }
}

/**
 * Execute a GraphQL query against Firebase Data Connect.
 *
 * @param query - GraphQL query string
 * @param variables - Query variables
 * @param authToken - Optional JWT token
 * @returns Parsed response data
 */
export async function executeQuery<
  TResult = Record<string, unknown>,
>(
  query: string,
  variables?: Record<string, unknown>,
  authToken?: string
): Promise<{ data: TResult | null; error: string | null }> {
  return executeMutation<TResult>(query, variables ?? {}, authToken);
}

// ============================================================================
// Helper: Extract first result from Data Connect response
// ============================================================================

/**
 * Extract the first result from a Data Connect response.
 * Data Connect wraps results in keys matching the operation name.
 *
 * Example: { data: { user_insert: { id: "..." } } }
 * Returns: { id: "..." }
 */
export function extractFirstResult<T = Record<string, unknown>>(
  response: DataConnectResponse<T> | null
): T | null {
  if (!response?.data) return null;
  const keys = Object.keys(response.data);
  if (keys.length === 0) return null;
  return (response.data as Record<string, T>)[keys[0]] ?? null;
}

// ============================================================================
// Convenience methods for common operations
// ============================================================================

/**
 * Helper to build geohash neighbor array for proximity queries.
 * In production, use the geospatial utility to compute neighbors.
 */
export function buildGeohashNeighbors(
  geohash: string,
  neighbors: string[]
): { geohash: string; neighborHashes: string[] } {
  return {
    geohash,
    neighborHashes: neighbors,
  };
}

/**
 * Build expiresAt timestamp for service requests (24h from now).
 */
export function buildExpiresAt(hours: number = 24): string {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

/**
 * Map frontend urgency string to Data Connect enum.
 */
export function mapUrgency(urgency: string): UrgencyLevel {
  const valid = ['LOW', 'NORMAL', 'HIGH', 'URGENT'] as const;
  if ((valid as readonly string[]).includes(urgency)) {
    return urgency as UrgencyLevel;
  }
  return 'NORMAL';
}
