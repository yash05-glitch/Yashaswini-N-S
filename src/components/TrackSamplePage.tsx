import React, { useEffect, useState } from 'react';
import { CheckCircle2, Circle, FileText, Search, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { Appointment, PageId } from '../types/soilcare.ts';

interface TrackSamplePageProps {
  initialCode?: string;
  onNavigate: (page: PageId, params?: Record<string, string>) => void;
}

interface TrackingInfo {
  bookingCode: string;
  sampleCode: string;
  status: string;
  serviceName: string;
  appointmentDate: string;
  timeSlot: string;
  collectionType: string;
  sampleCount: number;
  labName: string;
  labCity: string;
  labPhone: string;
  sampleNotes: string;
  updatedBy: string;
  updatedAt: string;
  rejectionReason: string;
  reportCode: string | null;
  farmerFirstName: string;
}

const STAGES = [
  { key: 'requested', label: 'Appointment Requested', desc: 'Booking logged and sent to laboratory admin.' },
  { key: 'confirmed', label: 'Appointment Confirmed', desc: 'Laboratory accepted your slot and sample request.' },
  { key: 'sample_pending', label: 'Sample Collection Pending', desc: 'Awaiting farmer drop-off or field collection.' },
  { key: 'sample_received', label: 'Sample Received', desc: 'Soil bags logged and air-dried in the lab.' },
  { key: 'testing_in_progress', label: 'Testing in Progress', desc: 'pH, EC, NPK, and micronutrient analysis underway.' },
  { key: 'report_generated', label: 'Report Generated', desc: 'Lab readings entered and verified by agronomist.' },
  { key: 'completed', label: 'Completed', desc: 'Digital Soil Health Card and PDF ready to download.' },
];

export const TrackSamplePage: React.FC<TrackSamplePageProps> = ({ initialCode = '', onNavigate }) => {
  const { user, apiFetch } = useAuth();
  const [code, setCode] = useState(initialCode || 'SC-2026-1042');
  const [tracking, setTracking] = useState<TrackingInfo | null>(null);
  const [myAppointments, setMyAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const lookupCode = async (targetCode: string) => {
    const clean = targetCode.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/appointments/track/${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Tracking code not found.');
      setTracking(data.tracking);
    } catch (err: unknown) {
      setTracking(null);
      setError(err instanceof Error ? err.message : 'Unable to track sample.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void lookupCode(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!user) return;
    apiFetch('/api/appointments')
      .then((r) => (r.ok ? r.json() : { appointments: [] }))
      .then((d) => setMyAppointments(d.appointments || []))
      .catch(() => {});
  }, [user, apiFetch]);

  const activeStageIndex = tracking
    ? STAGES.findIndex((s) => s.key === tracking.status)
    : -1;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold text-[#244333] tracking-tight">
          Track Soil Sample Status
        </h1>
        <p className="text-sm text-[#244333]/75 mt-1">
          Enter your Booking ID (e.g. <span className="font-mono-num">SC-2026-1042</span>) or Sample ID (<span className="font-mono-num">SMP-2026-4091</span>) to view live progress.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void lookupCode(code);
        }}
        className="bg-white rounded-xl border border-[#244333]/10 p-5 flex flex-col sm:flex-row gap-3"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#244333]/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Enter Booking ID or Sample Code..."
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[#244333]/20 text-sm font-mono-num uppercase"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-6 py-2.5 rounded-lg bg-[#246B45] text-white text-sm font-semibold hover:bg-[#1e5939] cursor-pointer"
        >
          {loading ? 'Searching...' : 'Track Sample'}
        </button>
      </form>

      {/* Quick Demo / User Bookings Picker */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-[#244333]/65 font-medium">Quick Lookup:</span>
        {(myAppointments.length > 0
          ? myAppointments.slice(0, 4).map((a) => a.bookingCode)
          : ['SC-2026-1041', 'SC-2026-1042', 'SC-2026-1043']
        ).map((sampleId) => (
          <button
            key={sampleId}
            type="button"
            onClick={() => {
              setCode(sampleId);
              void lookupCode(sampleId);
            }}
            className="px-3 py-1.5 rounded-lg bg-white border border-[#244333]/15 font-mono-num text-[#246B45] hover:bg-[#246B45]/10 cursor-pointer"
          >
            {sampleId}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}

      {tracking && (
        <div className="bg-white rounded-2xl border border-[#244333]/10 p-6 sm:p-8 space-y-8">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#244333]/10">
            <div className="space-y-1">
              <div className="text-xs text-[#244333]/65 font-mono-num">
                Booking {tracking.bookingCode} · Sample {tracking.sampleCode}
              </div>
              <h2 className="font-display text-2xl font-bold text-[#244333]">
                {tracking.serviceName}
              </h2>
              <p className="text-sm text-[#244333]/75">
                {tracking.labName} ({tracking.labCity}) · Scheduled {tracking.appointmentDate} · {tracking.timeSlot}
              </p>
            </div>

            {tracking.reportCode && (
              <button
                type="button"
                onClick={() => onNavigate('health-card', { code: tracking.reportCode! })}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#246B45] text-white text-xs font-semibold hover:bg-[#1e5939] cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                Open Soil Report ({tracking.reportCode})
              </button>
            )}
          </div>

          {tracking.status === 'rejected' || tracking.status === 'cancelled' ? (
            <div className="p-5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3">
              <XCircle className="w-6 h-6 text-red-600 shrink-0" />
              <div>
                <h3 className="font-display font-bold text-base text-red-900">
                  {tracking.status === 'cancelled' ? 'Appointment Cancelled' : 'Appointment Declined'}
                </h3>
                <p className="text-sm text-red-800 mt-1">
                  Reason: {tracking.rejectionReason || 'Booking cancelled or slot unavailable.'}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {STAGES.map((stage, idx) => {
                const isDone = activeStageIndex > idx || tracking.status === 'completed';
                const isCurrent = activeStageIndex === idx && tracking.status !== 'completed';
                return (
                  <div key={stage.key} className="flex items-start gap-4">
                    <div className="flex flex-col items-center">
                      {isDone ? (
                        <CheckCircle2 className="w-6 h-6 text-[#246B45]" />
                      ) : isCurrent ? (
                        <div className="w-6 h-6 rounded-full border-2 border-[#E8B94F] bg-[#E8B94F]/20 flex items-center justify-center">
                          <div className="w-2.5 h-2.5 rounded-full bg-[#246B45]" />
                        </div>
                      ) : (
                        <Circle className="w-6 h-6 text-[#244333]/25" />
                      )}
                      {idx < STAGES.length - 1 && (
                        <div
                          className={`w-0.5 h-8 mt-1 ${
                            isDone ? 'bg-[#246B45]' : 'bg-[#244333]/15'
                          }`}
                        />
                      )}
                    </div>
                    <div className="pb-2">
                      <div
                        className={`font-display font-bold text-sm ${
                          isDone || isCurrent ? 'text-[#244333]' : 'text-[#244333]/45'
                        }`}
                      >
                        {stage.label}
                        {isCurrent && (
                          <span className="ml-2 text-xs font-semibold text-[#246B45]">
                            (Current Stage)
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#244333]/65 mt-0.5">{stage.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tracking.sampleNotes && (
            <div className="p-4 rounded-xl bg-[#FAF8EF] border border-[#244333]/10 text-xs text-[#244333]/80">
              <strong>Latest Laboratory Note ({tracking.updatedBy}):</strong> {tracking.sampleNotes}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
