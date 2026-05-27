/**
 * ANBAY Servicios — Nearby Query (Cloud Functions)
 * 
 * Funciones invocables para buscar profesionales/services/jobs
 * dentro de un radio usando el sistema de geohashes.
 * 
 * Flujo de query:
 *   1. Calcular geohash del punto de consulta
 *   2. Generar hashes vecinos para cubrir el radio
 *   3. Firestore query: WHERE location.geohash IN (hashes)
 *   4. Filtrar resultados por distancia exacta (Haversine)
 *   5. Ordenar por distancia
 */

import * as functions from 'firebase-functions/v2';
import * as admin from 'firebase-admin';
import { COLLECTIONS } from '../types';
import { encode, coverRadius, haversineKm } from './geohashUtils';

const REGION = 'southamerica-east1';

// ─── Response Types ─────────────────────────────────────────────────────────

interface NearbyProfessional {
  userId: string;
  name: string;
  avatarUrl?: string;
  skills: string[];
  rating: number;
  totalJobs: number;
  availability: string;
  distance: number;
  locationName: string;
}

interface NearbyService {
  serviceId: string;
  title: string;
  category: string;
  freelancerName: string;
  freelancerAvatarUrl?: string;
  price?: number;
  rating: number;
  distance: number;
  imageUrl?: string;
}

interface NearbyJob {
  jobId: string;
  position: string;
  company: string;
  salary?: string;
  locationName: string;
  isUrgent: boolean;
  distance: number;
  postedAt: string;
}

// ─── Callable: Find Nearby Professionals ─────────────────────────────────────

/**
 * Busca freelancers activos dentro de un radio.
 * 
 * @param lat - Latitud del punto de consulta
 * @param lng - Longitud del punto de consulta
 * @param radiusKm - Radio de búsqueda (default: 5)
 * @param skills - Filtro opcional por habilidades
 * @param limit - Máximo de resultados (default: 20)
 */
export const findNearbyProfessionals = functions.https.onCall(
  { region: REGION },
  async (request) => {
    const { lat, lng, radiusKm = 5, skills = [], limit = 20 } = request.data;

    if (typeof lat !== 'number' || typeof lng !== 'number') {
      throw new functions.https.HttpsError(
        'invalid-argument',
        'lat y lng son obligatorios y deben ser numéricos.'
      );
    }

    const precision = radiusKm <= 5 ? 5 : 4;
    const hashes = coverRadius(lat, lng, radiusKm, precision);
    console.log(`[Nearby] Query: lat=${lat}, lng=${lng}, radius=${radiusKm}km, hashes=${hashes.length}`);

    const db = admin.firestore();

    // Step 1: Query freelancers with matching geohash
    // Firestore 'in' queries support max 30 items
    const hashBatches: string[][] = [];
    for (let i = 0; i < hashes.length; i += 30) {
      hashBatches.push(hashes.slice(i, i + 30));
    }

    let allResults: NearbyProfessional[] = [];

    for (const batch of hashBatches) {
      const snapshot = await db
        .collection(COLLECTIONS.USERS)
        .where('role', '==', 'FREELANCE')
        .where('isActive', '==', true)
        .where('location.geohash', 'in', batch)
        .limit(limit)
        .get();

      for (const doc of snapshot.docs) {
        const data = doc.data();
        const userLat = data.location?.lat;
        const userLng = data.location?.lng;

        if (userLat == null || userLng == null) continue;

        // Step 2: Filter by exact distance (Haversine)
        const distance = haversineKm(lat, lng, userLat, userLng);
        if (distance > radiusKm) continue;

        // Step 3: Filter by skills if provided
        if (skills.length > 0) {
          const userSkills: string[] = data.freelancerSkills || [];
          const hasMatch = skills.some(s =>
            userSkills.some(us => us.toLowerCase() === s.toLowerCase())
          );
          if (!hasMatch) continue;
        }

        allResults.push({
          userId: doc.id,
          name: data.name || data.displayName || '',
          avatarUrl: data.avatarUrl,
          skills: data.freelancerSkills || [],
          rating: data.stats?.rating || 0,
          totalJobs: data.stats?.totalJobs || 0,
          availability: data.freelancerAvailability || 'AVAILABLE',
          distance: Math.round(distance * 10) / 10,
          locationName: data.location?.name || '',
        });
      }
    }

    // Step 4: Sort by distance and limit
    allResults.sort((a, b) => a.distance - b.distance);
    allResults = allResults.slice(0, limit);

    console.log(`[Nearby] Found ${allResults.length} professionals`);
    return { success: true, data: allResults };
  }
);

// ─── Callable: Find Nearby Services ─────────────────────────────────────────

