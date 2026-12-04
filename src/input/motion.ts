/** Device orientation access. iOS 13+ needs an explicit permission prompt from a user gesture. */

type PermissionApi = { requestPermission?: () => Promise<'granted' | 'denied' | 'default'> };

export function motionSupported(): boolean {
  return typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
}

/** Must be called from a click handler. Resolves to false when the user says no. */
export async function requestMotion(): Promise<boolean> {
  const api = (window.DeviceOrientationEvent as unknown as PermissionApi | undefined)?.requestPermission;
  if (typeof api !== 'function') return true; // Android / older iOS: no prompt needed
  try {
    return (await api.call(window.DeviceOrientationEvent)) === 'granted';
  } catch {
    return false;
  }
}
