const LOCAL_SERVER = /^local-[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/;
const LOCAL_TRACK = /^local-track-[\da-f]+$/;

/** Stable opaque locator; only the native library can turn it into a file path. */
export function nativeLocalTrackUrl(serverKey: string, trackId: string): string | null {
  return LOCAL_SERVER.test(serverKey) && LOCAL_TRACK.test(trackId)
    ? `psysonic-library-local://${serverKey}/${trackId}`
    : null;
}

export function isNativeLocalTrackUrl(url: string): boolean {
  return url.startsWith('psysonic-library-local://');
}
