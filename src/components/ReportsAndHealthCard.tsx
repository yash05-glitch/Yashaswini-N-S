import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Download,
  FileText,
  Printer,
  QrCode,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { PageId, SoilReport } from '../types/soilcare.ts';

function classifySoilMetric(key: string, val: number): { label: string; color: string; pct: number } {
  switch (key) {
    case 'ph':
      if (val < 5.5) return { label: 'Acidic', color: '#D97706', pct: 35 };
      if (val <= 7.5) return { label: 'Optimal Neutral', color: '#246B45', pct: 85 };
      return { label: 'Alkaline', color: '#D97706', pct: 60 };
    case 'ec':
      if (val <= 1.0) return { label: 'Safe Low Salinity', color: '#246B45', pct: 88 };
      if (val <= 2.0) return { label: 'Moderate', color: '#D97706', pct: 55 };
      return { label: 'High Salinity', color: '#DC2626', pct: 30 };
    case 'n':
      if (val < 280) return { label: 'Low', color: '#D97706', pct: Math.min(45, (val / 280) * 45) };
      if (val <= 560) return { label: 'Medium / Optimal', color: '#246B45', pct: 80 };
      return { label: 'High', color: '#246B45', pct: 95 };
    case 'p':
      if (val < 11) return { label: 'Low', color: '#D97706', pct: 30 };
      if (val <= 25) return { label: 'Medium', color: '#246B45', pct: 72 };
      return { label: 'High / Rich', color: '#246B45', pct: 92 };
    case 'k':
      if (val < 120) return { label: 'Low', color: '#D97706', pct: 35 };
      if (val <= 280) return { label: 'Medium / Adequate', color: '#246B45', pct: 78 };
      return { label: 'High', color: '#246B45', pct: 94 };
    case 'oc':
      if (val < 0.5) return { label: 'Low', color: '#D97706', pct: 32 };
      if (val <= 0.75) return { label: 'Medium', color: '#246B45', pct: 68 };
      return { label: 'High / Fertile', color: '#246B45', pct: 92 };
    default:
      return { label: 'Measured', color: '#246B45', pct: 75 };
  }
}

