import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  CROP_NAMES,
  CropType,
  Farm,
  Field,
  GeoPolygon,
  SensorReading,
} from '../types';
import { areaHaFromGeometry, formatHa, getLatestSensor, uid } from '../lib/geo';
import {
  Compass,
  Layers,
  MapPin,
  Pentagon,
  Ruler,
  Search,
  Square,
  Trash2,
  Undo2,
  Check,
  Plus,
} from 'lucide-react';

interface MapViewProps {
  currentFarm: Farm | undefined;
  farmFields: Field[];
  sensors: SensorReading[];
  onUseDrawnArea: (areaHa: number, geometry: GeoPolygon) => void;
  onQuickSaveField: (field: Field) => void;
  onNotify: (msg: string) => void;
}

interface LatLngPoint {
  lat: number;
  lng: number;
}

interface GeocodeSuggestion {
  id: string;
  name: string;
  lat: number;
  lon: number;
  boundingbox: number[] | null;
}

type DrawTool = 'polygon' | 'rectangle' | 'measure' | null;
type MapLayerType = 'hybrid' | 'satellite' | 'roadmap' | 'terrain';

const LAYER_LABELS: { id: MapLayerType; label: string }[] = [
  { id: 'hybrid', label: 'Gibrid (Sun’iy yo‘ldosh + nomlar)' },
  { id: 'satellite', label: 'Sof sun’iy yo‘ldosh' },
  { id: 'roadmap', label: 'Oddiy xarita (OSM)' },
  { id: 'terrain', label: 'Relyef xaritasi' },
];

function computePolygonCenter(geometry: GeoPolygon): LatLngPoint | null {
  const ring =
    geometry.type === 'Polygon'
      ? (geometry.coordinates as number[][][])[0]
      : (geometry.coordinates as number[][][][])[0]?.[0];
  if (!ring || ring.length === 0) return null;
  let latSum = 0;
  let lngSum = 0;
  ring.forEach(([lng, lat]) => {
    latSum += lat;
    lngSum += lng;
  });
  return { lat: latSum / ring.length, lng: lngSum / ring.length };
}

function geoToLatLngs(geometry: GeoPolygon): LatLngPoint[] {
  const ring =
    geometry.type === 'Polygon'
      ? (geometry.coordinates as number[][][])[0]
      : (geometry.coordinates as number[][][][])[0]?.[0];
  if (!ring) return [];
  return ring.map(([lng, lat]) => ({ lat, lng }));
}

function toLatLngTuples(path: LatLngPoint[]): L.LatLngTuple[] {
  return path.map((p) => [p.lat, p.lng]);
}

function pathToGeoPolygon(path: LatLngPoint[]): GeoPolygon {
  const coords = path.map((p) => [p.lng, p.lat]);
  if (coords.length > 0) {
    const first = coords[0];
    const last = coords[coords.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) {
      coords.push([...first]);
    }
  }
  return { type: 'Polygon', coordinates: [coords] };
}

