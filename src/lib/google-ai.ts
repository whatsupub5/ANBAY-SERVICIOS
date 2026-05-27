/**
 * ANBAY Servicios — Google AI Client (ADC + Vertex AI)
 *
 * Inicializa el SDK de Google Gen AI de forma automática usando
 * Application Default Credentials (ADC) cuando están configuradas
 * las variables de entorno de Google Cloud:
 *
 *   GOOGLE_CLOUD_PROJECT  → Proyecto GCP (e.g., "anbay-servicios-497514")
 *   GOOGLE_CLOUD_LOCATION  → Región (e.g., "global")
 *   GOOGLE_GENAI_USE_VERTEXAI → "True" para usar Vertex AI
 *
 * Si ADC no está configurado, fallback a REST API con GOOGLE_CLOUD_API_KEY.
 */

import { GoogleGenAI } from '@google/genai';

let _aiClient: GoogleGenAI | null = null;

/**
 * Detecta si el entorno tiene ADC (Application Default Credentials)
 * configurado para Vertex AI.
 */
function isADCConfigured(): boolean {
  const project = process.env.GOOGLE_CLOUD_PROJECT;
  const location = process.env.GOOGLE_CLOUD_LOCATION;
  const useVertex = process.env.GOOGLE_GENAI_USE_VERTEXAI;

  return !!(project && location && useVertex?.toLowerCase() === 'true');
}

/**
 * Obtiene (o crea) el cliente singleton de Google Gen AI.
 *
 * Modo ADC + Vertex AI:
 *   No requiere apiKey. El SDK usa las credenciales ADC del sistema.
 *
 * Modo Fallback (REST API):
 *   Usa GOOGLE_CLOUD_API_KEY para autenticación directa.
 */
export function getGoogleAI(): { client: GoogleGenAI; mode: 'vertex' | 'api-key' } {
  if (_aiClient) {
    return {
      client: _aiClient,
      mode: isADCConfigured() ? 'vertex' : 'api-key',
    };
  }

  if (isADCConfigured()) {
    // ── ADC Mode: No API key — SDK uses ADC credentials ──
    console.log(
      `[GoogleAI] ✅ ADC mode — project: ${process.env.GOOGLE_CLOUD_PROJECT}, ` +
      `location: ${process.env.GOOGLE_CLOUD_LOCATION}, vertexAI: true`
    );

    _aiClient = new GoogleGenAI({
      vertexai: true,
      project: process.env.GOOGLE_CLOUD_PROJECT,
      location: process.env.GOOGLE_CLOUD_LOCATION,
    });

    return { client: _aiClient, mode: 'vertex' };
  }

  // ── Fallback Mode: Legacy API Key ──
  const apiKey = process.env.GOOGLE_CLOUD_API_KEY;
  if (!apiKey) {
    throw new Error(
      '[GoogleAI] No hay credenciales disponibles. ' +
      'Configura GOOGLE_CLOUD_PROJECT + GOOGLE_CLOUD_LOCATION + GOOGLE_GENAI_USE_VERTEXAI=True, ' +
      'o establece GOOGLE_CLOUD_API_KEY como fallback.'
    );
  }

  console.warn(
    '[GoogleAI] ⚠️ Fallback mode — usando GOOGLE_CLOUD_API_KEY (no ADC). ' +
    'Se recomienda configurar ADC para producción.'
  );

  _aiClient = new GoogleGenAI({ apiKey });

  return { client: _aiClient, mode: 'api-key' };
}

/**
 * Genera contenido con Gemini usando el SDK de Google Gen AI.
 * Funciona tanto en modo Vertex AI (ADC) como API Key (fallback).
 */
export async function generateWithGemini(
  prompt: string,
  options?: {
    model?: string;
    temperature?: number;
    maxOutputTokens?: number;
    responseMimeType?: string;
  }
): Promise<string> {
  const { client } = getGoogleAI();

  const modelName = options?.model || 'gemini-1.5-flash';

  const response = await client.models.generateContent({
    model: modelName,
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    config: {
      temperature: options?.temperature ?? 0.1,
      topP: 0.8,
      maxOutputTokens: options?.maxOutputTokens ?? 200,
      responseMimeType: options?.responseMimeType ?? 'application/json',
    },
  });

  return response.text || '';
}
