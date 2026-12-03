import type { LocationSuggestion } from '../types/travel';

const CURATED_LOCATIONS: LocationSuggestion[] = [
  { label: 'Kyoto, Kyoto Prefecture, Japan', shortName: 'Kyoto, Japan', lat: 35.0116, lng: 135.7681 },
  { label: 'Tokyo, Japan', shortName: 'Tokyo, Japan', lat: 35.6762, lng: 139.6503 },
  { label: 'Amalfi, Campania, Italy', shortName: 'Amalfi Coast, Italy', lat: 40.6333, lng: 14.6029 },
  { label: 'Lisbon, Portugal', shortName: 'Lisbon, Portugal', lat: 38.7223, lng: -9.1393 },
  { label: 'Zermatt, Valais, Switzerland', shortName: 'Zermatt, Switzerland', lat: 46.0207, lng: 7.7491 },
  { label: 'Barcelona, Catalonia, Spain', shortName: 'Barcelona, Spain', lat: 41.3874, lng: 2.1686 },
  { label: 'El Nido, Palawan, Philippines', shortName: 'El Nido, Palawan', lat: 11.1956, lng: 119.4175 },
  { label: 'Baguio, Benguet, Philippines', shortName: 'Baguio, Philippines', lat: 16.4023, lng: 120.596 },
  { label: 'Boracay, Aklan, Philippines', shortName: 'Boracay, Philippines', lat: 11.9674, lng: 121.9248 },
  { label: 'Seoul, South Korea', shortName: 'Seoul, South Korea', lat: 37.5665, lng: 126.978 },
  { label: 'Paris, Île-de-France, France', shortName: 'Paris, France', lat: 48.8566, lng: 2.3522 },
  { label: 'Banff, Alberta, Canada', shortName: 'Banff, Canada', lat: 51.1784, lng: -115.5708 },
];

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    name?: string;
    city?: string;
    state?: string;
    country?: string;
  };
}

export async function searchLocations(
  query: string,
  signal?: AbortSignal,
): Promise<LocationSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const lower = trimmed.toLowerCase();
  const localMatches = CURATED_LOCATIONS.filter((loc) =>
    loc.label.toLowerCase().includes(lower) || loc.shortName.toLowerCase().includes(lower),
  );

  try {
    const res = await fetch(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(trimmed)}&limit=6&lang=en`,
      { signal },
    );
    if (!res.ok) {
      return localMatches.slice(0, 6);
    }
    const data = (await res.json()) as { features?: PhotonFeature[] };
    const features = data.features ?? [];
    const apiSuggestions: LocationSuggestion[] = [];
    const seen = new Set<string>();

    for (const f of features) {
      const coords = f.geometry?.coordinates;
      const props = f.properties;
      if (!coords || !props) continue;
      const parts = [props.name, props.city, props.state, props.country]
        .filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx) as string[];
      if (parts.length === 0) continue;
      const label = parts.join(', ');
      if (seen.has(label)) continue;
      seen.add(label);
      const shortName =
        parts.length >= 2 ? `${parts[0]}, ${parts[parts.length - 1]}` : parts[0];
      apiSuggestions.push({
        label,
        shortName,
        lng: coords[0],
        lat: coords[1],
      });
    }

    if (apiSuggestions.length > 0) {
      return apiSuggestions.slice(0, 6);
    }
    return localMatches.slice(0, 6);
  } catch {
    return localMatches.slice(0, 6);
  }
}

export async function reverseGeocode(lat: number, lng: number): Promise<string> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
      {
        headers: {
          Accept: 'application/json',
        },
      },
    );
    if (!res.ok) {
      return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    }
    const data = (await res.json()) as {
      display_name?: string;
      address?: {
        city?: string;
        town?: string;
        village?: string;
        state?: string;
        country?: string;
      };
    };
    const addr = data.address;
    if (addr) {
      const locality = addr.city || addr.town || addr.village || addr.state;
      const parts = [locality, addr.country].filter(Boolean);
      if (parts.length > 0) {
        return parts.join(', ');
      }
    }
    if (data.display_name) {
      return data.display_name.split(',').slice(0, 3).join(',').trim();
    }
  } catch {
    // Fallback to coordinate string
  }
  return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}
