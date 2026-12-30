import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  CROP_NAMES,
  CropType,
  Farm,
  Field,
  GeoPolygon,
  SalinityRecord,
  SensorReading,
} from '../types';
import { areaHaFromGeometry, formatHa, getLatestSensor, uid } from '../lib/geo';
import {
  Check,
  Compass,
  Layers,
  MapPin,
  Pentagon,
  Plus,
  Ruler,
  Search,
  Square,
  Trash2,
  Undo2,
} from 'lucide-react';

interface MapViewProps {
  currentFarm: Farm | undefined;
  farmFields: Field[];
  sensors: SensorReading[];
  salinityRecords?: SalinityRecord[];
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
type PolygonOverlayMode = 'crop' | 'ndvi';

const LAYER_LABELS: { id: MapLayerType; label: string }[] = [
  { id: 'hybrid', label: 'Gibrid (Sun’iy yo‘ldosh + nomlar)' },
  { id: 'satellite', label: 'Sof sun’iy yo‘ldosh' },
  { id: 'roadmap', label: 'Oddiy xarita (Google Maps)' },
  { id: 'terrain', label: 'Relyef xaritasi' },
];

const ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];

function computeFieldNdvi(
  field: Field,
  sensors: SensorReading[],
  salinityRecords: SalinityRecord[]
): { score: number; label: string; color: string } {
  const s = getLatestSensor(sensors, field.id);
  const sal = salinityRecords
    .filter((r) => r.fieldId === field.id)
    .slice()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];

  // Estimate NDVI vegetation health index (0.18 – 0.88) from live moisture & salinity
  let score = 0.72;
  if (s) {
    if (s.moisture < 18) score -= 0.34;
    else if (s.moisture < 25) score -= 0.22;
    else if (s.moisture < 35) score -= 0.1;
    else if (s.moisture > 85) score -= 0.18;
    else score += 0.08;
  } else {
    score -= 0.08;
  }

  if (sal) {
    if (sal.ecDsM >= 6) score -= 0.24;
    else if (sal.ecDsM >= 4) score -= 0.15;
    else if (sal.ecDsM >= 2.5) score -= 0.07;
  }

  score = Math.max(0.18, Math.min(0.88, Number(score.toFixed(2))));
  if (score >= 0.7) {
    return { score, label: 'Sog‘lom vegetatsiya', color: '#16A34A' };
  }
  if (score >= 0.48) {
    return { score, label: 'Suv / o‘g‘it kerak', color: '#F59E0B' };
  }
  return { score, label: 'Stress / sho‘rlanish xavfi', color: '#DC2626' };
}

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