export const findNearbyServices = functions.https.onCall(
  { region: REGION },
  async (request) => {
    const { lat, lng, radiusKm = 10, category, limit = 20 } = request.data;

    if (typeof lat !== 'number' || typeof lng !== 'number') {
      throw new functions.https.HttpsError('invalid-argument', 'lat y lng requeridos.');
    }

    const hashes = coverRadius(lat, lng, radiusKm, 5);
    const db = admin.firestore();
    const hashBatches: string[][] = [];
    for (let i = 0; i < hashes.length; i += 30) {
      hashBatches.push(hashes.slice(i, i + 30));
    }

    let results: NearbyService[] = [];

    for (const batch of hashBatches) {
      let query = db
        .collection(COLLECTIONS.SERVICES)
        .where('status', '==', 'ACTIVE')
        .where('location.geohash', 'in', batch)
        .limit(limit) as admin.firestore.Query;

      if (category) {
        query = query.where('category', '==', category) as admin.firestore.Query;
      }

      const snapshot = await query.get();

      for (const doc of snapshot.docs) {
        const data = doc.data();
        const sLat = data.location?.lat;
        const sLng = data.location?.lng;
        if (sLat == null || sLng == null) continue;

        const distance = haversineKm(lat, lng, sLat, sLng);
        if (distance > radiusKm) continue;

        results.push({
          serviceId: doc.id,
          title: data.title,
          category: data.category,
          freelancerName: data.freelancerName,
          freelancerAvatarUrl: data.freelancerAvatarUrl,
          price: data.price,
          rating: data.freelancerRating || 0,
          distance: Math.round(distance * 10) / 10,
          imageUrl: data.images?.[0],
        });
      }
    }

    results.sort((a, b) => a.distance - b.distance);
    results = results.slice(0, limit);

    return { success: true, data: results };
  }
);

// ─── Callable: Find Nearby Jobs ─────────────────────────────────────────────

export const findNearbyJobs = functions.https.onCall(
  { region: REGION },
  async (request) => {
    const { lat, lng, radiusKm = 15, jobType, limit = 20 } = request.data;

    if (typeof lat !== 'number' || typeof lng !== 'number') {
      throw new functions.https.HttpsError('invalid-argument', 'lat y lng requeridos.');
    }

    const hashes = coverRadius(lat, lng, radiusKm, 4); // Precision 4 for wider area
    const db = admin.firestore();
    const hashBatches: string[][] = [];
    for (let i = 0; i < hashes.length; i += 30) {
      hashBatches.push(hashes.slice(i, i + 30));
    }

    let results: NearbyJob[] = [];

    for (const batch of hashBatches) {
      let query = db
        .collection(COLLECTIONS.JOBS)
        .where('status', '==', 'OPEN')
        .where('location.geohash', 'in', batch)
        .limit(limit) as admin.firestore.Query;

      if (jobType) {
        query = query.where('jobType', '==', jobType) as admin.firestore.Query;
      }

      const snapshot = await query.get();

      for (const doc of snapshot.docs) {
        const data = doc.data();
        const jLat = data.location?.lat;
        const jLng = data.location?.lng;
        if (jLat == null || jLng == null) continue;

        const distance = haversineKm(lat, lng, jLat, jLng);
        if (distance > radiusKm) continue;

        results.push({
          jobId: doc.id,
          position: data.position,
          company: data.companyName,
          salary: data.salary,
          locationName: data.location?.name || '',
          isUrgent: data.isUrgent || false,
          distance: Math.round(distance * 10) / 10,
          postedAt: data.postedAt,
        });
      }
    }

    results.sort((a, b) => a.distance - b.distance);
    results = results.slice(0, limit);

    return { success: true, data: results };
  }
);

/**
 * Trigger: Cuando se crea una Request (urgencia), buscar freelancers cercanos
 * y guardar los IDs matched en el documento para notificación.
 */
export const onRequestCreated = functions.firestore
  .document(`${COLLECTIONS.REQUESTS}/{requestId}`)
  .onCreate(async (snap) => {
    const data = snap.data();
    if (!data.location?.lat || !data.location?.lng) return;

    const { lat, lng } = data.location;
    const hashes = coverRadius(lat, lng, 5, 5);

    const db = admin.firestore();
    const hashBatches: string[][] = [];
    for (let i = 0; i < hashes.length; i += 30) {
      hashBatches.push(hashes.slice(i, i + 30));
    }

    const matchedIds: string[] = [];
    const limit = 50;

    for (const batch of hashBatches) {
      const snapshot = await db
        .collection(COLLECTIONS.USERS)
        .where('role', '==', 'FREELANCE')
        .where('isActive', '==', true)
        .where('location.geohash', 'in', batch)
        .where('freelancerAvailability', '==', 'AVAILABLE')
        .select('id')
        .limit(limit - matchedIds.length)
        .get();

      for (const doc of snapshot.docs) {
        const d = doc.data();
        const fLat = d.location?.lat;
        const fLng = d.location?.lng;
        if (fLat == null || fLng == null) continue;

        const dist = haversineKm(lat, lng, fLat, fLng);
        if (dist <= 5) {
          matchedIds.push(doc.id);
        }

        if (matchedIds.length >= limit) break;
      }

      if (matchedIds.length >= limit) break;
    }

    if (matchedIds.length > 0) {
      await snap.ref.update({
        matchedFreelancerIds: matchedIds,
        status: 'MATCHING',
      });
      console.log(`[Nearby] Request ${snap.id}: matched ${matchedIds.length} freelancers`);
    }
  });
