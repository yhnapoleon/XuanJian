import { useState, useEffect, useRef, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix default marker icon (Leaflet + webpack issue)
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

import { API_BASE } from '../../services/api';

interface GeoResult {
  display_name: string;
  lat: number;
  lon: number;
}

interface LocationPickerProps {
  initialLon?: number;
  initialLat?: number;
  initialName?: string;
  /** 保存并关闭 — 任何关闭路径都会触发 */
  onSave: (lon: number, lat: number, name: string) => void;
}

function MapClickHandler({ onClick }: { onClick: (lat: number, lon: number) => void }) {
  useMapEvents({ click(e) { onClick(e.latlng.lat, e.latlng.lng); } });
  return null;
}

function MapFlyTo({ lat, lon, zoom }: { lat: number; lon: number; zoom: number }) {
  const map = useMap();
  const prevRef = useRef({ lat, lon, zoom });
  useEffect(() => {
    if (prevRef.current.lat !== lat || prevRef.current.lon !== lon || prevRef.current.zoom !== zoom) {
      map.flyTo([lat, lon], zoom, { duration: 0.5 });
      prevRef.current = { lat, lon, zoom };
    }
  }, [lat, lon, zoom]);
  return null;
}

export default function LocationPicker({
  initialLon = 116.4,
  initialLat = 39.9,
  initialName = '北京',
  onSave,
}: LocationPickerProps) {
  const [lat, setLat] = useState(initialLat);
  const [lon, setLon] = useState(initialLon);
  const [name] = useState(initialName);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeoResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [reverseName, setReverseName] = useState(initialName);
  const [mapZoom, setMapZoom] = useState(10);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  // 统一的保存+关闭
  const saveAndClose = () => {
    const savedName = reverseName || name || `${lat.toFixed(2)}, ${lon.toFixed(2)}`;
    onSave(
      Math.round(lon * 100) / 100,
      Math.round(lat * 100) / 100,
      savedName
    );
  };

  // 搜索地名
  const doSearch = useCallback(async (q: string) => {
    if (q.trim().length < 2) { setResults([]); return; }
    setSearching(true);
    try {
      const resp = await fetch(`${API_BASE}/divination/geocode?q=${encodeURIComponent(q)}`);
      const data = await resp.json();
      if (data.ok) setResults(data.results.slice(0, 8));
    } catch { /* ignore */ }
    setSearching(false);
  }, []);

  const handleInput = (val: string) => {
    setQuery(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => doSearch(val), 500);
  };

  // 选择搜索结果 → 地图飞过去 + 搜索框显示地名
  const selectResult = (r: GeoResult) => {
    const shortName = r.display_name.split(',')[0] || r.display_name;
    setLat(r.lat);
    setLon(r.lon);
    setReverseName(shortName);
    setResults([]);
    setQuery(shortName);
    setMapZoom(14);
  };

  // 点击地图 → 反查地名 + 搜索框显示
  const handleMapClick = async (newLat: number, newLon: number) => {
    setLat(newLat);
    setLon(newLon);
    setMapZoom(13);
    try {
      const resp = await fetch(`${API_BASE}/divination/reverse-geocode?lat=${newLat}&lon=${newLon}`);
      const data = await resp.json();
      if (data.ok) {
        const placeName = data.name || data.display_name?.split(',')[0] || '';
        setReverseName(placeName);
        setQuery(placeName); // ← 关键：点击地图后搜索框显示地名
      }
    } catch { /* ignore */ }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="bg-[#1a1a2e] border border-ink-border rounded-xl w-full max-w-lg overflow-hidden" style={{ maxHeight: '90vh' }}>
        {/* Header — X 也保存 */}
        <div className="flex items-center justify-between p-4 border-b border-ink-border">
          <h3 className="text-gold font-bold">选择地点</h3>
          <button onClick={saveAndClose} className="text-paper/40 hover:text-paper text-xl">&times;</button>
        </div>

        {/* Search */}
        <div className="p-3 border-b border-ink-border">
          <div className="relative">
            <input
              type="text"
              value={query}
              onChange={e => handleInput(e.target.value)}
              placeholder="搜索地名...（如：天安门广场、上海外滩）"
              className="input-field w-full pr-8"
              autoFocus
            />
            {searching && (
              <span className="absolute right-3 top-2.5 text-gold/50 text-sm animate-pulse">...</span>
            )}
          </div>
          {/* Search results — 点击后地图飞过去 */}
          {results.length > 0 && (
            <div className="mt-2 max-h-36 overflow-y-auto border border-ink-border/30 rounded-lg">
              {results.map((r, i) => (
                <button
                  key={i}
                  onClick={() => selectResult(r)}
                  className="w-full text-left px-3 py-2.5 text-sm hover:bg-gold/10 border-b border-ink-border/20 last:border-0 transition-colors"
                >
                  <div className="text-paper/80">{r.display_name.split(',')[0]}</div>
                  <div className="text-paper/30 text-xs mt-0.5">
                    {r.display_name.split(',').slice(1, 4).join(',').trim() || r.display_name}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Map */}
        <div className="h-72">
          <MapContainer
            center={[initialLat, initialLon]}
            zoom={10}
            className="h-full w-full"
            scrollWheelZoom={true}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <Marker position={[lat, lon]} draggable={true}
              eventHandlers={{
                dragend: (e: any) => {
                  const { lat: newLat, lng: newLng } = e.target.getLatLng();
                  handleMapClick(newLat, newLng);
                },
              }}
            />
            <MapClickHandler onClick={handleMapClick} />
            <MapFlyTo lat={lat} lon={lon} zoom={mapZoom} />
          </MapContainer>
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-ink-border flex items-center justify-between">
          <div className="text-paper/40 text-xs truncate max-w-[60%]">
            📍 {reverseName || `${lat.toFixed(4)}, ${lon.toFixed(4)}`}
            <span className="text-paper/20 ml-2">{lon.toFixed(2)}°E, {lat.toFixed(2)}°N</span>
          </div>
          <button onClick={saveAndClose} className="btn-primary text-sm px-5 py-1.5">
            确认位置 ✓
          </button>
        </div>
      </div>
    </div>
  );
}
