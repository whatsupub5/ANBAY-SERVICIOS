import { NextRequest, NextResponse } from 'next/server';

/**
 * ============================================================================
 * POST /api/dataconnect
 * ============================================================================
 *
 * API bridge route for executing Firebase Data Connect GraphQL operations.
 *
 * The frontend calls this route (instead of Data Connect directly) to:
 *   1. Keep Data Connect credentials server-side only
 *   2. Inject JWT auth tokens
 *   3. Apply server-side validation before execution
 *   4. Provide consistent error handling in Spanish
 *
 * Body:
 *   {
 *     operation: string,        // Key from operations.ts (e.g., "insertUser")
 *     variables: Record<string, unknown>,
 *     isMutation: boolean
 *   }
 *
 * This route is PUBLIC — individual operations may require auth
 * via the Authorization header.
 * ============================================================================
 */

// Operation registry — maps operation names to their GraphQL strings
import {
  ALL_MUTATIONS,
  ALL_QUERIES,
} from '@/core';

// ============================================================================
// Allowed operations whitelist
// ============================================================================

const ALLOWED_MUTATIONS = Object.keys(ALL_MUTATIONS) as string[];
const ALLOWED_QUERIES = Object.keys(ALL_QUERIES) as string[];

/**
 * Find the GraphQL string for a given operation name.
 */
function findOperation(
  operationName: string,
  isMutation: boolean
): string | null {
  const pool = isMutation ? ALL_MUTATIONS : ALL_QUERIES;
  const op = (pool as Record<string, string>)[operationName];
  return op ?? null;
}

// ============================================================================
// POST handler
// ============================================================================

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { operation, variables, isMutation } = body as {
      operation: string;
      variables: Record<string, unknown>;
      isMutation: boolean;
    };

    // ─── Validate operation name ─────────────────────────────────────────

    if (!operation || typeof operation !== 'string') {
      return NextResponse.json(
        {
          success: false,
          error: 'Nombre de operación requerido.',
          code: 'INVALID_OPERATION',
        },
        { status: 400 }
      );
    }

    const allowed = isMutation ? ALLOWED_MUTATIONS : ALLOWED_QUERIES;
    if (!allowed.includes(operation)) {
      return NextResponse.json(
        {
          success: false,
          error: `Operación "${operation}" no encontrada.`,
          code: 'OPERATION_NOT_FOUND',
        },
        { status: 404 }
      );
    }

    // ─── Get GraphQL string ───────────────────────────────────────────────

    const graphql = findOperation(operation, isMutation);
    if (!graphql) {
      return NextResponse.json(
        {
          success: false,
          error: 'Operación no registrada en el sistema.',
          code: 'OPERATION_UNREGISTERED',
        },
        { status: 500 }
      );
    }

    // ─── Forward to Data Connect (server-side) ────────────────────────────
    // In a production deployment, this would use the Firebase Data Connect
    // SDK directly. For now, we execute via the REST endpoint.

    const projectId =
      process.env.FIREBASE_PROJECT_ID || 'anbay-servicios';
    const location =
      process.env.GOOGLE_CLOUD_LOCATION || 'southamerica-east1';
    const serviceId =
      process.env.FIREBASE_DATACONNECT_SERVICE || 'anbay-servicios';
    const connector = 'anbay-connector';

    const endpoint = `https://${location}-${projectId}.firebasedatabase.app/a/${serviceId}/${connector}/graphql`;

    // ─── Build request with auth token ────────────────────────────────────

    const authHeader = request.headers.get('authorization');
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (authHeader?.startsWith('Bearer ')) {
      headers['Authorization'] = authHeader;
    }

    // ─── Execute GraphQL ─────────────────────────────────────────────────

    const dcResponse = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        query: graphql,
        variables: variables || {},
      }),
    });

    if (!dcResponse.ok) {
      const errorText = await dcResponse.text();
      console.error(
        `[DataConnect Bridge] HTTP ${dcResponse.status}:`,
        errorText
      );
      return NextResponse.json(
        {
          success: false,
          error: 'Error del servidor de base de datos. Intenta de nuevo.',
          code: 'DATACONNECT_ERROR',
        },
        { status: dcResponse.status }
      );
    }

    const result = await dcResponse.json();

    // ─── Handle GraphQL errors ────────────────────────────────────────────

    if (result.errors && result.errors.length > 0) {
      const message = result.errors[0]?.message || 'Error desconocido en la operación.';
      console.error(`[DataConnect Bridge] GraphQL error:`, message);

      return NextResponse.json(
        {
          success: false,
          error: message,
          code: 'GRAPHQL_ERROR',
          details: result.errors.map((e: { message: string }) => e.message),
        },
        { status: 400 }
      );
    }

    // ─── Success ─────────────────────────────────────────────────────────

    // Extract the first key from the data response
    const data = result.data;
    const dataKey = Object.keys(data || {})[0];

    return NextResponse.json({
      success: true,
      data: dataKey ? (data as Record<string, unknown>)[dataKey] : data,
      operation,
    });
  } catch (error) {
    console.error('[DataConnect Bridge] Unexpected error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Error interno del servidor. Intenta de nuevo más tarde.',
        code: 'INTERNAL_ERROR',
      },
      { status: 500 }
    );
  }
}

// ============================================================================
// OPTIONS handler — CORS preflight
// ============================================================================

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400',
    },
  });
}
