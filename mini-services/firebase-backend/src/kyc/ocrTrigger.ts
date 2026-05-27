/**
 * ANBAY Servicios — OCR Trigger (Cloud Function) — FASE 1 COMPLETA
 *
 * Se dispara cuando se sube un documento al Storage path:
 *   kyc-documents/{userId}/front.jpg  o  back.jpg
 *
 * Flujo:
 *   Storage Upload → Vision API (TEXT_DETECTION) → parseOCRResult() → Firestore /users/{userId}
 *   Si el OCR tiene confidence >= 0.4 → kycStatus: 'approved' automáticamente
 *
 * Autenticación: ADC (Application Default Credentials) — el SDK hereda
 * credenciales del sistema. En Cloud Functions, ADC está disponible automáticamente.
 *
 * Variables requeridas:
 *   GOOGLE_CLOUD_PROJECT     → "anbay-servicios-497514"
 *   GOOGLE_CLOUD_LOCATION    → "global"
 *   GOOGLE_GENAI_USE_VERTEXAI → "True"
 */

import * as functions from 'firebase-functions/v2';
import * as admin from 'firebase-admin';
import { getFirestore } from '../config/firestore';
import { parseOCRResult } from './documentParser';
import { COLLECTIONS } from '../types';
import type { OCRResult, KYCStatus } from '../types';

const BUCKET_NAME =
  process.env.STORAGE_BUCKET || 'anbay-servicios.firebasestorage.app';

// ============================================================================
// ADC / Token Management
// ============================================================================

/**
 * Detecta si el entorno tiene ADC configurado para autenticación IAM.
 */
function isADCConfigured(): boolean {
  const project = process.env.GOOGLE_CLOUD_PROJECT;
  const location = process.env.GOOGLE_CLOUD_LOCATION;
  const useVertex = process.env.GOOGLE_GENAI_USE_VERTEXAI;
  return !!(project && location && useVertex?.toLowerCase() === 'true');
}

/**
 * Obtiene headers de autenticación para Vision API.
 * Prioriza ADC (OAuth2 token) sobre API Key legacy.
 */
