/**
 * ANBAY Servicios — AI Category Classifier (Cloud Function) — FASE 3 COMPLETA
 *
 * Cuando un cliente publica "Necesito un servicio" en el Eje 3, esta función usa
 * la API de Gemini (via Google Gen AI SDK) para clasificar automáticamente
 * la categoría y subcategoría del servicio.
 *
 * Luego dispara la alerta a los freelancers calificados via geohash matching.
 *
 * Autenticación: ADC (Application Default Credentials) + Vertex AI.
 * El SDK hereda credenciales del sistema — sin API keys en texto plano.
 *
 * Variables requeridas:
 *   GOOGLE_CLOUD_PROJECT    → "anbay-servicios-497514"
 *   GOOGLE_CLOUD_LOCATION   → "global"
 *   GOOGLE_GENAI_USE_VERTEXAI → "True"
 */

import * as functions from 'firebase-functions/v2';
import * as admin from 'firebase-admin';
import { GoogleGenAI } from '@google/genai';
import { COLLECTIONS } from '../types';
import { sendPushToMany } from '../push/notificationSender';

const REGION = 'southamerica-east1';

const CATEGORIES = [
  'Electricidad', 'Plomería', 'Pintura', 'Mecánica', 'Limpieza',
  'Construcción', 'Cocina', 'Transporte', 'Tecnología', 'Seguridad', 'Jardinería',
] as const;

const CATEGORY_MAP: Record<string, string> = {
  'electricidad': 'electricidad',
  'plomeria': 'plomeria',
  'plomería': 'plomeria',
  'pintura': 'pintura',
  'mecanica': 'mecanica',
  'mecánica': 'mecanica',
  'limpieza': 'limpieza',
  'construccion': 'construccion',
  'construcción': 'construccion',
  'cocina': 'cocina',
  'catering': 'cocina',
  'transporte': 'transporte',
  'mudanza': 'transporte',
  'tecnologia': 'tecnologia',
  'tecnología': 'tecnologia',
  'soporte': 'tecnologia',
  'seguridad': 'seguridad',
  'jardineria': 'jardineria',
  'jardinería': 'jardineria',
  'refrigeracion': 'plomeria',
  'refrigeración': 'plomeria',
};

const SYSTEM_PROMPT = `Eres un clasificador de servicios para ANBAY Servicios, un marketplace de servicios en la frontera Colombia-Venezuela.

Categorías disponibles:
${CATEGORIES.map((c, i) => `${i + 1}. ${c}`).join('\n')}

REGLAS DE CLASIFICACIÓN:
- "La nevera gotea", "fuga de agua", "tubería", "grifo" → Plomería
- "Corto circuito", "no hay luz", "enchufe", "instalación eléctrica" → Electricidad
- "Pintar pared", "pintar cuarto", "decoración" → Pintura
- "Carro no enciende", "mecánica", "motor" → Mecánica
- "Fuga de gas" → Plomería (urgente)
- "Aire acondicionado" → Electricidad o Mecánica (según contexto)
- "Lavar", "asear", "desinfectar" → Limpieza
- "Cocinar", "evento", "comida" → Cocina
- "Mudar", "transportar", "camión" → Transporte
- "Computador", "celular", "internet", "redes" → Tecnología
- "Vigilancia", "cámaras", "guardia" → Seguridad
- "Césped", "jardín", "podar" → Jardinería
- "Construir", "obra", "muro", "cimiento" → Construcción

Responde ÚNICAMENTE con un objeto JSON, sin texto adicional:
{"category": "NOMBRE_CATEGORÍA", "subcategory": "subcategoría_descriptiva", "urgency": "LOW|NORMAL|HIGH|URGENT", "confidence": 0.0_a_1.0, "reasoning": "breve_explicación"}`;

// ============================================================================
// Google AI Client (ADC + Vertex AI — Singleton)
// ============================================================================

let _aiClient: GoogleGenAI | null = null;

