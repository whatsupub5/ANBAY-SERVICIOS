import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuthAsync } from "@/lib/auth-guard";

// Firebase Storage configuration
const STORAGE_BUCKET = process.env.FIREBASE_STORAGE_BUCKET || "anbay-servicios.firebasestorage.app";

// ============================================================================
// ADC / Token Management
// ============================================================================

function isADCConfigured(): boolean {
  const project = process.env.GOOGLE_CLOUD_PROJECT;
  const location = process.env.GOOGLE_CLOUD_LOCATION;
  const useVertex = process.env.GOOGLE_GENAI_USE_VERTEXAI;
  return !!(project && location && useVertex?.toLowerCase() === 'true');
}

async function getADCAccessToken(): Promise<string | null> {
  if (!isADCConfigured()) return null;
  try {
    const { GoogleAuth } = await import('@google-cloud/auth/build/src/auth' as string).catch(() => ({ GoogleAuth: null })) as any;
    const auth = new GoogleAuth({ scopes: 'https://www.googleapis.com/auth/cloud-platform' });
    const client = await auth.getClient();
    const token = await client.getAccessToken();
    return token.token || null;
  } catch (importError) {
    console.warn('[OCR API] @google-cloud/auth not available for ADC token fetch:', importError);
    return null;
  }
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const adcToken = await getADCAccessToken();
  if (adcToken) {
    console.log('[OCR API] Autenticando con ADC (Application Default Credentials)');
    return { 'Content-Type': 'application/json', 'Authorization': `Bearer ${adcToken}` };
  }
  const apiKey = process.env.GOOGLE_CLOUD_API_KEY;
  if (apiKey) {
    console.warn('[OCR API] Fallback: usando GOOGLE_CLOUD_API_KEY (no ADC)');
    return { 'Content-Type': 'application/json' };
  }
  throw new Error('[OCR API] Sin credenciales. Configura ADC o GOOGLE_CLOUD_API_KEY.');
}

// ============================================================================
// Document Parser — Colombian & Venezuelan ID Cards
// ============================================================================

const PATTERNS = {
  colombianCC: /\b(\d{6,10})\b/,
  colombianCE: /\b([A-Z]?\d{6,8})\b/,
  venezuelanPP: /\b([VEP])[-\s]?(\d{6,9})\b/i,
  namePrefixes: ["NOMBRE", "APELLIDO", "NOMBRES", "APELLIDOS", "NAME", "PRIMER NOMBRE", "SEGUNDO NOMBRE"],
};

interface OCRResult {
  rawText: string;
  fields: { documentType?: string; documentNumber?: string; fullName?: string; dateOfBirth?: string; dateOfExpiry?: string };
  confidence: number;
  processedAt: string;
}

function detectDocumentType(text: string): { type: string; confidence: number } {
  const upper = text.toUpperCase();
  const colombianSignals = ["REPÚBLICA DE COLOMBIA", "REPUBLICA DE COLOMBIA", "CÉDULA DE CIUDADANÍA", "CEDULA DE CIUDADANIA", "CÉDULA DE EXTRANJERÍA", "CEDULA DE EXTRANJERIA", "DIRECCIÓN NACIONAL", "REGISTRO CIVIL", "MINISTERIO DEL INTERIOR"];
  const venezuelanSignals = ["REPÚBLICA BOLIVARIANA", "REPUBLICA BOLIVARIANA", "CÉDULA DE IDENTIDAD", "CEDULA DE IDENTIDAD", "VENEZUELA", "SAIME", "CONSEJO NACIONAL ELECTORAL", "CNE"];
  let colombianScore = 0;
  let venezuelanScore = 0;
  for (const signal of colombianSignals) { if (upper.includes(signal)) colombianScore += 2; }
  for (const signal of venezuelanSignals) { if (upper.includes(signal)) venezuelanScore += 2; }
  const ppMatch = upper.match(PATTERNS.venezuelanPP);
  if (ppMatch) venezuelanScore += 3;
  const ccMatch = text.match(/\b\d{8,10}\b/);
  if (ccMatch && colombianScore > 0) colombianScore += 2;
  const total = colombianScore + venezuelanScore;
  if (total === 0) return { type: "CC", confidence: 0.1 };
  if (venezuelanScore > colombianScore) return { type: "PP", confidence: venezuelanScore / total };
  if (text.match(/[A-Z]\d{6,8}/)) return { type: "CE", confidence: colombianScore / total };
  return { type: "CC", confidence: colombianScore / total };
}

function extractDocumentNumber(text: string, docType: string): string | null {
  if (docType === "PP") {
    const ppMatch = text.toUpperCase().match(/\b([VEP])[-\s]?(\d{6,9})\b/);
    return ppMatch ? `${ppMatch[1]}-${ppMatch[2]}` : null;
  }
  const lines = text.split("\n").map((l) => l.trim()).filter((l) => l.length > 0);
  for (const line of lines) {
    const clean = line.replace(/[^0-9]/g, "");
    if (clean.length >= 7 && clean.length <= 10 && /^\d+$/.test(clean)) return clean;
  }
  return null;
}

function extractFullName(text: string): string | null {
  const lines = text.split("\n").map((l) => l.trim()).filter((l) => l.length > 0);
  for (const line of lines) {
    const upper = line.toUpperCase();
    if (PATTERNS.namePrefixes.some((prefix) => upper.includes(prefix))) continue;
    const words = line.split(/\s+/).filter((w) => w.length > 2);
    const nameWords = words.filter((w) => /^[A-ZÁÉÍÓÚÑÜ]+$/i.test(w));
    if (nameWords.length >= 2 && nameWords.length <= 5) return nameWords.join(" ");
  }
  return null;
}

