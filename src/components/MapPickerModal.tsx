import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Check, MapPin, Search, X } from 'lucide-react';
import { reverseGeocode, searchLocations } from '../utils/locationSearch';

interface MapPickerModalProps {
  initialLat?: number;
  initialLng?: number;
  initialLabel?: string;
  onSelect: (result: { label: string; lat: number; lng: number }) => void;
  onClose: () => void;
}

export const MapPickerModal: React.FC<MapPickerModalProps> = ({
  initialLat = 35.0116,
  initialLng = 135.7681,
  initialLabel = '',
  onSelect,
  onClose,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: initialLat || 35.0116,
    lng: initialLng || 135.7681,
  });
  const [resolvedLabel, setResolvedLabel] = useState(
    initialLabel || `${(initialLat || 35.0116).toFixed(4)}, ${(initialLng || 135.7681).toFixed(4)}`,
  );
  const [resolving, setResolving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [coords.lat, coords.lng],
      zoom: 11,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const pinIcon = L.divIcon({
      className: 'wayfarer-map-pin',
      html: `<div style="width:28px;height:28px;border-radius:9999px;background:#D95D39;border:3px solid #FFFFFF;box-shadow:0 4px 12px rgba(15,41,46,0.35);"></div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    const marker = L.marker([coords.lat, coords.lng], { icon: pinIcon }).addTo(map);
    markerRef.current = marker;
    mapRef.current = map;

    map.on('click', async (ev: L.LeafletMouseEvent) => {
      const { lat, lng } = ev.latlng;
      marker.setLatLng([lat, lng]);
      setCoords({ lat, lng });
      setResolving(true);
      const name = await reverseGeocode(lat, lng);
      setResolvedLabel(name);
      setResolving(false);
    });

    window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleMapSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setResolving(true);
    const results = await searchLocations(searchQuery);
    if (results.length > 0 && mapRef.current && markerRef.current) {
      const top = results[0];
      mapRef.current.setView([top.lat, top.lng], 12);
      markerRef.current.setLatLng([top.lat, top.lng]);
      setCoords({ lat: top.lat, lng: top.lng });
      setResolvedLabel(top.shortName || top.label);
    }
    setResolving(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm sm:p-4">
      <div className="w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl bg-white overflow-hidden shadow-2xl border border-[#0F292E]/10 flex flex-col max-h-[90vh]">
        <div className="px-5 py-4 border-b border-[#0F292E]/10 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-[#0F292E] font-display">Select destination on map</h3>
            <p className="text-xs text-[#4A6166]">Tap anywhere on the map or search to move the pin.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close map picker"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#4A6166] hover:bg-[#F8F7F4]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleMapSearch(e)} className="px-5 py-3 bg-[#F8F7F4] flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#4A6166] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Jump to city or landmark..."
              className="w-full min-h-[44px] rounded-xl border border-[#0F292E]/15 bg-white pl-10 pr-3 text-sm text-[#0F292E] focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
            />
          </div>
          <button
            type="submit"
            className="min-h-[44px] px-4 rounded-xl bg-[#0F292E] text-white text-sm font-medium hover:bg-[#173d44] whitespace-nowrap"
          >
            Find
          </button>
        </form>

        <div ref={containerRef} className="w-full h-72 sm:h-96 bg-[#EAE6DD]" />

        <div className="p-5 border-t border-[#0F292E]/10 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <MapPin className="w-5 h-5 text-[#D95D39] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#0F292E] truncate">
                {resolving ? 'Resolving place name...' : resolvedLabel}
              </p>
              <p className="text-xs text-[#4A6166] font-mono tabular-nums">
                {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={resolving}
            onClick={() =>
              onSelect({
                label: resolvedLabel,
                lat: coords.lat,
                lng: coords.lng,
              })
            }
            className="min-h-[44px] px-5 rounded-xl bg-[#D95D39] text-white text-sm font-semibold hover:bg-[#c24d2c] transition-colors inline-flex items-center justify-center gap-2 shrink-0 disabled:opacity-50"
          >
            <Check className="w-4 h-4" />
            Use this location
          </button>
        </div>
      </div>
    </div>
  );
};
