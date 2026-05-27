// ============================================================================
// ANBAY Servicios — Geohash Utilities
// ============================================================================
// Implementación completa de geohashing sin dependencias externas.
// Precisión por defecto: 6 caracteres (~610m de resolución).
// ============================================================================
//
// Referencia técnica:
//   Base32: 0123456789bcdefghjkmnpqrstuvwxyz (excluye a, i, l, o)
//   Lat: [-90, 90]  →  15 bits
//   Lng: [-180, 180] → 15 bits
//   Total por carácter: 5 bits (2 bits lat + 3 bits lng alternados)
// ============================================================================

const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';
const BASE32_DECODE: Record<string, number> = {};
BASE32.split('').forEach((ch, i) => { BASE32_DECODE[ch] = i; });

const NEIGHBORS_EVEN: Record<string, string> = {
  n: 'p0r21436x8zb9dcf5h7kjnmqes1atuy3wvg42',
  s: '14365h7k9dcfesgujnmqp0r2tvwyb8xzmk01',
  e: 'bc01fg45238967deuvhjyznpkmstqrwx',
  w: '238967de401bcfg45uvhjyznpkmstqrwx',
};

const NEIGHBORS_ODD: Record<string, string> = {
  n: 'bc01fg45238967deuvhjyznpkmstqrwx',
  s: '238967de401bcfg45uvhjyznpkmstqrwx',
  e: 'p0r21436x8zb9dcf5h7kjnmqes1atuy3wvg42',
  w: '14365h7k9dcfesgujnmqp0r2tvwyb8xzmk01',
};

const BORDERS_EVEN: Record<string, string> = { n: 'prxz', s: '028b', e: 'bcfguvyz', w: '0145hjnp' };
const BORDERS_ODD: Record<string, string> = { n: 'bcfguvyz', s: '0145hjnp', e: 'prxz', s: '028b' };

// ─── Encode ──────────────────────────────────────────────────────────────────

/**
 * Codifica coordenadas (lat, lng) a un string geohash de longitud `precision`.
 * @param lat  Latitud (-90 a 90)
 * @param lng  Longitud (-180 a 180)
 * @param precision  Número de caracteres (default: 6 ≈ 610m)
 */
export function encode(lat: number, lng: number, precision: number = 6): string {
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    throw new Error(`Coordenadas inválidas: lat=${lat}, lng=${lng}`);
  }

  let latMin = -90, latMax = 90;
  let lngMin = -180, lngMax = 180;
  let hash = '';
  let isEven = true;
  let bits = 0;
  let acc = 0;

  while (hash.length < precision) {
    if (isEven) {
      // Longitud: divide el rango de lng
      const mid = (lngMin + lngMax) / 2;
      if (lng >= mid) {
        acc = (acc << 1) | 1;
        lngMin = mid;
      } else {
        acc = (acc << 1);
        lngMax = mid;
      }
    } else {
      // Latitud: divide el rango de lat
      const mid = (latMin + latMax) / 2;
      if (lat >= mid) {
        acc = (acc << 1) | 1;
        latMin = mid;
      } else {
        acc = (acc << 1);
        latMax = mid;
      }
    }

    isEven = !isEven;
    bits++;

    if (bits === 5) {
      hash += BASE32[acc];
      acc = 0;
      bits = 0;
    }
  }

  return hash;
}

// ─── Decode ──────────────────────────────────────────────────────────────────

export interface DecodedGeohash {
  lat: number;
  lng: number;
  /** Errores en grados (±) */
  error: { lat: number; lng: number };
}

/**
 * Decodifica un string geohash a coordenadas centrales con error.
 */
export function decode(hash: string): DecodedGeohash {
  let latMin = -90, latMax = 90;
  let lngMin = -180, lngMax = 180;
  let isEven = true;

  for (let i = 0; i < hash.length; i++) {
    const ch = hash[i];
    const value = BASE32_DECODE[ch];
    if (value === undefined) {
      throw new Error(`Carácter inválido en geohash: '${ch}'`);
    }

    for (let bit = 4; bit >= 0; bit--) {
      const mask = 1 << bit;
      if (isEven) {
        if ((value & mask) !== 0) lngMin = (lngMin + lngMax) / 2;
        else lngMax = (lngMin + lngMax) / 2;
      } else {
        if ((value & mask) !== 0) latMin = (latMin + latMax) / 2;
        else latMax = (latMin + latMax) / 2;
      }
      isEven = !isEven;
    }
  }

  const lat = (latMin + latMax) / 2;
  const lng = (lngMin + lngMax) / 2;

  return {
    lat,
    lng,
    error: {
      lat: (latMax - latMin) / 2,
      lng: (lngMax - lngMin) / 2,
    },
  };
}

// ─── Neighbors ───────────────────────────────────────────────────────────────

