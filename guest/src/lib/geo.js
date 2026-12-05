import { useCallback, useEffect, useState } from 'react';
import { KEYS, readJson, writeJson } from './storage';

/**
 * Geolocation with our own primer first (G-34). `granted` is remembered so the primer is not
 * shown again; the browser keeps the real permission.
 */
export function permissionState(kind) {
  return readJson(KEYS.permissions, {})[kind] || 'unknown';
}
export function rememberPermission(kind, state) {
  writeJson(KEYS.permissions, { ...readJson(KEYS.permissions, {}), [kind]: state });
}

export function useGeolocation() {
  const [coords, setCoords] = useState(null);
  const [status, setStatus] = useState(() => permissionState('location'));

  const locate = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setStatus('unsupported');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: Number(pos.coords.latitude.toFixed(5)), lng: Number(pos.coords.longitude.toFixed(5)) });
        setStatus('granted');
        rememberPermission('location', 'granted');
      },
      (err) => {
        const state = err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable';
        setStatus(state);
        if (state === 'denied') rememberPermission('location', 'denied');
      },
      { enableHighAccuracy: false, maximumAge: 120000, timeout: 10000 },
    );
  }, []);

  useEffect(() => {
    if (status === 'granted' && !coords) locate();
  }, [status, coords, locate]);

  return { coords, status, locate };
}
