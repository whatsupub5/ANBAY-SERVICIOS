/**
 * ANBAY Servicios — Location Indexer (Cloud Function)
 * 
 * Se dispara cuando se actualiza el campo `location` en /users/{userId}
 * Genera geohash + neighborHashes y los almacena de vuelta en el documento.
 * Esto permite queries eficientes de "profesionales cerca de mí".
 */

import * as functions from 'firebase-functions/v2';
import * as admin from 'firebase-admin';
import { COLLECTIONS } from '../types';
import { buildLocationIndex } from './geohashUtils';

const REGION = 'southamerica-east1'; // São Paulo — closest to COL/VEN

/**
 * Cloud Function: Indexar ubicación con geohashes
 * 
 * Trigger: Firestore UPDATE on /users/{userId}
 * Condición: Solo cuando `location.lat` o `location.lng` cambian
 * Output: Escribe `location.geohash` y `location.neighborHashes`
 */
export const onUserLocationUpdate = functions.firestore
  .document(`${COLLECTIONS.USERS}/{userId}`)
  .onUpdate(async (change) => {
    const before = change.before.data();
    const after = change.after.data();
    const userId = change.after.id;

    if (!after.location) {
      console.log(`[GeoIndexer] No location for user ${userId}`);
      return;
    }

    // Check if location actually changed
    const beforeLat = before.location?.lat;
    const beforeLng = before.location?.lng;
    const afterLat = after.location.lat;
    const afterLng = after.location.lng;

    if (
      beforeLat === afterLat &&
      beforeLng === afterLng &&
      after.location.geohash &&
      after.location.neighborHashes?.length
    ) {
      console.log(`[GeoIndexer] Location unchanged for user ${userId}`);
      return;
    }

    // Build geohash index (precision 5 ≈ 4.9km covers our 5km radius)
    const { geohash, neighborHashes } = buildLocationIndex(afterLat, afterLng, 5);

    console.log(`[GeoIndexer] User ${userId}: lat=${afterLat}, lng=${afterLng}, hash=${geohash}, neighbors=${neighborHashes.length}`);

    // Update the document with geohash data
    await change.after.ref.update({
      'location.geohash': geohash,
      'location.neighborHashes': neighborHashes,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Also update the freelancer profile's serviceLocation if exists
    if (after.role === 'FREELANCE') {
      try {
        const profileSnapshot = await admin.firestore()
          .collection(COLLECTIONS.USERS)
          .doc(userId)
          .collection('freelancerProfile')
          .limit(1)
          .get();

        if (!profileSnapshot.empty) {
          const profileRef = profileSnapshot.docs[0].ref;
          await profileRef.update({
            'serviceLocation.geohash': geohash,
            'serviceLocation.neighborHashes': neighborHashes,
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          });
          console.log(`[GeoIndexer] Also updated freelancer profile for ${userId}`);
        }
      } catch (err) {
        console.warn(`[GeoIndexer] Could not update freelancer profile: ${err}`);
      }
    }
  });

/**
 * Indexa la ubicación de un servicio (Eje 1) cuando se crea.
 */
export const onServiceCreated = functions.firestore
  .document(`${COLLECTIONS.SERVICES}/{serviceId}`)
  .onCreate(async (snap) => {
    const data = snap.data();
    if (!data.location?.lat || !data.location?.lng) return;

    const { geohash, neighborHashes } = buildLocationIndex(data.location.lat, data.location.lng, 5);

    await snap.ref.update({
      'location.geohash': geohash,
      'location.neighborHashes': neighborHashes,
    });
  });

/**
 * Indexa la ubicación de un job (Eje 2) cuando se crea.
 */
export const onJobCreated = functions.firestore
  .document(`${COLLECTIONS.JOBS}/{jobId}`)
  .onCreate(async (snap) => {
    const data = snap.data();
    if (!data.location?.lat || !data.location?.lng) return;

    const { geohash, neighborHashes } = buildLocationIndex(data.location.lat, data.location.lng, 5);

    await snap.ref.update({
      'location.geohash': geohash,
      'location.neighborHashes': neighborHashes,
    });
  });
