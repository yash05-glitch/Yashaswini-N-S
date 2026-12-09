import React, { useEffect, useState } from 'react';
import { CheckCircle2, Mail, MapPin, Phone, Send, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { Laboratory, PageId, SupportTicket } from '../types/soilcare.ts';

export const AboutPage: React.FC<{ onNavigate: (page: PageId) => void }> = ({ onNavigate }) => {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-14">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
        <div className="space-y-5">
          <p className="text-sm font-semibold text-[#246B45]">About SoilCare</p>
          <h1 className="font-display text-4xl font-bold text-[#244333] tracking-tight text-balance">
            Bridging Indian Farmers and Certified Soil Laboratories
          </h1>
          <p className="text-base text-[#244333]/80 leading-relaxed">
            SoilCare was built to eliminate guesswork in fertilizer application and solve the everyday struggle farmers face in locating trustworthy soil-testing laboratories, tracking samples, and deciphering technical reports.
          </p>
          <p className="text-sm text-[#244333]/75 leading-relaxed">
            Every test reading on SoilCare originates strictly from laboratory-entered measurements. Our bilingual AI Soil Assistant helps translate verified pH, EC, NPK, and micronutrient data into clear English and ಕನ್ನಡ guidance.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('labs')}
              className="px-5 py-2.5 rounded-xl bg-[#246B45] text-white text-sm font-semibold hover:bg-[#1e5939] cursor-pointer"
            >
              Explore Laboratories
            </button>
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="px-5 py-2.5 rounded-xl border border-[#244333]/20 text-sm font-semibold text-[#244333] hover:bg-white cursor-pointer"
            >
              Contact Support
            </button>
          </div>
        </div>
        <div className="rounded-2xl overflow-hidden border border-[#244333]/10">
          <img
            src="/src/assets/images/healthy_crops_harvest_1796658453926.jpg"
            alt="Thriving Indian paddy and vegetable farms"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          {
            title: 'Zero Fabricated Soil Data',
            body: 'Reports only display laboratory-verified measurements entered by accredited laboratory administrators.',
          },
          {
            title: 'QR-Verified Soil Health Cards',
            body: 'Each completed test generates a printable digital card with a scannable verification QR code.',
          },
          {
            title: 'Three-Role Governance',
            body: 'Dedicated workspaces for Farmers, Laboratory Admins, and Super Admins keep workflows accountable.',
          },
        ].map((item) => (
          <div key={item.title} className="bg-white rounded-xl border border-[#244333]/10 p-6 space-y-2">
            <ShieldCheck className="w-5 h-5 text-[#246B45]" />
            <h3 className="font-display font-bold text-lg text-[#244333]">{item.title}</h3>
            <p className="text-sm text-[#244333]/75 leading-relaxed">{item.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ContactPage: React.FC<{ initialLabId?: string }> = ({ initialLabId = '' }) => {
  const { user, apiFetch } = useAuth();
  const [labs, setLabs] = useState<Laboratory[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);

  const [labId, setLabId] = useState(initialLabId);
  const [senderName, setSenderName] = useState(user?.fullName || '');
  const [senderPhone, setSenderPhone] = useState(user?.phone || '');
  const [senderEmail, setSenderEmail] = useState(user?.email || '');
  const [category, setCategory] = useState<'support' | 'complaint' | 'feedback'>('support');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    fetch('/api/labs')
      .then((r) => r.json())
      .then((d) => setLabs(d.laboratories || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (user) {
      setSenderName((prev) => prev || user.fullName);
      setSenderPhone((prev) => prev || user.phone || '');
      setSenderEmail((prev) => prev || user.email);
      apiFetch('/api/support/mine')
        .then((r) => (r.ok ? r.json() : { tickets: [] }))
        .then((d) => setTickets(d.tickets || []))
        .catch(() => {});
    }
  }, [user, apiFetch]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      const res = await apiFetch('/api/support', {
        method: 'POST',
        body: JSON.stringify({
          labId: labId ? Number(labId) : null,
          senderName,
          senderPhone,
          senderEmail,
          category,
          subject,
          message,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not send message.');
      setSubject('');
      setMessage('');
      setStatusMsg('Your request has been logged. Our support team or lab admin will respond shortly.');
      if (user) {
        setTickets((prev) => [data.ticket, ...prev]);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <div>
        <h1 className="font-display text-3xl font-bold text-[#244333] tracking-tight">
          Contact & Farmer Support Helpdesk
        </h1>
        <p className="text-sm text-[#244333]/75 mt-1">
          Reach out to a soil-testing laboratory administrator or send platform feedback to SoilCare.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white rounded-xl border border-[#244333]/10 p-6 space-y-4"
        >
          <h2 className="font-display text-xl font-bold text-[#244333]">Send Support / Feedback Request</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Your Name *</label>
              <input
                type="text"
                required
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Mobile Number</label>
              <input
                type="text"
                value={senderPhone}
                onChange={(e) => setSenderPhone(e.target.value)}
                placeholder="+91 98..."
                className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Email</label>
              <input
                type="email"
                value={senderEmail}
                onChange={(e) => setSenderEmail(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Request Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as 'support' | 'complaint' | 'feedback')}
                className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm bg-white"
              >
                <option value="support">Farmer Support / Sample Help</option>
                <option value="complaint">Laboratory / Appointment Complaint</option>
                <option value="feedback">Platform Feedback</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#244333]/80 mb-1">
              Directed Laboratory (Optional)
            </label>
            <select
              value={labId}
              onChange={(e) => setLabId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm bg-white"
            >
              <option value="">General SoilCare Support</option>
              {labs.map((l) => (
                <option key={l.id} value={String(l.id)}>
                  {l.name} ({l.city})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Subject *</label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Need assistance with soil sample collection"
              className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#244333]/80 mb-1">Message *</label>
            <textarea
              rows={4}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Describe your question, booking ID, or feedback..."
              className="w-full px-3 py-2.5 rounded-lg border border-[#244333]/20 text-sm"
            />
          </div>

          {errorMsg && <div className="p-3 rounded-lg bg-red-50 text-xs text-red-700">{errorMsg}</div>}
          {statusMsg && (
            <div className="p-3 rounded-lg bg-emerald-50 text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {statusMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#246B45] text-white text-sm font-semibold hover:bg-[#1e5939] disabled:opacity-60 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            {submitting ? 'Sending...' : 'Submit Message'}
          </button>
        </form>

        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-xl border border-[#244333]/10 p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#244333]">Direct Helpdesk</h2>
            <div className="space-y-3 text-sm text-[#244333]/80">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#246B45] mt-0.5 shrink-0" />
                <span>SoilCare Agri Portal Center, GKVK Road, Bengaluru 560065</span>
              </div>
              <div className="flex items-center gap-2.5 font-mono-num">
                <Phone className="w-4 h-4 text-[#246B45] shrink-0" />
                <span>+91 80 4120 8899</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#246B45] shrink-0" />
                <span>helpdesk@soilcare.in</span>
              </div>
            </div>
          </div>

          {user && (
            <div className="bg-white rounded-xl border border-[#244333]/10 p-6 space-y-3">
              <h2 className="font-display text-lg font-bold text-[#244333]">Your Submitted Tickets</h2>
              {tickets.length === 0 ? (
                <p className="text-xs text-[#244333]/65">No support tickets submitted yet.</p>
              ) : (
                <div className="space-y-3 max-h-72 overflow-y-auto">
                  {tickets.map((tk) => (
                    <div key={tk.id} className="p-3 rounded-lg bg-[#FAF8EF] border border-[#244333]/10 text-xs space-y-1">
                      <div className="flex items-center justify-between font-semibold text-[#244333]">
                        <span>{tk.subject}</span>
                        <span className="capitalize text-[#246B45]">{tk.status.replace('_', ' ')}</span>
                      </div>
                      <p className="text-[#244333]/75">{tk.message}</p>
                      {tk.adminReply && (
                        <p className="pt-1 text-[#246B45] font-medium">Reply: {tk.adminReply}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