function getGoogleAI(): GoogleGenAI {
  if (_aiClient) return _aiClient;

  const project = process.env.GOOGLE_CLOUD_PROJECT;
  const location = process.env.GOOGLE_CLOUD_LOCATION;
  const useVertex = process.env.GOOGLE_GENAI_USE_VERTEXAI;

  if (project && location && useVertex?.toLowerCase() === 'true') {
    console.log(`[AI Classifier] ✅ ADC + Vertex AI mode — project: ${project}, location: ${location}`);
    _aiClient = new GoogleGenAI({
      vertexai: true,
      project,
      location,
    });
  } else {
    // Fallback: API Key (legacy)
    const apiKey = process.env.GOOGLE_CLOUD_API_KEY;
    if (!apiKey) {
      throw new Error(
        '[AI Classifier] Sin credenciales. Configura ADC (GOOGLE_CLOUD_PROJECT + GOOGLE_GENAI_USE_VERTEXAI=True) ' +
        'o establece GOOGLE_CLOUD_API_KEY como fallback.'
      );
    }
    console.warn('[AI Classifier] ⚠️ Fallback: usando GOOGLE_CLOUD_API_KEY (no ADC)');
    _aiClient = new GoogleGenAI({ apiKey });
  }

  return _aiClient;
}

/**
 * Callable: Clasificar la categoría de una solicitud del Eje 3.
 *
 * @param text - Descripción del problema/servicio del cliente
 * @param audioText - Transcripción opcional del video de 10s de urgencia
 */
export const classifyRequestCategory = functions.https.onCall(
  { region: REGION },
  async (request) => {
    const { text, audioText } = request.data;

    if (!text && !audioText) {
      throw new functions.https.HttpsError('invalid-argument', 'Se requiere texto o audio para clasificar.');
    }

    const inputText = `${text || ''}\n${audioText ? `Transcripción de video: ${audioText}` : ''}`.trim();

    try {
      const result = await classifyWithGeminiSDK(inputText);
      console.log(`[AI Classifier] ✅ Result: ${JSON.stringify(result)}`);
      return { success: true, data: result };
    } catch (error) {
      console.error('[AI Classifier] Error:', error);
      return {
        success: false,
        error: 'No se pudo clasificar la solicitud',
        data: { category: null, confidence: 0 },
      };
    }
  }
);

/**
 * Firestore Trigger: Cuando se crea una Request (Eje 3), clasificar automáticamente
 * y alertar freelancers cercanos.
 */
