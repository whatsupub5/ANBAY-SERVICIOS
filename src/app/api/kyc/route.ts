import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuthAsync, requireRole } from "@/lib/auth-guard";

/**
 * GET /api/kyc — Get KYC verification status. Requires JWT auth.
 * POST /api/kyc — Submit KYC documents. Requires JWT auth.
 *   - document/liveness steps: Any authenticated user
 *   - biometric step: ADMIN only (system endpoint)
 */
export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;
    const userId = auth.user.userId;

    const kyc = await db.kYCVerification.findUnique({ where: { userId } });

    if (!kyc) {
      return NextResponse.json({
        success: true,
        data: {
          status: "NOT_STARTED",
          submittedAt: null,
          reviewedAt: null,
          steps: { documentUpload: false, livenessDetection: false, biometricMatch: false, review: false },
        },
      });
    }

    const steps = {
      documentUpload: !!(kyc.documentType && kyc.documentNumber && kyc.documentFrontUrl),
      livenessDetection: !!kyc.livenessPhotoUrl,
      biometricMatch: kyc.biometricMatch !== null && kyc.biometricMatch !== undefined,
      review: ["APPROVED", "REJECTED"].includes(kyc.status),
    };

    return NextResponse.json({
      success: true,
      data: {
        id: kyc.id,
        status: kyc.status,
        documentType: kyc.documentType,
        documentNumber: kyc.documentNumber ? `${kyc.documentNumber.slice(0, 3)}***${kyc.documentNumber.slice(-2)}` : null,
        biometricMatch: kyc.biometricMatch,
        rejectionReason: kyc.rejectionReason,
        submittedAt: kyc.submittedAt,
        reviewedAt: kyc.reviewedAt,
        steps,
      },
    });
  } catch (error) {
    console.error("[KYC:Get] Error:", error);
    return NextResponse.json({ success: false, error: "Error interno del servidor." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;
    const userId = auth.user.userId;

    const body = await request.json();
    const {
      step,
      documentType,
      documentNumber,
      documentFrontUrl,
      documentBackUrl,
      livenessPhotoUrl,
      livenessVideoUrl,
      biometricMatch,
    } = body;

    // Step 3 (biometric) requires ADMIN role — it auto-approves KYC
    if (step === "biometric") {
      const roleCheck = requireRole(auth.user, ["ADMIN"]);
      if (!roleCheck.ok) return roleCheck.response;
    }

    const user = await db.user.findUnique({ where: { id: userId } });
    if (!user) {
      return NextResponse.json({ success: false, error: "Usuario no encontrado." }, { status: 404 });
    }

    // Step 1: Document upload
    if (step === "document") {
      if (!documentType || !documentNumber || !documentFrontUrl) {
        return NextResponse.json({ success: false, error: "Tipo de documento, número y foto frontal son obligatorios." }, { status: 400 });
      }
      const validTypes = ["CC", "CE", "PASSPORT"];
      if (!validTypes.includes(documentType)) {
        return NextResponse.json({ success: false, error: `Tipo de documento inválido. Use: ${validTypes.join(", ")}` }, { status: 400 });
      }

      const kyc = await db.kYCVerification.upsert({
        where: { userId },
        create: { userId, status: "PENDING", documentType, documentNumber, documentFrontUrl, documentBackUrl: documentBackUrl || null },
        update: { documentType, documentNumber, documentFrontUrl, documentBackUrl: documentBackUrl || undefined, status: "PENDING" },
      });

      return NextResponse.json({ success: true, data: { step: "document", status: kyc.status }, message: "Documento cargado exitosamente." });
    }

    // Step 2: Liveness detection
    if (step === "liveness") {
      if (!livenessPhotoUrl) {
        return NextResponse.json({ success: false, error: "La foto de verificación es obligatoria." }, { status: 400 });
      }

      const kyc = await db.kYCVerification.upsert({
        where: { userId },
        create: { userId, status: "IN_REVIEW", livenessPhotoUrl, livenessVideoUrl: livenessVideoUrl || null, submittedAt: new Date() },
        update: { livenessPhotoUrl, livenessVideoUrl: livenessVideoUrl || undefined, status: "IN_REVIEW", submittedAt: new Date() },
      });

      return NextResponse.json({ success: true, data: { step: "liveness", status: kyc.status }, message: "Verificación de vida completada." });
    }

    // Step 3: Biometric match (ADMIN only — verified above)
    if (step === "biometric") {
      if (biometricMatch === undefined || biometricMatch === null) {
        return NextResponse.json({ success: false, error: "El porcentaje de coincidencia biométrica es obligatorio." }, { status: 400 });
      }

      const THRESHOLD = 85;
      const willApprove = biometricMatch >= THRESHOLD;

      const kyc = await db.kYCVerification.upsert({
        where: { userId },
        create: { userId, status: willApprove ? "APPROVED" : "REJECTED", biometricMatch, reviewedAt: new Date(), submittedAt: new Date() },
        update: {
          biometricMatch,
          status: willApprove ? "APPROVED" : "REJECTED",
          reviewedAt: new Date(),
          rejectionReason: willApprove ? null : `Coincidencia biométrica ${biometricMatch}% es menor al umbral requerido (${THRESHOLD}%).`,
        },
      });

      if (willApprove) {
        await db.user.update({ where: { id: userId }, data: { isVerified: true } });
        const freelancerProfile = await db.freelancerProfile.findUnique({ where: { userId } });
        if (freelancerProfile) {
          await db.freelancerProfile.update({ where: { userId }, data: { isVerified: true } });
        }
      }

      return NextResponse.json({
        success: true,
        data: { step: "biometric", status: kyc.status, biometricMatch: kyc.biometricMatch, threshold: THRESHOLD, rejectionReason: kyc.rejectionReason },
        message: willApprove ? `Verificación aprobada con ${biometricMatch}% de coincidencia.` : `Verificación rechazada. Coincidencia: ${biometricMatch}%.`,
      });
    }

    return NextResponse.json({ success: false, error: "Step inválido. Use: document, liveness, o biometric." }, { status: 400 });
  } catch (error) {
    console.error("[KYC:Submit] Error:", error);
    return NextResponse.json({ success: false, error: "Error interno del servidor." }, { status: 500 });
  }
}