export const MyReportsPage: React.FC<{
  onNavigate: (page: PageId, params?: Record<string, string>) => void;
}> = ({ onNavigate }) => {
  const { user, apiFetch, loginDemoAccount } = useAuth();
  const [reports, setReports] = useState<SoilReport[]>([]);
  const [selected, setSelected] = useState<SoilReport | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) {
      // Load demo report preview even if unauthenticated
      fetch('/api/reports/RPT-2026-8801')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.report) {
            setReports([d.report]);
            setSelected(d.report);
          }
        })
        .catch(() => {});
      return;
    }

    setLoading(true);
    apiFetch('/api/reports')
      .then((r) => (r.ok ? r.json() : { reports: [] }))
      .then((d) => {
        const list: SoilReport[] = d.reports || [];
        setReports(list);
        if (list.length > 0) setSelected(list[0]);
      })
      .finally(() => setLoading(false));
  }, [user, apiFetch]);

  const filtered = reports.filter((r) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesText =
      !q ||
      r.reportCode.toLowerCase().includes(q) ||
      (r.labName || '').toLowerCase().includes(q) ||
      r.cropTested.toLowerCase().includes(q);
    const matchesDate = !dateFilter || r.testingDate >= dateFilter;
    return matchesText && matchesDate;
  });

  const handleDownloadDocument = (report: SoilReport) => {
    if (!report.documentData) return;
    const link = document.createElement('a');
    link.href = report.documentData;
    link.download = report.documentName || `${report.reportCode}.pdf`;
    link.click();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 no-print">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#244333] tracking-tight">
            My Soil Testing Reports
          </h1>
          <p className="text-sm text-[#244333]/75 mt-1">
            Only laboratory-entered, verified soil test readings are displayed here.
          </p>
        </div>

        {!user && (
          <button
            type="button"
            onClick={() => loginDemoAccount('farmer')}
            className="px-4 py-2 rounded-lg bg-[#E8B94F] text-[#244333] text-xs font-semibold cursor-pointer"
          >
            Sign In as Demo Farmer for Full History
          </button>
        )}
      </div>

      {/* Search by Date & Laboratory */}
      <div className="bg-white rounded-xl border border-[#244333]/10 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 no-print">
        <div className="relative sm:col-span-2">
          <Search className="w-4 h-4 text-[#244333]/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Report ID, Laboratory name, or crop..."
            className="w-full pl-10 pr-4 py-2 rounded-lg border border-[#244333]/20 text-sm"
          />
        </div>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-[#244333]/20 text-sm font-mono-num"
        />
      </div>

      {loading ? (
        <div className="h-64 rounded-xl bg-white border border-[#244333]/10 animate-pulse" />
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#244333]/10 p-10 text-center space-y-3">
          <FileText className="w-8 h-8 text-[#246B45] mx-auto" />
          <h3 className="font-display text-lg font-bold text-[#244333]">No Reports Found</h3>
          <p className="text-sm text-[#244333]/70">
            Once a laboratory completes testing your soil sample, your report will appear here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Reports List */}
          <div className="lg:col-span-4 space-y-3 no-print">
            {filtered.map((rep) => {
              const isSelected = selected?.id === rep.id;
              return (
                <button
                  key={rep.id}
                  type="button"
                  onClick={() => setSelected(rep)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-white border-[#246B45] ring-1 ring-[#246B45]/20'
                      : 'bg-white border-[#244333]/10 hover:border-[#246B45]/40'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs text-[#246B45] font-mono-num font-semibold">
                    <span>{rep.reportCode}</span>
                    <span>{rep.testingDate}</span>
                  </div>
                  <div className="font-display font-bold text-sm text-[#244333] mt-1">
                    {rep.labName || 'Soil Laboratory'}
                  </div>
                  <div className="text-xs text-[#244333]/70 mt-0.5">
                    {rep.cropTested} {rep.isDemo ? '· Demo Report' : ''}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Report Detail */}
          {selected && (
            <div className="lg:col-span-8 bg-white rounded-2xl border border-[#244333]/10 p-6 sm:p-8 space-y-6 print-only-card">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#244333]/10">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#246B45] font-semibold">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Laboratory-Verified Report</span>
                    {selected.isDemo && <span>· Demo Data</span>}
                  </div>
                  <h2 className="font-display text-2xl font-bold text-[#244333] mt-1">
                    Report {selected.reportCode}
                  </h2>
                  <p className="text-xs text-[#244333]/75 mt-1">
                    {selected.labName} · {selected.labAddress}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 no-print">
                  <button
                    type="button"
                    onClick={() => onNavigate('health-card', { code: selected.reportCode })}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#246B45] text-white text-xs font-semibold hover:bg-[#1e5939] cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    Soil Health Card & QR
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#244333]/20 text-xs font-semibold text-[#244333] hover:bg-[#FAF8EF] cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print / Save PDF
                  </button>
                  {selected.documentData && (
                    <button
                      type="button"
                      onClick={() => handleDownloadDocument(selected)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#244333]/20 text-xs font-semibold text-[#244333] hover:bg-[#FAF8EF] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Lab Attachment
                    </button>
                  )}
                </div>
              </div>

              {/* Metadata Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs bg-[#FAF8EF] rounded-xl p-4">
                <div>
                  <div className="text-[#244333]/60">Farmer</div>
                  <div className="font-semibold text-[#244333] mt-0.5">{selected.farmerName}</div>
                </div>
                <div>
                  <div className="text-[#244333]/60">Farm Location</div>
                  <div className="font-semibold text-[#244333] mt-0.5">{selected.farmLocation}</div>
                </div>
                <div>
                  <div className="text-[#244333]/60">Collection Date</div>
                  <div className="font-mono-num font-semibold text-[#244333] mt-0.5">
                    {selected.collectionDate}
                  </div>
                </div>
                <div>
                  <div className="text-[#244333]/60">Testing Date</div>
                  <div className="font-mono-num font-semibold text-[#244333] mt-0.5">
                    {selected.testingDate}
                  </div>
                </div>
              </div>

              {/* Nutrient Chart Bars */}
              <div className="space-y-3">
                <h3 className="font-display font-bold text-base text-[#244333]">
                  Primary Soil Parameters & Visual Status
                </h3>
                <div className="space-y-3">
                  {[
                    { key: 'ph', name: 'Soil pH', val: `${selected.phLevel}`, num: selected.phLevel },
                    { key: 'ec', name: 'Electrical Conductivity (EC)', val: `${selected.ecDsM} dS/m`, num: selected.ecDsM },
                    { key: 'n', name: 'Available Nitrogen (N)', val: `${selected.nitrogenKgHa} kg/ha`, num: selected.nitrogenKgHa },
                    { key: 'p', name: 'Available Phosphorus (P)', val: `${selected.phosphorusKgHa} kg/ha`, num: selected.phosphorusKgHa },
                    { key: 'k', name: 'Available Potassium (K)', val: `${selected.potassiumKgHa} kg/ha`, num: selected.potassiumKgHa },
                    { key: 'oc', name: 'Organic Carbon (OC)', val: `${selected.organicCarbonPct}%`, num: selected.organicCarbonPct },
                  ].map((m) => {
                    const status = classifySoilMetric(m.key, m.num);
                    return (
                      <div key={m.key} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#244333]">{m.name}</span>
                          <span className="font-mono-num font-semibold">
                            {m.val} ·{' '}
                            <span style={{ color: status.color }}>{status.label}</span>
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-[#FAF8EF] overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${status.pct}%`, backgroundColor: status.color }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Micronutrients Table */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Zinc (Zn)', val: `${selected.zincPpm} ppm` },
                  { label: 'Boron (B)', val: `${selected.boronPpm} ppm` },
                  { label: 'Iron (Fe)', val: `${selected.ironPpm} ppm` },
                  { label: 'Sulphur (S)', val: `${selected.sulphurPpm} ppm` },
                ].map((micro) => (
                  <div key={micro.label} className="p-3 rounded-xl bg-[#FAF8EF] border border-[#244333]/10">
                    <div className="text-xs text-[#244333]/65">{micro.label}</div>
                    <div className="font-mono-num text-base font-bold text-[#244333] mt-0.5">
                      {micro.val}
                    </div>
                  </div>
                ))}
              </div>

              {/* Lab Observations & Recommendations */}
              <div className="space-y-3 pt-2 border-t border-[#244333]/10 text-sm">
                <div>
                  <h4 className="font-display font-bold text-[#244333]">Laboratory Observations</h4>
                  <p className="text-[#244333]/80 mt-1 leading-relaxed">{selected.observations}</p>
                </div>
                <div>
                  <h4 className="font-display font-bold text-[#244333]">Agronomist Recommendations</h4>
                  <p className="text-[#244333]/80 mt-1 leading-relaxed">{selected.recommendations}</p>
                </div>
                <div>
                  <span className="font-semibold text-[#244333]">Suitable Crops: </span>
                  <span className="text-[#246B45] font-medium">{selected.recommendedCrops}</span>
                </div>
                <div className="text-xs text-[#244333]/60">
                  Signed by: {selected.enteredByLabAdmin}
                </div>
              </div>

              <div className="pt-2 no-print">
                <button
                  type="button"
                  onClick={() => onNavigate('ai-assistant', { reportCode: selected.reportCode })}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E8B94F] text-[#244333] text-xs font-bold hover:bg-[#dfb043] cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  Explain This Report with AI Soil Assistant (EN / ಕನ್ನಡ)
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const SoilHealthCardPage: React.FC<{
  reportCode?: string;
  onNavigate: (page: PageId, params?: Record<string, string>) => void;
}> = ({ reportCode = 'RPT-2026-8801', onNavigate }) => {
  const { apiFetch } = useAuth();
  const [report, setReport] = useState<SoilReport | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const target = reportCode || 'RPT-2026-8801';
    apiFetch(`/api/reports/${encodeURIComponent(target)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not load Soil Health Card.');
        setReport(data.report);
        const verifyUrl = `${window.location.origin}/?page=health-card&code=${encodeURIComponent(
          data.report.reportCode
        )}`;
        const qr = await QRCode.toDataURL(verifyUrl, {
          width: 180,
          margin: 1,
          color: { dark: '#244333', light: '#FFFFFF' },
        });
        setQrDataUrl(qr);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Unable to load Soil Health Card.');
      });
  }, [reportCode, apiFetch]);

  if (error) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="font-display text-2xl font-bold text-[#244333]">Soil Health Card Restricted</h2>
        <p className="text-sm text-[#244333]/75">{error}</p>
        <button
          type="button"
          onClick={() => onNavigate('auth')}
          className="px-5 py-2.5 rounded-lg bg-[#246B45] text-white text-sm font-semibold cursor-pointer"
        >
          Sign In to View Private Card
        </button>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="h-96 rounded-2xl bg-white border border-[#244333]/10 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <button
          type="button"
          onClick={() => onNavigate('my-reports')}
          className="text-sm font-semibold text-[#246B45] hover:underline cursor-pointer"
        >
          Back to My Reports
        </button>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => onNavigate('ai-assistant', { reportCode: report.reportCode })}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E8B94F] text-[#244333] text-xs font-bold cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Ask AI Assistant
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#246B45] text-white text-xs font-semibold cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / Download PDF
          </button>
        </div>
      </div>

      {/* Printable Digital Soil Health Card */}
      <div className="bg-white rounded-2xl border-2 border-[#246B45]/30 overflow-hidden print-only-card">
        <div className="bg-[#246B45] text-white px-6 py-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs text-[#E8B94F] font-semibold">
              SOILCARE DIGITAL SOIL HEALTH CARD {report.isDemo ? '· DEMO SAMPLE' : ''}
            </div>
            <h1 className="font-display text-2xl font-bold mt-0.5">{report.farmerName}</h1>
            <p className="text-xs text-white/80 mt-0.5">{report.farmLocation}</p>
          </div>
          <div className="text-right font-mono-num text-xs">
            <div className="text-white/75">Report ID</div>
            <div className="text-base font-bold text-[#E8B94F]">{report.reportCode}</div>
            <div className="text-white/75 mt-1">Tested: {report.testingDate}</div>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                { label: 'Soil pH', val: `${report.phLevel}`, status: classifySoilMetric('ph', report.phLevel).label },
                { label: 'EC (Salinity)', val: `${report.ecDsM} dS/m`, status: classifySoilMetric('ec', report.ecDsM).label },
                { label: 'Organic Carbon', val: `${report.organicCarbonPct}%`, status: classifySoilMetric('oc', report.organicCarbonPct).label },
                { label: 'Nitrogen (N)', val: `${report.nitrogenKgHa} kg/ha`, status: classifySoilMetric('n', report.nitrogenKgHa).label },
                { label: 'Phosphorus (P)', val: `${report.phosphorusKgHa} kg/ha`, status: classifySoilMetric('p', report.phosphorusKgHa).label },
                { label: 'Potassium (K)', val: `${report.potassiumKgHa} kg/ha`, status: classifySoilMetric('k', report.potassiumKgHa).label },
              ].map((cell) => (
                <div key={cell.label} className="p-3.5 rounded-xl bg-[#FAF8EF] border border-[#244333]/10">
                  <div className="text-xs text-[#244333]/65">{cell.label}</div>
                  <div className="font-mono-num text-lg font-bold text-[#244333] mt-0.5">
                    {cell.val}
                  </div>
                  <div className="text-[11px] font-semibold text-[#246B45] mt-0.5">{cell.status}</div>
                </div>
              ))}
            </div>

            <div className="md:col-span-4 flex flex-col items-center justify-center p-4 rounded-xl bg-[#FAF8EF] border border-[#244333]/10 text-center">
              {qrDataUrl && (
                <img
                  src={qrDataUrl}
                  alt={`QR Verification Code for ${report.reportCode}`}
                  className="w-36 h-36 rounded-lg bg-white p-1"
                />
              )}
              <div className="text-xs font-semibold text-[#244333] mt-2">
                Scan QR for Report Access
              </div>
              <div className="font-mono-num text-[11px] text-[#244333]/65 mt-0.5">
                {report.reportCode}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#244333]/10 text-xs">
            <div>Zinc (Zn): <strong className="font-mono-num">{report.zincPpm} ppm</strong></div>
            <div>Boron (B): <strong className="font-mono-num">{report.boronPpm} ppm</strong></div>
            <div>Iron (Fe): <strong className="font-mono-num">{report.ironPpm} ppm</strong></div>
            <div>Sulphur (S): <strong className="font-mono-num">{report.sulphurPpm} ppm</strong></div>
          </div>

          <div className="p-4 rounded-xl bg-[#246B45]/5 border border-[#246B45]/15 space-y-2 text-sm">
            <div>
              <strong className="text-[#244333]">Lab Advisory:</strong>{' '}
              <span className="text-[#244333]/85">{report.recommendations}</span>
            </div>
            <div>
              <strong className="text-[#244333]">Recommended Crops:</strong>{' '}
              <span className="text-[#246B45] font-semibold">{report.recommendedCrops}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#244333]/65 pt-2 border-t border-[#244333]/10">
            <span>Testing Laboratory: {report.labName} ({report.labAccreditation})</span>
            <span>Verified by: {report.enteredByLabAdmin}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