function haversineMeters(a: LatLngPoint, b: LatLngPoint): number {
  const R = 6371008.8;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function computePerimeterMeters(
  path: LatLngPoint[],
  closed: boolean,
  geometryLib: google.maps.GeometryLibrary | null
): number {
  if (path.length < 2) return 0;
  const distBetween = (a: LatLngPoint, b: LatLngPoint) => {
    if (geometryLib?.spherical) {
      return geometryLib.spherical.computeDistanceBetween(a, b);
    }
    return haversineMeters(a, b);
  };
  let total = 0;
  for (let i = 0; i < path.length - 1; i++) {
    total += distBetween(path[i], path[i + 1]);
  }
  if (closed && path.length >= 3) {
    total += distBetween(path[path.length - 1], path[0]);
  }
  return total;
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

interface FieldMapControllerProps {
  currentFarm: Farm | undefined;
  farmCenter: LatLngPoint;
  farmFields: Field[];
  sensors: SensorReading[];
  salinityRecords: SalinityRecord[];
  overlayMode: PolygonOverlayMode;
  layerType: MapLayerType;
  activeTool: DrawTool;
  onSetActiveTool: (tool: DrawTool) => void;
  onSelectFieldPopup: (info: { field: Field; pos: LatLngPoint } | null) => void;
  onVertexCountChange: (count: number) => void;
  onFirstVertexChange: (pt: LatLngPoint | null) => void;
  onPolygonMetrics: (geo: GeoPolygon | null, areaHa: number, perimeterM: number) => void;
  onMeasuredDist: (distM: number) => void;
  onNotify: (msg: string) => void;
  apiRef: React.MutableRefObject<FieldMapActions | null>;
}

interface FieldMapActions {
  clearInProgress: () => void;
  clearFinished: () => void;
  finalizeCurrentShape: () => void;
  undoVertex: () => void;
  panTo: (loc: LatLngPoint, zoom?: number) => void;
  fitBoundsBox: (bbox: number[]) => void;
  zoomToField: (field: Field) => void;
}

const FieldMapController: React.FC<FieldMapControllerProps> = ({
  farmCenter,
  farmFields,
  sensors,
  salinityRecords,
  overlayMode,
  layerType,
  activeTool,
  onSetActiveTool,
  onSelectFieldPopup,
  onVertexCountChange,
  onFirstVertexChange,
  onPolygonMetrics,
  onMeasuredDist,
  onNotify,
  apiRef,
}) => {
  const map = useMap('tomchiaql-field-map');
  const geometryLib = useMapsLibrary('geometry');

  const savedPolygonsRef = useRef<google.maps.Polygon[]>([]);
  const inProgressShapeRef = useRef<
    google.maps.Polygon | google.maps.Rectangle | google.maps.Polyline | null
  >(null);
  const finishedShapeRef = useRef<google.maps.Polygon | google.maps.Polyline | null>(null);
  const finishedListenersRef = useRef<google.maps.MapsEventListener[]>([]);

  const pathRef = useRef<LatLngPoint[]>([]);
  const rectStartRef = useRef<LatLngPoint | null>(null);
  const isDrawingRef = useRef(false);
  const activeToolRef = useRef<DrawTool>(null);
  const prevFarmCoordsRef = useRef<string>('');

  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;
  const onSelectFieldPopupRef = useRef(onSelectFieldPopup);
  onSelectFieldPopupRef.current = onSelectFieldPopup;
  const onSetActiveToolRef = useRef(onSetActiveTool);
  onSetActiveToolRef.current = onSetActiveTool;
  const geometryLibRef = useRef<google.maps.GeometryLibrary | null>(null);
  geometryLibRef.current = geometryLib;

  useEffect(() => {
    activeToolRef.current = activeTool;
  }, [activeTool]);

  // Apply map layer type & drawing cursor cleanly
  useEffect(() => {
    if (!map) return;
    map.setMapTypeId(layerType);
  }, [map, layerType]);

  useEffect(() => {
    if (!map) return;
    map.setOptions({
      disableDoubleClickZoom: activeTool === 'polygon' || activeTool === 'measure',
      draggableCursor: activeTool ? 'crosshair' : undefined,
    });
  }, [map, activeTool]);

  // Center map when selected farm changes
  useEffect(() => {
    if (!map) return;
    const key = `${farmCenter.lat.toFixed(5)},${farmCenter.lng.toFixed(5)}`;
    if (prevFarmCoordsRef.current && prevFarmCoordsRef.current !== key) {
      map.panTo(farmCenter);
      map.setZoom(15);
    }
    prevFarmCoordsRef.current = key;
  }, [map, farmCenter.lat, farmCenter.lng]);

  const updatePolygonMetrics = useCallback(
    (path: LatLngPoint[]) => {
      const geo = pathToGeoPolygon(path);
      onPolygonMetrics(
        geo,
        areaHaFromGeometry(geo),
        computePerimeterMeters(path, true, geometryLibRef.current)
      );
    },
    [onPolygonMetrics]
  );

  const clearInProgress = useCallback(() => {
    if (inProgressShapeRef.current) {
      inProgressShapeRef.current.setMap(null);
      inProgressShapeRef.current = null;
    }
    pathRef.current = [];
    rectStartRef.current = null;
    isDrawingRef.current = false;
    onVertexCountChange(0);
    onFirstVertexChange(null);
  }, [onFirstVertexChange, onVertexCountChange]);

  const clearFinished = useCallback(() => {
    finishedListenersRef.current.forEach((l) => l.remove());
    finishedListenersRef.current = [];
    if (finishedShapeRef.current) {
      finishedShapeRef.current.setMap(null);
      finishedShapeRef.current = null;
    }
    onPolygonMetrics(null, 0, 0);
    onMeasuredDist(0);
  }, [onMeasuredDist, onPolygonMetrics]);

  const renderEditablePolygon = useCallback(
    (initialPath: LatLngPoint[]) => {
      if (!map) return;
      clearFinished();

      const poly = new google.maps.Polygon({
        paths: initialPath,
        strokeColor: '#10B981',
        strokeWeight: 2.5,
        fillColor: '#10B981',
        fillOpacity: 0.28,
        editable: true,
        draggable: false,
        map,
        zIndex: 20,
      });

      const syncMetrics = () => {
        const mvcPath = poly.getPath();
        const nextPts: LatLngPoint[] = [];
        for (let i = 0; i < mvcPath.getLength(); i++) {
          const p = mvcPath.getAt(i);
          nextPts.push({ lat: p.lat(), lng: p.lng() });
        }
        if (nextPts.length >= 3) {
          updatePolygonMetrics(nextPts);
        }
      };

      const mvcPath = poly.getPath();
      finishedListenersRef.current = [
        mvcPath.addListener('set_at', syncMetrics),
        mvcPath.addListener('insert_at', syncMetrics),
        mvcPath.addListener('remove_at', syncMetrics),
      ];

      finishedShapeRef.current = poly;
      updatePolygonMetrics(initialPath);
    },
    [clearFinished, map, updatePolygonMetrics]
  );

  const finalizeCurrentShape = useCallback(() => {
    if (!map || !isDrawingRef.current) return;
    const tool = activeToolRef.current;

    if (tool === 'polygon') {
      if (pathRef.current.length < 3) {
        onNotifyRef.current('Maydon chizish uchun kamida 3 ta nuqta belgilang.');
        return;
      }
      const finalPath = [...pathRef.current];
      clearInProgress();
      renderEditablePolygon(finalPath);
      onSetActiveToolRef.current(null);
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

      const line = new google.maps.Polyline({
        path: finalPath,
        strokeColor: '#F59E0B',
        strokeWeight: 3.5,
        map,
        zIndex: 20,
      });
      finishedShapeRef.current = line;
      onMeasuredDist(computePerimeterMeters(finalPath, false, geometryLibRef.current));
      onSetActiveToolRef.current(null);
    }
  }, [clearFinished, clearInProgress, map, onMeasuredDist, renderEditablePolygon]);

  const undoVertex = useCallback(() => {
    if (pathRef.current.length <= 1) {
      clearInProgress();
      onSetActiveToolRef.current(null);
      return;
    }
    pathRef.current = pathRef.current.slice(0, -1);
    onVertexCountChange(pathRef.current.length);
    const shape = inProgressShapeRef.current;
    if (shape instanceof google.maps.Polygon || shape instanceof google.maps.Polyline) {
      shape.setPath(pathRef.current);
    }
    if (activeToolRef.current === 'measure') {
      onMeasuredDist(computePerimeterMeters(pathRef.current, false, geometryLibRef.current));
    }
  }, [clearInProgress, onMeasuredDist, onVertexCountChange]);

  // Expose imperative actions to parent toolbar & sidebar
  useEffect(() => {
    apiRef.current = {
      clearInProgress,
      clearFinished,
      finalizeCurrentShape,
      undoVertex,
      panTo: (loc, zoom = 15) => {
        if (!map) return;
        map.panTo(loc);
        map.setZoom(zoom);
      },
      fitBoundsBox: (bbox) => {
        if (!map || bbox.length !== 4) return;
        const bounds = new google.maps.LatLngBounds(
          { lat: bbox[0], lng: bbox[2] },
          { lat: bbox[1], lng: bbox[3] }
        );
        map.fitBounds(bounds);
      },
      zoomToField: (field) => {
        if (!map || !field.geometry) return;
        const pts = geoToLatLngs(field.geometry);
        if (pts.length === 0) return;
        const bounds = new google.maps.LatLngBounds();
        pts.forEach((p) => bounds.extend(p));
        map.fitBounds(bounds, 40);
        const center = computePolygonCenter(field.geometry);
        if (center) {
          onSelectFieldPopupRef.current({ field, pos: center });
        }
      },
    };
    return () => {
      apiRef.current = null;
    };
  }, [apiRef, clearFinished, clearInProgress, finalizeCurrentShape, map, undoVertex]);

  // Drawing mouse event listeners
  useEffect(() => {
    if (!map) return;

    const clickListener = map.addListener('click', (ev: google.maps.MapMouseEvent) => {
      const tool = activeToolRef.current;
      if (!tool) {
        onSelectFieldPopupRef.current(null);
        return;
      }
      if (!ev.latLng) return;
      const pt: LatLngPoint = { lat: ev.latLng.lat(), lng: ev.latLng.lng() };

      if (tool === 'rectangle') {
        if (!isDrawingRef.current) {
          clearFinished();
          rectStartRef.current = pt;
          isDrawingRef.current = true;
          const rect = new google.maps.Rectangle({
            bounds: { north: pt.lat, south: pt.lat, east: pt.lng, west: pt.lng },
            strokeColor: '#10B981',
            strokeWeight: 2.5,
            fillColor: '#10B981',
            fillOpacity: 0.24,
            clickable: false,
            map,
            zIndex: 15,
          });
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
        renderEditablePolygon(rectPath);
        onSetActiveToolRef.current(null);
        return;
      }

      if (tool === 'polygon' || tool === 'measure') {
        if (!isDrawingRef.current) {
          clearFinished();
          isDrawingRef.current = true;
          pathRef.current = [pt];
          onVertexCountChange(1);

          if (tool === 'polygon') {
            const poly = new google.maps.Polygon({
              paths: [pt],
              strokeColor: '#10B981',
              strokeWeight: 2.5,
              fillColor: '#10B981',
              fillOpacity: 0.22,
              clickable: false,
              map,
              zIndex: 15,
            });
            inProgressShapeRef.current = poly;
            onFirstVertexChange(pt);
          } else {
            const line = new google.maps.Polyline({
              path: [pt],
              strokeColor: '#F59E0B',
              strokeWeight: 3,
              clickable: false,
              map,
              zIndex: 15,
            });
            inProgressShapeRef.current = line;
          }
          return;
        }

        pathRef.current = [...pathRef.current, pt];
        onVertexCountChange(pathRef.current.length);

        const shape = inProgressShapeRef.current;
        if (shape instanceof google.maps.Polygon || shape instanceof google.maps.Polyline) {
          shape.setPath(pathRef.current);
        }
        if (tool === 'measure') {
          onMeasuredDist(computePerimeterMeters(pathRef.current, false, geometryLibRef.current));
        }
      }
    });

    const moveListener = map.addListener('mousemove', (ev: google.maps.MapMouseEvent) => {
      const tool = activeToolRef.current;
      if (!tool || !isDrawingRef.current || !ev.latLng) return;
      const pt: LatLngPoint = { lat: ev.latLng.lat(), lng: ev.latLng.lng() };

      if (tool === 'rectangle' && rectStartRef.current) {
        const start = rectStartRef.current;
        if (inProgressShapeRef.current instanceof google.maps.Rectangle) {
          inProgressShapeRef.current.setBounds({
            north: Math.max(start.lat, pt.lat),
            south: Math.min(start.lat, pt.lat),
            east: Math.max(start.lng, pt.lng),
            west: Math.min(start.lng, pt.lng),
          });
        }
      }

      if ((tool === 'polygon' || tool === 'measure') && pathRef.current.length > 0) {
        const shape = inProgressShapeRef.current;
        if (shape instanceof google.maps.Polygon || shape instanceof google.maps.Polyline) {
          shape.setPath([...pathRef.current, pt]);
        }
      }
    });

    const dblClickListener = map.addListener('dblclick', (ev: google.maps.MapMouseEvent) => {
      const tool = activeToolRef.current;
      if ((tool === 'polygon' || tool === 'measure') && isDrawingRef.current) {
        ev.stop();
        finalizeCurrentShape();
      }
    });

    return () => {
      clickListener.remove();
      moveListener.remove();
      dblClickListener.remove();
    };
  }, [
    clearFinished,
    clearInProgress,
    finalizeCurrentShape,
    map,
    onFirstVertexChange,
    onMeasuredDist,
    onVertexCountChange,
    renderEditablePolygon,
  ]);

  // Render saved field polygons with click-to-inspect InfoWindow
  useEffect(() => {
    savedPolygonsRef.current.forEach((p) => p.setMap(null));
    savedPolygonsRef.current = [];
    if (!map) return;

    const created: google.maps.Polygon[] = [];
    farmFields.forEach((field) => {
      if (!field.geometry) return;
      const pts = geoToLatLngs(field.geometry);
      if (pts.length < 3) return;

      const s = getLatestSensor(sensors, field.id);
      const color =
        overlayMode === 'ndvi'
          ? computeFieldNdvi(field, sensors, salinityRecords).color
          : !s
          ? '#0EA5E9'
          : s.moisture < 25
          ? '#DC2626'
          : s.moisture > 85
          ? '#D97706'
          : '#16A34A';

      const poly = new google.maps.Polygon({
        paths: pts,
        strokeColor: color,
        strokeWeight: overlayMode === 'ndvi' ? 2.5 : 2,
        fillColor: color,
        fillOpacity: overlayMode === 'ndvi' ? 0.42 : 0.24,
        map,
        zIndex: 5,
      });

      poly.addListener('click', (ev: google.maps.PolyMouseEvent) => {
        if (activeToolRef.current) return;
        const pos: LatLngPoint = ev.latLng
          ? { lat: ev.latLng.lat(), lng: ev.latLng.lng() }
          : computePolygonCenter(field.geometry!) || pts[0];
        onSelectFieldPopupRef.current({ field, pos });
      });

      created.push(poly);
    });

    savedPolygonsRef.current = created;

    return () => {
      created.forEach((p) => p.setMap(null));
    };
  }, [farmFields, map, sensors, salinityRecords, overlayMode]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      finishedListenersRef.current.forEach((l) => l.remove());
      finishedListenersRef.current = [];
      inProgressShapeRef.current?.setMap(null);
      finishedShapeRef.current?.setMap(null);
      savedPolygonsRef.current.forEach((p) => p.setMap(null));
    };
  }, []);

  return null;
};

export const MapView: React.FC<MapViewProps> = ({
  currentFarm,
  farmFields,
  sensors,
  salinityRecords = [],
  onUseDrawnArea,
  onQuickSaveField,
  onNotify,
}) => {
  const apiRef = useRef<FieldMapActions | null>(null);
  const [farmMarkerRef, farmMarker] = useAdvancedMarkerRef();

  const [layerType, setLayerType] = useState<MapLayerType>('hybrid');
  const [overlayMode, setOverlayMode] = useState<PolygonOverlayMode>('crop');
  const [activeTool, setActiveTool] = useState<DrawTool>(null);
  const [vertexCount, setVertexCount] = useState(0);
  const [firstVertex, setFirstVertex] = useState<LatLngPoint | null>(null);
  const [drawnAreaHa, setDrawnAreaHa] = useState(0);
  const [drawnPerimeterM, setDrawnPerimeterM] = useState(0);
  const [measuredDistM, setMeasuredDistM] = useState(0);
  const [drawnGeometry, setDrawnGeometry] = useState<GeoPolygon | null>(null);

  const [farmInfoOpen, setFarmInfoOpen] = useState(false);
  const [selectedFieldPopup, setSelectedFieldPopup] = useState<{
    field: Field;
    pos: LatLngPoint;
  } | null>(null);

  const [quickName, setQuickName] = useState('');
  const [quickCrop, setQuickCrop] = useState<CropType>('wheat');

  const farmCenter = useMemo<LatLngPoint>(
    () => ({
      lat: Number(currentFarm?.lat) || 41.2995,
      lng: Number(currentFarm?.lon) || 69.2401,
    }),
    [currentFarm?.lat, currentFarm?.lon]
  );

  const handlePolygonMetrics = useCallback(
    (geo: GeoPolygon | null, areaHa: number, perimeterM: number) => {
      setDrawnGeometry(geo);
      setDrawnAreaHa(areaHa);
      setDrawnPerimeterM(perimeterM);
    },
    []
  );

  // Keyboard shortcuts (Escape / Enter) while drawing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        apiRef.current?.clearInProgress();
        setActiveTool(null);
      } else if (e.key === 'Enter' && activeTool && vertexCount > 0) {
        apiRef.current?.finalizeCurrentShape();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTool, vertexCount]);

  function startTool(tool: DrawTool) {
    setSelectedFieldPopup(null);
    if (activeTool === tool) {
      apiRef.current?.clearInProgress();
      setActiveTool(null);
      return;
    }
    apiRef.current?.clearInProgress();
    setActiveTool(tool);
  }

  function handleLocateMe() {
    if (!navigator.geolocation) {
      onNotify('Brauzeringiz GPS joylashuvni qo‘llab-quvvatlamaydi.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const target = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        apiRef.current?.panTo(target, 17);
        onNotify('Joriy joylashuvingizga o‘tildi.');
      },
      () => onNotify('Joylashuvga ruxsat berilmadi yoki GPS signali topilmadi.')
    );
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
    apiRef.current?.clearFinished();
    onNotify(`“${clean}” (${formatHa(drawnAreaHa)} ga) xaritaga saqlandi.`);
  }

  const sotix = drawnAreaHa * 100;
  const activeFieldSensor = selectedFieldPopup
    ? getLatestSensor(sensors, selectedFieldPopup.field.id)
    : undefined;
  const activeFieldNdvi = selectedFieldPopup
    ? computeFieldNdvi(selectedFieldPopup.field, sensors, salinityRecords)
    : undefined;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#11261E]">Google Maps — yer va sun’iy yo‘ldosh xaritasi</h1>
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
                if (bbox && bbox.length === 4) {
                  apiRef.current?.fitBoundsBox(bbox);
                } else {
                  apiRef.current?.panTo(loc, 15);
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
                onClick={() => apiRef.current?.panTo(farmCenter, 15)}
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
              <button
                type="button"
                onClick={() => {
                  const next = overlayMode === 'ndvi' ? 'crop' : 'ndvi';
                  setOverlayMode(next);
                  onNotify(
                    next === 'ndvi'
                      ? 'NDVI (Salomatlik) qatlami yoqildi — dalalar holatiga qarab bo‘yaldi.'
                      : 'Oddiy namlik ko‘rinishiga qaytildi.'
                  );
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  overlayMode === 'ndvi'
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'bg-white text-[#11261E] border border-[#DCE5DF] hover:bg-[#EEF7F2]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                {overlayMode === 'ndvi' ? 'NDVI: Yoqilgan' : 'NDVI (Salomatlik)'}
              </button>
              {activeTool && vertexCount > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => apiRef.current?.undoVertex()}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-[#DCE5DF] text-xs font-semibold text-[#3C5349] flex items-center gap-1"
                  >
                    <Undo2 className="w-3.5 h-3.5" /> Orqaga
                  </button>
                  <button
                    type="button"
                    onClick={() => apiRef.current?.finalizeCurrentShape()}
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
                    apiRef.current?.clearInProgress();
                    apiRef.current?.clearFinished();
                    setActiveTool(null);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-red-50 text-red-700 text-xs font-semibold flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Tozalash
                </button>
              )}
            </div>
          </div>

          {/* Google Maps Canvas Container (Explicit Height — CF2) */}
          <div className="relative w-full h-[460px] sm:h-[540px] rounded-xl overflow-hidden border border-[#DCE5DF] z-0">
            <GoogleMap
              id="tomchiaql-field-map"
              mapId="DEMO_MAP_ID"
              defaultCenter={farmCenter}
              defaultZoom={15}
              mapTypeId={layerType}
              gestureHandling="greedy"
              streetViewControl={false}
              mapTypeControl={false}
              fullscreenControl
              internalUsageAttributionIds={ATTRIBUTION_IDS}
              style={{ width: '100%', height: '100%' }}
            >
              <FieldMapController
                currentFarm={currentFarm}
                farmCenter={farmCenter}
                farmFields={farmFields}
                sensors={sensors}
                salinityRecords={salinityRecords}
                overlayMode={overlayMode}
                layerType={layerType}
                activeTool={activeTool}
                onSetActiveTool={setActiveTool}
                onSelectFieldPopup={setSelectedFieldPopup}
                onVertexCountChange={setVertexCount}
                onFirstVertexChange={setFirstVertex}
                onPolygonMetrics={handlePolygonMetrics}
                onMeasuredDist={setMeasuredDistM}
                onNotify={onNotify}
                apiRef={apiRef}
              />

              {/* Active Farm AdvancedMarker */}
              {currentFarm && (
                <>
                  <AdvancedMarker
                    ref={farmMarkerRef}
                    position={farmCenter}
                    title={currentFarm.name}
                    onClick={() => {
                      setSelectedFieldPopup(null);
                      setFarmInfoOpen(true);
                    }}
                  >
                    <div className="w-7 h-7 rounded-full bg-[#136F4E] border-[3px] border-white shadow-md flex items-center justify-center cursor-pointer">
                      <div className="w-2 h-2 rounded-full bg-white" />
                    </div>
                  </AdvancedMarker>
                  {farmInfoOpen && farmMarker && (
                    <InfoWindow
                      anchor={farmMarker}
                      maxWidth={240}
                      onCloseClick={() => setFarmInfoOpen(false)}
                    >
                      <div className="text-xs leading-relaxed text-[#11261E] pr-1">
                        <strong className="text-[13px] block">{currentFarm.name}</strong>
                        <span className="text-[#5E7268] block">{currentFarm.location}</span>
                        <span className="font-mono text-[11px] text-[#136F4E] tabular-nums">
                          {farmCenter.lat.toFixed(5)}, {farmCenter.lng.toFixed(5)}
                        </span>
                      </div>
                    </InfoWindow>
                  )}
                </>
              )}

              {/* Clickable first vertex dot to close polygon */}
              {activeTool === 'polygon' && firstVertex && (
                <AdvancedMarker
                  position={firstVertex}
                  title="Yopish uchun bosing"
                  onClick={() => {
                    if (vertexCount >= 3) {
                      apiRef.current?.finalizeCurrentShape();
                    }
                  }}
                >
                  <div className="w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white shadow cursor-pointer" />
                </AdvancedMarker>
              )}

              {/* Saved Field InfoWindow */}
              {selectedFieldPopup && (
                <InfoWindow
                  position={selectedFieldPopup.pos}
                  maxWidth={240}
                  onCloseClick={() => setSelectedFieldPopup(null)}
                >
                  <div className="text-xs leading-relaxed text-[#11261E] space-y-0.5 pr-1">
                    <strong className="text-[13px] block">{selectedFieldPopup.field.name}</strong>
                    <div>
                      Ekin: <strong>{CROP_NAMES[selectedFieldPopup.field.crop]}</strong>
                    </div>
                    <div>
                      Maydon:{' '}
                      <strong className="tabular-nums">
                        {formatHa(selectedFieldPopup.field.area)} ga
                      </strong>
                    </div>
                    {activeFieldSensor ? (
                      <div>
                        Tuproq namligi:{' '}
                        <strong className="tabular-nums">{activeFieldSensor.moisture}%</strong> ·{' '}
                        {activeFieldSensor.soilTemp}°C
                      </div>
                    ) : (
                      <div className="text-[#6B8075]">Namlik kuzatuvi kiritilmagan</div>
                    )}
                    {activeFieldNdvi && (
                      <div className="pt-1 mt-1 border-t border-[#E2EAE5]">
                        NDVI indeksi:{' '}
                        <strong
                          className="font-mono-num"
                          style={{ color: activeFieldNdvi.color }}
                        >
                          {activeFieldNdvi.score.toFixed(2)}
                        </strong>{' '}
                        <span className="text-[11px] text-[#5E7268]">({activeFieldNdvi.label})</span>
                      </div>
                    )}
                  </div>
                </InfoWindow>
              )}
            </GoogleMap>

            {/* Floating NDVI Health Legend */}
            {overlayMode === 'ndvi' && (
              <div className="keep-light absolute bottom-3 left-3 bg-white/95 backdrop-blur-xs border border-[#DCE5DF] rounded-xl px-3 py-2 shadow-md text-[11px] text-[#11261E] space-y-1 z-10">
                <div className="font-bold">NDVI dala salomatligi (baholash)</div>
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A]" /> Sog‘lom (0.70+)
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" /> O‘rtacha (0.48–0.69)
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" /> Stress (&lt;0.48)
                  </span>
                </div>
              </div>
            )}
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
                          onClick={() => apiRef.current?.zoomToField(f)}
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
