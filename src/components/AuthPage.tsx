import React, { useState } from 'react';
import { Building2, LogIn, Shield, Sprout, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { PageId, UserRole } from '../types/soilcare.ts';

interface AuthPageProps {
  onNavigate: (page: PageId) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onNavigate }) => {
  const { loginWithGoogle, loginWithCredentials, registerAccount, loginDemoAccount } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [roleChoice, setRoleChoice] = useState<'farmer' | 'lab_admin'>('farmer');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [village, setVillage] = useState('');
  const [district, setDistrict] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [farmLocation, setFarmLocation] = useState('');
  const [landAreaAcres, setLandAreaAcres] = useState('3.0');
  const [primaryCrops, setPrimaryCrops] = useState('Paddy, Ragi');
  const [labName, setLabName] = useState('');
  const [labAddress, setLabAddress] = useState('');
  const [labCity, setLabCity] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const redirectForRole = (role: UserRole) => {
    if (role === 'super_admin') onNavigate('super-admin');
    else if (role === 'lab_admin') onNavigate('lab-dashboard');
    else onNavigate('farmer-dashboard');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (mode === 'login') {
        const u = await loginWithCredentials(email, password);
        redirectForRole(u.role);
      } else {
        const u = await registerAccount({
          email,
          password,
          fullName,
          phone,
          role: roleChoice,
          village,
          district,
          pinCode,
          farmLocation,
          landAreaAcres: Number(landAreaAcres) || 2.5,
          primaryCrops,
          labName,
          labAddress,
          labCity,
        });
        redirectForRole(u.role);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setBusy(true);
    setError('');
    try {
      const u = await loginWithGoogle(mode === 'register' ? roleChoice : undefined);
      if (u) redirectForRole(u.role);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Google sign-in could not be completed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDemo = async (demoRole: UserRole) => {
    setBusy(true);
    setError('');
    try {
      const u = await loginDemoAccount(demoRole);
      redirectForRole(u.role);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Demo login unavailable.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Login / Register Form */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#244333]/10 p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#244333]">
                {mode === 'login' ? 'Sign In to SoilCare' : 'Create SoilCare Account'}
              </h1>
              <p className="text-xs text-[#244333]/70 mt-1">
                {mode === 'login'
                  ? 'Access your bookings, soil reports, or laboratory workspace.'
                  : 'Register as a Farmer or Soil Testing Laboratory Administrator.'}
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#FAF8EF] rounded-lg border border-[#244333]/10 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  mode === 'login' ? 'bg-[#246B45] text-white' : 'text-[#244333]/75'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  mode === 'register' ? 'bg-[#246B45] text-white' : 'text-[#244333]/75'
                }`}
              >
                Register
              </button>
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleGoogle}
            className="w-full py-2.5 px-4 rounded-xl border border-[#244333]/20 bg-[#FAF8EF] hover:bg-[#FAF8EF]/70 text-sm font-semibold text-[#244333] flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
          >
            <LogIn className="w-4 h-4 text-[#246B45]" />
            Continue with Google Account
          </button>

          <div className="flex items-center gap-3 text-xs text-[#244333]/50">
            <div className="flex-1 h-px bg-[#244333]/10" />
            <span>or use email & password</span>
            <div className="flex-1 h-px bg-[#244333]/10" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-[#244333]/80 mb-1.5">
                    Account Role
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setRoleChoice('farmer')}
                      className={`p-3 rounded-xl border text-left text-xs font-semibold cursor-pointer ${
                        roleChoice === 'farmer'
                          ? 'border-[#246B45] bg-[#246B45]/10 text-[#246B45]'
                          : 'border-[#244333]/15 text-[#244333]'
                      }`}
                    >
                      Farmer Account
                    </button>
                    <button
                      type="button"
                      onClick={() => setRoleChoice('lab_admin')}
                      className={`p-3 rounded-xl border text-left text-xs font-semibold cursor-pointer ${
                        roleChoice === 'lab_admin'
                          ? 'border-[#246B45] bg-[#246B45]/10 text-[#246B45]'
                          : 'border-[#244333]/15 text-[#244333]'
                      }`}
                    >
                      Laboratory Admin
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#244333]/80 mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Mahesh Kumar"
                      className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#244333]/80 mb-1">
                      Mobile Number
                    </label>
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98..."
                      className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#244333]/80 mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="farmer@example.com"
                  className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#244333]/80 mb-1">
                  Password *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm"
                />
              </div>
            </div>

            {mode === 'register' && roleChoice === 'farmer' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Village</label>
                  <input
                    type="text"
                    value={village}
                    onChange={(e) => setVillage(e.target.value)}
                    placeholder="Kanakapura"
                    className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#244333]/80 mb-1">District</label>
                  <input
                    type="text"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="Ramanagara"
                    className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#244333]/80 mb-1">PIN Code</label>
                  <input
                    type="text"
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value)}
                    placeholder="562117"
                    className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Farm Location</label>
                  <input
                    type="text"
                    value={farmLocation}
                    onChange={(e) => setFarmLocation(e.target.value)}
                    placeholder="Survey No. / Landmark"
                    className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Land (Acres)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={landAreaAcres}
                    onChange={(e) => setLandAreaAcres(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-sm"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Primary Crops</label>
                  <input
                    type="text"
                    value={primaryCrops}
                    onChange={(e) => setPrimaryCrops(e.target.value)}
                    placeholder="Paddy, Ragi, Sugarcane"
                    className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-sm"
                  />
                </div>
              </div>
            )}

            {mode === 'register' && roleChoice === 'lab_admin' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#244333]/80 mb-1">
                    Laboratory Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={labName}
                    onChange={(e) => setLabName(e.target.value)}
                    placeholder="e.g. Sahyadri Soil Testing Center"
                    className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#244333]/80 mb-1">
                    City *
                  </label>
                  <input
                    type="text"
                    required
                    value={labCity}
                    onChange={(e) => setLabCity(e.target.value)}
                    placeholder="Shivamogga"
                    className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#244333]/80 mb-1">
                    PIN Code *
                  </label>
                  <input
                    type="text"
                    required
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value)}
                    placeholder="577201"
                    className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#244333]/80 mb-1">
                    Laboratory Address *
                  </label>
                  <input
                    type="text"
                    required
                    value={labAddress}
                    onChange={(e) => setLabAddress(e.target.value)}
                    placeholder="Street, Market Yard, District"
                    className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-sm"
                  />
                </div>
              </div>
            )}

            {error && <div className="p-3 rounded-lg bg-red-50 text-xs text-red-700">{error}</div>}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-xl bg-[#246B45] text-white text-sm font-semibold hover:bg-[#1e5939] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {mode === 'login' ? <LogIn className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
              {busy ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
        </div>

        {/* Right: Presentation Demo Accounts */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#244333]/10 p-6 sm:p-8 space-y-5">
          <div className="space-y-1.5">
            <h2 className="font-display text-xl font-bold text-[#244333]">
              Presentation Demo Accounts
            </h2>
            <p className="text-xs text-[#244333]/75 leading-relaxed">
              Sign in instantly with pre-seeded PostgreSQL demo data to demonstrate all three SoilCare user roles end-to-end.
            </p>
          </div>

          <div className="space-y-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleDemo('farmer')}
              className="w-full p-4 rounded-xl border border-[#244333]/15 hover:border-[#246B45] bg-[#FAF8EF]/70 text-left flex items-start gap-3 transition-colors cursor-pointer"
            >
              <Sprout className="w-5 h-5 text-[#246B45] mt-0.5 shrink-0" />
              <div>
                <div className="font-display font-bold text-sm text-[#244333]">
                  Farmer Demo · Ramesh Gowda
                </div>
                <div className="text-xs text-[#244333]/70 mt-0.5">
                  Book tests, track samples (SC-2026-1041), view Soil Health Card & ask AI Assistant.
                </div>
              </div>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => handleDemo('lab_admin')}
              className="w-full p-4 rounded-xl border border-[#244333]/15 hover:border-[#246B45] bg-[#FAF8EF]/70 text-left flex items-start gap-3 transition-colors cursor-pointer"
            >
              <Building2 className="w-5 h-5 text-[#246B45] mt-0.5 shrink-0" />
              <div>
                <div className="font-display font-bold text-sm text-[#244333]">
                  Lab Admin Demo · KrishiVeda Soil Lab
                </div>
                <div className="text-xs text-[#244333]/70 mt-0.5">
                  Configure test prices & slots, accept bookings, update sample progress & upload reports.
                </div>
              </div>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => handleDemo('super_admin')}
              className="w-full p-4 rounded-xl border border-[#244333]/15 hover:border-[#246B45] bg-[#FAF8EF]/70 text-left flex items-start gap-3 transition-colors cursor-pointer"
            >
              <Shield className="w-5 h-5 text-[#246B45] mt-0.5 shrink-0" />
              <div>
                <div className="font-display font-bold text-sm text-[#244333]">
                  Super Admin Demo · Portal Governance
                </div>
                <div className="text-xs text-[#244333]/70 mt-0.5">
                  Verify laboratories, view platform analytics, monitor appointments & resolve feedback.
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