export const onRequestCreated_Classify = functions.firestore
  .document(`${COLLECTIONS.REQUESTS}/{requestId}`)
  .onCreate(async (snap) => {
    const data = snap.data();
    const requestId = snap.id;

    if (!data.description) {
      console.log(`[AI Classifier] No description for request ${requestId}`);
      return;
    }

    console.log(`[AI Classifier] Classifying request ${requestId}: "${data.description.substring(0, 50)}..."`);

    try {
      // 1. Clasificar con Gemini
      const inputText = `${data.title || ''}\n${data.description}`;
      const result = await classifyWithGeminiSDK(inputText);

      if (result.category) {
        // 2. Mapear categoría al ID interno
        const categoryId = CATEGORY_MAP[result.category.toLowerCase()] || result.category.toLowerCase();

        // 3. Actualizar el documento con la clasificación
        await snap.ref.update({
          category: categoryId,
          aiCategoryConfidence: result.confidence,
          urgency: result.urgency || data.urgency || 'NORMAL',
          status: 'MATCHING',
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });

        console.log(`[AI Classifier] ✅ Request ${requestId}: category=${categoryId}, confidence=${result.confidence}`);

        // 4. Buscar freelancers cercanos por geohash y notificar
        if (data.location?.lat && data.location?.lng) {
          await alertNearbyFreelancers(
            requestId,
            data.title || 'Nueva solicitud',
            categoryId,
            result.category || categoryId,
            data.location.lat,
            data.location.lng,
          );
        }
      }
    } catch (error) {
      console.error(`[AI Classifier] Error classifying request ${requestId}:`, error);
      // No bloqueamos la creación si la IA falla
      await snap.ref.update({
        status: 'OPEN',
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    }
  });

// ─── Gemini SDK Call (ADC + Vertex AI) ───────────────────────────────────────

interface ClassificationResult {
  category: string | null;
  subcategory: string | null;
  urgency: string;
  confidence: number;
  reasoning?: string;
}

/**
 * Llama a Gemini 1.5 Flash via Google Gen AI SDK.
 * Autenticación: ADC (Vertex AI) — sin API keys en texto plano.
 */
async function classifyWithGeminiSDK(text: string): Promise<ClassificationResult> {
  const ai = getGoogleAI();

  const prompt = `${SYSTEM_PROMPT}\n\nDescripción del servicio del usuario:\n"""${text}"""`;

  const response = await ai.models.generateContent({
    model: 'gemini-1.5-flash',
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    config: {
      temperature: 0.1,
      topP: 0.8,
      maxOutputTokens: 200,
      responseMimeType: 'application/json',
    },
  });

  const textContent = response.text;

  if (!textContent) {
    console.error('[AI Classifier] Empty response from Gemini');
    return { category: null, subcategory: null, urgency: 'NORMAL', confidence: 0 };
  }

  return parseGeminiResponse(textContent);
}

function parseGeminiResponse(text: string): ClassificationResult {
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    console.warn('[AI Classifier] No JSON found in response:', text);
    return { category: null, subcategory: null, urgency: 'NORMAL', confidence: 0 };
  }

  try {
    const parsed = JSON.parse(jsonMatch[0]);

    const category = CATEGORIES.find(c =>
      c.toLowerCase() === (parsed.category || '').toLowerCase().trim()
    ) || parsed.category?.toLowerCase() || null;

    return {
      category: category || null,
      subcategory: parsed.subcategory || null,
      urgency: ['LOW', 'NORMAL', 'HIGH', 'URGENT'].includes(parsed.urgency)
        ? parsed.urgency : 'NORMAL',
      confidence: typeof parsed.confidence === 'number'
        ? Math.min(parsed.confidence, 1.0) : 0.5,
      reasoning: parsed.reasoning || undefined,
    };
  } catch {
    console.warn('[AI Classifier] JSON parse error:', text);
    return { category: null, subcategory: null, urgency: 'NORMAL', confidence: 0 };
  }
}

// ─── Geohash Alert System (sin cambios — lógica intacta) ──────────────────────

/**
 * Busca freelancers cercanos (5km) por geohash y les envía push notification.
 */
async function alertNearbyFreelancers(
  requestId: string,
  title: string,
  categoryId: string,
  categoryLabel: string,
  lat: number,
  lng: number,
): Promise<void> {
  const { coverRadius, haversineKm } = await import('../geo/geohashUtils');

  const hashes = coverRadius(lat, lng, 5, 5); // 5km radius, precision 5
  const db = admin.firestore();

  const hashBatches: string[][] = [];
  for (let i = 0; i < hashes.length; i += 30) {
    hashBatches.push(hashes.slice(i, i + 30));
  }

  const notifiedIds: string[] = [];

  for (const batch of hashBatches) {
    const snapshot = await db
      .collection(COLLECTIONS.USERS)
      .where('role', '==', 'FREELANCE')
      .where('isActive', '==', true)
      .where('location.geohash', 'in', batch)
      .where('freelancerAvailability', '==', 'AVAILABLE')
      .limit(50)
      .get();

    for (const doc of snapshot.docs) {
      const data = doc.data();
      const fLat = data.location?.lat;
      const fLng = data.location?.lng;

      if (fLat == null || fLng == null) continue;

      const dist = haversineKm(lat, lng, fLat, fLng);
      if (dist > 5) continue;

      const skills: string[] = data.freelancerSkills || [];
      if (categoryId && categoryId !== 'otro') {
        const hasSkill = skills.some(s => s.toLowerCase() === categoryId.toLowerCase());
        if (!hasSkill) continue;
      }

      notifiedIds.push(doc.id);
    }
  }

  if (notifiedIds.length > 0) {
    await db.collection(COLLECTIONS.REQUESTS).doc(requestId).update({
      matchedFreelancerIds: notifiedIds,
    });

    await sendPushToMany(
      notifiedIds,
      `🔔 ${categoryLabel} — ${title}`,
      `Un cliente necesita ${categoryLabel} cerca de ti. ¡Envía tu cotización!`,
      {
        type: 'NEW_REQUEST',
        requestId,
        category: categoryId,
        screen: 'request',
      },
    );

    console.log(`[AI Classifier] 📢 Notified ${notifiedIds.length} freelancers for request ${requestId}`);
  } else {
    console.log(`[AI Classifier] No freelancers found near (${lat}, ${lng}) for category ${categoryId}`);
  }
}
