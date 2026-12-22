import { describe, expect, it } from 'vitest';
import { SECRET_SET_MARKER, isSecretSet, isValidMapboxToken } from './secret';

describe('secret utils', () => {
	it('identifies the device set marker without treating the secret as the value', () => {
		expect(isSecretSet(SECRET_SET_MARKER)).toBe(true);
		expect(isSecretSet('pk.real-secret-token')).toBe(false);
		expect(isSecretSet('')).toBe(false);
	});

	it('accepts Mapbox public tokens and rejects other values', () => {
		expect(isValidMapboxToken('pk.eyJ1IjoidGVzdCJ9.signature-part_123')).toBe(true);
		expect(isValidMapboxToken('sk.secret')).toBe(false);
		expect(isValidMapboxToken('pk.')).toBe(false);
		expect(isValidMapboxToken('pk.has space')).toBe(false);
	});
});