/**
 * Calcula los 8 hashes vecinos + el hash central de un geohash dado.
 * Direcciones: n, ne, e, se, s, sw, w, nw, center
 */
export function neighbors(hash: string): Record<string, string> {
  const result: Record<string, string> = {};
  const types = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];

  for (const type of types) {
    let src = hash;
    let lastChar = src.charAt(src.length - 1);
    const parent = src.substring(0, src.length - 1);

    const parity = src.length % 2 === 0 ? 'even' : 'odd';
    const neighborTable = parity === 'even' ? NEIGHBORS_EVEN : NEIGHBORS_ODD;
    const borderTable = parity === 'even' ? BORDERS_EVEN : BORDERS_ODD;

    for (let i = src.length - 1; i >= 0; i--) {
      lastChar = src.charAt(i);
      parent_prefix = src.substring(0, i);

      const direction = type.charAt(0);
      if (borderTable[direction].includes(lastChar) && parent_prefix.length > 0) {
        src = calculateAdjacent(parent_prefix, direction) + lastChar;
      } else {
        src = src.substring(0, i) + neighborTable[direction].charAt(BASE32_DECODE[lastChar] || 0);
      }
    }
    result[type] = src;
  }

  return result;
}

/** Alias para evitar la variable global */
let parent_prefix = '';

/**
 * Calcula el hash adyacente en una dirección específica.
 */
export function calculateAdjacent(hash: string, direction: string): string {
  if (hash.length === 0) return '';

  const parity = hash.length % 2 === 0 ? 'even' : 'odd';
  const neighborTable = parity === 'even' ? NEIGHBORS_EVEN : NEIGHBORS_ODD;
  const borderTable = parity === 'even' ? BORDERS_EVEN : BORDERS_ODD;

  const lastChar = hash.charAt(hash.length - 1);
  const parent = hash.substring(0, hash.length - 1);

  if (borderTable[direction].includes(lastChar) && parent.length > 0) {
    return calculateAdjacent(parent, direction) +
      neighborTable[direction].charAt(BASE32_DECODE[lastChar] || 0);
  }

  return hash.substring(0, hash.length - 1) +
    neighborTable[direction].charAt(BASE32_DECODE[lastChar] || 0);
}

// ─── Query Helpers ──────────────────────────────────────────────────────────

/**
 * Genera todos los geohashes necesarios para cubrir un círculo de `radiusKm`
 * alrededor de un punto (lat, lng).
 *
 * Para un radio de 5km con precisión 5 (~2.4km), se necesitan ~25 hashes.
 * Para un radio de 5km con precisión 4 (~20km), se necesitan ~9 hashes.
 *
 * @returns Array de geohashes únicos para consultar en Firestore
 */
export function coverRadius(
  lat: number,
  lng: number,
  radiusKm: number,
  precision: number = 5,
): string[] {
  const hashes = new Set<string>();
  const centerHash = encode(lat, lng, precision);
  hashes.add(centerHash);

  // Calcular cuántos "pasos" de vecino necesitamos
  // Precisión 5 ≈ 2.4km, así que para 5km necesitamos 1 nivel de vecinos
  // Precisión 6 ≈ 610m, así que para 5km necesitamos ~4 niveles
  const steps = Math.ceil(radiusKm / (precisionToKm(precision) * 2));

  let currentLayer = new Set([centerHash]);

  for (let s = 0; s < steps; s++) {
    const nextLayer = new Set<string>();
    for (const h of currentLayer) {
      const nbrs = neighbors(h);
      for (const dir of ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw']) {
        if (nbrs[dir] && !hashes.has(nbrs[dir])) {
          hashes.add(nbrs[dir]);
          nextLayer.add(nbrs[dir]);
        }
      }
    }
    currentLayer = nextLayer;
  }

  return Array.from(hashes);
}

/**
 * Convierte precisión de geohash a distancia aproximada en km.
 */
export function precisionToKm(precision: number): number {
  const table: Record<number, number> = {
    1: 5000,
    2: 1250,
    3: 156,
    4: 39.1,
    5: 4.89,
    6: 0.61,
    7: 0.076,
    8: 0.019,
  };
  return table[precision] ?? 0.61;
}

/**
 * Calcula la distancia Haversine entre dos puntos en km.
 */
export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371; // Radio de la Tierra en km
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Genera los hashes vecinos para indexar en Firestore.
 * Incluye el hash central + 8 vecinos (precisión 5 o 6).
 * Esto permite queries de radio ~5km.
 */
export function buildLocationIndex(
  lat: number,
  lng: number,
  precision: number = 5,
): { geohash: string; neighborHashes: string[] } {
  const center = encode(lat, lng, precision);
  const nbrs = neighbors(center);
  const neighborList = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'].map(d => nbrs[d]);
  return { geohash: center, neighborHashes: neighborList };
}
