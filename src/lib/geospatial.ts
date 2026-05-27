/**
 * Geospatial Utilities — Haversine Formula
 * Used for finding nearby freelancers when a service ticket is created.
 */

/**
 * Calculate the distance in kilometers between two geographic coordinates
 * using the Haversine formula.
 */
export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth's radius in kilometers
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Bounding box calculation for rough pre-filtering of nearby users.
 * Returns { minLat, maxLat, minLon, maxLon } in degrees.
 */
export function getBoundingBox(
  latitude: number,
  longitude: number,
  radiusKm: number
): { minLat: number; maxLat: number; minLon: number; maxLon: number } {
  const latDelta = (radiusKm / 6371) * (180 / Math.PI);
  const lonDelta =
    (radiusKm / 6371) * (180 / Math.PI) / Math.cos(toRad(latitude));

  return {
    minLat: latitude - latDelta,
    maxLat: latitude + latDelta,
    minLon: longitude - lonDelta,
    maxLon: longitude + lonDelta,
  };
}

/**
 * Format distance for display: "< 1 km" or "X.X km"
 */
export function formatDistance(km: number): string {
  if (km < 1) {
    return `< 1 km`;
  }
  return `${Math.round(km * 10) / 10} km`;
}

/**
 * Categorías de servicios disponibles en el marketplace.
 */
export const SERVICE_CATEGORIES = [
  { id: "electricidad", label: "Electricidad", icon: "Zap" },
  { id: "plomeria", label: "Plomería", icon: "Droplets" },
  { id: "construccion", label: "Construcción", icon: "HardHat" },
  { id: "pintura", label: "Pintura", icon: "Paintbrush" },
  { id: "mecanica", label: "Mecánica", icon: "Wrench" },
  { id: "limpieza", label: "Limpieza", icon: "Sparkles" },
  { id: "cocina", label: "Cocina / Catering", icon: "ChefHat" },
  { id: "transporte", label: "Transporte / Mudanza", icon: "Truck" },
  { id: "tecnologia", label: "Tecnología / Soporte", icon: "Monitor" },
  { id: "seguridad", label: "Seguridad", icon: "Shield" },
  { id: "jardineria", label: "Jardinería", icon: "Flower2" },
  { id: "otro", label: "Otro", icon: "MoreHorizontal" },
] as const;

export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number]["id"];
