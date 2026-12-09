import React, { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardList,
  FileUp,
  FlaskConical,
  LogOut,
  Plus,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import {
  Appointment,
  AppointmentSlot,
  LabService,
  Laboratory,
  PageId,
  SoilReport,
} from '../types/soilcare.ts';

interface LabAdminWorkspaceProps {
  activeView: 'lab-dashboard' | 'lab-services' | 'lab-appointments' | 'lab-upload-report';
  onNavigate: (page: PageId, params?: Record<string, string>) => void;
}

export const LabAdminWorkspace: React.FC<LabAdminWorkspaceProps> = ({ activeView, onNavigate }) => {
  const { user, apiFetch, logout } = useAuth();
  const [lab, setLab] = useState<Laboratory | null>(null);
  const [services, setServices] = useState<LabService[]>([]);
  const [slots, setSlots] = useState<AppointmentSlot[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [reports, setReports] = useState<SoilReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');

  // Lab Profile Form
  const [labForm, setLabForm] = useState({
    name: '',
    address: '',
    city: '',
    district: '',
    pinCode: '',
    phone: '',
    operatingHours: '',
    latitude: '13.0801',
    longitude: '77.5792',
    supportsSampleCollection: true,
    sampleCollectionFee: '150',
  });

  // Add Service Form
  const [newSvc, setNewSvc] = useState({
    serviceKey: 'complete_health',
    name: '',
    description: '',
    priceInr: '300',
    processingDays: '2',
  });

  // Add Slot Form
  const [newSlot, setNewSlot] = useState({
    slotDate: new Date().toISOString().slice(0, 10),
    timeSlot: '09:00 AM - 10:00 AM',
    maxCapacity: '4',
  });

  // Upload Report Form
  const [reportForm, setReportForm] = useState({
    appointmentId: '',
    phLevel: '6.6',
    ecDsM: '0.45',
    nitrogenKgHa: '240',
    phosphorusKgHa: '22',
    potassiumKgHa: '185',
    organicCarbonPct: '0.62',
    zincPpm: '0.75',
    boronPpm: '0.58',
    ironPpm: '4.9',
    sulphurPpm: '13.0',
    observations: '',
    recommendations: '',
    recommendedCrops: 'Paddy, Ragi, Maize',
    documentName: '',
    documentData: '',
  });

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/lab-admin/dashboard');
      if (res.ok) {
        const data = await res.json();
        setLab(data.laboratory);
        setServices(data.services || []);
        setSlots(data.slots || []);
        setAppointments(data.appointments || []);
        setReports(data.reports || []);
        if (data.laboratory) {
          const l: Laboratory = data.laboratory;
          setLabForm({
            name: l.name,
            address: l.address,
            city: l.city,
            district: l.district,
            pinCode: l.pinCode,
            phone: l.phone,
            operatingHours: l.operatingHours,
            latitude: String(l.latitude),
            longitude: String(l.longitude),
            supportsSampleCollection: l.supportsSampleCollection,
            sampleCollectionFee: String(l.sampleCollectionFee),
          });
        }
        const pendingReportAppt = (data.appointments || []).find(
          (a: Appointment) => a.status !== 'completed' && a.status !== 'rejected'
        );
        if (pendingReportAppt) {
          setReportForm((prev) => ({
            ...prev,
            appointmentId: prev.appointmentId || String(pendingReportAppt.id),
          }));
        }
      }
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    if (user && (user.role === 'lab_admin' || user.role === 'super_admin')) {
      void loadDashboard();
    }
  }, [user, loadDashboard]);

  if (!user || (user.role !== 'lab_admin' && user.role !== 'super_admin')) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="font-display text-2xl font-bold text-[#244333]">Laboratory Admin Access Required</h2>
        <p className="text-sm text-[#244333]/75">
          Sign in with a Laboratory Admin account or use the Lab Admin Demo from the login page.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('auth')}
          className="px-6 py-2.5 rounded-xl bg-[#246B45] text-white text-sm font-semibold cursor-pointer"
        >
          Go to Sign In
        </button>
      </div>
    );
  }

  const handleSaveLabProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    const res = await apiFetch('/api/lab-admin/profile', {
      method: 'PUT',
      body: JSON.stringify({
        ...labForm,
        latitude: Number(labForm.latitude),
        longitude: Number(labForm.longitude),
        sampleCollectionFee: Number(labForm.sampleCollectionFee),
      }),
    });
    if (res.ok) {
      setFeedback('Laboratory profile & Google Maps coordinates saved.');
      await loadDashboard();
    }
  };

  const handleAddService = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    const res = await apiFetch('/api/lab-admin/services', {
      method: 'POST',
      body: JSON.stringify({
        serviceKey: newSvc.serviceKey,
        name: newSvc.name,
        description: newSvc.description,
        priceInr: Number(newSvc.priceInr),
        processingDays: Number(newSvc.processingDays),
      }),
    });
    if (res.ok) {
      setNewSvc({ serviceKey: 'custom', name: '', description: '', priceInr: '300', processingDays: '2' });
      setFeedback('Testing service added.');
      await loadDashboard();
    }
  };

  const handleDeleteService = async (id: number) => {
    await apiFetch(`/api/lab-admin/services/${id}`, { method: 'DELETE' });
    await loadDashboard();
  };

  const handleUpdateServicePrice = async (svc: LabService, nextPrice: number) => {
    await apiFetch(`/api/lab-admin/services/${svc.id}`, {
      method: 'PUT',
      body: JSON.stringify({ priceInr: nextPrice }),
    });
    setFeedback(`Updated price for ${svc.name} to ₹${nextPrice}.`);
    await loadDashboard();
  };

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/lab-admin/slots', {
      method: 'POST',
      body: JSON.stringify({
        slotDate: newSlot.slotDate,
        timeSlot: newSlot.timeSlot,
        maxCapacity: Number(newSlot.maxCapacity),
      }),
    });
    if (res.ok) {
      setFeedback('Appointment slot added.');
      await loadDashboard();
    }
  };

  const handleToggleSlotBlock = async (slot: AppointmentSlot) => {
    await apiFetch(`/api/lab-admin/slots/${slot.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isBlocked: !slot.isBlocked }),
    });
    await loadDashboard();
  };

  const handleStatusChange = async (apptId: number, status: string) => {
    setFeedback('');
    const res = await apiFetch(`/api/appointments/${apptId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({
        status,
        notes: `Updated to ${status.replace(/_/g, ' ')} by laboratory team.`,
      }),
    });
    if (res.ok) {
      setFeedback(`Updated appointment status to ${status.replace(/_/g, ' ')}. Farmer notified.`);
      await loadDashboard();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setReportForm((prev) => ({
          ...prev,
          documentName: file.name,
          documentData: reader.result as string,
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUploadReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    const res = await apiFetch('/api/reports', {
      method: 'POST',
      body: JSON.stringify({
        ...reportForm,
        appointmentId: Number(reportForm.appointmentId),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error || 'Report upload failed.');
      return;
    }
    setFeedback(`Published report ${data.report.reportCode}! Farmer notified.`);
    setReportForm((prev) => ({
      ...prev,
      observations: '',
      recommendations: '',
      documentName: '',
      documentData: '',
    }));
    await loadDashboard();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside className="lg:col-span-3 bg-white rounded-2xl border border-[#244333]/10 p-5 space-y-5">
          <div>
            <div className="text-xs text-[#246B45] font-semibold">
              Laboratory Admin {lab?.verified ? '· Verified' : '· Pending'}
            </div>
            <div className="font-display text-lg font-bold text-[#244333] mt-0.5">
              {lab?.name || user.fullName}
            </div>
            <div className="text-xs text-[#244333]/65">{lab?.city || user.email}</div>
          </div>

          <nav className="space-y-1 text-sm font-medium">
            {[
              { id: 'lab-dashboard' as PageId, label: 'Lab Dashboard & Profile', icon: Building2 },
              { id: 'lab-services' as PageId, label: 'Manage Services & Slots', icon: FlaskConical },
              { id: 'lab-appointments' as PageId, label: 'Manage Appointments', icon: ClipboardList },
              { id: 'lab-upload-report' as PageId, label: 'Upload Soil Reports', icon: FileUp },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-left cursor-pointer ${
                    activeView === item.id
                      ? 'bg-[#246B45] text-white font-semibold'
                      : 'text-[#244333]/80 hover:bg-[#FAF8EF]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={async () => {
              await logout();
              onNavigate('home');
            }}
            className="w-full py-2 rounded-lg border border-[#244333]/15 text-xs font-semibold text-[#244333]/80 hover:bg-[#FAF8EF] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </aside>

        <main className="lg:col-span-9 space-y-6">
          {feedback && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          {loading ? (
            <div className="h-64 rounded-xl bg-white border border-[#244333]/10 animate-pulse" />
          ) : (
            <>
              {activeView === 'lab-dashboard' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div className="bg-white rounded-xl border border-[#244333]/10 p-4">
                      <div className="text-xs text-[#244333]/65">Appointments</div>
                      <div className="font-mono-num text-2xl font-bold text-[#244333] mt-1">
                        {appointments.length}
                      </div>
                    </div>
                    <div className="bg-white rounded-xl border border-[#244333]/10 p-4">
                      <div className="text-xs text-[#244333]/65">Pending Approval</div>
                      <div className="font-mono-num text-2xl font-bold text-amber-700 mt-1">
                        {appointments.filter((a) => a.status === 'requested').length}
                      </div>
                    </div>
                    <div className="bg-white rounded-xl border border-[#244333]/10 p-4">
                      <div className="text-xs text-[#244333]/65">Active Services</div>
                      <div className="font-mono-num text-2xl font-bold text-[#246B45] mt-1">
                        {services.length}
                      </div>
                    </div>
                    <div className="bg-white rounded-xl border border-[#244333]/10 p-4">
                      <div className="text-xs text-[#244333]/65">Published Reports</div>
                      <div className="font-mono-num text-2xl font-bold text-[#244333] mt-1">
                        {reports.length}
                      </div>
                    </div>
                  </div>

                  <form
                    onSubmit={handleSaveLabProfile}
                    className="bg-white rounded-xl border border-[#244333]/10 p-6 space-y-4"
                  >
                    <h2 className="font-display text-xl font-bold text-[#244333]">
                      Manage Laboratory Profile & Google Maps Coordinates
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold mb-1">Laboratory Name</label>
                        <input
                          type="text"
                          value={labForm.name}
                          onChange={(e) => setLabForm({ ...labForm, name: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-sm"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold mb-1">Street Address</label>
                        <input
                          type="text"
                          value={labForm.address}
                          onChange={(e) => setLabForm({ ...labForm, address: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">City</label>
                        <input
                          type="text"
                          value={labForm.city}
                          onChange={(e) => setLabForm({ ...labForm, city: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">PIN Code</label>
                        <input
                          type="text"
                          value={labForm.pinCode}
                          onChange={(e) => setLabForm({ ...labForm, pinCode: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-sm font-mono-num"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Operating Hours</label>
                        <input
                          type="text"
                          value={labForm.operatingHours}
                          onChange={(e) => setLabForm({ ...labForm, operatingHours: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Contact Phone</label>
                        <input
                          type="text"
                          value={labForm.phone}
                          onChange={(e) => setLabForm({ ...labForm, phone: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-sm font-mono-num"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Latitude (Google Maps)</label>
                        <input
                          type="number"
                          step="0.0001"
                          value={labForm.latitude}
                          onChange={(e) => setLabForm({ ...labForm, latitude: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-sm font-mono-num"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Longitude (Google Maps)</label>
                        <input
                          type="number"
                          step="0.0001"
                          value={labForm.longitude}
                          onChange={(e) => setLabForm({ ...labForm, longitude: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-sm font-mono-num"
                        />
                      </div>
                      <div className="flex items-center gap-2 pt-2">
                        <input
                          type="checkbox"
                          checked={labForm.supportsSampleCollection}
                          onChange={(e) =>
                            setLabForm({ ...labForm, supportsSampleCollection: e.target.checked })
                          }
                        />
                        <span className="text-xs font-semibold">Offer Farm Sample Collection</span>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Sample Pickup Fee (₹)</label>
                        <input
                          type="number"
                          value={labForm.sampleCollectionFee}
                          onChange={(e) =>
                            setLabForm({ ...labForm, sampleCollectionFee: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-sm font-mono-num"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="px-6 py-2.5 rounded-xl bg-[#246B45] text-white text-sm font-semibold hover:bg-[#1e5939] cursor-pointer"
                    >
                      Save Laboratory Settings
                    </button>
                  </form>
                </div>
              )}

              {activeView === 'lab-services' && (
                <div className="space-y-6">
                  <div className="bg-white rounded-xl border border-[#244333]/10 p-6 space-y-4">
                    <h2 className="font-display text-xl font-bold text-[#244333]">
                      Configured Testing Services & Prices
                    </h2>
                    <div className="divide-y divide-[#244333]/10">
                      {services.map((svc) => (
                        <div key={svc.id} className="py-3 flex flex-wrap items-center justify-between gap-4">
                          <div>
                            <div className="font-semibold text-sm text-[#244333]">{svc.name}</div>
                            <div className="text-xs text-[#244333]/70">
                              {svc.processingDays} days turnaround · {svc.description}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono-num font-bold text-sm text-[#246B45]">
                              ₹{svc.priceInr}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleUpdateServicePrice(svc, svc.priceInr + 20)}
                              className="px-2.5 py-1 rounded border border-[#244333]/20 text-xs cursor-pointer"
                            >
                              +₹20
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteService(svc.id)}
                              className="p-1.5 rounded text-red-600 hover:bg-red-50 cursor-pointer"
                              aria-label="Remove service"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <form onSubmit={handleAddService} className="pt-4 border-t border-[#244333]/10 grid grid-cols-1 sm:grid-cols-12 gap-3">
                      <input
                        type="text"
                        required
                        placeholder="New Service Name"
                        value={newSvc.name}
                        onChange={(e) => setNewSvc({ ...newSvc, name: e.target.value })}
                        className="sm:col-span-4 px-3 py-2 rounded-lg border border-[#244333]/20 text-sm"
                      />
                      <input
                        type="text"
                        required
                        placeholder="Description"
                        value={newSvc.description}
                        onChange={(e) => setNewSvc({ ...newSvc, description: e.target.value })}
                        className="sm:col-span-4 px-3 py-2 rounded-lg border border-[#244333]/20 text-sm"
                      />
                      <input
                        type="number"
                        required
                        placeholder="Price ₹"
                        value={newSvc.priceInr}
                        onChange={(e) => setNewSvc({ ...newSvc, priceInr: e.target.value })}
                        className="sm:col-span-2 px-3 py-2 rounded-lg border border-[#244333]/20 text-sm font-mono-num"
                      />
                      <button
                        type="submit"
                        className="sm:col-span-2 py-2 px-3 rounded-lg bg-[#246B45] text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add
                      </button>
                    </form>
                  </div>

                  {/* Manage Appointment Slots */}
                  <div className="bg-white rounded-xl border border-[#244333]/10 p-6 space-y-4">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-[#246B45]" />
                      <h2 className="font-display text-lg font-bold text-[#244333]">
                        Manage Appointment Slots
                      </h2>
                    </div>

                    <form onSubmit={handleAddSlot} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <input
                        type="date"
                        value={newSlot.slotDate}
                        onChange={(e) => setNewSlot({ ...newSlot, slotDate: e.target.value })}
                        className="px-3 py-2 rounded-lg border border-[#244333]/20 text-sm font-mono-num"
                      />
                      <input
                        type="text"
                        value={newSlot.timeSlot}
                        onChange={(e) => setNewSlot({ ...newSlot, timeSlot: e.target.value })}
                        className="px-3 py-2 rounded-lg border border-[#244333]/20 text-sm"
                      />
                      <input
                        type="number"
                        min={1}
                        value={newSlot.maxCapacity}
                        onChange={(e) => setNewSlot({ ...newSlot, maxCapacity: e.target.value })}
                        className="px-3 py-2 rounded-lg border border-[#244333]/20 text-sm font-mono-num"
                      />
                      <button
                        type="submit"
                        className="py-2 px-4 rounded-lg bg-[#246B45] text-white text-xs font-semibold cursor-pointer"
                      >
                        Add Time Slot
                      </button>
                    </form>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto">
                      {slots.slice(0, 12).map((s) => (
                        <div
                          key={s.id}
                          className="p-3 rounded-lg border border-[#244333]/15 flex items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <div className="font-mono-num font-semibold">{s.slotDate}</div>
                            <div className="text-[#244333]/70">{s.timeSlot}</div>
                            <div className="text-[11px]">
                              {s.bookedCount}/{s.maxCapacity} booked
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleSlotBlock(s)}
                            className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                              s.isBlocked
                                ? 'bg-red-100 text-red-800'
                                : 'bg-[#FAF8EF] border border-[#244333]/20 text-[#244333]'
                            }`}
                          >
                            {s.isBlocked ? 'Unblock' : 'Block'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeView === 'lab-appointments' && (
                <div className="bg-white rounded-xl border border-[#244333]/10 p-6 space-y-5">
                  <h2 className="font-display text-xl font-bold text-[#244333]">
                    Appointment Requests & Sample Workflow
                  </h2>
                  {appointments.length === 0 ? (
                    <p className="text-sm text-[#244333]/70">No appointments received yet.</p>
                  ) : (
                    <div className="space-y-4">
                      {appointments.map((appt) => (
                        <div
                          key={appt.id}
                          className="p-4 rounded-xl border border-[#244333]/15 bg-[#FAF8EF]/40 space-y-3"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <div className="font-mono-num text-xs font-bold text-[#246B45]">
                                {appt.bookingCode} · {appt.sampleCode} · {appt.appointmentDate} ({appt.timeSlot})
                              </div>
                              <div className="font-display font-bold text-base text-[#244333] mt-0.5">
                                {appt.farmerName} ({appt.mobileNumber})
                              </div>
                              <div className="text-xs text-[#244333]/75">
                                {appt.villageDistrict} · {appt.serviceName} · {appt.sampleCount} sample(s) ·{' '}
                                {appt.collectionType === 'home_collection' ? 'Farm Pickup' : 'Lab Visit'}
                              </div>
                            </div>
                            <span className="text-xs font-bold capitalize px-3 py-1 rounded-lg bg-white border border-[#244333]/15">
                              {appt.status.replace(/_/g, ' ')}
                            </span>
                          </div>

                          <div className="flex flex-wrap gap-2 pt-1">
                            {appt.status === 'requested' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleStatusChange(appt.id, 'confirmed')}
                                  className="px-3 py-1.5 rounded-lg bg-[#246B45] text-white text-xs font-semibold cursor-pointer"
                                >
                                  Accept Booking
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleStatusChange(appt.id, 'rejected')}
                                  className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer"
                                >
                                  Reject
                                </button>
                              </>
                            )}
                            {['confirmed', 'sample_pending', 'sample_received', 'testing_in_progress', 'report_generated'].map(
                              (st) => (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() => handleStatusChange(appt.id, st)}
                                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                                    appt.status === st
                                      ? 'bg-[#246B45] text-white border-[#246B45]'
                                      : 'bg-white text-[#244333] border-[#244333]/20 hover:bg-[#FAF8EF]'
                                  }`}
                                >
                                  {st.replace(/_/g, ' ')}
                                </button>
                              )
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setReportForm((prev) => ({
                                  ...prev,
                                  appointmentId: String(appt.id),
                                }));
                                onNavigate('lab-upload-report');
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#E8B94F] text-[#244333] text-xs font-bold cursor-pointer"
                            >
                              Enter Lab Results
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeView === 'lab-upload-report' && (
                <form
                  onSubmit={handleUploadReport}
                  className="bg-white rounded-xl border border-[#244333]/10 p-6 sm:p-8 space-y-5"
                >
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#244333]">
                      Upload Verified Soil Testing Report
                    </h2>
                    <p className="text-xs text-[#244333]/70 mt-1">
                      Enter exact laboratory instrument measurements. Results immediately unlock the farmer’s Digital Soil Health Card and QR code.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1">Select Appointment *</label>
                    <select
                      required
                      value={reportForm.appointmentId}
                      onChange={(e) => setReportForm({ ...reportForm, appointmentId: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm bg-white"
                    >
                      <option value="">Choose an active appointment...</option>
                      {appointments
                        .filter((a) => a.status !== 'rejected')
                        .map((a) => (
                          <option key={a.id} value={String(a.id)}>
                            {a.bookingCode} — {a.farmerName} ({a.serviceName} · {a.status})
                          </option>
                        ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    {[
                      { key: 'phLevel', label: 'Soil pH *' },
                      { key: 'ecDsM', label: 'EC (dS/m) *' },
                      { key: 'nitrogenKgHa', label: 'N (kg/ha) *' },
                      { key: 'phosphorusKgHa', label: 'P (kg/ha) *' },
                      { key: 'potassiumKgHa', label: 'K (kg/ha) *' },
                      { key: 'organicCarbonPct', label: 'OC (%) *' },
                      { key: 'zincPpm', label: 'Zinc (ppm)' },
                      { key: 'boronPpm', label: 'Boron (ppm)' },
                      { key: 'ironPpm', label: 'Iron (ppm)' },
                      { key: 'sulphurPpm', label: 'Sulphur (ppm)' },
                    ].map((field) => (
                      <div key={field.key}>
                        <label className="block text-xs font-semibold mb-1">{field.label}</label>
                        <input
                          type="number"
                          step="0.01"
                          required={field.label.includes('*')}
                          value={reportForm[field.key as keyof typeof reportForm]}
                          onChange={(e) =>
                            setReportForm({ ...reportForm, [field.key]: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-sm font-mono-num"
                        />
                      </div>
                    ))}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1">Laboratory Observations *</label>
                    <textarea
                      rows={3}
                      required
                      value={reportForm.observations}
                      onChange={(e) => setReportForm({ ...reportForm, observations: e.target.value })}
                      placeholder="Summarize soil reaction, salinity, organic matter, and nutrient balance..."
                      className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1">Agronomist Recommendations *</label>
                    <textarea
                      rows={3}
                      required
                      value={reportForm.recommendations}
                      onChange={(e) => setReportForm({ ...reportForm, recommendations: e.target.value })}
                      placeholder="Specify organic amendments, basal splits, or micronutrient guidance..."
                      className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Recommended Crops</label>
                      <input
                        type="text"
                        value={reportForm.recommendedCrops}
                        onChange={(e) =>
                          setReportForm({ ...reportForm, recommendedCrops: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Attach Signed Lab PDF (Optional, max 4 MB)
                      </label>
                      <input
                        type="file"
                        accept="application/pdf,image/*"
                        onChange={handleFileChange}
                        className="w-full text-xs text-[#244333]/75 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-[#FAF8EF] file:font-semibold"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="px-6 py-3 rounded-xl bg-[#246B45] text-white text-sm font-semibold hover:bg-[#1e5939] cursor-pointer"
                  >
                    Publish Verified Report & Notify Farmer
                  </button>
                </form>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
};