async function getAuthHeaders(): Promise<Record<string, string>> {
  if (isADCConfigured()) {
    try {
      // Cloud Functions tienen ADC disponible automáticamente
      const { GoogleAuth } = await import('@google-cloud/auth/build/src/auth');
      const auth = new GoogleAuth({
        scopes: 'https://www.googleapis.com/auth/cloud-platform',
      });
      const client = await auth.getClient();
      const token = await client.getAccessToken();
      console.log('[OCR] 🔐 Autenticando con ADC (Application Default Credentials)');
      return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token.token}`,
      };
    } catch (importError) {
      console.warn('[OCR] @google-cloud/auth not available:', importError);
      // Fall through to API key
    }
  }

  // Fallback: API Key
  const apiKey = process.env.GOOGLE_CLOUD_API_KEY;
  if (apiKey) {
    console.warn('[OCR] ⚠️ Fallback: usando GOOGLE_CLOUD_API_KEY (no ADC)');
    return { 'Content-Type': 'application/json' };
  }

  throw new Error(
    '[OCR] Sin credenciales. Configura ADC o establece GOOGLE_CLOUD_API_KEY.'
  );
}

// ─── Cloud Function ──────────────────────────────────────────────────────────

/**
 * Cloud Function: OCR de documentos KYC
 *
 * Trigger: Firebase Storage upload en la ruta `kyc-documents/{userId}/{filename}`
 * Procesa: Imágenes (front/back de cédula) con Google Cloud Vision API
 * Output: Actualiza /users/{userId}/kyc en Firestore
 * Auto-approve: Si confidence >= 0.4 y se detectaron campos, marca kycStatus='approved'
 */
export const onDocumentUploaded = functions.storage
  .object()
  .onFinalize(async (object) => {
    const filePath = object.name;
    if (!filePath) return;

    console.log(`[OCR] File uploaded: ${filePath}`);

    const contentType = object.contentType || '';
    if (!contentType.startsWith('image/')) {
      console.log(`[OCR] Skipping non-image file: ${contentType}`);
      return;
    }

    const pathParts = filePath.split('/');
    if (pathParts.length !== 3 || pathParts[0] !== 'kyc-documents') {
      console.log(`[OCR] Skipping non-KYC path: ${filePath}`);
      return;
    }

    const userId = pathParts[1];
    const fileName = pathParts[2].toLowerCase();

    const side =
      fileName.includes('front') || fileName.includes('frente')
        ? 'front'
        : fileName.includes('back') || fileName.includes('reverso')
          ? 'back'
          : null;

    if (!side) {
      console.log(`[OCR] Cannot determine side for: ${fileName}`);
      return;
    }

    try {
      // Step 1: Llamar a Google Cloud Vision API usando ADC
      const gcsUri = `gs://${BUCKET_NAME}/${filePath}`;
      const visionResult = await callVisionAPI(gcsUri);

      if (!visionResult || visionResult.length === 0) {
        console.log('[OCR] No text detected in image');
        await updateKYCStatus(
          userId,
          'REJECTED',
          'No se detectó texto en la imagen. Intenta con mejor iluminación.',
        );
        return;
      }

      // Step 2: Concatenar todo el texto detectado
      const rawText = visionResult.map((a: VisionAnnotation) => a.description).join('\n');
      console.log(`[OCR] Raw text length: ${rawText.length} chars`);

      // Step 3: Parsear con nuestro parser colombiano/venezolano
      const ocrResult: OCRResult = parseOCRResult(rawText, gcsUri);
      console.log(
        `[OCR] Parsed: type=${ocrResult.fields.documentType}, ` +
          `number=${ocrResult.fields.documentNumber}, ` +
          `name=${ocrResult.fields.fullName}, ` +
          `confidence=${ocrResult.confidence}`,
      );

      // Step 4: Guardar resultado en Firestore y auto-approve si confidence >= 0.4
      const db = getFirestore();
      const userRef = db.collection(COLLECTIONS.USERS).doc(userId);

      const approvalThreshold = 0.4;
      const hasDocumentNumber = !!ocrResult.fields.documentNumber;
      const shouldAutoApprove = ocrResult.confidence >= approvalThreshold && hasDocumentNumber;

      const finalKycStatus: KYCStatus = shouldAutoApprove ? 'APPROVED' : 'IN_REVIEW';

      if (side === 'front') {
        await userRef.update({
          'kyc.ocrResult': ocrResult,
          'kyc.documentType': ocrResult.fields.documentType,
          'kyc.documentNumber': ocrResult.fields.documentNumber,
          'kyc.status': finalKycStatus,
          'kyc.submittedAt': admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });

        if (shouldAutoApprove) {
          await userRef.update({
            isVerified: true,
            'kyc.reviewedAt': admin.firestore.FieldValue.serverTimestamp(),
          });
          console.log(`[OCR] ✅ Auto-approved KYC for user ${userId} (confidence: ${ocrResult.confidence})`);
        }
      } else {
        await userRef.update({
          'kyc.ocrResultBack': ocrResult,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      }

      console.log(`[OCR] KYC updated for user ${userId}, side: ${side}, status: ${finalKycStatus}`);
    } catch (error) {
      console.error(`[OCR] Error processing ${filePath}:`, error);
      await updateKYCStatus(
        userId,
        'REJECTED',
        `Error procesando documento: ${error instanceof Error ? error.message : 'Unknown'}`,
      );
    }
  });

// ─── Vision API Call (ADC + IAM) ─────────────────────────────────────────────

interface VisionAnnotation {
  description: string;
  locale?: string;
}

/**
 * Llama a Google Cloud Vision API v1 usando ADC (OAuth2 IAM token).
 * No requiere API Key — usa las credenciales del servicio de forma nativa.
 *
 * Endpoint: POST https://vision.googleapis.com/v1/images:annotate
 */
async function callVisionAPI(gcsUri: string): Promise<VisionAnnotation[]> {
  const headers = await getAuthHeaders();
  const isADC = isADCConfigured();
  const endpoint = 'https://vision.googleapis.com/v1/images:annotate';
  const apiKey = process.env.GOOGLE_CLOUD_API_KEY;
  const url = isADC ? endpoint : `${endpoint}?key=${apiKey}`;

  const requestBody = {
    requests: [
      {
        image: {
          source: {
            gcsImageUri: gcsUri,
          },
        },
        features: [
          {
            type: 'TEXT_DETECTION',
            maxResults: 10,
          },
          {
            type: 'DOCUMENT_TEXT_DETECTION',
            maxResults: 1,
          },
        ],
        imageContext: {
          languageHints: ['es', 'en'],
        },
      },
    ],
  };

  console.log(`[OCR] Vision request mode: ${isADC ? 'ADC (IAM)' : 'API Key'}`);

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(requestBody),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`[OCR] Vision API error ${response.status}: ${errorText}`);
    throw new Error(`Vision API error: ${response.status}`);
  }

  const data = await response.json();

  if (!data.responses || data.responses.length === 0) {
    return [];
  }

  const resp = data.responses[0];

  if (resp.fullTextAnnotation?.text) {
    return [{ description: resp.fullTextAnnotation.text }];
  }

  if (resp.textAnnotations && resp.textAnnotations.length > 0) {
    return resp.textAnnotations.map((a: { description?: string; locale?: string }) => ({
      description: a.description || '',
      locale: a.locale || undefined,
    }));
  }

  return [];
}

// ─── Helpers ────────────────────────────────────────────────────────────────

async function updateKYCStatus(
  userId: string,
  status: KYCStatus,
  reason?: string,
): Promise<void> {
  const db = getFirestore();
  const update: Record<string, unknown> = {
    'kyc.status': status,
    'kyc.reviewedAt': admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  };

  if (reason) {
    update['kyc.rejectionReason'] = reason;
  }

  await db.collection(COLLECTIONS.USERS).doc(userId).update(update);
}
