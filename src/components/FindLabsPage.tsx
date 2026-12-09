import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  Clock,
  FlaskConical,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Square,
  Star,
  Truck,
} from 'lucide-react';
import { Laboratory, PageId } from '../types/soilcare.ts';
import { LabMapView } from './LabMapView.tsx';

interface FindLabsPageProps {
  initialQuery?: string;
  onNavigate: (page: PageId, params?: Record<string, string>) => void;
}

const SERVICE_FILTERS = [
  { key: '', label: 'All Services' },
  { key: 'complete_health', label: 'Complete Soil Health' },
  { key: 'ph', label: 'Soil pH' },
  { key: 'ec', label: 'Electrical Conductivity' },
  { key: 'nitrogen', label: 'Nitrogen (N)' },
  { key: 'phosphorus', label: 'Phosphorus (P)' },
  { key: 'potassium', label: 'Potassium (K)' },
  { key: 'organic_carbon', label: 'Organic Carbon' },
  { key: 'micronutrients', label: 'Micronutrients' },
];

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export const FindLabsPage: React.FC<FindLabsPageProps> = ({ initialQuery = '', onNavigate }) => {
  const [query, setQuery] = useState(initialQuery);
  const [serviceKey, setServiceKey] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [collectionOnly, setCollectionOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState('');
  const [maxDistanceKm, setMaxDistanceKm] = useState('');
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [labs, setLabs] = useState<Laboratory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedLabId, setSelectedLabId] = useState<number | null>(null);
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [showCompare, setShowCompare] = useState(false);

  const loadLabs = async () => {
    setLoading(true);
    setError('');
    try {
      const sp = new URLSearchParams();
      if (query.trim()) sp.set('q', query.trim());
      if (serviceKey) sp.set('serviceKey', serviceKey);
      if (verifiedOnly) sp.set('verified', 'true');
      if (collectionOnly) sp.set('sampleCollection', 'true');
      if (maxPrice) sp.set('maxPrice', maxPrice);

      const res = await fetch(`/api/labs?${sp.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load laboratories.');
      setLabs(data.laboratories || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to fetch laboratories.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLabs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serviceKey, verifiedOnly, collectionOnly]);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {
        setUserCoords({ lat: 12.9716, lng: 77.5946 });
      }
    );
  };

  const displayedLabs = useMemo(() => {
    return labs
      .map((lab) => ({
        ...lab,
        distanceKm: userCoords
          ? haversineKm(userCoords.lat, userCoords.lng, lab.latitude, lab.longitude)
          : null,
      }))
      .filter((lab) => {
        if (maxDistanceKm && lab.distanceKm !== null) {
          return lab.distanceKm <= Number(maxDistanceKm);
        }
        return true;
      })
      .sort((a, b) => {
        if (a.distanceKm !== null && b.distanceKm !== null) {
          return a.distanceKm - b.distanceKm;
        }
        return 0;
      });
  }, [labs, userCoords, maxDistanceKm]);

  const toggleCompare = (id: number) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const comparedLabs = useMemo(
    () => labs.filter((l) => compareIds.includes(l.id)),
    [labs, compareIds]
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#244333] tracking-tight">
            Find & Compare Soil Testing Laboratories
          </h1>
          <p className="text-sm text-[#244333]/75 mt-1">
            Search by village, district, city, or PIN code. Demo listings are marked clearly until live labs onboard.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleUseMyLocation}
            className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#244333]/20 bg-white text-[#244333] hover:bg-[#FAF8EF] cursor-pointer"
          >
            {userCoords ? 'Location Active' : 'Sort by Distance'}
          </button>
          {compareIds.length >= 2 && (
            <button
              type="button"
              onClick={() => setShowCompare((v) => !v)}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#E8B94F] text-[#244333] hover:bg-[#dfb043] cursor-pointer"
            >
              {showCompare ? 'Hide Comparison' : `Compare (${compareIds.length}) Labs`}
            </button>
          )}
        </div>
      </div>

      {/* Search & Filters Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void loadLabs();
        }}
        className="bg-white rounded-xl border border-[#244333]/10 p-5 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-[#244333]/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Village, district, city, or PIN code (e.g. Mysuru, 560065)"
              className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[#244333]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#246B45]"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={serviceKey}
              onChange={(e) => setServiceKey(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#246B45]"
            >
              {SERVICE_FILTERS.map((f) => (
                <option key={f.key} value={f.key}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <input
              type="number"
              min={50}
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="Max Price (₹)"
              className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#246B45]"
            />
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-lg bg-[#246B45] text-white text-sm font-semibold hover:bg-[#1e5939] cursor-pointer"
            >
              Apply Filters
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6 pt-1 text-xs font-medium text-[#244333]/80">
          <span className="inline-flex items-center gap-1.5 text-[#244333]/60">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Quick Filters:
          </span>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={verifiedOnly}
              onChange={(e) => setVerifiedOnly(e.target.checked)}
              className="rounded border-[#244333]/30 text-[#246B45] focus:ring-[#246B45]"
            />
            Verified Labs Only
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={collectionOnly}
              onChange={(e) => setCollectionOnly(e.target.checked)}
              className="rounded border-[#244333]/30 text-[#246B45] focus:ring-[#246B45]"
            />
            Farm Sample Collection Available
          </label>
          {userCoords && (
            <label className="inline-flex items-center gap-2">
              <span>Max Distance:</span>
              <select
                value={maxDistanceKm}
                onChange={(e) => setMaxDistanceKm(e.target.value)}
                className="px-2 py-1 rounded border border-[#244333]/20 bg-white text-xs"
              >
                <option value="">Any distance</option>
                <option value="50">Within 50 km</option>
                <option value="150">Within 150 km</option>
                <option value="300">Within 300 km</option>
              </select>
            </label>
          )}
        </div>
      </form>

      {/* Lab Comparison Matrix */}
      {showCompare && comparedLabs.length >= 2 && (
        <div className="bg-white rounded-xl border border-[#246B45]/30 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-xl font-bold text-[#244333]">
                Side-by-Side Laboratory Comparison
              </h2>
              <p className="text-xs text-[#244333]/65">
                Comparing {comparedLabs.length} selected laboratories across price, services, and collection options.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-xs font-semibold text-[#244333]/70 hover:text-[#244333] cursor-pointer"
            >
              Clear Selection
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-[#244333]/15 text-left">
                  <th className="py-3 pr-4 font-semibold text-[#244333]/70 w-44">Criteria</th>
                  {comparedLabs.map((l) => (
                    <th key={l.id} className="py-3 px-4 font-display font-bold text-[#244333]">
                      {l.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#244333]/10">
                <tr>
                  <td className="py-3 pr-4 font-medium text-[#244333]/70">Location</td>
                  {comparedLabs.map((l) => (
                    <td key={l.id} className="py-3 px-4">{l.city}, {l.district} ({l.pinCode})</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-[#244333]/70">Verification</td>
                  {comparedLabs.map((l) => (
                    <td key={l.id} className="py-3 px-4">
                      {l.verified ? 'Verified' : 'Pending'} {l.isDemo ? '· Demo' : ''}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-[#244333]/70">Operating Hours</td>
                  {comparedLabs.map((l) => (
                    <td key={l.id} className="py-3 px-4">{l.operatingHours}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-[#244333]/70">Sample Collection</td>
                  {comparedLabs.map((l) => (
                    <td key={l.id} className="py-3 px-4">
                      {l.supportsSampleCollection
                        ? `Available (₹${l.sampleCollectionFee})`
                        : 'Lab Visit Only'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-[#244333]/70">Soil pH Test</td>
                  {comparedLabs.map((l) => {
                    const s = l.services?.find((x) => x.serviceKey === 'ph');
                    return (
                      <td key={l.id} className="py-3 px-4 font-mono-num">
                        {s ? `₹${s.priceInr} (${s.processingDays}d)` : '—'}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-[#244333]/70">Complete Soil Health</td>
                  {comparedLabs.map((l) => {
                    const s = l.services?.find((x) => x.serviceKey === 'complete_health');
                    return (
                      <td key={l.id} className="py-3 px-4 font-mono-num font-semibold text-[#246B45]">
                        {s ? `₹${s.priceInr} (${s.processingDays}d)` : '—'}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-[#244333]/70">Action</td>
                  {comparedLabs.map((l) => (
                    <td key={l.id} className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onNavigate('book', { labId: String(l.id) })}
                        className="px-3 py-1.5 rounded-lg bg-[#246B45] text-white text-xs font-semibold hover:bg-[#1e5939] cursor-pointer"
                      >
                        Book Here
                      </button>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Split Layout: Lab Listings + Google Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-4">
          {error && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
              {error}
            </div>
          )}

          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-44 rounded-xl bg-white border border-[#244333]/10 animate-pulse" />
              ))}
            </div>
          ) : displayedLabs.length === 0 ? (
            <div className="bg-white rounded-xl border border-[#244333]/10 p-10 text-center space-y-3">
              <FlaskConical className="w-8 h-8 text-[#246B45] mx-auto" />
              <h3 className="font-display font-bold text-lg text-[#244333]">
                No laboratories matched your filters
              </h3>
              <p className="text-sm text-[#244333]/70">
                Try clearing the PIN code or price limit to see all available soil testing labs.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setServiceKey('');
                  setVerifiedOnly(false);
                  setCollectionOnly(false);
                  setMaxPrice('');
                  setMaxDistanceKm('');
                  void loadLabs();
                }}
                className="px-4 py-2 rounded-lg bg-[#246B45] text-white text-xs font-semibold cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            displayedLabs.map((lab) => {
              const isCompared = compareIds.includes(lab.id);
              const isFocused = selectedLabId === lab.id;
              return (
                <div
                  key={lab.id}
                  onClick={() => setSelectedLabId(lab.id)}
                  className={`bg-white rounded-xl border transition-colors p-5 flex flex-col sm:flex-row gap-5 cursor-pointer ${
                    isFocused
                      ? 'border-[#246B45] ring-1 ring-[#246B45]/20'
                      : 'border-[#244333]/10 hover:border-[#246B45]/40'
                  }`}
                >
                  <div className="sm:w-44 aspect-[4/3] sm:aspect-auto sm:h-40 rounded-lg overflow-hidden bg-[#FAF8EF] shrink-0">
                    <img
                      src={lab.imageUrl}
                      alt={lab.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="flex-1 flex flex-col justify-between space-y-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#244333]/70">
                        <span className="inline-flex items-center gap-1 font-semibold text-[#246B45]">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          {lab.verified ? 'Verified Lab' : 'Pending Verification'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Star className="w-3.5 h-3.5 text-[#E8B94F] fill-[#E8B94F]" />
                          <span className="font-mono-num">{lab.ratingAvg.toFixed(1)}</span> ({lab.reviewCount})
                        </span>
                        {lab.isDemo && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Demo Listing</span>
                          </>
                        )}
                        {lab.distanceKm !== null && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num font-semibold text-[#246B45]">
                              {lab.distanceKm.toFixed(1)} km away
                            </span>
                          </>
                        )}
                      </div>

                      <h3 className="font-display text-lg font-bold text-[#244333]">
                        {lab.name}
                      </h3>

                      <div className="text-xs text-[#244333]/75 flex flex-wrap items-center gap-x-4 gap-y-1">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#246B45]" />
                          {lab.address}, {lab.city} - {lab.pinCode}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono-num">
                          <Phone className="w-3.5 h-3.5 text-[#246B45]" />
                          {lab.phone}
                        </span>
                      </div>

                      <div className="text-xs text-[#244333]/70 flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {lab.operatingHours}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Truck className="w-3.5 h-3.5" />
                          {lab.supportsSampleCollection
                            ? `Sample Pickup: ₹${lab.sampleCollectionFee}`
                            : 'Lab Visit Only'}
                        </span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#244333]/10 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs text-[#244333]/75">
                        Services from{' '}
                        <span className="font-mono-num font-bold text-sm text-[#246B45]">
                          ₹{lab.minPrice || 120}
                        </span>{' '}
                        · {(lab.services || []).length} tests
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleCompare(lab.id);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#244333]/20 text-xs font-medium text-[#244333] hover:bg-[#FAF8EF] cursor-pointer"
                        >
                          {isCompared ? (
                            <CheckSquare className="w-3.5 h-3.5 text-[#246B45]" />
                          ) : (
                            <Square className="w-3.5 h-3.5" />
                          )}
                          Compare
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onNavigate('lab-details', { labId: String(lab.id) });
                          }}
                          className="px-3 py-1.5 rounded-lg border border-[#244333]/20 text-xs font-semibold text-[#244333] hover:bg-[#FAF8EF] cursor-pointer"
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onNavigate('book', { labId: String(lab.id) });
                          }}
                          className="px-3.5 py-1.5 rounded-lg bg-[#246B45] text-white text-xs font-semibold hover:bg-[#1e5939] cursor-pointer"
                        >
                          Book Now
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-3">
          <div className="bg-white rounded-xl border border-[#244333]/10 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-[#244333]">
                Laboratory Locations Map
              </h2>
              <span className="text-xs text-[#244333]/60">
                Click pin for directions
              </span>
            </div>
            <LabMapView
              labs={displayedLabs}
              selectedLabId={selectedLabId}
              onSelectLab={(lab) => setSelectedLabId(lab.id)}
              onViewLab={(labId) => onNavigate('lab-details', { labId: String(labId) })}
              heightClass="h-[460px]"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
