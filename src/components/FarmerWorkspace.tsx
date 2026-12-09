import React, { useEffect, useState } from 'react';
import {
  Bell,
  Calendar,
  CheckCheck,
  FileText,
  FlaskConical,
  LogOut,
  MapPin,
  Sparkles,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { Appointment, PageId, SoilReport } from '../types/soilcare.ts';

interface FarmerWorkspaceProps {
  activeView: 'farmer-dashboard' | 'my-appointments' | 'farmer-profile';
  onNavigate: (page: PageId, params?: Record<string, string>) => void;
}

export const FarmerWorkspace: React.FC<FarmerWorkspaceProps> = ({ activeView, onNavigate }) => {
  const {
    user,
    farmerProfile,
    notifications,
    language,
    setLanguage,
    apiFetch,
    logout,
    refreshProfile,
    markNotificationRead,
    markAllNotificationsRead,
  } = useAuth();

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [reports, setReports] = useState<SoilReport[]>([]);
  const [loading, setLoading] = useState(true);

  // Farmer Profile form state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [village, setVillage] = useState('');
  const [district, setDistrict] = useState('');
  const [stateName, setStateName] = useState('Karnataka');
  const [pinCode, setPinCode] = useState('');
  const [farmLocation, setFarmLocation] = useState('');
  const [landAreaAcres, setLandAreaAcres] = useState('2.5');
  const [primaryCrops, setPrimaryCrops] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    Promise.all([
      apiFetch('/api/appointments').then((r) => (r.ok ? r.json() : { appointments: [] })),
      apiFetch('/api/reports').then((r) => (r.ok ? r.json() : { reports: [] })),
    ])
      .then(([apptData, repData]) => {
        setAppointments(apptData.appointments || []);
        setReports(repData.reports || []);
      })
      .finally(() => setLoading(false));
  }, [user, apiFetch]);

  useEffect(() => {
    setFullName(farmerProfile?.fullName || user?.fullName || '');
    setPhone(farmerProfile?.phone || user?.phone || '');
    setVillage(farmerProfile?.village || '');
    setDistrict(farmerProfile?.district || '');
    setStateName(farmerProfile?.state || 'Karnataka');
    setPinCode(farmerProfile?.pinCode || '');
    setFarmLocation(farmerProfile?.farmLocation || '');
    setLandAreaAcres(String(farmerProfile?.landAreaAcres || 2.5));
    setPrimaryCrops(farmerProfile?.primaryCrops || 'Paddy, Ragi');
  }, [farmerProfile, user]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="font-display text-2xl font-bold text-[#244333]">Farmer Portal Sign In</h2>
        <p className="text-sm text-[#244333]/75">
          Sign in to access your farm profile, soil testing appointments, notifications, and reports.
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

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg('');
    try {
      const res = await apiFetch('/api/farmer/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName,
          phone,
          village,
          district,
          state: stateName,
          pinCode,
          farmLocation,
          landAreaAcres: Number(landAreaAcres) || 2.5,
          primaryCrops,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save profile.');
      await refreshProfile();
      setProfileMsg('Profile updated in PostgreSQL.');
    } catch (err: unknown) {
      setProfileMsg(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar Navigation */}
        <aside className="lg:col-span-3 bg-white rounded-2xl border border-[#244333]/10 p-5 space-y-5">
          <div>
            <div className="text-xs text-[#246B45] font-semibold">
              Farmer Portal {user.isDemo ? '· Demo' : ''}
            </div>
            <div className="font-display text-lg font-bold text-[#244333] mt-0.5 truncate">
              {user.fullName}
            </div>
            <div className="text-xs text-[#244333]/65 truncate">{user.email}</div>
          </div>

          <nav className="space-y-1 text-sm font-medium">
            {[
              { id: 'farmer-dashboard' as PageId, label: 'Dashboard Overview', icon: FlaskConical },
              { id: 'my-appointments' as PageId, label: 'My Appointments', icon: Calendar },
              { id: 'my-reports' as PageId, label: 'My Soil Reports', icon: FileText },
              { id: 'ai-assistant' as PageId, label: 'AI Soil Assistant', icon: Sparkles },
              { id: 'farmer-profile' as PageId, label: 'Farm & Profile', icon: User },
            ].map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-left transition-colors cursor-pointer ${
                    isActive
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

          <div className="pt-4 border-t border-[#244333]/10 space-y-2">
            <button
              type="button"
              onClick={() => onNavigate('book')}
              className="w-full py-2.5 rounded-lg bg-[#E8B94F] text-[#244333] text-xs font-bold cursor-pointer"
            >
              Book New Soil Test
            </button>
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
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="lg:col-span-9 space-y-6">
          {activeView === 'farmer-dashboard' && (
            <>
              {/* KPI Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white rounded-xl border border-[#244333]/10 p-5">
                  <div className="text-xs text-[#244333]/65">Total Appointments</div>
                  <div className="font-mono-num text-3xl font-bold text-[#244333] mt-1">
                    {appointments.length}
                  </div>
                </div>
                <div className="bg-white rounded-xl border border-[#244333]/10 p-5">
                  <div className="text-xs text-[#244333]/65">Verified Soil Reports</div>
                  <div className="font-mono-num text-3xl font-bold text-[#246B45] mt-1">
                    {reports.length}
                  </div>
                </div>
                <div className="bg-white rounded-xl border border-[#244333]/10 p-5">
                  <div className="text-xs text-[#244333]/65">Unread Notifications</div>
                  <div className="font-mono-num text-3xl font-bold text-[#244333] mt-1">
                    {notifications.filter((n) => !n.isRead).length}
                  </div>
                </div>
              </div>

              {/* Notifications & Smart Reminders */}
              <div className="bg-white rounded-xl border border-[#244333]/10 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-[#246B45]" />
                    <h2 className="font-display text-lg font-bold text-[#244333]">
                      Notifications & Smart Soil Reminders
                    </h2>
                  </div>
                  {notifications.some((n) => !n.isRead) && (
                    <button
                      type="button"
                      onClick={() => void markAllNotificationsRead()}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#246B45] hover:underline cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      Mark All Read
                    </button>
                  )}
                </div>

                {notifications.length === 0 ? (
                  <p className="text-sm text-[#244333]/65">No notifications yet.</p>
                ) : (
                  <div className="divide-y divide-[#244333]/10">
                    {notifications.slice(0, 6).map((n) => (
                      <div
                        key={n.id}
                        className={`py-3 flex items-start justify-between gap-4 ${
                          n.isRead ? 'opacity-70' : ''
                        }`}
                      >
                        <div>
                          <div className="text-sm font-semibold text-[#244333]">{n.title}</div>
                          <div className="text-xs text-[#244333]/75 mt-0.5">{n.message}</div>
                        </div>
                        {!n.isRead && (
                          <button
                            type="button"
                            onClick={() => void markNotificationRead(n.id)}
                            className="text-xs font-semibold text-[#246B45] shrink-0 hover:underline cursor-pointer"
                          >
                            Mark Read
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Farm Test History */}
              <div className="bg-white rounded-xl border border-[#244333]/10 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold text-[#244333]">
                    Recent Farm Soil Test History
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigate('my-appointments')}
                    className="text-xs font-semibold text-[#246B45] hover:underline cursor-pointer"
                  >
                    View All Appointments
                  </button>
                </div>
                {loading ? (
                  <div className="h-28 bg-[#FAF8EF] rounded-lg animate-pulse" />
                ) : appointments.length === 0 ? (
                  <p className="text-sm text-[#244333]/70">
                    No soil tests booked yet. Start by finding a laboratory near your village.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {appointments.slice(0, 4).map((a) => (
                      <div
                        key={a.id}
                        className="p-4 rounded-xl bg-[#FAF8EF]/70 border border-[#244333]/10 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <div className="font-mono-num text-xs font-semibold text-[#246B45]">
                            {a.bookingCode} · {a.appointmentDate}
                          </div>
                          <div className="font-semibold text-sm text-[#244333] mt-0.5">
                            {a.serviceName} — {a.labName}
                          </div>
                          <div className="text-xs text-[#244333]/70 capitalize">
                            Status: {a.status.replace(/_/g, ' ')}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigate('track', { code: a.bookingCode })}
                          className="px-3.5 py-1.5 rounded-lg border border-[#244333]/20 bg-white text-xs font-semibold text-[#244333] hover:bg-[#FAF8EF] cursor-pointer"
                        >
                          Track Progress
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {activeView === 'my-appointments' && (
            <div className="bg-white rounded-xl border border-[#244333]/10 p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h1 className="font-display text-2xl font-bold text-[#244333]">My Appointments</h1>
                <button
                  type="button"
                  onClick={() => onNavigate('book')}
                  className="px-4 py-2 rounded-lg bg-[#246B45] text-white text-xs font-semibold cursor-pointer"
                >
                  New Appointment
                </button>
              </div>

              {appointments.length === 0 ? (
                <p className="text-sm text-[#244333]/70">You have no appointments yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#244333]/15 text-left text-xs text-[#244333]/65">
                        <th className="py-3 pr-3">Booking ID</th>
                        <th className="py-3 px-3">Laboratory & Service</th>
                        <th className="py-3 px-3">Date & Slot</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 px-3 text-right">Fee</th>
                        <th className="py-3 pl-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#244333]/10">
                      {appointments.map((a) => (
                        <tr key={a.id} className="hover:bg-[#FAF8EF]/60">
                          <td className="py-3.5 pr-3 font-mono-num text-xs font-bold text-[#246B45]">
                            {a.bookingCode}
                            <div className="text-[11px] font-normal text-[#244333]/60">
                              {a.sampleCode}
                            </div>
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="font-semibold text-[#244333]">{a.labName}</div>
                            <div className="text-xs text-[#244333]/70">{a.serviceName}</div>
                          </td>
                          <td className="py-3.5 px-3 font-mono-num text-xs">
                            {a.appointmentDate}
                            <div className="text-[#244333]/65">{a.timeSlot}</div>
                          </td>
                          <td className="py-3.5 px-3 text-xs font-semibold capitalize text-[#244333]">
                            {a.status.replace(/_/g, ' ')}
                          </td>
                          <td className="py-3.5 px-3 text-right font-mono-num font-semibold">
                            ₹{a.priceInr}
                          </td>
                          <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onNavigate('track', { code: a.bookingCode })}
                              className="px-3 py-1.5 rounded-lg border border-[#244333]/20 text-xs font-semibold hover:bg-[#FAF8EF] cursor-pointer"
                            >
                              Track
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeView === 'farmer-profile' && (
            <form
              onSubmit={handleSaveProfile}
              className="bg-white rounded-xl border border-[#244333]/10 p-6 sm:p-8 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#244333]/10 pb-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-[#244333]">
                    Farmer & Farm Profile
                  </h1>
                  <p className="text-xs text-[#244333]/70 mt-0.5">
                    Details saved here auto-fill future soil test appointments.
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <MapPin className="w-4 h-4 text-[#246B45]" />
                  <span>Language:</span>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as 'en' | 'kn')}
                    className="px-2 py-1 rounded border border-[#244333]/20 bg-white"
                  >
                    <option value="en">English</option>
                    <option value="kn">ಕನ್ನಡ</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Mobile Number</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Village</label>
                  <input
                    type="text"
                    value={village}
                    onChange={(e) => setVillage(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#244333]/80 mb-1">District</label>
                  <input
                    type="text"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#244333]/80 mb-1">State</label>
                  <input
                    type="text"
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#244333]/80 mb-1">PIN Code</label>
                  <input
                    type="text"
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm font-mono-num"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#244333]/80 mb-1">
                    Farm Address / Survey Number
                  </label>
                  <input
                    type="text"
                    value={farmLocation}
                    onChange={(e) => setFarmLocation(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#244333]/80 mb-1">
                    Total Land Area (Acres)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={landAreaAcres}
                    onChange={(e) => setLandAreaAcres(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#244333]/80 mb-1">
                    Primary Crops Cultivated
                  </label>
                  <input
                    type="text"
                    value={primaryCrops}
                    onChange={(e) => setPrimaryCrops(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm"
                  />
                </div>
              </div>

              {profileMsg && (
                <div className="p-3 rounded-lg bg-[#246B45]/10 text-xs font-semibold text-[#246B45]">
                  {profileMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={savingProfile}
                className="px-6 py-2.5 rounded-xl bg-[#246B45] text-white text-sm font-semibold hover:bg-[#1e5939] cursor-pointer"
              >
                {savingProfile ? 'Saving...' : 'Save Profile'}
              </button>
            </form>
          )}
        </main>
      </div>
    </div>
  );
};
