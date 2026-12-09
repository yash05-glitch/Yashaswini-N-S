import React, { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Database,
  Eye,
  FileCheck2,
  LogOut,
  MessageSquare,
  Pencil,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { Appointment, Laboratory, PageId, SupportTicket } from '../types/soilcare.ts';

interface SuperAdminWorkspaceProps {
  onNavigate: (page: PageId, params?: Record<string, string>) => void;
}

interface OverviewStats {
  totalFarmers: number;
  totalLabs: number;
  verifiedLabs: number;
  totalAppointments: number;
  completedReports: number;
  openTickets: number;
}

interface AdminFarmerRow {
  userId: number;
  fullName: string;
  email: string;
  phone: string | null;
  isDemo: boolean;
  createdAt: string;
  village: string | null;
  district: string | null;
  landAreaAcres: number | null;
  primaryCrops: string | null;
}

type AdminTab = 'appointments' | 'labs' | 'farmers' | 'tickets';

const BOOKING_STATUS_OPTIONS: Array<{ value: Appointment['status']; label: string }> = [
  { value: 'requested', label: 'Requested' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'sample_pending', label: 'Sample Collection Pending' },
  { value: 'sample_received', label: 'Sample Received' },
  { value: 'testing_in_progress', label: 'Testing in Progress' },
  { value: 'report_generated', label: 'Report Generated' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'rejected', label: 'Rejected' },
];

function getStatusColorClasses(status: Appointment['status']): string {
  switch (status) {
    case 'completed':
    case 'confirmed':
      return 'bg-[#246B45]/10 text-[#246B45] border-[#246B45]/25';
    case 'cancelled':
    case 'rejected':
      return 'bg-red-50 text-red-700 border-red-200';
    case 'testing_in_progress':
    case 'sample_received':
    case 'report_generated':
      return 'bg-[#E8B94F]/20 text-[#244333] border-[#E8B94F]/40';
    default:
      return 'bg-[#FAF8EF] text-[#244333]/85 border-[#244333]/20';
  }
}

export const SuperAdminWorkspace: React.FC<SuperAdminWorkspaceProps> = ({ onNavigate }) => {
  const { user, apiFetch, logout, loginDemoAccount } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('appointments');
  const [stats, setStats] = useState<OverviewStats>({
    totalFarmers: 0,
    totalLabs: 0,
    verifiedLabs: 0,
    totalAppointments: 0,
    completedReports: 0,
    openTickets: 0,
  });
  const [farmers, setFarmers] = useState<AdminFarmerRow[]>([]);
  const [labs, setLabs] = useState<Laboratory[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [supabaseMeta, setSupabaseMeta] = useState<{ count: number; error: string | null }>({
    count: 0,
    error: null,
  });
  const [loading, setLoading] = useState(true);
  const [refreshingBookings, setRefreshingBookings] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [ticketReplies, setTicketReplies] = useState<Record<number, string>>({});
  const [ticketStatuses, setTicketStatuses] = useState<Record<number, 'open' | 'in_review' | 'resolved'>>({});
  const [busyId, setBusyId] = useState<number | string | null>(null);

  const [viewingBooking, setViewingBooking] = useState<Appointment | null>(null);
  const [editingBooking, setEditingBooking] = useState<Appointment | null>(null);
  const [cancellingBooking, setCancellingBooking] = useState<Appointment | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [savingBooking, setSavingBooking] = useState(false);

  const [editForm, setEditForm] = useState({
    farmerName: '',
    mobileNumber: '',
    villageDistrict: '',
    farmLocation: '',
    landArea: '',
    currentCrop: '',
    preferredCrop: '',
    appointmentDate: '',
    timeSlot: '',
    sampleCount: '1',
    collectionType: 'lab_visit' as 'lab_visit' | 'home_collection',
    priceInr: '0',
    status: 'requested' as Appointment['status'],
    rejectionReason: '',
    instructions: '',
  });

  const loadOverview = useCallback(async () => {
    if (!user || user.role !== 'super_admin') return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await apiFetch('/api/super-admin/overview');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to load platform administration overview.');
      setStats(
        data.stats || {
          totalFarmers: 0,
          totalLabs: 0,
          verifiedLabs: 0,
          totalAppointments: 0,
          completedReports: 0,
          openTickets: 0,
        }
      );
      setFarmers(data.farmers || []);
      setLabs(data.laboratories || []);
      setAppointments(data.appointments || []);
      setSupabaseMeta(data.supabaseMeta || { count: 0, error: null });
      const ticketList: SupportTicket[] = data.tickets || [];
      setTickets(ticketList);
      const replySeed: Record<number, string> = {};
      const statusSeed: Record<number, 'open' | 'in_review' | 'resolved'> = {};
      ticketList.forEach((tk) => {
        replySeed[tk.id] = tk.adminReply || '';
        statusSeed[tk.id] = tk.status;
      });
      setTicketReplies(replySeed);
      setTicketStatuses(statusSeed);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to fetch super admin overview.');
    } finally {
      setLoading(false);
    }
  }, [user, apiFetch]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const refreshBookingsFromDb = async () => {
    setRefreshingBookings(true);
    setErrorMsg('');
    try {
      const res = await apiFetch('/api/super-admin/bookings');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to retrieve bookings.');
      const list: Appointment[] = data.bookings || [];
      setAppointments(list);
      setStats((prev) => ({ ...prev, totalAppointments: list.length }));
      setSupabaseMeta({
        count: data.supabaseCount ?? 0,
        error: data.supabaseError || null,
      });
      setFeedback(`Retrieved ${list.length} appointment records from database.`);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to refresh bookings.');
    } finally {
      setRefreshingBookings(false);
    }
  };

  if (!user || user.role !== 'super_admin') {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-5">
        <ShieldAlert className="w-10 h-10 text-[#246B45] mx-auto" />
        <h2 className="font-display text-2xl font-bold text-[#244333]">Admin Panel Sign In Required</h2>
        <p className="text-sm text-[#244333]/75">
          Sign in with your Super Admin account to view, edit, and cancel appointments stored in your database.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => void loginDemoAccount('super_admin')}
            className="px-5 py-2.5 rounded-lg bg-[#E8B94F] text-[#244333] text-sm font-semibold hover:bg-[#dfb043] cursor-pointer"
          >
            One-Click Super Admin Demo
          </button>
          <button
            type="button"
            onClick={() => onNavigate('auth')}
            className="px-5 py-2.5 rounded-lg bg-[#246B45] text-white text-sm font-semibold hover:bg-[#1e5939] cursor-pointer"
          >
            Sign In with Email / Google
          </button>
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="px-5 py-2.5 rounded-lg border border-[#244333]/20 text-sm font-semibold text-[#244333] cursor-pointer"
          >
            Back Home
          </button>
        </div>
      </div>
    );
  }

  const openEditModal = (appt: Appointment) => {
    setEditingBooking(appt);
    setEditForm({
      farmerName: appt.farmerName || '',
      mobileNumber: appt.mobileNumber || '',
      villageDistrict: appt.villageDistrict || '',
      farmLocation: appt.farmLocation || '',
      landArea: appt.landArea || '',
      currentCrop: appt.currentCrop || '',
      preferredCrop: appt.preferredCrop || '',
      appointmentDate: appt.appointmentDate || '',
      timeSlot: appt.timeSlot || '',
      sampleCount: String(appt.sampleCount || 1),
      collectionType: appt.collectionType === 'home_collection' ? 'home_collection' : 'lab_visit',
      priceInr: String(appt.priceInr ?? 0),
      status: appt.status,
      rejectionReason: appt.rejectionReason || '',
      instructions: appt.instructions || '',
    });
  };

  const handleSaveBookingEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBooking) return;
    setSavingBooking(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await apiFetch(
        `/api/super-admin/bookings/${encodeURIComponent(editingBooking.bookingCode)}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            farmerName: editForm.farmerName,
            mobileNumber: editForm.mobileNumber,
            villageDistrict: editForm.villageDistrict,
            farmLocation: editForm.farmLocation,
            landArea: editForm.landArea,
            currentCrop: editForm.currentCrop,
            preferredCrop: editForm.preferredCrop,
            appointmentDate: editForm.appointmentDate,
            timeSlot: editForm.timeSlot,
            sampleCount: Number(editForm.sampleCount) || 1,
            collectionType: editForm.collectionType,
            priceInr: Number(editForm.priceInr) || 0,
            status: editForm.status,
            rejectionReason: editForm.rejectionReason,
            instructions: editForm.instructions,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update booking.');
      setFeedback(
        `Booking ${editingBooking.bookingCode} updated${
          data.supabaseUpdated ? ' and synced to Supabase.' : '.'
        }`
      );
      setEditingBooking(null);
      await loadOverview();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save booking changes.');
    } finally {
      setSavingBooking(false);
    }
  };

  const handleQuickStatusChange = async (
    appt: Appointment,
    nextStatus: Appointment['status']
  ) => {
    setBusyId(appt.bookingCode);
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await apiFetch(
        `/api/super-admin/bookings/${encodeURIComponent(appt.bookingCode)}`,
        {
          method: 'PUT',
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to update booking status.');
      setFeedback(
        `Appointment ${appt.bookingCode} marked as ${nextStatus.replace(/_/g, ' ')}.`
      );
      if (viewingBooking?.bookingCode === appt.bookingCode) {
        setViewingBooking((prev) => (prev ? { ...prev, status: nextStatus } : null));
      }
      await loadOverview();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmCancelBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancellingBooking) return;
    setSavingBooking(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await apiFetch(
        `/api/super-admin/bookings/${encodeURIComponent(cancellingBooking.bookingCode)}/cancel`,
        {
          method: 'POST',
          body: JSON.stringify({
            reason: cancelReason.trim() || 'Cancelled by administrator from dashboard',
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not cancel booking.');
      setFeedback(
        `Appointment ${cancellingBooking.bookingCode} has been cancelled${
          data.supabaseUpdated ? ' in Supabase and SoilCare.' : '.'
        }`
      );
      setCancellingBooking(null);
      setCancelReason('');
      setViewingBooking(null);
      await loadOverview();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to cancel booking.');
    } finally {
      setSavingBooking(false);
    }
  };

  const handleToggleVerify = async (lab: Laboratory) => {
    setBusyId(lab.id);
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await apiFetch(`/api/super-admin/labs/${lab.id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ verified: !lab.verified }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update verification status.');
      setFeedback(
        `${lab.name} is now ${!lab.verified ? 'verified and live for farmers' : 'marked pending verification'}.`
      );
      await loadOverview();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Verification update failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteLab = async (labId: number) => {
    setBusyId(labId);
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await apiFetch(`/api/super-admin/labs/${labId}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not remove laboratory.');
      setConfirmDeleteId(null);
      setFeedback('Laboratory listing removed from directory.');
      await loadOverview();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete laboratory.');
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateTicket = async (ticketId: number) => {
    setBusyId(ticketId);
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await apiFetch(`/api/super-admin/tickets/${ticketId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: ticketStatuses[ticketId] || 'resolved',
          adminReply: ticketReplies[ticketId] || '',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to update ticket.');
      setFeedback(`Support ticket #${ticketId} updated.`);
      await loadOverview();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Ticket update failed.');
    } finally {
      setBusyId(null);
    }
  };

  const query = searchTerm.trim().toLowerCase();

  const filteredLabs = labs.filter(
    (l) =>
      !query ||
      l.name.toLowerCase().includes(query) ||
      l.city.toLowerCase().includes(query) ||
      l.district.toLowerCase().includes(query) ||
      l.pinCode.includes(query)
  );

  const filteredFarmers = farmers.filter(
    (f) =>
      !query ||
      f.fullName.toLowerCase().includes(query) ||
      f.email.toLowerCase().includes(query) ||
      (f.village || '').toLowerCase().includes(query) ||
      (f.district || '').toLowerCase().includes(query)
  );

  const filteredAppointments = appointments.filter((a) => {
    const matchesStatus = statusFilter === 'all' || a.status === statusFilter;
    const matchesText =
      !query ||
      a.bookingCode.toLowerCase().includes(query) ||
      (a.sampleCode || '').toLowerCase().includes(query) ||
      a.farmerName.toLowerCase().includes(query) ||
      a.mobileNumber.toLowerCase().includes(query) ||
      a.villageDistrict.toLowerCase().includes(query) ||
      (a.labName || '').toLowerCase().includes(query) ||
      a.serviceName.toLowerCase().includes(query) ||
      a.status.toLowerCase().includes(query);
    return matchesStatus && matchesText;
  });

  const filteredTickets = tickets.filter(
    (tk) =>
      !query ||
      tk.subject.toLowerCase().includes(query) ||
      tk.senderName.toLowerCase().includes(query) ||
      tk.message.toLowerCase().includes(query) ||
      tk.category.toLowerCase().includes(query)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#244333]/10">
        <div>
          <p className="text-xs font-semibold text-[#246B45]">
            Admin Booking & Platform Console {user.isDemo ? '· Demo Super Admin' : ''}
          </p>
          <h1 className="font-display text-3xl font-bold text-[#244333] tracking-tight">
            SoilCare Admin Dashboard
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={refreshingBookings}
            onClick={refreshBookingsFromDb}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#246B45] text-white text-xs font-semibold hover:bg-[#1e5939] cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshingBookings ? 'animate-spin' : ''}`} />
            Sync Database
          </button>
          <button
            type="button"
            onClick={() => logout().then(() => onNavigate('home'))}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#244333]/20 text-xs font-semibold text-[#244333] hover:bg-white cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Platform KPI Summary */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: 'Total Bookings', val: stats.totalAppointments, icon: Calendar },
          { label: 'Supabase Rows', val: supabaseMeta.count, icon: Database },
          { label: 'Registered Farmers', val: stats.totalFarmers, icon: Users },
          { label: 'Verified Labs', val: `${stats.verifiedLabs}/${stats.totalLabs}`, icon: ShieldCheck },
          { label: 'Published Reports', val: stats.completedReports, icon: FileCheck2 },
          { label: 'Open Tickets', val: stats.openTickets, icon: MessageSquare },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="bg-white rounded-xl border border-[#244333]/10 p-4 space-y-1">
              <div className="flex items-center justify-between text-[#244333]/65 text-xs">
                <span>{kpi.label}</span>
                <Icon className="w-4 h-4 text-[#246B45]" />
              </div>
              <div className="font-mono-num text-2xl font-bold text-[#244333]">{kpi.val}</div>
            </div>
          );
        })}
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-[#246B45]/10 border border-[#246B45]/25 text-xs font-semibold text-[#246B45]">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Tabs + Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'appointments', label: `Bookings (${appointments.length})` },
              { id: 'labs', label: `Laboratories (${labs.length})` },
              { id: 'farmers', label: `Farmers (${farmers.length})` },
              { id: 'tickets', label: `Complaints & Feedback (${tickets.length})` },
            ] as Array<{ id: AdminTab; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#246B45] text-white'
                  : 'bg-white border border-[#244333]/15 text-[#244333] hover:bg-[#FAF8EF]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          {activeTab === 'appointments' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#244333]/20 bg-white text-xs font-medium text-[#244333]"
            >
              <option value="all">All Statuses</option>
              {BOOKING_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          )}
          <div className="relative flex-1 sm:w-72">
            <Search className="w-4 h-4 text-[#244333]/45 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={
                activeTab === 'appointments'
                  ? 'Search booking ID, farmer, phone, lab...'
                  : 'Filter current view...'
              }
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#244333]/20 bg-white text-xs"
            />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="h-64 rounded-2xl bg-white border border-[#244333]/10 animate-pulse" />
      ) : activeTab === 'appointments' ? (
        <div className="space-y-4">
          {/* Supabase Connection Banner */}
          <div className="bg-white rounded-xl border border-[#244333]/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-[#244333]">
              <Database className="w-4 h-4 text-[#246B45]" />
              {supabaseMeta.error ? (
                <span className="text-amber-800">
                  Supabase notice: {supabaseMeta.error} (showing local SoilCare records)
                </span>
              ) : (
                <span>
                  Live Supabase database connected ·{' '}
                  <strong className="font-mono-num">{supabaseMeta.count}</strong> booking record(s) retrieved from Supabase
                </span>
              )}
            </div>
            <span className="text-[#244333]/65">
              Showing <strong className="font-mono-num">{filteredAppointments.length}</strong> of{' '}
              <strong className="font-mono-num">{appointments.length}</strong> appointments
            </span>
          </div>

          <div className="bg-white rounded-xl border border-[#244333]/10 overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#244333]/10 bg-[#FAF8EF]/70 text-xs font-semibold text-[#244333]/75">
                  <th className="px-4 py-3">Booking / Sample</th>
                  <th className="px-4 py-3">Farmer & Contact</th>
                  <th className="px-4 py-3">Laboratory & Service</th>
                  <th className="px-4 py-3">Date & Slot</th>
                  <th className="px-4 py-3">Fee</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Manage Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#244333]/10">
                {filteredAppointments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-sm text-[#244333]/65">
                      No appointments match your current filter.
                    </td>
                  </tr>
                ) : (
                  filteredAppointments.map((a) => {
                    const isTerminal =
                      a.status === 'cancelled' ||
                      a.status === 'rejected' ||
                      a.status === 'completed';
                    return (
                      <tr key={a.bookingCode} className="hover:bg-[#FAF8EF]/40">
                        <td className="px-4 py-3 align-top">
                          <div className="font-mono-num font-bold text-xs text-[#246B45]">
                            {a.bookingCode}
                          </div>
                          {a.sampleCode && (
                            <div className="font-mono-num text-[11px] text-[#244333]/65 mt-0.5">
                              {a.sampleCode}
                            </div>
                          )}
                          {a.source && (
                            <div className="text-[10px] text-[#244333]/55 mt-0.5">
                              {a.source === 'both'
                                ? 'Supabase + Local'
                                : a.source === 'supabase'
                                  ? 'Supabase DB'
                                  : 'Local DB'}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs align-top">
                          <div className="font-semibold text-[#244333]">{a.farmerName}</div>
                          <div className="font-mono-num text-[#244333]/75">{a.mobileNumber}</div>
                          <div className="text-[#244333]/65">{a.villageDistrict}</div>
                        </td>
                        <td className="px-4 py-3 text-xs align-top">
                          <div className="font-semibold text-[#244333]">{a.labName}</div>
                          <div className="text-[#244333]/75">{a.serviceName}</div>
                          <div className="text-[11px] text-[#244333]/60 mt-0.5">
                            {a.sampleCount} sample(s) ·{' '}
                            {a.collectionType === 'home_collection' ? 'Field Pickup' : 'Lab Drop-off'}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono-num text-xs align-top">
                          <div className="font-semibold text-[#244333]">{a.appointmentDate}</div>
                          <div className="text-[#244333]/65">{a.timeSlot}</div>
                        </td>
                        <td className="px-4 py-3 font-mono-num text-xs font-semibold align-top">
                          ₹{a.priceInr}
                        </td>
                        <td className="px-4 py-3 align-top">
                          <span
                            className={`inline-block px-2.5 py-1 rounded-md border text-[11px] font-semibold capitalize ${getStatusColorClasses(
                              a.status
                            )}`}
                          >
                            {a.status.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right align-top">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setViewingBooking(a)}
                              title="View booking details"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#244333]/20 text-xs font-semibold text-[#244333] hover:bg-[#FAF8EF] cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(a)}
                              title="Edit appointment"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#246B45]/10 text-xs font-semibold text-[#246B45] hover:bg-[#246B45]/20 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            {!isTerminal && (
                              <button
                                type="button"
                                onClick={() => {
                                  setCancellingBooking(a);
                                  setCancelReason('');
                                }}
                                title="Cancel appointment"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                Cancel
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeTab === 'labs' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredLabs.map((lab) => (
            <div
              key={lab.id}
              className="bg-white rounded-xl border border-[#244333]/10 p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-[#246B45]">
                      {lab.verified ? 'Verified Laboratory' : 'Pending Verification'}
                      {lab.isDemo ? ' · Demo Listing' : ''}
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#244333] mt-0.5">{lab.name}</h3>
                  </div>
                  <span className="font-mono-num text-xs text-[#244333]/70">{lab.code}</span>
                </div>
                <p className="text-xs text-[#244333]/75">
                  {lab.address}, {lab.city}, {lab.district} - {lab.pinCode}
                </p>
                <div className="flex flex-wrap gap-4 text-xs text-[#244333]/70 pt-1">
                  <span>Accreditation: {lab.accreditation}</span>
                  <span className="font-mono-num">Phone: {lab.phone}</span>
                  <span className="font-mono-num">
                    Rating: {lab.ratingAvg.toFixed(1)} ({lab.reviewCount})
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#244333]/10">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyId === lab.id}
                    onClick={() => handleToggleVerify(lab)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      lab.verified
                        ? 'border border-[#244333]/20 text-[#244333] hover:bg-[#FAF8EF]'
                        : 'bg-[#246B45] text-white hover:bg-[#1e5939]'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {lab.verified ? 'Unverify' : 'Verify Lab'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('lab-details', { labId: String(lab.id) })}
                    className="px-3 py-1.5 rounded-lg border border-[#244333]/20 text-xs font-semibold text-[#244333] hover:bg-[#FAF8EF] cursor-pointer"
                  >
                    View Profile
                  </button>
                </div>

                {confirmDeleteId === lab.id ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === lab.id}
                      onClick={() => handleDeleteLab(lab.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      Confirm Remove
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#244333]/20 text-xs cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(lab.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : activeTab === 'farmers' ? (
        <div className="bg-white rounded-xl border border-[#244333]/10 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#244333]/10 bg-[#FAF8EF]/70 text-xs font-semibold text-[#244333]/75">
                <th className="px-4 py-3">Farmer</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Village / District</th>
                <th className="px-4 py-3">Land Area</th>
                <th className="px-4 py-3">Primary Crops</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#244333]/10">
              {filteredFarmers.map((f) => (
                <tr key={f.userId} className="hover:bg-[#FAF8EF]/40">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#244333]">{f.fullName}</div>
                    <div className="text-xs text-[#244333]/65">
                      {f.email} {f.isDemo ? '· Demo' : ''}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono-num text-xs">{f.phone || '—'}</td>
                  <td className="px-4 py-3 text-xs">
                    {[f.village, f.district].filter(Boolean).join(', ') || 'Profile pending'}
                  </td>
                  <td className="px-4 py-3 font-mono-num text-xs">
                    {f.landAreaAcres ? `${f.landAreaAcres} Acres` : '—'}
                  </td>
                  <td className="px-4 py-3 text-xs">{f.primaryCrops || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredTickets.length === 0 ? (
            <div className="bg-white rounded-xl border border-[#244333]/10 p-8 text-center text-sm text-[#244333]/70">
              No complaints, support messages, or feedback tickets match your filter.
            </div>
          ) : (
            filteredTickets.map((tk) => (
              <div key={tk.id} className="bg-white rounded-xl border border-[#244333]/10 p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-[#246B45] uppercase">
                      {tk.category} · Ticket #{tk.id}
                    </div>
                    <h3 className="font-display text-base font-bold text-[#244333] mt-0.5">{tk.subject}</h3>
                    <p className="text-xs text-[#244333]/65">
                      From {tk.senderName} {tk.senderPhone ? `· ${tk.senderPhone}` : ''}{' '}
                      {tk.senderEmail ? `· ${tk.senderEmail}` : ''}
                    </p>
                  </div>
                  <span className="text-xs font-semibold capitalize px-2.5 py-1 rounded-md bg-[#FAF8EF] border border-[#244333]/15">
                    {tk.status.replace('_', ' ')}
                  </span>
                </div>

                <p className="text-sm text-[#244333]/85 bg-[#FAF8EF] rounded-lg p-3">{tk.message}</p>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-7">
                    <label className="block text-xs font-semibold text-[#244333]/75 mb-1">
                      Platform Admin Reply
                    </label>
                    <input
                      type="text"
                      value={ticketReplies[tk.id] ?? ''}
                      onChange={(e) =>
                        setTicketReplies((prev) => ({ ...prev, [tk.id]: e.target.value }))
                      }
                      placeholder="Write a clear response for the farmer or lab..."
                      className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-xs"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-xs font-semibold text-[#244333]/75 mb-1">Status</label>
                    <select
                      value={ticketStatuses[tk.id] || tk.status}
                      onChange={(e) =>
                        setTicketStatuses((prev) => ({
                          ...prev,
                          [tk.id]: e.target.value as 'open' | 'in_review' | 'resolved',
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-xs bg-white"
                    >
                      <option value="open">Open</option>
                      <option value="in_review">In Review</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <button
                      type="button"
                      disabled={busyId === tk.id}
                      onClick={() => handleUpdateTicket(tk.id)}
                      className="w-full py-2 rounded-lg bg-[#246B45] text-white text-xs font-semibold hover:bg-[#1e5939] cursor-pointer"
                    >
                      Save Reply
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* View Booking Details Modal */}
      {viewingBooking && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#244333]/15 max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#244333]/10">
              <div>
                <div className="font-mono-num text-xs font-bold text-[#246B45]">
                  {viewingBooking.bookingCode}
                  {viewingBooking.sampleCode ? ` · ${viewingBooking.sampleCode}` : ''}
                </div>
                <h2 className="font-display text-xl font-bold text-[#244333] mt-0.5">
                  Appointment Details
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setViewingBooking(null)}
                className="p-1.5 rounded-lg text-[#244333]/65 hover:bg-[#FAF8EF] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <div className="text-[#244333]/60">Farmer Name</div>
                <div className="font-semibold text-sm text-[#244333] mt-0.5">{viewingBooking.farmerName}</div>
              </div>
              <div>
                <div className="text-[#244333]/60">Mobile Number</div>
                <div className="font-mono-num font-semibold text-sm text-[#244333] mt-0.5">
                  {viewingBooking.mobileNumber}
                </div>
              </div>
              <div>
                <div className="text-[#244333]/60">Village & District</div>
                <div className="font-semibold text-[#244333] mt-0.5">{viewingBooking.villageDistrict}</div>
              </div>
              <div>
                <div className="text-[#244333]/60">Farm Location</div>
                <div className="font-semibold text-[#244333] mt-0.5">{viewingBooking.farmLocation}</div>
              </div>
              <div>
                <div className="text-[#244333]/60">Land Area</div>
                <div className="font-semibold text-[#244333] mt-0.5">{viewingBooking.landArea}</div>
              </div>
              <div>
                <div className="text-[#244333]/60">Crops (Current → Preferred)</div>
                <div className="font-semibold text-[#244333] mt-0.5">
                  {viewingBooking.currentCrop} → {viewingBooking.preferredCrop}
                </div>
              </div>
              <div>
                <div className="text-[#244333]/60">Laboratory</div>
                <div className="font-semibold text-[#244333] mt-0.5">{viewingBooking.labName}</div>
              </div>
              <div>
                <div className="text-[#244333]/60">Testing Service</div>
                <div className="font-semibold text-[#244333] mt-0.5">{viewingBooking.serviceName}</div>
              </div>
              <div>
                <div className="text-[#244333]/60">Date & Time Slot</div>
                <div className="font-mono-num font-semibold text-[#244333] mt-0.5">
                  {viewingBooking.appointmentDate} · {viewingBooking.timeSlot}
                </div>
              </div>
              <div>
                <div className="text-[#244333]/60">Samples, Mode & Fee</div>
                <div className="font-mono-num font-semibold text-[#244333] mt-0.5">
                  {viewingBooking.sampleCount} sample(s) ·{' '}
                  {viewingBooking.collectionType === 'home_collection' ? 'Field Pickup' : 'Lab Drop-off'} · ₹
                  {viewingBooking.priceInr}
                </div>
              </div>
            </div>

            {viewingBooking.instructions && (
              <div className="p-3 rounded-xl bg-[#FAF8EF] text-xs text-[#244333]/85">
                <strong>Instructions:</strong> {viewingBooking.instructions}
              </div>
            )}

            {viewingBooking.rejectionReason && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                <strong>Cancellation / Rejection Note:</strong> {viewingBooking.rejectionReason}
              </div>
            )}

            <div className="pt-4 border-t border-[#244333]/10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {viewingBooking.status === 'requested' && (
                  <button
                    type="button"
                    disabled={busyId === viewingBooking.bookingCode}
                    onClick={() => handleQuickStatusChange(viewingBooking, 'confirmed')}
                    className="px-3.5 py-2 rounded-lg bg-[#246B45] text-white text-xs font-semibold hover:bg-[#1e5939] cursor-pointer"
                  >
                    Confirm Appointment
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const b = viewingBooking;
                    setViewingBooking(null);
                    openEditModal(b);
                  }}
                  className="px-3.5 py-2 rounded-lg border border-[#244333]/20 text-xs font-semibold text-[#244333] hover:bg-[#FAF8EF] cursor-pointer"
                >
                  Edit Details
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const code = viewingBooking.bookingCode;
                    setViewingBooking(null);
                    onNavigate('track', { code });
                  }}
                  className="px-3.5 py-2 rounded-lg border border-[#244333]/20 text-xs font-semibold text-[#246B45] hover:bg-[#FAF8EF] cursor-pointer"
                >
                  Open Tracker
                </button>
              </div>
              {viewingBooking.status !== 'cancelled' &&
                viewingBooking.status !== 'rejected' &&
                viewingBooking.status !== 'completed' && (
                  <button
                    type="button"
                    onClick={() => {
                      setCancellingBooking(viewingBooking);
                      setCancelReason('');
                    }}
                    className="px-3.5 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer"
                  >
                    Cancel Appointment
                  </button>
                )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Booking Modal */}
      {editingBooking && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveBookingEdit}
            className="bg-white rounded-2xl border border-[#244333]/15 max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5"
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#244333]/10">
              <div>
                <div className="font-mono-num text-xs font-bold text-[#246B45]">
                  {editingBooking.bookingCode}
                </div>
                <h2 className="font-display text-xl font-bold text-[#244333] mt-0.5">
                  Edit Appointment Record
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingBooking(null)}
                className="p-1.5 rounded-lg text-[#244333]/65 hover:bg-[#FAF8EF] cursor-pointer"
                aria-label="Close edit modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Farmer Name *</label>
                <input
                  type="text"
                  required
                  value={editForm.farmerName}
                  onChange={(e) => setEditForm((p) => ({ ...p, farmerName: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Mobile Number *</label>
                <input
                  type="text"
                  required
                  value={editForm.mobileNumber}
                  onChange={(e) => setEditForm((p) => ({ ...p, mobileNumber: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-xs font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#244333]/80 mb-1">
                  Village & District *
                </label>
                <input
                  type="text"
                  required
                  value={editForm.villageDistrict}
                  onChange={(e) => setEditForm((p) => ({ ...p, villageDistrict: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Farm Location *</label>
                <input
                  type="text"
                  required
                  value={editForm.farmLocation}
                  onChange={(e) => setEditForm((p) => ({ ...p, farmLocation: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Land Area *</label>
                <input
                  type="text"
                  required
                  value={editForm.landArea}
                  onChange={(e) => setEditForm((p) => ({ ...p, landArea: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Sample Count</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={editForm.sampleCount}
                  onChange={(e) => setEditForm((p) => ({ ...p, sampleCount: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-xs font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Current Crop</label>
                <input
                  type="text"
                  value={editForm.currentCrop}
                  onChange={(e) => setEditForm((p) => ({ ...p, currentCrop: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Preferred Crop</label>
                <input
                  type="text"
                  value={editForm.preferredCrop}
                  onChange={(e) => setEditForm((p) => ({ ...p, preferredCrop: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#244333]/80 mb-1">
                  Appointment Date *
                </label>
                <input
                  type="date"
                  required
                  value={editForm.appointmentDate}
                  onChange={(e) => setEditForm((p) => ({ ...p, appointmentDate: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-xs font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Time Slot *</label>
                <input
                  type="text"
                  required
                  value={editForm.timeSlot}
                  onChange={(e) => setEditForm((p) => ({ ...p, timeSlot: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-xs font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#244333]/80 mb-1">
                  Collection Mode
                </label>
                <select
                  value={editForm.collectionType}
                  onChange={(e) =>
                    setEditForm((p) => ({
                      ...p,
                      collectionType: e.target.value as 'lab_visit' | 'home_collection',
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-xs bg-white"
                >
                  <option value="lab_visit">Farmer Drop-Off at Laboratory</option>
                  <option value="home_collection">Field Sample Collection</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Fee (INR ₹)</label>
                <input
                  type="number"
                  min={0}
                  value={editForm.priceInr}
                  onChange={(e) => setEditForm((p) => ({ ...p, priceInr: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-xs font-mono-num"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#244333]/80 mb-1">
                  Appointment Status
                </label>
                <select
                  value={editForm.status}
                  onChange={(e) =>
                    setEditForm((p) => ({
                      ...p,
                      status: e.target.value as Appointment['status'],
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-xs bg-white"
                >
                  {BOOKING_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              {(editForm.status === 'cancelled' || editForm.status === 'rejected') && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#244333]/80 mb-1">
                    Cancellation / Rejection Reason
                  </label>
                  <input
                    type="text"
                    value={editForm.rejectionReason}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, rejectionReason: e.target.value }))
                    }
                    placeholder="Reason visible to the farmer..."
                    className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-xs"
                  />
                </div>
              )}
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Instructions</label>
                <textarea
                  rows={2}
                  value={editForm.instructions}
                  onChange={(e) => setEditForm((p) => ({ ...p, instructions: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-xs"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-[#244333]/10 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingBooking(null)}
                className="px-4 py-2 rounded-lg border border-[#244333]/20 text-xs font-semibold text-[#244333] cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={savingBooking}
                className="px-5 py-2 rounded-lg bg-[#246B45] text-white text-xs font-semibold hover:bg-[#1e5939] cursor-pointer disabled:opacity-60"
              >
                {savingBooking ? 'Saving to Database...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Cancel Appointment Modal */}
      {cancellingBooking && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmCancelBooking}
            className="bg-white rounded-2xl border border-[#244333]/15 max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-mono-num text-xs font-bold text-red-700">
                  {cancellingBooking.bookingCode}
                </div>
                <h2 className="font-display text-lg font-bold text-[#244333] mt-0.5">
                  Cancel Appointment?
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCancellingBooking(null)}
                className="p-1.5 rounded-lg text-[#244333]/65 hover:bg-[#FAF8EF] cursor-pointer"
                aria-label="Close cancel dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#244333]/75 leading-relaxed">
              This will mark <strong>{cancellingBooking.farmerName}</strong>&apos;s booking on{' '}
              <span className="font-mono-num">{cancellingBooking.appointmentDate}</span> (
              <span className="font-mono-num">{cancellingBooking.timeSlot}</span>) as{' '}
              <strong>Cancelled</strong> in both Supabase and SoilCare.
            </p>
            <div>
              <label className="block text-xs font-semibold text-[#244333]/80 mb-1">
                Cancellation Reason (Optional)
              </label>
              <input
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g. Farmer requested reschedule / Slot closed"
                className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-xs"
              />
            </div>
            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setCancellingBooking(null)}
                className="px-4 py-2 rounded-lg border border-[#244333]/20 text-xs font-semibold text-[#244333] cursor-pointer"
              >
                Keep Booking
              </button>
              <button
                type="submit"
                disabled={savingBooking}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer disabled:opacity-60"
              >
                {savingBooking ? 'Cancelling...' : 'Confirm Cancel'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
