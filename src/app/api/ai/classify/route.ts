import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { haversineDistanceKm } from "@/lib/geospatial";
import { generateWithGemini, getGoogleAI } from "@/lib/google-ai";

/**
 * POST /api/ai/classify
 *
 * ANBAY Servicios — FASE 3: Clasificación Automática de Solicitudes (Eje 3)
 *
 * Cuando un cliente publica "Necesito un servicio", este endpoint:
 * 1. Envía la descripción a Gemini 1.5 Flash (Google Gen AI SDK)
 * 2. Recibe la categoría clasificada (Electricidad, Plomería, etc.)
 * 3. Busca freelancers calificados en un radio de 5km por geohash
 * 4. Retorna la clasificación + freelancers cercanos para alerta
 *
 * Autenticación: ADC (Application Default Credentials) via Vertex AI.
 * Fallback: GOOGLE_CLOUD_API_KEY (legacy REST API).
 */

// ============================================================================
// Constants
// ============================================================================

const CATEGORIES = [
  "Electricidad", "Plomería", "Pintura", "Mecánica", "Limpieza",
  "Construcción", "Cocina", "Transporte", "Tecnología", "Seguridad", "Jardinería",
] as const;

const CATEGORY_MAP: Record<string, string> = {
  electricidad: "electricidad",
  plomeria: "plomeria",
  "plomería": "plomeria",
  pintura: "pintura",
  mecanica: "mecanica",
  "mecánica": "mecanica",
  limpieza: "limpieza",
  construccion: "construccion",
  "construcción": "construccion",
  cocina: "cocina",
  catering: "cocina",
  transporte: "transporte",
  mudanza: "transporte",
  tecnologia: "tecnologia",
  "tecnología": "tecnologia",
  soporte: "tecnologia",
  seguridad: "seguridad",
  jardineria: "jardineria",
  "jardinería": "jardineria",
  refrigeracion: "plomeria",
  "refrigeración": "plomeria",
};