function computePerimeterMeters(path: LatLngPoint[], closed: boolean): number {
  if (path.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < path.length - 1; i++) {
    total += L.latLng(path[i].lat, path[i].lng).distanceTo(
      L.latLng(path[i + 1].lat, path[i + 1].lng)
    );
  }
  if (closed && path.length >= 3) {
    total += L.latLng(path[path.length - 1].lat, path[path.length - 1].lng).distanceTo(
      L.latLng(path[0].lat, path[0].lng)
    );
  }
  return total;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const PlaceSearchBox: React.FC<{
  onSelectLocation: (loc: LatLngPoint, bbox?: number[] | null) => void;
  onNotify: (msg: string) => void;
}> = ({ onSelectLocation, onNotify }) => {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<GeocodeSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);

  const lastFetchedRef = useRef('');
  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }
    if (lastFetchedRef.current === trimmed) return;

    const timer = setTimeout(async () => {
      lastFetchedRef.current = trimmed;
      setSearching(true);
      try {
        const res = await fetch(`/api/geocode?q=${encodeURIComponent(trimmed)}`);
        if (!res.ok) throw new Error('Qidiruv xatosi');
        const json = await res.json();
        const items: GeocodeSuggestion[] = Array.isArray(json.results) ? json.results : [];
        setSuggestions(items);
        setOpen(items.length > 0);
      } catch {
        setSuggestions([]);
      } finally {
        setSearching(false);
      }
    }, 320);

    return () => clearTimeout(timer);
  }, [query]);

  function handleChoose(s: GeocodeSuggestion) {
    if (!Number.isFinite(s.lat) || !Number.isFinite(s.lon)) {
      onNotifyRef.current('Tanlangan manzil koordinatasi topilmadi.');
      return;
    }
    onSelectLocation({ lat: s.lat, lng: s.lon }, s.boundingbox);
    setQuery(s.name);
    setOpen(false);
    setSuggestions([]);
  }

  return (
    <div className="relative flex-1 min-w-[210px] max-w-sm">
      <Search className="w-4 h-4 text-[#5E7268] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="text"
        value={query}
        onFocus={() => {
          if (suggestions.length > 0) setOpen(true);
        }}
        onChange={(e) => {
          lastFetchedRef.current = '';
          setQuery(e.target.value);
        }}
        placeholder="Hudud, tuman yoki qishloqni qidiring…"
        className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#D4E0D9] bg-white text-xs sm:text-sm focus:outline-none focus:border-[#136F4E]"
      />
      {searching && (
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-[#6B8075]">
          …
        </span>
      )}
      {open && suggestions.length > 0 && (
        <ul className="absolute left-0 right-0 top-full mt-1 bg-white border border-[#DCE5DF] rounded-xl shadow-lg z-30 max-h-60 overflow-y-auto divide-y divide-[#F0F4F2]">
          {suggestions.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => handleChoose(s)}
                className="w-full text-left px-3.5 py-2.5 text-xs hover:bg-[#F3FAF6] text-[#11261E]"
              >
                {s.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export const MapView: React.FC<MapViewProps> = ({
  currentFarm,
  farmFields,
  sensors,
  onUseDrawnArea,
  onQuickSaveField,
  onNotify,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayersRef = useRef<L.TileLayer[]>([]);
  const farmMarkerRef = useRef<L.Marker | null>(null);
  const savedLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const finishedLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const inProgressLayerGroupRef = useRef<L.LayerGroup | null>(null);

  const [layerType, setLayerType] = useState<MapLayerType>('hybrid');
  const [activeTool, setActiveTool] = useState<DrawTool>(null);
  const [vertexCount, setVertexCount] = useState(0);
  const [drawnAreaHa, setDrawnAreaHa] = useState(0);
  const [drawnPerimeterM, setDrawnPerimeterM] = useState(0);
  const [measuredDistM, setMeasuredDistM] = useState(0);
  const [drawnGeometry, setDrawnGeometry] = useState<GeoPolygon | null>(null);

  const [quickName, setQuickName] = useState('');
  const [quickCrop, setQuickCrop] = useState<CropType>('wheat');

  const pathRef = useRef<LatLngPoint[]>([]);
  const rectStartRef = useRef<LatLngPoint | null>(null);
  const isDrawingRef = useRef(false);
  const activeToolRef = useRef<DrawTool>(null);
  const inProgressShapeRef = useRef<L.Polygon | L.Rectangle | L.Polyline | null>(null);
  const finishedPolyRef = useRef<L.Polygon | null>(null);
  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;

  useEffect(() => {
    activeToolRef.current = activeTool;
  }, [activeTool]);

  const farmCenter = useMemo<LatLngPoint>(
    () => ({
      lat: Number(currentFarm?.lat) || 41.2995,
      lng: Number(currentFarm?.lon) || 69.2401,
    }),
    [currentFarm?.lat, currentFarm?.lon]
  );

  // Initialize Leaflet map once
  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [farmCenter.lat, farmCenter.lng],
      zoom: 15,
      zoomControl: true,
    });

    savedLayerGroupRef.current = L.layerGroup().addTo(map);
    finishedLayerGroupRef.current = L.layerGroup().addTo(map);
    inProgressLayerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      baseLayersRef.current = [];
      farmMarkerRef.current = null;
      savedLayerGroupRef.current = null;
      finishedLayerGroupRef.current = null;
      inProgressLayerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch tile layers cleanly (keyless public imagery & OSM)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    baseLayersRef.current.forEach((tl) => tl.remove());
    baseLayersRef.current = [];

    const esriSat = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Tasvir: Esri World Imagery',
        maxZoom: 19,
      }
    );
    const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap',
      maxZoom: 19,
    });
    const labelsOverlay = L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/light_only_labels/{z}/{x}/{y}{r}.png',
      {
        attribution: '© CARTO',
        maxZoom: 19,
        pane: 'overlayPane',
      }
    );
    const topo = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenTopoMap',
      maxZoom: 17,
    });

    if (layerType === 'hybrid') {
      esriSat.addTo(map);
      labelsOverlay.addTo(map);
      baseLayersRef.current = [esriSat, labelsOverlay];
    } else if (layerType === 'satellite') {
      esriSat.addTo(map);
      baseLayersRef.current = [esriSat];
    } else if (layerType === 'terrain') {
      topo.addTo(map);
      baseLayersRef.current = [topo];
    } else {
      osm.addTo(map);
      baseLayersRef.current = [osm];
    }
  }, [layerType]);

  // Pan & update farm marker when selected farm changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    map.setView([farmCenter.lat, farmCenter.lng], 15, { animate: true });

    if (farmMarkerRef.current) {
      farmMarkerRef.current.remove();
      farmMarkerRef.current = null;
    }

    if (currentFarm) {
      const icon = L.divIcon({
        className: 'tomchi-farm-pin',
        html: `<div style="width:28px;height:28px;border-radius:9999px;background:#136F4E;border:3px solid #FFFFFF;box-shadow:0 3px 10px rgba(0,0,0,0.32);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:9999px;background:#FFFFFF;"></div></div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      const marker = L.marker([farmCenter.lat, farmCenter.lng], { icon }).addTo(map);
      marker.bindPopup(
        `<div style="font-size:12px;line-height:1.45;">
          <strong style="font-size:13px;color:#11261E;">${escapeHtml(currentFarm.name)}</strong><br/>
          <span style="color:#5E7268;">${escapeHtml(currentFarm.location)}</span><br/>
          <span style="font-family:monospace;font-size:11px;color:#136F4E;">${farmCenter.lat.toFixed(5)}, ${farmCenter.lng.toFixed(5)}</span>
        </div>`
      );
      farmMarkerRef.current = marker;
    }
  }, [currentFarm, farmCenter.lat, farmCenter.lng]);

  const updatePolygonMetrics = useCallback((path: LatLngPoint[]) => {
    const geo = pathToGeoPolygon(path);
    setDrawnGeometry(geo);
    setDrawnAreaHa(areaHaFromGeometry(geo));
    setDrawnPerimeterM(computePerimeterMeters(path, true));
  }, []);

  const clearInProgress = useCallback(() => {
    inProgressLayerGroupRef.current?.clearLayers();
    inProgressShapeRef.current = null;
    pathRef.current = [];
    rectStartRef.current = null;
    isDrawingRef.current = false;
    setVertexCount(0);
    if (mapContainerRef.current) {
      mapContainerRef.current.style.cursor = '';
    }
  }, []);

  const clearFinished = useCallback(() => {
    finishedLayerGroupRef.current?.clearLayers();
    finishedPolyRef.current = null;
    setDrawnGeometry(null);
    setDrawnAreaHa(0);
    setDrawnPerimeterM(0);
    setMeasuredDistM(0);
  }, []);

  const renderEditablePolygon = useCallback(
    (initialPath: LatLngPoint[]) => {
      const group = finishedLayerGroupRef.current;
      if (!group) return;
      group.clearLayers();

      const workingPath = initialPath.map((p) => ({ ...p }));
      const poly = L.polygon(
        toLatLngTuples(workingPath),
        {
          color: '#10B981',
          weight: 2.5,
          fillColor: '#10B981',
          fillOpacity: 0.28,
        }
      ).addTo(group);
      finishedPolyRef.current = poly;

      // Draggable vertex handles for fine-tuning corners
      workingPath.forEach((pt, idx) => {
        const handleIcon = L.divIcon({
          className: 'tomchi-vertex-handle',
          html: `<div style="width:12px;height:12px;border-radius:9999px;background:#FFFFFF;border:2.5px solid #136F4E;box-shadow:0 1px 4px rgba(0,0,0,0.35);cursor:grab;"></div>`,
          iconSize: [12, 12],
          iconAnchor: [6, 6],
        });
        const handle = L.marker([pt.lat, pt.lng], {
          icon: handleIcon,
          draggable: true,
        }).addTo(group);

        handle.on('drag', () => {
          const pos = handle.getLatLng();
          workingPath[idx] = { lat: pos.lat, lng: pos.lng };
          poly.setLatLngs(toLatLngTuples(workingPath));
          updatePolygonMetrics(workingPath);
        });
      });

      updatePolygonMetrics(workingPath);
    },
    [updatePolygonMetrics]
  );

  const finalizeCurrentShape = useCallback(() => {
    const map = mapRef.current;
    if (!map || !isDrawingRef.current) return;
    const tool = activeToolRef.current;

    if (tool === 'polygon') {
      if (pathRef.current.length < 3) {
        onNotifyRef.current('Maydon chizish uchun kamida 3 ta nuqta belgilang.');
        return;
      }
      const finalPath = [...pathRef.current];
      clearInProgress();
      clearFinished();
      renderEditablePolygon(finalPath);
      setActiveTool(null);
      return;
    }

    if (tool === 'measure') {
      if (pathRef.current.length < 2) {
        onNotifyRef.current('Masofa o‘lchash uchun kamida 2 ta nuqta belgilang.');
        return;
      }
      const finalPath = [...pathRef.current];
      clearInProgress();
      clearFinished();

      const group = finishedLayerGroupRef.current;
      if (group) {
        L.polyline(
          toLatLngTuples(finalPath),
          { color: '#F59E0B', weight: 3.5 }
        ).addTo(group);
      }
      setMeasuredDistM(computePerimeterMeters(finalPath, false));
      setActiveTool(null);
    }
  }, [clearInProgress, clearFinished, renderEditablePolygon]);

  // Manage map doubleClickZoom & cursor during active drawing
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (activeTool === 'polygon' || activeTool === 'measure') {
      map.doubleClickZoom.disable();
    } else {
      map.doubleClickZoom.enable();
    }

    if (mapContainerRef.current) {
      mapContainerRef.current.style.cursor = activeTool ? 'crosshair' : '';
    }
  }, [activeTool]);

  // Leaflet drawing event handlers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const placeFirstVertexDot = (pos: LatLngPoint) => {
      const group = inProgressLayerGroupRef.current;
      if (!group) return;

      const dotIcon = L.divIcon({
        className: 'tomchi-start-dot',
        html: `<div title="Yopish uchun bosing" style="width:14px;height:14px;border-radius:9999px;background:#10B981;border:2.5px solid #FFFFFF;box-shadow:0 1px 4px rgba(0,0,0,0.4);cursor:pointer;"></div>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7],
      });

      const dot = L.marker([pos.lat, pos.lng], { icon: dotIcon, zIndexOffset: 1000 }).addTo(group);
      dot.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        if (activeToolRef.current === 'polygon' && pathRef.current.length >= 3) {
          finalizeCurrentShape();
        }
      });
    };

    const handleClick = (ev: L.LeafletMouseEvent) => {
      const tool = activeToolRef.current;
      if (!tool) return;
      const pt: LatLngPoint = { lat: ev.latlng.lat, lng: ev.latlng.lng };
      const group = inProgressLayerGroupRef.current;
      if (!group) return;

      if (tool === 'rectangle') {
        if (!isDrawingRef.current) {
          clearFinished();
          rectStartRef.current = pt;
          isDrawingRef.current = true;
          const rect = L.rectangle(
            [
              [pt.lat, pt.lng],
              [pt.lat, pt.lng],
            ],
            {
              color: '#10B981',
              weight: 2.5,
              fillColor: '#10B981',
              fillOpacity: 0.24,
            }
          ).addTo(group);
          inProgressShapeRef.current = rect;
          return;
        }

        const start = rectStartRef.current;
        if (!start) return;
        const north = Math.max(start.lat, pt.lat);
        const south = Math.min(start.lat, pt.lat);
        const east = Math.max(start.lng, pt.lng);
        const west = Math.min(start.lng, pt.lng);
        const rectPath: LatLngPoint[] = [
          { lat: north, lng: west },
          { lat: north, lng: east },
          { lat: south, lng: east },
          { lat: south, lng: west },
        ];

        clearInProgress();
        clearFinished();
        renderEditablePolygon(rectPath);
        setActiveTool(null);
        return;
      }

      if (tool === 'polygon' || tool === 'measure') {
        if (!isDrawingRef.current) {
          clearFinished();
          isDrawingRef.current = true;
          pathRef.current = [pt];
          setVertexCount(1);

          if (tool === 'polygon') {
            const poly = L.polygon([[pt.lat, pt.lng]], {
              color: '#10B981',
              weight: 2.5,
              fillColor: '#10B981',
              fillOpacity: 0.22,
              dashArray: '6 4',
            }).addTo(group);
            inProgressShapeRef.current = poly;
            placeFirstVertexDot(pt);
          } else {
            const line = L.polyline([[pt.lat, pt.lng]], {
              color: '#F59E0B',
              weight: 3,
              dashArray: '6 4',
            }).addTo(group);
            inProgressShapeRef.current = line;
          }
          return;
        }

        pathRef.current = [...pathRef.current, pt];
        setVertexCount(pathRef.current.length);

        const shape = inProgressShapeRef.current;
        if (shape && 'setLatLngs' in shape) {
          (shape as L.Polygon | L.Polyline).setLatLngs(toLatLngTuples(pathRef.current));
        }
        if (tool === 'measure') {
          setMeasuredDistM(computePerimeterMeters(pathRef.current, false));
        }
      }
    };

    const handleMouseMove = (ev: L.LeafletMouseEvent) => {
      const tool = activeToolRef.current;
      if (!tool || !isDrawingRef.current) return;
      const pt: LatLngPoint = { lat: ev.latlng.lat, lng: ev.latlng.lng };

      if (tool === 'rectangle' && rectStartRef.current) {
        const start = rectStartRef.current;
        const rect = inProgressShapeRef.current as L.Rectangle | null;
        rect?.setBounds([
          [Math.min(start.lat, pt.lat), Math.min(start.lng, pt.lng)],
          [Math.max(start.lat, pt.lat), Math.max(start.lng, pt.lng)],
        ]);
      }

      if ((tool === 'polygon' || tool === 'measure') && pathRef.current.length > 0) {
        const shape = inProgressShapeRef.current as L.Polygon | L.Polyline | null;
        shape?.setLatLngs(toLatLngTuples([...pathRef.current, pt]));
      }
    };

    const handleDblClick = (ev: L.LeafletMouseEvent) => {
      const tool = activeToolRef.current;
      if ((tool === 'polygon' || tool === 'measure') && isDrawingRef.current) {
        L.DomEvent.stop(ev);
        finalizeCurrentShape();
      }
    };

    map.on('click', handleClick);
    map.on('mousemove', handleMouseMove);
    map.on('dblclick', handleDblClick);

    return () => {
      map.off('click', handleClick);
      map.off('mousemove', handleMouseMove);
      map.off('dblclick', handleDblClick);
    };
  }, [clearFinished, clearInProgress, finalizeCurrentShape, renderEditablePolygon]);

  // Keyboard shortcuts (Escape / Enter) while drawing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        clearInProgress();
        setActiveTool(null);
      } else if (e.key === 'Enter' && isDrawingRef.current) {
        finalizeCurrentShape();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [clearInProgress, finalizeCurrentShape]);

  // Render saved field polygons
  useEffect(() => {
    const group = savedLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    farmFields.forEach((field) => {
      if (!field.geometry) return;
      const pts = geoToLatLngs(field.geometry);
      if (pts.length < 3) return;

      const s = getLatestSensor(sensors, field.id);
      const color = !s
        ? '#0EA5E9'
        : s.moisture < 25
        ? '#DC2626'
        : s.moisture > 85
        ? '#D97706'
        : '#16A34A';

      const poly = L.polygon(
        toLatLngTuples(pts),
        {
          color,
          weight: 2,
          fillColor: color,
          fillOpacity: 0.24,
        }
      ).addTo(group);

      const sensorLine = s
        ? `Tuproq namligi: <strong>${s.moisture}%</strong> · ${s.soilTemp}°C`
        : `<span style="color:#6B8075;">Namlik kuzatuvi kiritilmagan</span>`;

      poly.bindPopup(
        `<div style="font-size:12px;line-height:1.5;">
          <strong style="font-size:13px;color:#11261E;">${escapeHtml(field.name)}</strong><br/>
          Ekin: <strong>${escapeHtml(CROP_NAMES[field.crop])}</strong><br/>
          Maydon: <strong>${formatHa(field.area)} ga</strong><br/>
          ${sensorLine}
        </div>`
      );
    });
  }, [farmFields, sensors]);

  function startTool(tool: DrawTool) {
    if (activeTool === tool) {
      clearInProgress();
      setActiveTool(null);
      return;
    }
    clearInProgress();
    setActiveTool(tool);
  }

  function handleUndoVertex() {
    if (pathRef.current.length <= 1) {
      clearInProgress();
      setActiveTool(null);
      return;
    }
    pathRef.current = pathRef.current.slice(0, -1);
    setVertexCount(pathRef.current.length);
    const shape = inProgressShapeRef.current as L.Polygon | L.Polyline | null;
    shape?.setLatLngs(toLatLngTuples(pathRef.current));
    if (activeToolRef.current === 'measure') {
      setMeasuredDistM(computePerimeterMeters(pathRef.current, false));
    }
  }

  function handleLocateMe() {
    if (!navigator.geolocation) {
      onNotify('Brauzeringiz GPS joylashuvni qo‘llab-quvvatlamaydi.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const target = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        mapRef.current?.setView([target.lat, target.lng], 17, { animate: true });
        onNotify('Joriy joylashuvingizga o‘tildi.');
      },
      () => onNotify('Joylashuvga ruxsat berilmadi yoki GPS signali topilmadi.')
    );
  }

  function zoomToField(field: Field) {
    const map = mapRef.current;
    if (!map || !field.geometry) return;
    const pts = geoToLatLngs(field.geometry);
    if (pts.length === 0) return;
    const bounds = L.latLngBounds(pts.map((p) => [p.lat, p.lng]));
    map.fitBounds(bounds, { padding: [40, 40] });
    const center = computePolygonCenter(field.geometry);
    if (center) {
      const s = getLatestSensor(sensors, field.id);
      const sensorLine = s
        ? `Tuproq namligi: <strong>${s.moisture}%</strong> · ${s.soilTemp}°C`
        : `<span style="color:#6B8075;">Namlik kuzatuvi kiritilmagan</span>`;
      L.popup()
        .setLatLng([center.lat, center.lng])
        .setContent(
          `<div style="font-size:12px;line-height:1.5;">
            <strong style="font-size:13px;color:#11261E;">${escapeHtml(field.name)}</strong><br/>
            Ekin: <strong>${escapeHtml(CROP_NAMES[field.crop])}</strong><br/>
            Maydon: <strong>${formatHa(field.area)} ga</strong><br/>
            ${sensorLine}
          </div>`
        )
        .openOn(map);
    }
  }

  function handleQuickSave(e: React.FormEvent) {
    e.preventDefault();
    if (!currentFarm) {
      onNotify('Avval xo‘jalik yarating.');
      return;
    }
    if (!drawnGeometry || drawnAreaHa <= 0) {
      onNotify('Avval xaritada dala chegarasini chizing.');
      return;
    }
    const clean = quickName.trim();
    if (!clean) {
      onNotify('Dala nomini kiriting.');
      return;
    }

    onQuickSaveField({
      id: uid(),
      farmId: currentFarm.id,
      name: clean,
      crop: quickCrop,
      area: Number(drawnAreaHa.toFixed(2)),
      geometry: drawnGeometry,
      createdAt: new Date().toISOString(),
    });
    setQuickName('');
    clearFinished();
    onNotify(`“${clean}” (${formatHa(drawnAreaHa)} ga) xaritaga saqlandi.`);
  }

  const sotix = drawnAreaHa * 100;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#11261E]">Sun’iy yo‘ldosh va yer xaritasi</h1>
        <p className="text-sm text-[#5E7268]">
          Hududni qidiring, sun’iy yo‘ldosh tasvirida dala chegarasini chizing va gektar/sotixni
          avtomatik hisoblang
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 bg-white border border-[#E2EAE5] rounded-2xl p-4 sm:p-5 space-y-3.5">
          {/* Top Map Toolbar: Place Search, GPS, Layer switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <PlaceSearchBox
              onSelectLocation={(loc, bbox) => {
                const map = mapRef.current;
                if (!map) return;
                if (bbox && bbox.length === 4) {
                  map.fitBounds([
                    [bbox[0], bbox[2]],
                    [bbox[1], bbox[3]],
                  ]);
                } else {
                  map.setView([loc.lat, loc.lng], 15, { animate: true });
                }
              }}
              onNotify={onNotify}
            />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleLocateMe}
                className="px-3 py-2 rounded-xl border border-[#DCE5DF] bg-white hover:bg-[#F4F8F5] text-xs font-semibold text-[#11261E] flex items-center gap-1.5 whitespace-nowrap"
              >
                <Compass className="w-3.5 h-3.5 text-[#136F4E]" />
                Mening joylashuvim
              </button>

              <button
                type="button"
                onClick={() => {
                  mapRef.current?.setView([farmCenter.lat, farmCenter.lng], 15, { animate: true });
                }}
                className="px-3 py-2 rounded-xl border border-[#DCE5DF] bg-white hover:bg-[#F4F8F5] text-xs font-semibold text-[#11261E] flex items-center gap-1.5 whitespace-nowrap"
              >
                <MapPin className="w-3.5 h-3.5 text-[#136F4E]" />
                Xo‘jalik
              </button>

              <div className="relative flex items-center">
                <Layers className="w-3.5 h-3.5 text-[#136F4E] absolute left-2.5 pointer-events-none" />
                <select
                  aria-label="Xarita qatlami"
                  value={layerType}
                  onChange={(e) => setLayerType(e.target.value as MapLayerType)}
                  className="pl-8 pr-3 py-2 rounded-xl border border-[#DCE5DF] bg-[#FAFDFB] text-xs font-semibold text-[#11261E] focus:outline-none focus:border-[#136F4E]"
                >
                  {LAYER_LABELS.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Drawing & Measurement Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F4F8F5] border border-[#E2EAE5]">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => startTool('polygon')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  activeTool === 'polygon'
                    ? 'bg-[#136F4E] text-white'
                    : 'bg-white text-[#11261E] border border-[#DCE5DF] hover:bg-[#EEF7F2]'
                }`}
              >
                <Pentagon className="w-3.5 h-3.5" />
                Dala chizish (poligon)
              </button>

              <button
                type="button"
                onClick={() => startTool('rectangle')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  activeTool === 'rectangle'
                    ? 'bg-[#136F4E] text-white'
                    : 'bg-white text-[#11261E] border border-[#DCE5DF] hover:bg-[#EEF7F2]'
                }`}
              >
                <Square className="w-3.5 h-3.5" />
                To‘rtburchak
              </button>

              <button
                type="button"
                onClick={() => startTool('measure')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  activeTool === 'measure'
                    ? 'bg-amber-600 text-white'
                    : 'bg-white text-[#11261E] border border-[#DCE5DF] hover:bg-[#EEF7F2]'
                }`}
              >
                <Ruler className="w-3.5 h-3.5" />
                Masofa o‘lchash
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {activeTool && vertexCount > 0 && (
                <>
                  <button
                    type="button"
                    onClick={handleUndoVertex}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-[#DCE5DF] text-xs font-semibold text-[#3C5349] flex items-center gap-1"
                  >
                    <Undo2 className="w-3.5 h-3.5" /> Orqaga
                  </button>
                  <button
                    type="button"
                    onClick={finalizeCurrentShape}
                    className="px-2.5 py-1.5 rounded-lg bg-[#136F4E] text-white text-xs font-semibold flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" /> Tugatish
                  </button>
                </>
              )}
              {(drawnAreaHa > 0 || measuredDistM > 0 || activeTool) && (
                <button
                  type="button"
                  onClick={() => {
                    clearInProgress();
                    clearFinished();
                    setActiveTool(null);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-red-50 text-red-700 text-xs font-semibold flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Tozalash
                </button>
              )}
            </div>
          </div>

          {/* Map Canvas Container */}
          <div className="relative w-full h-[460px] sm:h-[540px] rounded-xl overflow-hidden border border-[#DCE5DF] z-0">
            <div ref={mapContainerRef} className="w-full h-full" />
          </div>

          {/* Live measurement readout bar */}
          <div className="p-3.5 rounded-xl bg-[#EEF7F2] border border-[#CFE6D9] text-xs sm:text-sm text-[#165B40] flex flex-wrap items-center justify-between gap-2">
            {activeTool === 'polygon' ? (
              <span>
                Xaritada dala burchaklarini ketma-ket bosing ({vertexCount} ta nuqta). Tugatish
                uchun boshlang‘ich yashil nuqtani bosing, ikki marta bosing yoki “Tugatish”
                tugmasini bosing.
              </span>
            ) : activeTool === 'rectangle' ? (
              <span>
                To‘rtburchak chizish uchun avval birinchi burchakni, so‘ng qarama-qarshi burchakni
                bosing.
              </span>
            ) : activeTool === 'measure' ? (
              <span>
                Masofa o‘lchash: xaritada nuqtalarni bosing. Joriy masofa:{' '}
                <strong className="font-mono-num">
                  {measuredDistM >= 1000
                    ? `${(measuredDistM / 1000).toFixed(2)} km`
                    : `${Math.round(measuredDistM)} m`}
                </strong>
              </span>
            ) : drawnAreaHa > 0 ? (
              <span>
                O‘lchangan maydon:{' '}
                <strong className="font-mono-num">{formatHa(drawnAreaHa)} ga</strong> (
                <strong className="font-mono-num">
                  {Math.round(sotix).toLocaleString('uz-UZ')} sotix
                </strong>
                )
                {drawnPerimeterM > 0 && (
                  <>
                    {' '}
                    · Perimetr:{' '}
                    <strong className="font-mono-num">{Math.round(drawnPerimeterM)} m</strong>
                  </>
                )}
              </span>
            ) : measuredDistM > 0 ? (
              <span>
                O‘lchangan masofa:{' '}
                <strong className="font-mono-num">
                  {measuredDistM >= 1000
                    ? `${(measuredDistM / 1000).toFixed(2)} km`
                    : `${Math.round(measuredDistM)} m`}
                </strong>
              </span>
            ) : (
              <span>
                Yuqoridan qidiruv orqali dalangizni toping va “Dala chizish” tugmasi bilan
                chegarani belgilang. Chizilgandan keyin burchaklarni sudrab tuzatishingiz mumkin.
              </span>
            )}
          </div>
        </div>

        {/* Right Column: Quick Save Drawn Field + Saved Fields List */}
        <div className="lg:col-span-4 space-y-5">
          <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-3.5">
            <h2 className="text-sm font-bold text-[#11261E]">Chizilgan maydonni saqlash</h2>
            {drawnAreaHa > 0 && drawnGeometry ? (
              <form onSubmit={handleQuickSave} className="space-y-3">
                <div className="p-3 rounded-xl bg-[#F4F8F5] border border-[#DCE5DF] text-xs space-y-1">
                  <div>
                    Maydon:{' '}
                    <strong className="font-mono-num text-[#136F4E]">
                      {formatHa(drawnAreaHa)} ga
                    </strong>{' '}
                    ({Math.round(sotix).toLocaleString('uz-UZ')} sotix)
                  </div>
                  {drawnPerimeterM > 0 && (
                    <div className="text-[#5E7268]">
                      Perimetr:{' '}
                      <span className="font-mono-num">{Math.round(drawnPerimeterM)} m</span>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3C5349] mb-1">
                    Dala nomi
                  </label>
                  <input
                    required
                    value={quickName}
                    onChange={(e) => setQuickName(e.target.value)}
                    placeholder="Masalan, 3-dala (Shimoliy)"
                    className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm focus:outline-none focus:border-[#136F4E]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3C5349] mb-1">
                    Ekin turi
                  </label>
                  <select
                    value={quickCrop}
                    onChange={(e) => setQuickCrop(e.target.value as CropType)}
                    className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm bg-white focus:outline-none focus:border-[#136F4E]"
                  >
                    {Object.entries(CROP_NAMES).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    type="submit"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" /> Shu yerda dala sifatida saqlash
                  </button>
                  <button
                    type="button"
                    onClick={() => onUseDrawnArea(drawnAreaHa, drawnGeometry)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#EEF4F0] hover:bg-[#DFECE4] text-[#11261E] text-xs font-semibold"
                  >
                    Dalalar bo‘limiga o‘tkazish
                  </button>
                </div>
              </form>
            ) : (
              <p className="text-xs text-[#5E7268] leading-relaxed">
                Xaritada poligon yoki to‘rtburchak chizganingizdan so‘ng gektar va sotix maydoni
                avtomatik hisoblanadi va shu yerdan darhol saqlashingiz mumkin bo‘ladi.
              </p>
            )}
          </div>

          <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#11261E]">Saqlangan dalalar</h2>
              <span className="text-xs text-[#6B8075] tabular-nums">{farmFields.length} ta</span>
            </div>

            {farmFields.length === 0 ? (
              <p className="text-xs text-[#5E7268]">Bu xo‘jalikda dalalar yo‘q.</p>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {farmFields.map((f) => {
                  const s = getLatestSensor(sensors, f.id);
                  return (
                    <div
                      key={f.id}
                      className="p-3 rounded-xl border border-[#E6EEE9] bg-[#FAFDFB] text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#11261E]">{f.name}</span>
                        <span className="font-mono-num text-[#136F4E] font-semibold">
                          {formatHa(f.area)} ga
                        </span>
                      </div>
                      <div className="text-[#5E7268] mt-0.5">
                        {CROP_NAMES[f.crop]} {s ? `· Namlik: ${s.moisture}%` : ''}
                      </div>
                      {f.geometry ? (
                        <button
                          type="button"
                          onClick={() => zoomToField(f)}
                          className="mt-2 text-[#136F4E] font-semibold hover:underline"
                        >
                          Xaritada ko‘rsatish
                        </button>
                      ) : (
                        <span className="block mt-1.5 text-[11px] text-[#83968C]">
                          Chegara chizilmagan
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
