import React, { useEffect, useState } from 'react';
import { CalendarCheck, CheckCircle2, Clock, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { Appointment, AppointmentSlot, LabService, Laboratory, PageId } from '../types/soilcare.ts';

interface BookAppointmentPageProps {
  initialLabId?: string;
  initialServiceId?: string;
  onNavigate: (page: PageId, params?: Record<string, string>) => void;
  onBookingConfirmed: (payload: {
    appointment: Appointment;
    sampleCode: string;
    labName: string;
    supabaseSync?: { synced: boolean; code?: string; error?: string };
  }) => void;
}

export const BookAppointmentPage: React.FC<BookAppointmentPageProps> = ({
  initialLabId = '',
  initialServiceId = '',
  onNavigate,
  onBookingConfirmed,
}) => {
  const { user, farmerProfile, apiFetch, loginDemoAccount } = useAuth();
  const [labs, setLabs] = useState<Laboratory[]>([]);
  const [selectedLabId, setSelectedLabId] = useState(initialLabId);
  const [services, setServices] = useState<LabService[]>([]);
  const [selectedServiceId, setSelectedServiceId] = useState(initialServiceId);
  const [slots, setSlots] = useState<AppointmentSlot[]>([]);

  const [farmerName, setFarmerName] = useState(farmerProfile?.fullName || user?.fullName || '');
  const [mobileNumber, setMobileNumber] = useState(farmerProfile?.phone || user?.phone || '');
  const [villageDistrict, setVillageDistrict] = useState(
    farmerProfile ? `${farmerProfile.village}, ${farmerProfile.district}`.replace(/^,\s*/, '') : ''
  );
  const [farmLocation, setFarmLocation] = useState(farmerProfile?.farmLocation || '');
  const [landArea, setLandArea] = useState(
    farmerProfile ? `${farmerProfile.landAreaAcres} Acres` : '2.5 Acres'
  );
  const [currentCrop, setCurrentCrop] = useState('Paddy');
  const [preferredCrop, setPreferredCrop] = useState('Ragi');
  const [appointmentDate, setAppointmentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [timeSlot, setTimeSlot] = useState('');
  const [sampleCount, setSampleCount] = useState(1);
  const [collectionType, setCollectionType] = useState<'lab_visit' | 'home_collection'>('lab_visit');
  const [instructions, setInstructions] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/labs')
      .then((r) => r.json())
      .then((d) => {
        const list: Laboratory[] = d.laboratories || [];
        setLabs(list);
        if (!selectedLabId && list.length > 0) {
          setSelectedLabId(String(list[0].id));
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (farmerProfile) {
      setFarmerName((v) => v || farmerProfile.fullName);
      setMobileNumber((v) => v || farmerProfile.phone);
      setVillageDistrict(
        (v) => v || `${farmerProfile.village}, ${farmerProfile.district}`.replace(/^,\s*/, '')
      );
      setFarmLocation((v) => v || farmerProfile.farmLocation);
      setLandArea((v) => v || `${farmerProfile.landAreaAcres} Acres`);
    } else if (user) {
      setFarmerName((v) => v || user.fullName);
      setMobileNumber((v) => v || user.phone || '');
    }
  }, [farmerProfile, user]);

  useEffect(() => {
    if (!selectedLabId) return;
    fetch(`/api/labs/${selectedLabId}`)
      .then((r) => r.json())
      .then((d) => {
        const svcList: LabService[] = d.services || [];
        setServices(svcList);
        if (!svcList.some((s) => String(s.id) === selectedServiceId)) {
          const complete = svcList.find((s) => s.serviceKey === 'complete_health') || svcList[0];
          if (complete) setSelectedServiceId(String(complete.id));
        }
        if (d.laboratory && !d.laboratory.supportsSampleCollection) {
          setCollectionType('lab_visit');
        }
      })
      .catch(() => {});
  }, [selectedLabId, selectedServiceId]);

  useEffect(() => {
    if (!selectedLabId || !appointmentDate) return;
    fetch(`/api/slots?labId=${selectedLabId}&date=${appointmentDate}`)
      .then((r) => r.json())
      .then((d) => {
        const list: AppointmentSlot[] = d.slots || [];
        setSlots(list);
        const firstOpen = list.find((s) => !s.isBlocked && s.bookedCount < s.maxCapacity);
        setTimeSlot(firstOpen ? firstOpen.timeSlot : '');
      })
      .catch(() => {});
  }, [selectedLabId, appointmentDate]);

  const currentLab = labs.find((l) => String(l.id) === selectedLabId);
  const currentService = services.find((s) => String(s.id) === selectedServiceId);
  const collectionFee =
    collectionType === 'home_collection' && currentLab?.supportsSampleCollection
      ? currentLab.sampleCollectionFee
      : 0;
  const totalFee = (currentService?.priceInr || 0) * Math.max(1, sampleCount) + collectionFee;

  const fallbackTimeWindows = [
    '09:00 AM - 10:00 AM',
    '10:30 AM - 11:30 AM',
    '12:00 PM - 01:00 PM',
    '02:30 PM - 03:30 PM',
    '04:00 PM - 05:00 PM',
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!timeSlot) {
      setError('Please select an available time slot.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await apiFetch('/api/appointments', {
        method: 'POST',
        body: JSON.stringify({
          labId: Number(selectedLabId),
          serviceId: Number(selectedServiceId),
          farmerName,
          mobileNumber,
          villageDistrict,
          farmLocation,
          landArea,
          currentCrop,
          preferredCrop,
          appointmentDate,
          timeSlot,
          sampleCount,
          collectionType,
          instructions,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Booking failed.');
      onBookingConfirmed({
        appointment: data.appointment,
        sampleCode: data.sampleCode,
        labName: data.labName,
        supabaseSync: data.supabaseSync,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to book appointment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold text-[#244333] tracking-tight">
          Book Soil Testing Appointment
        </h1>
        <p className="text-sm text-[#244333]/75 mt-1">
          Select a certified laboratory, pick an open slot, and receive a unique Booking ID immediately.
        </p>
      </div>

      {!user && (
        <div className="bg-white rounded-xl border border-[#E8B94F] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="text-sm text-[#244333]">
            <strong>Optional Farmer Account:</strong> You can book directly below, or sign in to save appointments to your personal Farmer Dashboard history.
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => loginDemoAccount('farmer')}
              className="px-4 py-2 rounded-lg bg-[#E8B94F] text-[#244333] text-xs font-semibold cursor-pointer"
            >
              One-Click Demo Farmer
            </button>
            <button
              type="button"
              onClick={() => onNavigate('auth')}
              className="px-4 py-2 rounded-lg bg-[#246B45] text-white text-xs font-semibold cursor-pointer"
            >
              Sign In / Register
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 bg-white rounded-2xl border border-[#244333]/10 p-6 sm:p-8 space-y-6">
          <h2 className="font-display text-lg font-bold text-[#244333] border-b border-[#244333]/10 pb-3">
            01. Farmer & Farm Details
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Farmer Name *</label>
              <input
                type="text"
                required
                value={farmerName}
                onChange={(e) => setFarmerName(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Mobile Number *</label>
              <input
                type="text"
                required
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                placeholder="+91 98..."
                className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Village & District *</label>
              <input
                type="text"
                required
                value={villageDistrict}
                onChange={(e) => setVillageDistrict(e.target.value)}
                placeholder="e.g. Kanakapura, Ramanagara"
                className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Farm Location / Survey No. *</label>
              <input
                type="text"
                required
                value={farmLocation}
                onChange={(e) => setFarmLocation(e.target.value)}
                placeholder="e.g. Survey No. 48/2, East Plot"
                className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Land Area *</label>
              <input
                type="text"
                required
                value={landArea}
                onChange={(e) => setLandArea(e.target.value)}
                placeholder="e.g. 3.5 Acres"
                className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Number of Soil Samples *</label>
              <input
                type="number"
                min={1}
                max={20}
                required
                value={sampleCount}
                onChange={(e) => setSampleCount(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Crop Currently Cultivated *</label>
              <input
                type="text"
                required
                value={currentCrop}
                onChange={(e) => setCurrentCrop(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Preferred Next Crop *</label>
              <input
                type="text"
                required
                value={preferredCrop}
                onChange={(e) => setPreferredCrop(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm"
              />
            </div>
          </div>

          <h2 className="font-display text-lg font-bold text-[#244333] border-b border-[#244333]/10 pb-3 pt-2">
            02. Laboratory, Service & Time Slot
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Selected Laboratory *</label>
              <select
                value={selectedLabId}
                onChange={(e) => setSelectedLabId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm bg-white"
                required
              >
                {labs.map((l) => (
                  <option key={l.id} value={String(l.id)}>
                    {l.name} ({l.city})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Soil Testing Service *</label>
              <select
                value={selectedServiceId}
                onChange={(e) => setSelectedServiceId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm bg-white"
                required
              >
                {services.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.name} — ₹{s.priceInr} ({s.processingDays}d)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Appointment Date *</label>
              <input
                type="date"
                required
                min={new Date().toISOString().slice(0, 10)}
                value={appointmentDate}
                onChange={(e) => setAppointmentDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm font-mono-num"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Sample Collection Mode</label>
              <select
                value={collectionType}
                onChange={(e) => setCollectionType(e.target.value as 'lab_visit' | 'home_collection')}
                className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm bg-white"
              >
                <option value="lab_visit">Farmer Drop-Off at Laboratory (₹0)</option>
                {currentLab?.supportsSampleCollection && (
                  <option value="home_collection">
                    Request Farm Sample Collection (+₹{currentLab.sampleCollectionFee})
                  </option>
                )}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#244333]/80 mb-2">
              Available Time Slots * (Unavailable or full slots are locked)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(slots.length > 0
                ? slots
                : fallbackTimeWindows.map((w, idx) => ({
                    id: -idx - 1,
                    labId: Number(selectedLabId),
                    slotDate: appointmentDate,
                    timeSlot: w,
                    maxCapacity: 3,
                    bookedCount: 0,
                    isBlocked: false,
                  }))
              ).map((slot) => {
                const isFull = slot.isBlocked || slot.bookedCount >= slot.maxCapacity;
                const isSelected = timeSlot === slot.timeSlot;
                return (
                  <button
                    key={slot.timeSlot}
                    type="button"
                    disabled={isFull}
                    onClick={() => setTimeSlot(slot.timeSlot)}
                    className={`p-3 rounded-xl border text-left text-xs transition-colors ${
                      isFull
                        ? 'border-red-200 bg-red-50/50 text-[#244333]/40 cursor-not-allowed'
                        : isSelected
                          ? 'border-[#246B45] bg-[#246B45] text-white font-semibold cursor-pointer'
                          : 'border-[#244333]/20 hover:border-[#246B45] text-[#244333] cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-mono-num">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{slot.timeSlot}</span>
                    </div>
                    <div className={`mt-1 text-[11px] ${isSelected ? 'text-white/85' : 'text-[#244333]/65'}`}>
                      {isFull
                        ? slot.isBlocked
                          ? 'Blocked by Lab'
                          : 'Slot Full'
                        : `${slot.maxCapacity - slot.bookedCount} spots open`}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#244333]/80 mb-1">
              Additional Instructions (Optional)
            </label>
            <textarea
              rows={2}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="e.g. Borewell irrigation plot, recently applied compost..."
              className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm"
            />
          </div>

          {error && <div className="p-3 rounded-lg bg-red-50 text-xs text-red-700">{error}</div>}
        </div>

        {/* Right: Booking Summary */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-[#244333]/10 p-6 space-y-5 lg:sticky lg:top-20">
          <h3 className="font-display text-lg font-bold text-[#244333]">Booking Summary</h3>
          <div className="space-y-3 text-sm border-y border-[#244333]/10 py-4">
            <div className="flex justify-between gap-2">
              <span className="text-[#244333]/70">Laboratory</span>
              <span className="font-semibold text-right">{currentLab?.name || '—'}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#244333]/70">Service</span>
              <span className="font-semibold text-right">{currentService?.name || '—'}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#244333]/70">Date & Slot</span>
              <span className="font-mono-num text-right text-xs">
                {appointmentDate}
                <br />
                {timeSlot || 'Select a slot'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#244333]/70">Test Fee × {sampleCount}</span>
              <span className="font-mono-num font-semibold">
                ₹{(currentService?.priceInr || 0) * sampleCount}
              </span>
            </div>
            {collectionFee > 0 && (
              <div className="flex justify-between gap-2">
                <span className="text-[#244333]/70">Farm Collection Fee</span>
                <span className="font-mono-num font-semibold">₹{collectionFee}</span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between">
            <span className="font-display font-bold text-base text-[#244333]">Estimated Total</span>
            <span className="font-mono-num text-2xl font-bold text-[#246B45]">₹{totalFee}</span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-xl bg-[#246B45] text-white text-sm font-semibold hover:bg-[#1e5939] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <CalendarCheck className="w-4 h-4" />
            {submitting ? 'Confirming Slot...' : 'Confirm Booking'}
          </button>

          <p className="text-xs text-[#244333]/65 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-[#246B45] shrink-0 mt-0.5" />
            <span>
              Pay directly at the laboratory or during sample collection. No double booking is allowed per slot.
            </span>
          </p>
        </div>
      </form>
    </div>
  );
};

export const BookingConfirmationPage: React.FC<{
  confirmation: {
    appointment: Appointment;
    sampleCode: string;
    labName: string;
    supabaseSync?: { synced: boolean; code?: string; error?: string };
  } | null;
  onNavigate: (page: PageId, params?: Record<string, string>) => void;
}> = ({ confirmation, onNavigate }) => {
  if (!confirmation) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="font-display text-2xl font-bold text-[#244333]">No Recent Booking</h2>
        <button
          type="button"
          onClick={() => onNavigate('book')}
          className="px-5 py-2.5 rounded-lg bg-[#246B45] text-white text-sm font-semibold cursor-pointer"
        >
          Book Soil Test
        </button>
      </div>
    );
  }

  const { appointment, sampleCode, labName, supabaseSync } = confirmation;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="bg-white rounded-2xl border border-[#246B45]/25 p-8 space-y-6">
        <div className="flex items-center gap-3 text-[#246B45]">
          <CheckCircle2 className="w-8 h-8" />
          <div>
            <h1 className="font-display text-2xl font-bold text-[#244333]">
              Appointment Request Submitted
            </h1>
            <p className="text-xs text-[#244333]/70">
              Your slot has been reserved and sent to {labName} for confirmation.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#FAF8EF] rounded-xl p-5 border border-[#244333]/10">
          <div>
            <div className="text-xs text-[#244333]/65">Unique Booking ID</div>
            <div className="font-mono-num text-xl font-bold text-[#246B45]">
              {appointment.bookingCode}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#244333]/65">Sample Tracking ID</div>
            <div className="font-mono-num text-xl font-bold text-[#244333]">{sampleCode}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-[#244333]/85">
          <div>
            <span className="text-[#244333]/60">Laboratory:</span>{' '}
            <strong>{labName}</strong>
          </div>
          <div>
            <span className="text-[#244333]/60">Testing Service:</span>{' '}
            <strong>{appointment.serviceName}</strong>
          </div>
          <div>
            <span className="text-[#244333]/60">Scheduled Slot:</span>{' '}
            <strong className="font-mono-num">
              {appointment.appointmentDate} · {appointment.timeSlot}
            </strong>
          </div>
          <div>
            <span className="text-[#244333]/60">Total Fee:</span>{' '}
            <strong className="font-mono-num">₹{appointment.priceInr}</strong>
          </div>
        </div>

        {supabaseSync && (
          <div
            className={`p-3.5 rounded-xl border text-xs ${
              supabaseSync.synced
                ? 'bg-[#246B45]/10 border-[#246B45]/25 text-[#246B45]'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            {supabaseSync.synced ? (
              <span>
                <strong>Supabase Database Synced:</strong> Appointment {appointment.bookingCode} has been saved to your Supabase database.
              </span>
            ) : (
              <span>
                <strong>Supabase Sync Pending:</strong> Saved in SoilCare portal, but Supabase returned:{' '}
                {supabaseSync.error || 'Ensure the public.appointments table and insert policy exist in Supabase.'}
              </span>
            )}
          </div>
        )}

        <div className="pt-4 border-t border-[#244333]/10 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('track', { code: appointment.bookingCode })}
            className="px-5 py-2.5 rounded-xl bg-[#246B45] text-white text-sm font-semibold hover:bg-[#1e5939] cursor-pointer"
          >
            Track Sample Progress
          </button>
          <button
            type="button"
            onClick={() => onNavigate('my-appointments')}
            className="px-5 py-2.5 rounded-xl border border-[#244333]/20 text-sm font-semibold text-[#244333] hover:bg-[#FAF8EF] cursor-pointer"
          >
            View My Appointments
          </button>
        </div>
      </div>
    </div>
  );
};
