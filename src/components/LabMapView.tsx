import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin, Navigation } from 'lucide-react';
import { Laboratory } from '../types/soilcare.ts';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

interface LabMarkerProps {
  lab: Laboratory;
  isSelected: boolean;
  onSelect: (lab: Laboratory) => void;
  onViewLab: (labId: number) => void;
  onRequestRoute?: (lab: Laboratory) => void;
}

const LabMarkerWithWindow: React.FC<LabMarkerProps> = ({
  lab,
  isSelected,
  onSelect,
  onViewLab,
  onRequestRoute,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (isSelected) setOpen(true);
  }, [isSelected]);

  const handleClick = useCallback(() => {
    onSelect(lab);
    setOpen(true);
  }, [lab, onSelect]);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: lab.latitude, lng: lab.longitude }}
        title={lab.name}
        onClick={handleClick}
      >
        <Pin
          background={lab.verified ? '#246B45' : '#E8B94F'}
          borderColor={lab.verified ? '#16452b' : '#9f7b21'}
          glyphColor="#FFFFFF"
          scale={isSelected ? 1.25 : 1.05}
        />
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={270}
          onCloseClick={() => setOpen(false)}
        >
          <div className="p-1 text-[#244333] space-y-2">
            <div className="text-xs text-[#246B45] font-semibold">
              {lab.verified ? 'Verified Lab' : 'Pending Verification'}
              {lab.isDemo ? ' · Demo Listing' : ''}
            </div>
            <h4 className="font-display font-bold text-sm leading-snug">{lab.name}</h4>
            <p className="text-xs text-[#244333]/75 leading-relaxed">
              {lab.address}, {lab.city} - {lab.pinCode}
            </p>
            <p className="text-xs font-mono-num text-[#244333]/80">{lab.phone}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => onViewLab(lab.id)}
                className="px-2.5 py-1.5 text-xs font-semibold bg-[#246B45] text-white rounded-md hover:bg-[#1b5235] cursor-pointer"
              >
                View Lab
              </button>
              {onRequestRoute && (
                <button
                  type="button"
                  onClick={() => onRequestRoute(lab)}
                  className="px-2.5 py-1.5 text-xs font-semibold bg-[#FAF8EF] border border-[#244333]/20 text-[#244333] rounded-md hover:bg-[#E8B94F]/25 cursor-pointer"
                >
                  Show Route
                </button>
              )}
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${lab.latitude},${lab.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#246B45] hover:underline"
              >
                Directions
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface LatLngPoint {
  lat: number;
  lng: number;
}

interface MapPolyline {
  setMap: (map: unknown) => void;
}

interface ComputedRoute {
  path?: LatLngPoint[];
  distanceMeters?: number;
  durationMillis?: number;
  viewport?: unknown;
  createPolylines: (opts: { polylineOptions: Record<string, unknown> }) => MapPolyline[];
}

interface RouteOverlayProps {
  origin: LatLngPoint | null;
  destination: Laboratory | null;
  onRouteSummary: (summary: { distanceKm: string; durationMin: string } | null, error?: string) => void;
}

const RouteOverlay: React.FC<RouteOverlayProps> = ({ origin, destination, onRouteSummary }) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes') as unknown as {
    Route: {
      computeRoutes: (req: Record<string, unknown>) => Promise<{ routes?: ComputedRoute[] }>;
    };
  } | null;
  const polylinesRef = useRef<MapPolyline[]>([]);
  const lastKeyRef = useRef<string | null>(null);
  const summaryCbRef = useRef(onRouteSummary);
  summaryCbRef.current = onRouteSummary;

  const originLat = origin?.lat ?? null;
  const originLng = origin?.lng ?? null;
  const destId = destination?.id ?? null;
  const destLat = destination?.latitude ?? null;
  const destLng = destination?.longitude ?? null;

  useEffect(() => {
    if (!map || !routesLib || originLat === null || originLng === null || destLat === null || destLng === null) {
      return;
    }

    const requestKey = `${originLat.toFixed(4)},${originLng.toFixed(4)}->${destId}`;
    if (lastKeyRef.current === requestKey) return;

    let cancelled = false;

    const clearPolylines = () => {
      for (const p of polylinesRef.current) {
        p.setMap(null);
      }
      polylinesRef.current = [];
    };

    routesLib.Route.computeRoutes({
      origin: { lat: originLat, lng: originLng },
      destination: { lat: destLat, lng: destLng },
      travelMode: 'DRIVING',
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
    })
      .then((res) => {
        if (cancelled) return;
        lastKeyRef.current = requestKey;
        clearPolylines();
        const route = res.routes?.[0];
        if (!route) {
          summaryCbRef.current(null, 'No driving route found between these coordinates.');
          return;
        }

        const lines = route.createPolylines({
          polylineOptions: {
            strokeColor: '#246B45',
            strokeOpacity: 0.9,
            strokeWeight: 5,
          },
        });
        lines.forEach((line: MapPolyline) => line.setMap(map));
        polylinesRef.current = lines;

        if (route.viewport) {
          (map as unknown as { fitBounds: (b: unknown) => void }).fitBounds(route.viewport);
        }

        const distKm = route.distanceMeters ? (route.distanceMeters / 1000).toFixed(1) : '—';
        const durMin = route.durationMillis ? Math.round(route.durationMillis / 60000).toString() : '—';
        summaryCbRef.current({ distanceKm: distKm, durationMin: durMin });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        lastKeyRef.current = requestKey;
        const msg = err instanceof Error ? err.message : 'Unable to compute route right now.';
        if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        summaryCbRef.current(null, msg);
      });

    return () => {
      cancelled = true;
      clearPolylines();
    };
  }, [map, routesLib, originLat, originLng, destId, destLat, destLng]);

  return null;
};

