/**
 * Write-only secrets (e.g. Mapbox tokens) are never sent back by the device.
 * When a secret is configured, the device returns this marker in place of the
 * value so the UI can show a "Configured" badge without knowing the secret.
 * Keep in sync with SECRET_SET_MARKER on the device (params_guard.py).
 */
export const SECRET_SET_MARKER = '__SECRET_SET__';

export function isSecretSet(value: unknown): boolean {
	return value === SECRET_SET_MARKER;
}

export function isValidMapboxToken(value: string): boolean {
	return /^pk\.[A-Za-z0-9._-]+$/.test(value);
}
