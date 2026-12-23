/** Mirrors the device's sunnypilot/mapd/area_radius.py and tile_download.py helpers. */
export const KM_PER_MILE = 1.609344;
export const RADIUS_STEP_KM = 50;
export const RADIUS_STEP_MILES = 25;
export const MAX_RADIUS_KM = 800;
export const MAX_RADIUS_MILES = 500;

export const TILE_DEGREES = 2;
const KM_PER_DEGREE = 111.32;
const EARTH_RADIUS_KM = 6371.0;

export type Tile = [number, number];

export function radiusSteps(metric: boolean): number {
	return metric ? MAX_RADIUS_KM / RADIUS_STEP_KM : MAX_RADIUS_MILES / RADIUS_STEP_MILES;
}

export function radiusKmFromStep(step: number, metric: boolean): number {
	const steps = Math.max(1, Math.min(radiusSteps(metric), Math.round(step)));
	return metric ? steps * RADIUS_STEP_KM : Math.round(steps * RADIUS_STEP_MILES * KM_PER_MILE);
}

export function radiusStepFromKm(km: number, metric: boolean): number {
	const perStepKm = metric ? RADIUS_STEP_KM : RADIUS_STEP_MILES * KM_PER_MILE;
	const value = Number.isFinite(km) ? km : 250;
	return Math.min(radiusSteps(metric), Math.max(1, Math.round(value / perStepKm)));
}

export function radiusLabel(step: number, metric: boolean): string {
	const steps = Math.max(1, Math.min(radiusSteps(metric), Math.round(step)));
	return metric ? `${steps * RADIUS_STEP_KM} km` : `${steps * RADIUS_STEP_MILES} mi`;
}

export interface SavedPosition {
	latitude: number;
	longitude: number;
}

/** Parse MapdLastPosition / LastGPSPositionFused JSON, returning null for invalid/missing data. */
export function parseSavedPosition(raw: unknown): SavedPosition | null {
	let value = raw;
	if (typeof value === 'string') {
		try {
			value = JSON.parse(value);
		} catch {
			return null;
		}
	}
	if (!value || typeof value !== 'object') return null;
	const obj = value as Record<string, unknown>;
	const parseCoordinate = (raw: unknown): number | null => {
		if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
		if (typeof raw === 'string' && raw.trim() !== '') {
			const parsed = Number(raw);
			return Number.isFinite(parsed) ? parsed : null;
		}
		return null;
	};
	const latitude = parseCoordinate(obj.latitude);
	const longitude = parseCoordinate(obj.longitude);
	if (
		latitude === null ||
		longitude === null ||
		Math.abs(latitude) > 90 ||
		Math.abs(longitude) > 180
	) {
		return null;
	}
	return { latitude, longitude };
}

// ── Tile selection (same grid as mapd: 2x2 degree tiles) ────────────────────

function tileFloor(value: number): number {
	return Math.floor(value / TILE_DEGREES) * TILE_DEGREES;
}

function wrapLon(lon: number): number {
	return ((((lon + 180) % 360) + 360) % 360) - 180;
}

function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
	const p1 = (lat1 * Math.PI) / 180;
	const p2 = (lat2 * Math.PI) / 180;
	const dp = p2 - p1;
	const dl = (wrapLon(lon2 - lon1) * Math.PI) / 180;
	const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
	return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

function nearestLatOnMeridian(lat: number, dlon: number): number {
	const c = Math.cos((dlon * Math.PI) / 180);
	if (c <= 1e-9) return lat >= 0 ? 90 : -90;
	return (Math.atan(Math.tan((lat * Math.PI) / 180) / c) * 180) / Math.PI;
}

function distanceToTileKm(lat: number, lon: number, [tileLat, tileLon]: Tile): number {
	const clamp = (x: number) => Math.min(Math.max(x, tileLat), tileLat + TILE_DEGREES);
	const diffLon = wrapLon(lon - tileLon);
	if (0 <= diffLon && diffLon <= TILE_DEGREES) {
		return distanceKm(lat, lon, clamp(lat), lon);
	}
	return Math.min(
		distanceKm(lat, lon, clamp(nearestLatOnMeridian(lat, tileLon - lon)), tileLon),
		distanceKm(
			lat,
			lon,
			clamp(nearestLatOnMeridian(lat, tileLon + TILE_DEGREES - lon)),
			tileLon + TILE_DEGREES
		)
	);
}

/** The 2x2-degree tiles touched by a circle of radiusKm around (lat, lon), nearest first. */
export function tilesAround(lat: number, lon: number, radiusKm: number): Tile[] {
	const dlat = radiusKm / KM_PER_DEGREE;
	const minLat = Math.max(-90, lat - dlat);
	const maxLat = Math.min(90, lat + dlat);
	const widest = Math.max(Math.abs(minLat), Math.abs(maxLat));

	let lonStarts: number[];
	if (widest >= 89) {
		lonStarts = [];
		for (let lonStart = -180; lonStart < 180; lonStart += TILE_DEGREES) {
			lonStarts.push(lonStart);
		}
	} else {
		const dlon =
			Math.min(180, radiusKm / (KM_PER_DEGREE * Math.cos((widest * Math.PI) / 180))) || 0;
		const first = tileFloor(lon - dlon);
		const last = tileFloor(lon + dlon);
		const wrapped = new Set<number>();
		for (let x = first; x <= last; x += TILE_DEGREES) {
			wrapped.add(wrapLon(x));
		}
		lonStarts = [...wrapped].sort((a, b) => a - b);
	}

	const latEnd = Math.min(tileFloor(maxLat), 90 - TILE_DEGREES);
	const tiles: Tile[] = [];
	for (let tileLat = tileFloor(minLat); tileLat <= latEnd; tileLat += TILE_DEGREES) {
		for (const tileLon of lonStarts) {
			const tile: Tile = [tileLat, tileLon];
			if (distanceToTileKm(lat, lon, tile) <= radiusKm) tiles.push(tile);
		}
	}
	return tiles.sort((a, b) => distanceToTileKm(lat, lon, a) - distanceToTileKm(lat, lon, b));
}
