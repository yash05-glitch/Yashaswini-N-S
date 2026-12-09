import React, { useEffect, useState } from 'react';
import { CalendarCheck, FlaskConical } from 'lucide-react';
import { LabService, PageId } from '../types/soilcare.ts';

interface ServicesPageProps {
  onNavigate: (page: PageId, params?: Record<string, string>) => void;
}

interface ServiceWithLab {
  service: LabService;
  labName: string;
  labCity: string;
  labVerified: boolean;
  labIsDemo: boolean;
}

const PARAMETER_GUIDE = [
  {
    key: 'ph',
    title: 'Soil pH Testing',
    ideal: '6.0 – 7.5',
    why: 'Controls how well crop roots absorb Nitrogen, Phosphorus, Potassium, and micronutrients.',
  },
  {
    key: 'ec',
    title: 'Electrical Conductivity (EC)',
    ideal: '< 1.0 dS/m',
    why: 'Detects excess soluble salts that cause seedling burn and poor water uptake.',
  },
  {
    key: 'nitrogen',
    title: 'Nitrogen (N) Testing',
    ideal: '280 – 560 kg/ha',
    why: 'Essential for chlorophyll, leaf canopy development, and early crop vigor.',
  },
  {
    key: 'phosphorus',
    title: 'Phosphorus (P) Testing',
    ideal: '22 – 56 kg/ha',
    why: 'Drives strong root establishment, flowering, and grain formation.',
  },
  {
    key: 'potassium',
    title: 'Potassium (K) Testing',
    ideal: '140 – 330 kg/ha',
    why: 'Improves drought tolerance, stem strength, and resistance to pests and disease.',
  },
  {
    key: 'organic_carbon',
    title: 'Organic Carbon Testing',
    ideal: '> 0.75%',
    why: 'Measures soil organic humus, moisture retention, and beneficial microbial activity.',
  },
  {
    key: 'micronutrients',
    title: 'Micronutrient Testing (Zn, B, Fe, S)',
    ideal: 'Zn > 0.6 ppm, B > 0.5 ppm',
    why: 'Prevents hidden yield losses caused by trace element deficiencies in intensive farming.',
  },
  {
    key: 'complete_health',
    title: 'Complete Soil Health Package',
    ideal: 'All 12 Parameters',
    why: 'Comprehensive seasonal baseline prior to Kharif or Rabi sowing with crop-specific guidance.',
  },
];

export const ServicesPage: React.FC<ServicesPageProps> = ({ onNavigate }) => {
  const [rows, setRows] = useState<ServiceWithLab[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeKey, setActiveKey] = useState<string>('all');

  useEffect(() => {
    fetch('/api/services')
      .then((res) => res.json())
      .then((data) => setRows(data.services || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filtered = activeKey === 'all' ? rows : rows.filter((r) => r.service.serviceKey === activeKey);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      <div className="max-w-3xl space-y-2">
        <h1 className="font-display text-3xl font-bold text-[#244333] tracking-tight">
          Soil Testing Services & Parameters
        </h1>
        <p className="text-sm text-[#244333]/75 leading-relaxed">
          Understand every soil health parameter and compare live laboratory pricing and turnaround times configured by each laboratory administrator.
        </p>
      </div>

      {/* Parameter Educational Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {PARAMETER_GUIDE.map((item) => (
          <div
            key={item.key}
            className="bg-white rounded-xl border border-[#244333]/10 p-5 flex flex-col justify-between space-y-3"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <FlaskConical className="w-4 h-4 text-[#246B45]" />
                <span className="font-mono-num text-xs text-[#246B45] font-semibold">
                  Ref: {item.ideal}
                </span>
              </div>
              <h3 className="font-display font-bold text-base text-[#244333]">{item.title}</h3>
              <p className="text-xs text-[#244333]/75 leading-relaxed">{item.why}</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveKey(item.key)}
              className="text-left text-xs font-semibold text-[#246B45] hover:underline cursor-pointer pt-2 border-t border-[#244333]/10"
            >
              Filter Lab Offerings Below
            </button>
          </div>
        ))}
      </div>

      {/* Filterable Laboratory Price Table */}
      <div className="bg-white rounded-xl border border-[#244333]/10 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-xl font-bold text-[#244333]">
            Laboratory Availability & Configurable Pricing
          </h2>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#FAF8EF] rounded-lg border border-[#244333]/10">
            <button
              type="button"
              onClick={() => setActiveKey('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                activeKey === 'all' ? 'bg-[#246B45] text-white' : 'text-[#244333]/75'
              }`}
            >
              All Tests
            </button>
            {PARAMETER_GUIDE.slice(0, 4).map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setActiveKey(p.key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  activeKey === p.key ? 'bg-[#246B45] text-white' : 'text-[#244333]/75'
                }`}
              >
                {p.title.split(' ')[0]} {p.title.split(' ')[1]}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="h-48 bg-[#FAF8EF] rounded-lg animate-pulse" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#244333]/15 text-left text-xs text-[#244333]/65">
                  <th className="py-3 pr-4">Service Name</th>
                  <th className="py-3 px-4">Laboratory</th>
                  <th className="py-3 px-4">Est. Time</th>
                  <th className="py-3 px-4 text-right">Price</th>
                  <th className="py-3 pl-4 text-right">Book</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#244333]/10">
                {filtered.map((item) => (
                  <tr key={item.service.id} className="hover:bg-[#FAF8EF]/60">
                    <td className="py-3.5 pr-4">
                      <div className="font-semibold text-[#244333]">{item.service.name}</div>
                      <div className="text-xs text-[#244333]/70">{item.service.description}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-[#244333]">{item.labName}</div>
                      <div className="text-xs text-[#244333]/65">
                        {item.labCity} · {item.labVerified ? 'Verified' : 'Pending'}
                        {item.labIsDemo ? ' · Demo' : ''}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono-num text-xs whitespace-nowrap">
                      {item.service.processingDays} days
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-bold text-[#246B45] whitespace-nowrap">
                      ₹{item.service.priceInr}
                    </td>
                    <td className="py-3.5 pl-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate('book', {
                            labId: String(item.service.labId),
                            serviceId: String(item.service.id),
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#246B45] text-white text-xs font-semibold hover:bg-[#1e5939] cursor-pointer"
                      >
                        <CalendarCheck className="w-3.5 h-3.5" />
                        Book
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
