import { NextRequest, NextResponse } from "next/server";
import path from "path";
import { writeFile, mkdir } from "fs/promises";
import { verifyRecaptcha } from "@/app/api/recaptcha/verify/route";
import { requireAuthAsync } from "@/lib/auth-guard";

const STORAGE_BUCKET = process.env.FIREBASE_STORAGE_BUCKET || "anbay-servicios.firebasestorage.app";
const FIREBASE_PROJECT = process.env.FIREBASE_PROJECT_ID || "anbay-servicios";

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");

interface UploadResponse {
  success: boolean;
  data?: {
    localUrl: string;
    storageUri: string;
    downloadUrl: string;
    filePath: string;
    fileName: string;
    fileType: string;
    fileSize: number;
    uploadedAt: string;
  };
  error?: string;
}

const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "application/pdf"];
const MAX_FILE_SIZE = 10 * 1024 * 1024;

function validateBase64(base64: string): { buffer: Buffer; mimeType: string; size: number } | null {
  let rawBase64 = base64;
  let mimeType = "image/jpeg";
  if (base64.startsWith("data:")) {
    const matches = base64.match(/^data:([^;]+);base64,(.+)$/);
    if (!matches) return null;
    mimeType = matches[1];
    rawBase64 = matches[2];
  }
  const buffer = Buffer.from(rawBase64, "base64");
  return { buffer, mimeType, size: buffer.length };
}

/**
 * POST /api/upload — Upload file to local disk (dev) and return Firebase-style URLs (future prod).
 * Requires JWT auth.
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;
    const userId = auth.user.userId;

    const body = await request.json();
    const { file: fileBase64, purpose, fileName, recaptchaToken } = body;

    if (recaptchaToken) {
      const captchaResult = await verifyRecaptcha(recaptchaToken, "KYC_UPLOAD");
      if (!captchaResult.valid) {
        return NextResponse.json<UploadResponse>({ success: false, error: "Actividad sospechosa detectada. Intenta de nuevo." }, { status: 403 });
      }
    }

    if (!fileBase64 || typeof fileBase64 !== "string") {
      return NextResponse.json<UploadResponse>({ success: false, error: "Archivo (base64) es obligatorio." }, { status: 400 });
    }

    const parsed = validateBase64(fileBase64);
    if (!parsed) {
      return NextResponse.json<UploadResponse>({ success: false, error: "Formato de archivo inválido." }, { status: 400 });
    }
    if (!ALLOWED_MIME_TYPES.includes(parsed.mimeType)) {
      return NextResponse.json<UploadResponse>({ success: false, error: `Tipo ${parsed.mimeType} no permitido.` }, { status: 400 });
    }
    if (parsed.size > MAX_FILE_SIZE) {
      return NextResponse.json<UploadResponse>({ success: false, error: `Archivo demasiado grande (${Math.round(parsed.size / 1024)}KB). Máximo: 10MB.` }, { status: 400 });
    }

    const timestamp = Date.now();
    const randomSuffix = Math.random().toString(36).substring(2, 8);
    const ext = parsed.mimeType.split("/")[1] === "jpeg" ? "jpg" : parsed.mimeType.split("/")[1];
    const safeFileName = (fileName || `doc_${timestamp}`).replace(/[^a-zA-Z0-9._-]/g, "_");
    const finalFileName = `${timestamp}_${randomSuffix}_${safeFileName}.${ext}`;

    const purposePath = purpose === "liveness" ? `kyc-documents/${userId}/liveness`
      : purpose === "document-back" ? `kyc-documents/${userId}/back`
      : purpose === "service-attachment" ? `service-attachments/${userId}`
      : `kyc-documents/${userId}/front`;

    // Security: reject path traversal attempts
    if (purposePath.includes("..") || finalFileName.includes("..")) {
      return NextResponse.json<UploadResponse>({ success: false, error: "Ruta de archivo no permitida." }, { status: 400 });
    }

    const filePath = `${purposePath}/${finalFileName}`;
    const localUrl = `/uploads/${filePath}`;
    const storageUri = `gs://${STORAGE_BUCKET}/${filePath}`;
    const downloadUrl = `https://${STORAGE_BUCKET}/${filePath}?alt=media`;

    // Save file to local disk
    try {
      const fullDir = path.join(UPLOAD_DIR, purposePath);
      await mkdir(fullDir, { recursive: true });
      const fullPath = path.join(UPLOAD_DIR, filePath);
      await writeFile(fullPath, parsed.buffer);
      console.log(`[Upload] File saved to disk: ${fullPath}`);
    } catch (fsError) {
      console.error("[Upload] File system error:", fsError);
      return NextResponse.json<UploadResponse>(
        { success: false, error: "Error al guardar el archivo en disco." },
        { status: 500 },
      );
    }

    console.log(`[Upload] userId=${userId} purpose=${purpose} file=${finalFileName} size=${parsed.size}`);

    return NextResponse.json<UploadResponse>({
      success: true,
      data: {
        localUrl,
        storageUri,
        downloadUrl,
        filePath,
        fileName: finalFileName,
        fileType: parsed.mimeType,
        fileSize: parsed.size,
        uploadedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error("[Upload] Error:", error);
    return NextResponse.json<UploadResponse>({ success: false, error: "Error interno del servidor al subir archivo." }, { status: 500 });
  }
}

/**
 * GET /api/upload — Returns storage bucket info (public).
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  searchParams.get("purpose"); // unused but prevents lint warning
  return NextResponse.json({
    success: true,
    data: {
      storageBucket: STORAGE_BUCKET,
      projectId: FIREBASE_PROJECT,
      allowedTypes: ALLOWED_MIME_TYPES,
      maxSizeBytes: MAX_FILE_SIZE,
      purposePaths: {
        "document-front": "kyc-documents/{userId}/front/",
        "document-back": "kyc-documents/{userId}/back/",
        liveness: "kyc-documents/{userId}/liveness/",
        "service-attachment": "service-attachments/{userId}/",
      },
    },
  });
}
