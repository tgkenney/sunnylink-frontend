import { describe, expect, it } from 'vitest';
import {
	parseSavedPosition,
	radiusKmFromStep,
	radiusLabel,
	radiusStepFromKm,
	radiusSteps,
	TILE_DEGREES,
	tilesAround
} from './osm';

const TORONTO: [number, number] = [43.65, -79.38];

describe('around-me radius conversions', () => {
	it('matches the device step tables', () => {
		expect(radiusSteps(true)).toBe(16);
		expect(radiusSteps(false)).toBe(20);
		expect(radiusKmFromStep(5, true)).toBe(250);
		expect(radiusKmFromStep(6, false)).toBe(241); // 150 mi rounded to km
		expect(radiusStepFromKm(250, true)).toBe(5);
		expect(radiusStepFromKm(250, false)).toBe(6);
		expect(radiusStepFromKm(1, true)).toBe(1);
		expect(radiusStepFromKm(99999, true)).toBe(16);
		expect(radiusLabel(5, true)).toBe('250 km');
		expect(radiusLabel(6, false)).toBe('150 mi');
	});
});

describe('saved GPS position parsing', () => {
	it('accepts the JSON stored by the device and rejects junk', () => {
		expect(parseSavedPosition('{"latitude": 37.4, "longitude": -77.5}')).toEqual({
			latitude: 37.4,
			longitude: -77.5
		});
		expect(parseSavedPosition({ latitude: 1, longitude: 2 })).toEqual({
			latitude: 1,
			longitude: 2
		});
		expect(parseSavedPosition('')).toBeNull();
		expect(parseSavedPosition('not json')).toBeNull();
		expect(parseSavedPosition('{"latitude": 91, "longitude": 0}')).toBeNull();
		expect(parseSavedPosition({ latitude: null, longitude: 0 })).toBeNull();
	});
});

describe('tilesAround', () => {
	it('matches the device tile selection', () => {
		const home = tilesAround(...TORONTO, 250);
		expect(home[0]).toEqual([42, -80]);
		// 250 km around Toronto touches 11 tiles; the bounding box would be 12
		expect(home.length).toBe(11);

		const big = tilesAround(...TORONTO, 800);
		expect(big.length).toBe(new Set(big.map((t) => t.join(','))).size);
		expect(big.every(([lat, lon]) => lat % TILE_DEGREES === 0 && lon % TILE_DEGREES === 0)).toBe(
			true
		);
		expect(big.every(([lat, lon]) => -90 <= lat && lat <= 88 && -180 <= lon && lon <= 178)).toBe(
			true
		);
	});

	it('is a superset for a bigger radius and wraps across the antimeridian', () => {
		const small = new Set(tilesAround(...TORONTO, 50).map((t) => t.join(',')));
		const big = new Set(tilesAround(...TORONTO, 250).map((t) => t.join(',')));
		for (const tile of small) expect(big.has(tile)).toBe(true);

		const lons = new Set(tilesAround(-17.7, 179.5, 300).map(([, lon]) => lon));
		expect(lons.has(178)).toBe(true);
		expect(lons.has(-180)).toBe(true);
	});

	it('covers every longitude near a pole', () => {
		const lons = new Set(tilesAround(89.5, 10, 100).map(([, lon]) => lon));
		expect(lons.size).toBe(180);
	});
});
