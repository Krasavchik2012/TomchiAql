/// <reference types="google.maps" />
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  APILoadingStatus,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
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

type DrawTool = 'polygon' | 'rectangle' | 'measure' | null;
type MapLayerType = 'hybrid' | 'satellite' | 'roadmap' | 'terrain';

const LAYER_LABELS: { id: MapLayerType; label: string }[] = [
  { id: 'hybrid', label: 'Gibrid (Sun’iy yo‘ldosh + yo‘llar)' },
  { id: 'satellite', label: 'Sof sun’iy yo‘ldosh' },
  { id: 'roadmap', label: 'Oddiy xarita' },
  { id: 'terrain', label: 'Relyef' },
];

function computePolygonCenter(geometry: GeoPolygon): google.maps.LatLngLiteral | null {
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

function geoToGooglePath(geometry: GeoPolygon): google.maps.LatLngLiteral[] {
  const ring =
    geometry.type === 'Polygon'
      ? (geometry.coordinates as number[][][])[0]
      : (geometry.coordinates as number[][][][])[0]?.[0];
  if (!ring) return [];
  return ring.map(([lng, lat]) => ({ lat, lng }));
}

function pathToGeoPolygon(path: google.maps.LatLngLiteral[]): GeoPolygon {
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

const PlaceSearchBox: React.FC<{
  onSelectLocation: (loc: google.maps.LatLngLiteral, viewport?: google.maps.LatLngBoundsLiteral | null) => void;
  onNotify: (msg: string) => void;
}> = ({ onSelectLocation, onNotify }) => {
  const placesLib = useMapsLibrary('places');
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);

  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastFetchedKeyRef = useRef<string>('');
  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;

  useEffect(() => {
    const trimmed = query.trim();
    if (!placesLib || trimmed.length < 2) {
      setSuggestions([]);
      return;
    }
    if (lastFetchedKeyRef.current === trimmed) return;

    const timer = setTimeout(async () => {
      lastFetchedKeyRef.current = trimmed;
      setSearching(true);
      try {
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
        }
        const res = await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: trimmed,
          sessionToken: sessionTokenRef.current,
          includedRegionCodes: ['uz'],
        });
        setSuggestions(res.suggestions || []);
        setOpen(true);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('OVER_QUERY_LIMIT') ||
          msg.includes('429') ||
          msg.toLowerCase().includes('quota')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        console.warn('Autocomplete suggestion error:', err);
        setSuggestions([]);
      } finally {
        setSearching(false);
      }
    }, 320);

    return () => clearTimeout(timer);
  }, [placesLib, query]);

  async function handleChoose(suggestion: google.maps.places.AutocompleteSuggestion) {
    if (!suggestion.placePrediction) return;
    try {
      const place = suggestion.placePrediction.toPlace();
      await place.fetchFields({ fields: ['location', 'viewport', 'displayName'] });
      if (place.location) {
        const loc = { lat: place.location.lat(), lng: place.location.lng() };
        const vp = place.viewport ? place.viewport.toJSON() : null;
        onSelectLocation(loc, vp);
        setQuery(suggestion.placePrediction.text.text);
        setOpen(false);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('OVER_QUERY_LIMIT') ||
        msg.includes('429') ||
        msg.toLowerCase().includes('quota')
      ) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      onNotifyRef.current('Tanlangan manzil koordinatasini olib bo‘lmadi.');
    } finally {
      sessionTokenRef.current = null;
      setSuggestions([]);
    }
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
          lastFetchedKeyRef.current = '';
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
          {suggestions.map((s, idx) => (
            <li key={idx}>
              <button
                type="button"
                onClick={() => handleChoose(s)}
                className="w-full text-left px-3.5 py-2.5 text-xs hover:bg-[#F3FAF6] text-[#11261E]"
              >
                {s.placePrediction?.text.text}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const InnerGoogleMapWorkspace: React.FC<MapViewProps> = ({
  currentFarm,
  farmFields,
  sensors,
  onUseDrawnArea,
  onQuickSaveField,
  onNotify,
}) => {
  const map = useMap();
  const geometryLib = useMapsLibrary('geometry');
  const markerLib = useMapsLibrary('marker');
  const apiStatus = useApiLoadingStatus();

  const [layerType, setLayerType] = useState<MapLayerType>('hybrid');
  const [activeTool, setActiveTool] = useState<DrawTool>(null);
  const [vertexCount, setVertexCount] = useState(0);
  const [drawnAreaHa, setDrawnAreaHa] = useState(0);
  const [drawnPerimeterM, setDrawnPerimeterM] = useState(0);
  const [measuredDistM, setMeasuredDistM] = useState(0);
  const [drawnGeometry, setDrawnGeometry] = useState<GeoPolygon | null>(null);

  // Quick save drawn field inline
  const [quickName, setQuickName] = useState('');
  const [quickCrop, setQuickCrop] = useState<CropType>('wheat');

  // InfoWindow states
  const [farmMarkerRef, farmMarker] = useAdvancedMarkerRef();
  const [farmInfoOpen, setFarmInfoOpen] = useState(false);
  const [selectedFieldPopup, setSelectedFieldPopup] = useState<{
    field: Field;
    position: google.maps.LatLngLiteral;
  } | null>(null);

  // Imperative overlay refs (never stored in useState)
  const savedPolygonsRef = useRef<google.maps.Polygon[]>([]);
  const finishedOverlayRef = useRef<google.maps.Polygon | google.maps.Polyline | null>(null);
  const inProgressOverlayRef = useRef<
    google.maps.Polygon | google.maps.Rectangle | google.maps.Polyline | null
  >(null);
  const firstVertexMarkerRef = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  const pathRef = useRef<google.maps.LatLngLiteral[]>([]);
  const rectStartRef = useRef<google.maps.LatLngLiteral | null>(null);
  const isDrawingRef = useRef(false);
  const activeToolRef = useRef<DrawTool>(null);
  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;

  useEffect(() => {
    activeToolRef.current = activeTool;
  }, [activeTool]);

  const farmCenter = useMemo<google.maps.LatLngLiteral>(
    () => ({
      lat: Number(currentFarm?.lat) || 41.2995,
      lng: Number(currentFarm?.lon) || 69.2401,
    }),
    [currentFarm?.lat, currentFarm?.lon]
  );

  // Pan map when selected farm changes
  useEffect(() => {
    if (!map) return;
    map.panTo(farmCenter);
    map.setZoom(15);
  }, [map, farmCenter.lat, farmCenter.lng]);

  // Compute area & perimeter cleanly
  const updatePolygonMetrics = useCallback(
    (path: google.maps.LatLngLiteral[]) => {
      const geo = pathToGeoPolygon(path);
      setDrawnGeometry(geo);
      if (geometryLib?.spherical) {
        const gPath = path.map((p) => new google.maps.LatLng(p.lat, p.lng));
        const areaSqM = geometryLib.spherical.computeArea(gPath);
        const closed = gPath.length >= 2 ? [...gPath, gPath[0]] : gPath;
        const perimM = geometryLib.spherical.computeLength(closed);
        setDrawnAreaHa(areaSqM / 10000);
        setDrawnPerimeterM(perimM);
      } else {
        setDrawnAreaHa(areaHaFromGeometry(geo));
        setDrawnPerimeterM(0);
      }
    },
    [geometryLib]
  );

  const clearInProgress = useCallback(() => {
    if (inProgressOverlayRef.current) {
      inProgressOverlayRef.current.setMap(null);
      inProgressOverlayRef.current = null;
    }
    if (firstVertexMarkerRef.current) {
      firstVertexMarkerRef.current.map = null;
      firstVertexMarkerRef.current = null;
    }
    pathRef.current = [];
    rectStartRef.current = null;
    isDrawingRef.current = false;
    setVertexCount(0);
    if (map) map.setOptions({ draggableCursor: null });
  }, [map]);

  const clearFinished = useCallback(() => {
    if (finishedOverlayRef.current) {
      finishedOverlayRef.current.setMap(null);
      finishedOverlayRef.current = null;
    }
    setDrawnGeometry(null);
    setDrawnAreaHa(0);
    setDrawnPerimeterM(0);
    setMeasuredDistM(0);
  }, []);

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
      clearFinished();

      const poly = new google.maps.Polygon({
        map,
        paths: finalPath,
        strokeColor: '#10B981',
        strokeWeight: 2.5,
        fillColor: '#10B981',
        fillOpacity: 0.28,
        editable: true,
        draggable: false,
      });

      const syncEditedPath = () => {
        const updated = poly
          .getPath()
          .getArray()
          .map((pt) => ({ lat: pt.lat(), lng: pt.lng() }));
        updatePolygonMetrics(updated);
      };
      poly.getPath().addListener('set_at', syncEditedPath);
      poly.getPath().addListener('insert_at', syncEditedPath);

      finishedOverlayRef.current = poly;
      updatePolygonMetrics(finalPath);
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

      const line = new google.maps.Polyline({
        map,
        path: finalPath,
        strokeColor: '#F59E0B',
        strokeWeight: 3,
      });
      finishedOverlayRef.current = line;
      if (geometryLib?.spherical) {
        const dist = geometryLib.spherical.computeLength(
          finalPath.map((p) => new google.maps.LatLng(p.lat, p.lng))
        );
        setMeasuredDistM(dist);
      }
      setActiveTool(null);
    }
  }, [map, clearInProgress, clearFinished, geometryLib, updatePolygonMetrics]);

  // Drawing listeners on Google Map
  useEffect(() => {
    if (!map) return;

    const placeFirstVertexDot = (pos: google.maps.LatLngLiteral) => {
      const AdvMarker =
        markerLib?.AdvancedMarkerElement ?? google.maps.marker?.AdvancedMarkerElement;
      if (!AdvMarker) return;

      const dot = document.createElement('div');
      dot.style.width = '14px';
      dot.style.height = '14px';
      dot.style.borderRadius = '9999px';
      dot.style.background = '#10B981';
      dot.style.border = '2px solid #FFFFFF';
      dot.style.boxShadow = '0 1px 4px rgba(0,0,0,0.4)';
      dot.style.cursor = 'pointer';
      dot.title = 'Yopish uchun bosing';

      const marker = new AdvMarker({
        map,
        position: pos,
        content: dot,
        gmpClickable: true,
        zIndex: 1000,
      });

      marker.addListener('click', () => {
        if (activeToolRef.current === 'polygon' && pathRef.current.length >= 3) {
          finalizeCurrentShape();
        }
      });

      firstVertexMarkerRef.current = marker;
    };

    const handleClick = (ev: google.maps.MapMouseEvent) => {
      const tool = activeToolRef.current;
      if (!tool || !ev.latLng) return;

      const pt = { lat: ev.latLng.lat(), lng: ev.latLng.lng() };

      if (tool === 'rectangle') {
        if (!isDrawingRef.current) {
          clearFinished();
          rectStartRef.current = pt;
          isDrawingRef.current = true;
          map.setOptions({ draggableCursor: 'crosshair' });

          const rect = new google.maps.Rectangle({
            map,
            bounds: new google.maps.LatLngBounds(pt, pt),
            strokeColor: '#10B981',
            strokeWeight: 2.5,
            fillColor: '#10B981',
            fillOpacity: 0.25,
          });
          inProgressOverlayRef.current = rect;
          return;
        }

        const start = rectStartRef.current;
        if (!start) return;
        const north = Math.max(start.lat, pt.lat);
        const south = Math.min(start.lat, pt.lat);
        const east = Math.max(start.lng, pt.lng);
        const west = Math.min(start.lng, pt.lng);
        const rectPath: google.maps.LatLngLiteral[] = [
          { lat: north, lng: west },
          { lat: north, lng: east },
          { lat: south, lng: east },
          { lat: south, lng: west },
        ];

        clearInProgress();
        clearFinished();

        const poly = new google.maps.Polygon({
          map,
          paths: rectPath,
          strokeColor: '#10B981',
          strokeWeight: 2.5,
          fillColor: '#10B981',
          fillOpacity: 0.28,
          editable: true,
        });
        const syncEdited = () => {
          const updated = poly
            .getPath()
            .getArray()
            .map((p) => ({ lat: p.lat(), lng: p.lng() }));
          updatePolygonMetrics(updated);
        };
        poly.getPath().addListener('set_at', syncEdited);
        poly.getPath().addListener('insert_at', syncEdited);
        finishedOverlayRef.current = poly;
        updatePolygonMetrics(rectPath);
        setActiveTool(null);
        return;
      }

      if (tool === 'polygon' || tool === 'measure') {
        if (!isDrawingRef.current) {
          clearFinished();
          isDrawingRef.current = true;
          pathRef.current = [pt];
          setVertexCount(1);
          map.setOptions({ draggableCursor: 'crosshair' });

          if (tool === 'polygon') {
            const poly = new google.maps.Polygon({
              map,
              paths: [pt],
              strokeColor: '#10B981',
              strokeWeight: 2.5,
              fillColor: '#10B981',
              fillOpacity: 0.22,
              clickable: false,
            });
            inProgressOverlayRef.current = poly;
            placeFirstVertexDot(pt);
          } else {
            const line = new google.maps.Polyline({
              map,
              path: [pt],
              strokeColor: '#F59E0B',
              strokeWeight: 3,
              clickable: false,
            });
            inProgressOverlayRef.current = line;
          }
          return;
        }

        pathRef.current = [...pathRef.current, pt];
        setVertexCount(pathRef.current.length);

        const overlay = inProgressOverlayRef.current;
        if (overlay && 'setPath' in overlay) {
          overlay.setPath(pathRef.current);
        }

        if (tool === 'measure' && geometryLib?.spherical) {
          const dist = geometryLib.spherical.computeLength(
            pathRef.current.map((p) => new google.maps.LatLng(p.lat, p.lng))
          );
          setMeasuredDistM(dist);
        }
      }
    };

    const handleMouseMove = (ev: google.maps.MapMouseEvent) => {
      const tool = activeToolRef.current;
      if (!tool || !isDrawingRef.current || !ev.latLng) return;
      const pt = { lat: ev.latLng.lat(), lng: ev.latLng.lng() };

      if (tool === 'rectangle' && rectStartRef.current) {
        const start = rectStartRef.current;
        const bounds = new google.maps.LatLngBounds(
          { lat: Math.min(start.lat, pt.lat), lng: Math.min(start.lng, pt.lng) },
          { lat: Math.max(start.lat, pt.lat), lng: Math.max(start.lng, pt.lng) }
        );
        (inProgressOverlayRef.current as google.maps.Rectangle | null)?.setBounds(bounds);
      }

      if ((tool === 'polygon' || tool === 'measure') && pathRef.current.length > 0) {
        const overlay = inProgressOverlayRef.current;
        if (overlay && 'setPath' in overlay) {
          overlay.setPath([...pathRef.current, pt]);
        }
      }
    };

    const handleDblClick = (ev: google.maps.MapMouseEvent) => {
      const tool = activeToolRef.current;
      if ((tool === 'polygon' || tool === 'measure') && isDrawingRef.current) {
        ev.domEvent?.preventDefault?.();
        ev.domEvent?.stopPropagation?.();
        finalizeCurrentShape();
      }
    };

    const clickL = map.addListener('click', handleClick);
    const moveL = map.addListener('mousemove', handleMouseMove);
    const dblL = map.addListener('dblclick', handleDblClick);

    return () => {
      google.maps.event.removeListener(clickL);
      google.maps.event.removeListener(moveL);
      google.maps.event.removeListener(dblL);
    };
  }, [map, markerLib, geometryLib, clearFinished, clearInProgress, finalizeCurrentShape, updatePolygonMetrics]);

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
    savedPolygonsRef.current.forEach((p) => p.setMap(null));
    savedPolygonsRef.current = [];
    if (!map) return;

    farmFields.forEach((field) => {
      if (!field.geometry) return;
      const paths = geoToGooglePath(field.geometry);
      if (paths.length < 3) return;

      const s = getLatestSensor(sensors, field.id);
      const color = !s ? '#0EA5E9' : s.moisture < 25 ? '#DC2626' : s.moisture > 85 ? '#D97706' : '#16A34A';

      const poly = new google.maps.Polygon({
        map,
        paths,
        strokeColor: color,
        strokeWeight: 2,
        fillColor: color,
        fillOpacity: 0.22,
        clickable: true,
      });

      poly.addListener('click', (ev: google.maps.MapMouseEvent) => {
        if (activeToolRef.current) return;
        const pos = ev.latLng
          ? { lat: ev.latLng.lat(), lng: ev.latLng.lng() }
          : computePolygonCenter(field.geometry!) || farmCenter;
        setSelectedFieldPopup({ field, position: pos });
      });

      savedPolygonsRef.current.push(poly);
    });

    return () => {
      savedPolygonsRef.current.forEach((p) => p.setMap(null));
      savedPolygonsRef.current = [];
    };
  }, [map, farmFields, sensors, farmCenter]);

  function startTool(tool: DrawTool) {
    if (activeTool === tool) {
      clearInProgress();
      setActiveTool(null);
      return;
    }
    clearInProgress();
    setActiveTool(tool);
    if (map) map.setOptions({ draggableCursor: 'crosshair' });
  }

  function handleUndoVertex() {
    if (pathRef.current.length <= 1) {
      clearInProgress();
      setActiveTool(null);
      return;
    }
    pathRef.current = pathRef.current.slice(0, -1);
    setVertexCount(pathRef.current.length);
    const overlay = inProgressOverlayRef.current;
    if (overlay && 'setPath' in overlay) {
      overlay.setPath(pathRef.current);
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
        if (map) {
          map.panTo(target);
          map.setZoom(17);
        }
        onNotify('Joriy joylashuvingizga o‘tildi.');
      },
      () => onNotify('Joylashuvga ruxsat berilmadi yoki GPS signali topilmadi.')
    );
  }

  function zoomToField(field: Field) {
    if (!map || !field.geometry) return;
    const pts = geoToGooglePath(field.geometry);
    if (pts.length === 0) return;
    const bounds = new google.maps.LatLngBounds();
    pts.forEach((p) => bounds.extend(p));
    map.fitBounds(bounds, 40);
    const center = computePolygonCenter(field.geometry);
    if (center) setSelectedFieldPopup({ field, position: center });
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
    <div className="grid lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-8 bg-white border border-[#E2EAE5] rounded-2xl p-4 sm:p-5 space-y-3.5">
        {/* Top Map Toolbar: Place Search, GPS, Layer switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <PlaceSearchBox
            onSelectLocation={(loc, viewport) => {
              if (!map) return;
              if (viewport) map.fitBounds(viewport);
              else {
                map.panTo(loc);
                map.setZoom(15);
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
                if (!map) return;
                map.panTo(farmCenter);
                map.setZoom(15);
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

        {/* Map Canvas Container (CF2: explicit CSS height) */}
        <div className="relative w-full h-[460px] sm:h-[540px] rounded-xl overflow-hidden border border-[#DCE5DF]">
          {apiStatus === APILoadingStatus.FAILED || apiStatus === APILoadingStatus.AUTH_FAILURE ? (
            <div className="w-full h-full flex items-center justify-center p-6 text-center bg-[#F4F8F5] text-sm text-[#5E7268]">
              Google Maps yuklanmadi. Internet aloqasi va API kalit sozlamalarini tekshiring.
            </div>
          ) : (
            <GoogleMap
              defaultCenter={farmCenter}
              defaultZoom={15}
              mapId="DEMO_MAP_ID"
              mapTypeId={layerType}
              gestureHandling="greedy"
              disableDoubleClickZoom={activeTool === 'polygon' || activeTool === 'measure'}
              streetViewControl={true}
              fullscreenControl={true}
              mapTypeControl={false}
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              style={{ width: '100%', height: '100%' }}
            >
              {currentFarm && (
                <AdvancedMarker
                  ref={farmMarkerRef}
                  position={farmCenter}
                  title={currentFarm.name}
                  onClick={() => setFarmInfoOpen(true)}
                >
                  <Pin background="#136F4E" borderColor="#0A3F2C" glyphColor="#FFFFFF" />
                </AdvancedMarker>
              )}

              {farmInfoOpen && farmMarker && currentFarm && (
                <InfoWindow anchor={farmMarker} onCloseClick={() => setFarmInfoOpen(false)}>
                  <div className="text-xs text-[#11261E] p-0.5">
                    <div className="font-bold">{currentFarm.name}</div>
                    <div className="text-[#5E7268] mt-0.5">{currentFarm.location}</div>
                    <div className="font-mono-num text-[11px] mt-1">
                      {farmCenter.lat.toFixed(5)}, {farmCenter.lng.toFixed(5)}
                    </div>
                  </div>
                </InfoWindow>
              )}

              {selectedFieldPopup && (
                <InfoWindow
                  position={selectedFieldPopup.position}
                  onCloseClick={() => setSelectedFieldPopup(null)}
                >
                  <div className="text-xs text-[#11261E] p-0.5 space-y-1">
                    <div className="font-bold text-sm">{selectedFieldPopup.field.name}</div>
                    <div>
                      Ekin: <strong>{CROP_NAMES[selectedFieldPopup.field.crop]}</strong>
                    </div>
                    <div>
                      Maydon: <strong className="font-mono-num">{formatHa(selectedFieldPopup.field.area)} ga</strong>
                    </div>
                    {(() => {
                      const s = getLatestSensor(sensors, selectedFieldPopup.field.id);
                      return s ? (
                        <div>
                          Tuproq namligi: <strong className="font-mono-num">{s.moisture}%</strong> ·{' '}
                          <span className="font-mono-num">{s.soilTemp}°C</span>
                        </div>
                      ) : (
                        <div className="text-[#6B8075]">Namlik kuzatuvi kiritilmagan</div>
                      );
                    })()}
                  </div>
                </InfoWindow>
              )}
            </GoogleMap>
          )}
        </div>

        {/* Live measurement readout bar */}
        <div className="p-3.5 rounded-xl bg-[#EEF7F2] border border-[#CFE6D9] text-xs sm:text-sm text-[#165B40] flex flex-wrap items-center justify-between gap-2">
          {activeTool === 'polygon' ? (
            <span>
              Xaritada dala burchaklarini ketma-ket bosing ({vertexCount} ta nuqta). Tugatish uchun
              boshlang‘ich yashil nuqtani bosing, ikki marta bosing yoki “Tugatish” tugmasini bosing.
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
              <strong className="font-mono-num">{Math.round(sotix).toLocaleString('uz-UZ')} sotix</strong>)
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
              Yuqoridan qidiruv orqali dalangizni toping va “Dala chizish” tugmasi bilan chegarani
              belgilang.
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
                  Maydon: <strong className="font-mono-num text-[#136F4E]">{formatHa(drawnAreaHa)} ga</strong>{' '}
                  ({Math.round(sotix).toLocaleString('uz-UZ')} sotix)
                </div>
                {drawnPerimeterM > 0 && (
                  <div className="text-[#5E7268]">
                    Perimetr: <span className="font-mono-num">{Math.round(drawnPerimeterM)} m</span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1">Dala nomi</label>
                <input
                  required
                  value={quickName}
                  onChange={(e) => setQuickName(e.target.value)}
                  placeholder="Masalan, 3-dala (Shimoliy)"
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0D9] text-sm focus:outline-none focus:border-[#136F4E]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3C5349] mb-1">Ekin turi</label>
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
  );
};

export const MapView: React.FC<MapViewProps> = (props) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#11261E]">Sun’iy yo‘ldosh va yer xaritasi</h1>
        <p className="text-sm text-[#5E7268]">
          Hududni qidiring, yuqori aniqlikdagi Google Maps sun’iy yo‘ldosh tasvirida dala
          chegarasini chizing va gektar/sotixni hisoblang
        </p>
      </div>

      {!apiKey ? (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 text-sm text-amber-900">
          Google Maps API kaliti (`VITE_GOOGLE_MAPS_API_KEY`) topilmadi. Sozlamalarda Google Maps
          xizmati yoqilganini tekshiring.
        </div>
      ) : (
        <APIProvider
          apiKey={apiKey}
          libraries={['places', 'geometry', 'marker']}
          language="uz"
          region="UZ"
        >
          <InnerGoogleMapWorkspace {...props} />
        </APIProvider>
      )}
    </div>
  );
};
