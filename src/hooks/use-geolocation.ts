'use client';

import { useState, useCallback, useRef, useEffect } from 'react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface GeolocationState {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  locationName: string;
  error: string | null;
  isWatching: boolean;
}

interface UseGeolocationReturn extends GeolocationState {
  requestLocation: () => void;
  stopWatching: () => void;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const DEFAULT_LAT = 7.8939;
const DEFAULT_LNG = -72.5076;
const GEO_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 15_000,
  maximumAge: 60_000,
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function reverseGeocode(lat: number, lon: number): Promise<string> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&accept-language=es`,
      { headers: { 'User-Agent': 'ANBAY-Servicios/1.0' } }
    );
    if (!res.ok) return 'Ubicación actual';
    const data = await res.json();
    return data.address?.city || data.address?.town || data.address?.village || data.display_name?.split(',').slice(0, 2).join(',').trim() || 'Ubicación actual';
  } catch {
    return 'Ubicación actual';
  }
}

function getErrorMessage(code: number): string {
  switch (code) {
    case GeolocationPositionError.PERMISSION_DENIED:
      return 'Permiso de ubicación denegado. Activa el acceso GPS en tu navegador.';
    case GeolocationPositionError.POSITION_UNAVAILABLE:
      return 'Ubicación no disponible. Verifica tu GPS.';
    case GeolocationPositionError.TIMEOUT:
      return 'Tiempo de espera agotado. Intenta de nuevo.';
    default:
      return 'Error desconocido al obtener la ubicación.';
  }
}

// ─── Hook ────────────────────────────────────────────────────────────────────

export function useGeolocation(): UseGeolocationReturn {
  const [state, setState] = useState<GeolocationState>({
    latitude: DEFAULT_LAT,
    longitude: DEFAULT_LNG,
    accuracy: null,
    locationName: 'Cúcuta, Colombia',
    error: null,
    isWatching: false,
  });

  const watcherRef = useRef<number | null>(null);
  const reverseGeocodeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Update position state and trigger reverse geocoding (debounced)
  const updatePosition = useCallback((position: GeolocationPosition) => {
    const { latitude, longitude, accuracy } = position.coords;

    setState((prev) => ({
      ...prev,
      latitude,
      longitude,
      accuracy,
      error: null,
    }));

    // Debounced reverse geocoding
    if (reverseGeocodeTimeoutRef.current) {
      clearTimeout(reverseGeocodeTimeoutRef.current);
    }

    reverseGeocodeTimeoutRef.current = setTimeout(async () => {
      const name = await reverseGeocode(latitude, longitude);
      setState((prev) => ({ ...prev, locationName: name }));
    }, 500);
  }, []);

  const handleError = useCallback((error: GeolocationPositionError) => {
    setState((prev) => ({
      ...prev,
      error: getErrorMessage(error.code),
    }));
  }, []);

  // ─── Request single location ──────────────────────────────────────────────

  const requestLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setState((prev) => ({
        ...prev,
        error: 'La geolocalización no está disponible en este navegador.',
      }));
      return;
    }

    setState((prev) => ({ ...prev, error: null }));

    navigator.geolocation.getCurrentPosition(
      (position) => {
        updatePosition(position);

        // Also start watching for continuous updates
        if (watcherRef.current !== null) {
          navigator.geolocation.clearWatch(watcherRef.current);
        }

        watcherRef.current = navigator.geolocation.watchPosition(
          updatePosition,
          handleError,
          GEO_OPTIONS
        );

        setState((prev) => ({ ...prev, isWatching: true }));
      },
      handleError,
      GEO_OPTIONS
    );
  }, [updatePosition, handleError]);

  // ─── Stop watching ────────────────────────────────────────────────────────

  const stopWatching = useCallback(() => {
    if (watcherRef.current !== null) {
      navigator.geolocation.clearWatch(watcherRef.current);
      watcherRef.current = null;
    }
    setState((prev) => ({ ...prev, isWatching: false }));
  }, []);

  // ─── Cleanup on unmount ───────────────────────────────────────────────────

  useEffect(() => {
    return () => {
      if (watcherRef.current !== null) {
        navigator.geolocation.clearWatch(watcherRef.current);
      }
      if (reverseGeocodeTimeoutRef.current) {
        clearTimeout(reverseGeocodeTimeoutRef.current);
      }
    };
  }, []);

  return {
    latitude: state.latitude,
    longitude: state.longitude,
    accuracy: state.accuracy,
    locationName: state.locationName,
    error: state.error,
    isWatching: state.isWatching,
    requestLocation,
    stopWatching,
  };
}