interface LabMapViewProps {
  labs: Laboratory[];
  selectedLabId?: number | null;
  onSelectLab?: (lab: Laboratory) => void;
  onViewLab: (labId: number) => void;
  heightClass?: string;
}

export const LabMapView: React.FC<LabMapViewProps> = ({
  labs,
  selectedLabId,
  onSelectLab,
  onViewLab,
  heightClass = 'h-[420px]',
}) => {
  const [activeLab, setActiveLab] = useState<Laboratory | null>(
    () => labs.find((l) => l.id === selectedLabId) || labs[0] || null
  );
  const [routeTarget, setRouteTarget] = useState<Laboratory | null>(null);
  const [userOrigin, setUserOrigin] = useState<LatLngPoint | null>(null);
  const [routeInfo, setRouteInfo] = useState<{ distanceKm: string; durationMin: string } | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);

  useEffect(() => {
    if (selectedLabId) {
      const found = labs.find((l) => l.id === selectedLabId);
      if (found) setActiveLab(found);
    }
  }, [selectedLabId, labs]);

  const handleRequestRoute = useCallback((lab: Laboratory) => {
    setRouteError(null);
    setRouteTarget(lab);
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserOrigin({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        },
        () => {
          // Default to Bengaluru city center if browser geolocation is denied
          setUserOrigin({ lat: 12.9716, lng: 77.5946 });
        },
        { timeout: 4000 }
      );
    } else {
      setUserOrigin({ lat: 12.9716, lng: 77.5946 });
    }
  }, []);

  const center = activeLab
    ? { lat: activeLab.latitude, lng: activeLab.longitude }
    : labs[0]
      ? { lat: labs[0].latitude, lng: labs[0].longitude }
      : { lat: 12.9716, lng: 77.5946 };

  if (!MAPS_API_KEY) {
    return (
      <div className={`${heightClass} w-full rounded-xl border border-[#244333]/15 bg-white flex flex-col items-center justify-center p-6 text-center`}>
        <MapPin className="w-8 h-8 text-[#246B45] mb-3" />
        <h4 className="font-display font-semibold text-base text-[#244333]">
          Interactive Laboratory Map
        </h4>
        <p className="text-sm text-[#244333]/70 max-w-md mt-1">
          Configure <code className="font-mono text-xs">VITE_GOOGLE_MAPS_API_KEY</code> to render interactive Google Maps pins and directions.
        </p>
        {activeLab && (
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${activeLab.latitude},${activeLab.longitude}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#246B45] text-white rounded-lg"
          >
            Open {activeLab.city} Lab in Google Maps
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className={`${heightClass} w-full rounded-xl overflow-hidden border border-[#244333]/15 bg-[#FAF8EF]`}>
        <APIProvider apiKey={MAPS_API_KEY} libraries={['marker', 'routes']} language="en" region="IN">
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={center}
            center={center}
            defaultZoom={labs.length > 1 ? 7 : 13}
            gestureHandling="greedy"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%' }}
          >
            {labs.map((lab) => (
              <LabMarkerWithWindow
                key={lab.id}
                lab={lab}
                isSelected={activeLab?.id === lab.id}
                onSelect={(selected) => {
                  setActiveLab(selected);
                  onSelectLab?.(selected);
                }}
                onViewLab={onViewLab}
                onRequestRoute={handleRequestRoute}
              />
            ))}
            {userOrigin && routeTarget && (
              <RouteOverlay
                origin={userOrigin}
                destination={routeTarget}
                onRouteSummary={(summary, err) => {
                  setRouteInfo(summary);
                  setRouteError(err || null);
                }}
              />
            )}
          </GoogleMap>
        </APIProvider>
      </div>

      {(routeInfo || routeError) && routeTarget && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-white border border-[#244333]/10 text-sm">
          <div className="flex items-center gap-2 text-[#244333]">
            <Navigation className="w-4 h-4 text-[#246B45]" />
            {routeInfo ? (
              <span>
                Route to <strong>{routeTarget.name}</strong>:{' '}
                <span className="font-mono-num font-semibold">{routeInfo.distanceKm} km</span> ·{' '}
                <span className="font-mono-num font-semibold">{routeInfo.durationMin} mins</span>
              </span>
            ) : (
              <span className="text-amber-800">{routeError}</span>
            )}
          </div>
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${routeTarget.latitude},${routeTarget.longitude}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#246B45] hover:underline"
          >
            Open Turn-by-Turn Directions
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}
    </div>
  );
};