const SYSTEM_PROMPT = `Eres un clasificador de servicios para ANBAY Servicios, un marketplace de servicios en la frontera Colombia-Venezuela.

Categorías disponibles:
${CATEGORIES.map((c, i) => `${i + 1}. ${c}`).join("\n")}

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
// Gemini Classification (via SDK — ADC / Vertex AI)
// ============================================================================

interface ClassificationResult {
  category: string | null;
  subcategory: string | null;
  urgency: string;
  confidence: number;
  reasoning?: string;
}

async function classifyWithGemini(text: string): Promise<ClassificationResult> {
  const prompt = `${SYSTEM_PROMPT}\n\nDescripción del servicio del usuario:\n"""${text}"""`;

  try {
    // Use the SDK — authenticates via ADC or fallback API key automatically
    const textContent = await generateWithGemini(prompt);
    console.log(`[AI Classify] Gemini SDK response (${getGoogleAI().mode} mode): ${textContent.substring(0, 100)}...`);
    return parseGeminiResponse(textContent);
  } catch (sdkError) {
    console.error(`[AI Classify] Gemini SDK failed (${getGoogleAI().mode}):`, sdkError);
    throw sdkError;
  }
}

function parseGeminiResponse(text: string): ClassificationResult {
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    return { category: null, subcategory: null, urgency: "NORMAL", confidence: 0 };
  }

  try {
    const parsed = JSON.parse(jsonMatch[0]);

    const category =
      CATEGORIES.find(
        (c) => c.toLowerCase() === (parsed.category || "").toLowerCase().trim()
      ) || parsed.category?.toLowerCase() || null;

    return {
      category: category || null,
      subcategory: parsed.subcategory || null,
      urgency: ["LOW", "NORMAL", "HIGH", "URGENT"].includes(parsed.urgency)
        ? parsed.urgency
        : "NORMAL",
      confidence: typeof parsed.confidence === "number"
        ? Math.min(parsed.confidence, 1.0)
        : 0.5,
      reasoning: parsed.reasoning || undefined,
    };
  } catch {
    return { category: null, subcategory: null, urgency: "NORMAL", confidence: 0 };
  }
}

// ============================================================================
// Nearby Freelancer Search (5km radius)
// ============================================================================

interface NearbyFreelancer {
  profileId: string;
  userId: string;
  name?: string;
  avatarUrl?: string;
  rating: number;
  totalJobs: number;
  distance: number;
  headline?: string;
}

async function findNearbyFreelancers(
  latitude: number,
  longitude: number,
  category?: string,
  radiusKm: number = 5
): Promise<NearbyFreelancer[]> {
  const allFreelancers = await db.freelancerProfile.findMany({
    where: {
      isVerified: true,
      availability: "AVAILABLE",
      latitude: { not: null },
      longitude: { not: null },
    },
    include: {
      user: {
        select: { id: true, name: true, avatarUrl: true, locationName: true },
      },
    },
  });

  return allFreelancers
    .filter((f) => {
      if (!f.latitude || !f.longitude) return false;

      // Category filter
      if (category && category !== "otro") {
        const skills: string[] = JSON.parse(f.skills || "[]");
        if (!skills.some((s) => s.toLowerCase() === category.toLowerCase())) return false;
      }

      // Distance filter
      const distance = haversineDistanceKm(latitude, longitude, f.latitude, f.longitude);
      return distance <= radiusKm;
    })
    .map((f) => ({
      profileId: f.id,
      userId: f.userId,
      name: f.user?.name ?? undefined,
      avatarUrl: f.user?.avatarUrl ?? undefined,
      rating: f.rating,
      totalJobs: f.totalJobs,
      distance: Math.round(
        haversineDistanceKm(latitude, longitude, f.latitude!, f.longitude!) * 10
      ) / 10,
      headline: f.headline ?? undefined,
    }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 20);
}

// ============================================================================
// API Route Handler
// ============================================================================

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { text, title, description, category: userCategory, latitude, longitude } = body;

    // Support both 'text' field and 'title'+'description' fields
    const inputText = text || `${title || ""} ${description || ""}`.trim();

    if (!inputText) {
      return NextResponse.json(
        { success: false, error: "Se requiere texto para clasificar." },
        { status: 400 }
      );
    }

    console.log(`[AI Classify] Classifying: "${inputText.substring(0, 80)}..."`);

    // Step 1: Classify with Gemini
    let classification: ClassificationResult;

    try {
      classification = await classifyWithGemini(inputText);
    } catch (aiError) {
      console.error("[AI Classify] AI failed, using user category:", aiError);

      // Fallback: use the user's manually selected category
      const fallbackCategory = userCategory || "otro";
      const categoryLabel = CATEGORIES.find(
        (c) => c.toLowerCase() === fallbackCategory.toLowerCase()
      ) || "Otro";

      classification = {
        category: fallbackCategory,
        subcategory: null,
        urgency: "NORMAL",
        confidence: 0.5,
        reasoning: "Fallback: IA no disponible, se usa categoría manual del usuario.",
      };

      console.log(`[AI Classify] Fallback to user category: ${fallbackCategory}`);
    }

    // Map category to internal ID
    const categoryId = classification.category
      ? CATEGORY_MAP[classification.category.toLowerCase()] || classification.category.toLowerCase()
      : userCategory || "otro";

    const categoryLabel =
      CATEGORIES.find((c) => c.toLowerCase() === categoryId) || categoryId;

    console.log(
      `[AI Classify] ✅ Result: category=${categoryLabel}, ` +
      `urgency=${classification.urgency}, ` +
      `confidence=${classification.confidence}`
    );

    // Step 2: Find nearby freelancers (5km radius)
    let nearbyFreelancers: NearbyFreelancer[] = [];

    if (latitude && longitude) {
      try {
        nearbyFreelancers = await findNearbyFreelancers(
          parseFloat(latitude),
          parseFloat(longitude),
          categoryId
        );
        console.log(
          `[AI Classify] 📍 Found ${nearbyFreelancers.length} nearby freelancers in 5km`
        );
      } catch (geoError) {
        console.warn("[AI Classify] Geosearch failed (non-blocking):", geoError);
      }
    }

    // Step 2b: Send real push notifications to nearby freelancers
    if (nearbyFreelancers.length > 0) {
      try {
        const freelancerUserIds = nearbyFreelancers.map((f) => f.userId);
        const pushUrl = `/api/push/send`;
        await fetch(pushUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userIds: freelancerUserIds,
            title: `🔔 ${categoryLabel} — ${title || "Nueva solicitud"}`,
            body: `Un cliente necesita ${categoryLabel} cerca de ti. Envía tu cotización ahora.`,
            data: {
              type: "NEW_REQUEST",
              category: categoryId,
              screen: "request",
            },
          }),
        });
        console.log(`[AI Classify] 📢 Push notification sent to ${freelancerUserIds.length} freelancers`);
      } catch (pushError) {
        console.warn("[AI Classify] Push notification failed (non-blocking):", pushError);
      }
    }

    // Step 3: Return combined result
    return NextResponse.json({
      success: true,
      data: {
        classification: {
          category: categoryLabel,
          categoryId,
          subcategory: classification.subcategory,
          urgency: classification.urgency,
          confidence: classification.confidence,
          reasoning: classification.reasoning,
        },
        geospatial: {
          searchRadiusKm: 5,
          nearbyFreelancersCount: nearbyFreelancers.length,
          nearbyFreelancers: nearbyFreelancers,
          alerted: nearbyFreelancers.length > 0,
        },
        message: classification.category
          ? `🤖 IA clasificó como "${categoryLabel}" (${Math.round(classification.confidence * 100)}% confianza). ${nearbyFreelancers.length} técnicos alertados en 5km.`
          : `⚠️ No se pudo clasificar automáticamente. Categoría: ${categoryLabel}. ${nearbyFreelancers.length} técnicos disponibles.`,
      },
    });
  } catch (error) {
    console.error("[AI Classify] Error:", error);
    return NextResponse.json(
      { success: false, error: "Error interno del servidor." },
      { status: 500 }
    );
  }
}
