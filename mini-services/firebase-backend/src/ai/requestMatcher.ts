/**
 * ANBAY Servicios — AI Request Matcher (Cloud Function)
 *
 * Cuando se publica una urgencia, busca los profesionales más relevantes
 * basándose en categoría + geohash + disponibilidad + rating.
 */

import * as functions from 'firebase-functions/v2';
import * as admin from 'firebase-admin';
import { COLLECTIONS } from '../types';

const REGION = 'southamerica-east1';

/**
 * Trigger: Cuando se crea una Request, ejecutar matching IA.
 * Se ejecuta DESPUÉS del onRequestCreated de nearbyQuery.
 */
export const matchRequestToFreelancers = functions.firestore
  .document(`${COLLECTIONS.REQUESTS}/{requestId}`)
  .onWrite(async (change, context) => {
    const after = change.after;
    if (!after.exists) return;

    const data = after.data();
    if (data.status !== 'MATCHING') return;
    if (!data.matchedFreelancerIds || data.matchedFreelancerIds.length === 0) return;

    const db = admin.firestore();
    const matchedIds = data.matchedFreelancerIds as string[];

    console.log(`[Matcher] Request ${context.params.requestId}: ${matchedIds.length} candidates`);

    // Score each candidate
    const scored = [];

    for (const freelancerId of matchedIds) {
      const freelancerDoc = await db.collection(COLLECTIONS.USERS).doc(freelancerId).get();
      if (!freelancerDoc.exists) continue;

      const fData = freelancerDoc.data();

      // Simple scoring: rating + skill match + availability
      let score = 0;

      // Rating (0-5): max 30 points
      score += (fData.stats?.rating || 0) * 6;

      // Active availability: +20
      if (fData.freelancerAvailability === 'AVAILABLE') score += 20;

      // Verified: +15
      if (fData.isVerified) score += 15;

      // Skill match with request category: +20
      const skills: string[] = fData.freelancerSkills || [];
      if (data.category && skills.some(s => s.toLowerCase() === data.category!.toLowerCase())) {
        score += 20;
      }

      // Recent activity (totalJobs): +15 max
      score += Math.min((fData.stats?.totalJobs || 0) * 1.5, 15);

      scored.push({
        freelancerId,
        name: fData.name,
        score,
      });
    }

    // Sort by score descending, take top 5
    scored.sort((a, b) => b.score - a.score);
    const topMatches = scored.slice(0, 5);

    // Update request with top matches
    await after.ref.update({
      status: 'BIDDING',
      topMatchIds: topMatches.map(m => m.freelancerId),
      topMatchScores: topMatches.reduce((acc, m) => {
        acc[m.freelancerId] = m.score;
        return acc;
      }, {} as Record<string, number>),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    console.log(`[Matcher] Top matches: ${topMatches.map(m => `${m.name}(${m.score})`).join(', ')}`);
  });