function extractDates(text: string): { dateOfBirth?: string; dateOfExpiry?: string } {
  const result: { dateOfBirth?: string; dateOfExpiry?: string } = {};
  const dateRegex = /(\d{2})[\/\-](\d{2})[\/\-](\d{4})/g;
  const matches: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = dateRegex.exec(text)) !== null) {
    matches.push(`${match[3]}-${match[2]}-${match[1]}`);
  }
  if (matches.length >= 1) result.dateOfBirth = matches[0];
  if (matches.length >= 2) result.dateOfExpiry = matches[1];
  return result;
}

function parseOCRResult(rawText: string): OCRResult {
  const { type, confidence } = detectDocumentType(rawText);
  return {
    rawText,
    fields: { documentType: type, documentNumber: extractDocumentNumber(rawText, type) ?? undefined, fullName: extractFullName(rawText) ?? undefined, ...extractDates(rawText) },
    confidence,
    processedAt: new Date().toISOString(),
  };
}

// ============================================================================
// Vision API Call
// ============================================================================

interface VisionAnnotation { description: string; locale?: string; }

async function callVisionAPI(imageData: { imageUri?: string; base64?: string }): Promise<VisionAnnotation[]> {
  const headers = await getAuthHeaders();
  const isADC = isADCConfigured();
  const endpoint = 'https://vision.googleapis.com/v1/images:annotate';
  const apiKey = process.env.GOOGLE_CLOUD_API_KEY;
  const url = isADC ? endpoint : `${endpoint}?key=${apiKey}`;

  let requestImage: Record<string, unknown>;
  if (imageData.imageUri) {
    requestImage = { source: { gcsImageUri: imageData.imageUri } };
  } else {
    requestImage = { content: imageData.base64 };
  }

  const requestBody = {
    requests: [{
      image: requestImage,
      features: [{ type: "TEXT_DETECTION", maxResults: 10 }, { type: "DOCUMENT_TEXT_DETECTION", maxResults: 1 }],
      imageContext: { languageHints: ["es", "en"] },
    }],
  };

  const response = await fetch(url, { method: "POST", headers, body: JSON.stringify(requestBody) });
  if (!response.ok) {
    const errorText = await response.text();
    console.error(`[OCR API] Vision API error ${response.status}: ${errorText}`);
    if (response.status === 401 || response.status === 403) throw new Error('Credenciales no autorizadas para Vision API.');
    throw new Error(`Vision API error: ${response.status}`);
  }

  const data = await response.json();
  if (!data.responses || data.responses.length === 0) return [];
  const resp = data.responses[0];
  if (resp.fullTextAnnotation?.text) return [{ description: resp.fullTextAnnotation.text }];
  if (resp.textAnnotations && resp.textAnnotations.length > 0) return resp.textAnnotations.map((a: { description?: string; locale?: string }) => ({ description: a.description || "", locale: a.locale || undefined }));
  return [];
}

// ============================================================================
// API Route Handler
// ============================================================================

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return (auth as any).response;
    const userId = (auth as any).user.userId;

    const body = await request.json();
    const { imageBase64, imageUri } = body;

    if (!imageBase64 && !imageUri) {
      return NextResponse.json({ success: false, error: "Se requiere imageBase64 o imageUri." }, { status: 400 });
    }

    console.log(`[OCR API] Processing document for user ${userId}`);

    // Step 1: Call Vision API
    const visionResult = await callVisionAPI({ imageUri: imageUri || undefined, base64: imageBase64 || undefined });
    if (!visionResult || visionResult.length === 0) {
      return NextResponse.json({ success: false, error: "No se detectó texto en la imagen." });
    }

    // Step 2: Parse OCR
    const rawText = visionResult.map((a) => a.description).join("\n");
    const ocrResult = parseOCRResult(rawText);

    console.log(`[OCR API] Parsed: type=${ocrResult.fields.documentType}, number=${ocrResult.fields.documentNumber}, confidence=${ocrResult.confidence}`);

    // Step 3: Construct Firebase Storage URL
    const storageBasePath = `gs://${STORAGE_BUCKET}/kyc-documents/${userId}`;
    const documentUrl = imageUri || `${storageBasePath}/front/uploaded_${Date.now()}.jpg`;

    // Step 4: Update KYC in database — always IN_REVIEW (never auto-approve)
    // Security: OCR only extracts data, approval requires ADMIN biometric step
    try {
      await db.kYCVerification.upsert({
        where: { userId },
        create: {
          userId,
          status: "IN_REVIEW",
          documentType: ocrResult.fields.documentType,
          documentNumber: ocrResult.fields.documentNumber,
          documentFrontUrl: documentUrl,
          submittedAt: new Date(),
        },
        update: {
          documentType: ocrResult.fields.documentType,
          documentNumber: ocrResult.fields.documentNumber,
          documentFrontUrl: documentUrl,
          submittedAt: new Date(),
        },
      });
    } catch (dbError) {
      console.warn("[OCR API] DB update failed (non-blocking):", dbError);
    }

    return NextResponse.json({
      success: true,
      data: {
        ocrResult,
        kycStatus: "IN_REVIEW",
        autoApproved: false,
        message: `Documento procesado. Confianza: ${Math.round(ocrResult.confidence * 100)}%. Los datos serán verificados por un administrador.`,
      },
    });
  } catch (error) {
    console.error("[OCR API] Error:", error);
    return NextResponse.json({ success: false, error: "Error interno del servidor." }, { status: 500 });
  }
}
