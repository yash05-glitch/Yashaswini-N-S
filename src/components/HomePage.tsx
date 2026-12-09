import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CalendarCheck,
  ChevronDown,
  FileCheck2,
  FlaskConical,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { t } from '../lib/i18n.ts';
import { Laboratory, PageId } from '../types/soilcare.ts';

interface HomePageProps {
  onNavigate: (page: PageId, params?: Record<string, string>) => void;
}

const SOIL_SERVICES_HIGHLIGHTS = [
  {
    key: 'complete_health',
    name: 'Complete Soil Health Testing',
    summary: 'Full 12-parameter analysis covering pH, EC, Organic Carbon, N, P, K, Zn, B, Fe, and S.',
    turnaround: '3 Days',
    typicalFee: '₹550 – ₹680',
  },
  {
    key: 'ph',
    name: 'Soil pH & Salinity (EC)',
    summary: 'Measures soil acidity, alkalinity, and soluble salt concentration to guide lime or gypsum usage.',
    turnaround: '24 Hours',
    typicalFee: '₹110 – ₹150',
  },
  {
    key: 'nitrogen',
    name: 'NPK Macronutrient Profiling',
    summary: 'Evaluates available Nitrogen, Phosphorus, and Potassium for targeted basal and top-dressing doses.',
    turnaround: '2 Days',
    typicalFee: '₹160 – ₹200',
  },
  {
    key: 'micronutrients',
    name: 'Micronutrient Analysis (Zn, B, Fe, S)',
    summary: 'Detects hidden micronutrient deficiencies responsible for stunted flowering or leaf chlorosis.',
    turnaround: '3–4 Days',
    typicalFee: '₹360 – ₹440',
  },
];

const FAQS = [
  {
    q: 'How do I collect a soil sample from my farm before the test?',
    a: 'Clear surface litter, dig a V-shaped pit 15 cm deep at 6–8 spots in a zig-zag pattern across a uniform field, mix the soil cleanly in a bucket, and pack 500g in a clean bag. You can also choose Farm Sample Collection at supported labs.',
  },
  {
    q: 'Are the laboratory prices and slots live?',
    a: 'Yes. Each laboratory administrator sets their own test pricing, turnaround times, operating hours, and daily slot capacities directly in SoilCare. Demo labs are clearly labelled for presentation until live laboratories register.',
  },
  {
    q: 'How do I access my Digital Soil Health Card and QR report?',
    a: 'Once the laboratory uploads your verified readings, your My Reports dashboard unlocks both a downloadable/printable Digital Soil Health Card and a unique QR code for instant verification.',
  },
  {
    q: 'Does the AI Soil Assistant invent test values?',
    a: 'Never. Our AI Soil Assistant reads only the laboratory-confirmed values from your selected report and clearly separates verified lab results from general agricultural guidance in English or Kannada.',
  },
];

export const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  const { language, setLanguage } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [featuredLabs, setFeaturedLabs] = useState<Laboratory[]>([]);
  const [loadingLabs, setLoadingLabs] = useState(true);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  useEffect(() => {
    let active = true;
    fetch('/api/labs')
      .then((res) => res.json())
      .then((data) => {
        if (active) {
          setFeaturedLabs((data.laboratories || []).slice(0, 3));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingLabs(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onNavigate('labs', searchQuery.trim() ? { q: searchQuery.trim() } : undefined);
  };

  return (
    <div className="space-y-20 pb-20">
      {/* 1. Hero Section */}
      <section className="relative overflow-hidden bg-[#1b3628]">
        <div className="absolute inset-0">
          <img
            src="/src/assets/images/hero_indian_farmland_1796658451617.jpg"
            alt="Indian farmer inspecting fertile dark soil across lush green agricultural fields"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#13291d]/95 via-[#13291d]/75 to-[#13291d]/30" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
          <div className="max-w-2xl space-y-6">
            <p className="text-sm font-medium text-[#E8B94F] tracking-wide">
              {t(language, 'tagline')}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold text-white leading-[1.1] tracking-tight text-balance">
              {t(language, 'heroHeadline')}
            </h1>
            <p className="text-base sm:text-lg text-[#FAF8EF]/90 leading-relaxed max-w-xl">
              {t(language, 'heroSubhead')}
            </p>

            {/* Search Laboratories by Location */}
            <form
              onSubmit={handleSearchSubmit}
              className="flex flex-col sm:flex-row gap-3 pt-2"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#244333]/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t(language, 'searchPlaceholder')}
                  className="w-full pl-10 pr-4 py-3.5 rounded-xl bg-white text-[#244333] text-sm placeholder:text-[#244333]/50 focus:outline-none focus:ring-2 focus:ring-[#E8B94F]"
                />
              </div>
              <button
                type="submit"
                className="px-6 py-3.5 rounded-xl bg-[#E8B94F] text-[#244333] font-semibold text-sm hover:bg-[#dfb043] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t(language, 'searchBtn')}
              </button>
            </form>

            {/* Primary CTA & Utility Links */}
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('book')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#246B45] text-white font-semibold text-sm hover:bg-[#1e5939] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <CalendarCheck className="w-4 h-4" />
                {t(language, 'navBook')}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('ai-assistant')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 text-white border border-white/25 font-medium text-sm hover:bg-white/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#E8B94F]" />
                {t(language, 'aiAssistantTitle')}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Workspace Quick Utility Strip (Language, About, Contact, Demo Access) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-12 relative z-10">
        <div className="bg-white rounded-xl border border-[#244333]/10 shadow-sm px-5 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-6 text-sm font-medium text-[#244333]/80">
            <button type="button" onClick={() => onNavigate('about')} className="hover:text-[#246B45] transition-colors cursor-pointer">
              About SoilCare
            </button>
            <span className="text-[#244333]/20" aria-hidden="true">·</span>
            <button type="button" onClick={() => onNavigate('contact')} className="hover:text-[#246B45] transition-colors cursor-pointer">
              Contact & Farmer Support
            </button>
            <span className="text-[#244333]/20" aria-hidden="true">·</span>
            <button type="button" onClick={() => onNavigate('auth')} className="hover:text-[#246B45] transition-colors cursor-pointer">
              Presentation Demo Accounts
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#FAF8EF] rounded-lg border border-[#244333]/10">
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                language === 'en' ? 'bg-[#246B45] text-white' : 'text-[#244333]/75 hover:text-[#244333]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLanguage('kn')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                language === 'kn' ? 'bg-[#246B45] text-white' : 'text-[#244333]/75 hover:text-[#244333]'
              }`}
            >
              ಕನ್ನಡ
            </button>
          </div>
        </div>
      </section>

      {/* 2. How It Works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10">
          <h2 className="font-display text-3xl font-bold text-[#244333] tracking-tight text-balance">
            {t(language, 'howItWorksTitle')}
          </h2>
          <p className="text-[#244333]/75 mt-2 leading-relaxed">
            Four transparent steps from booking a certified soil clinic to receiving your QR-verified Soil Health Card.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {[
            {
              num: '01.',
              title: 'Discover & Compare Labs',
              desc: 'Search verified soil laboratories by village, district, or PIN code and compare exact test prices.',
            },
            {
              num: '02.',
              title: 'Book Time Slot',
              desc: 'Select your soil test service, choose lab visit or farm collection, and lock an available slot.',
            },
            {
              num: '03.',
              title: 'Track Lab Analysis',
              desc: 'Follow your sample from collection to laboratory testing through a 7-stage visual status timeline.',
            },
            {
              num: '04.',
              title: 'Soil Health Card & AI',
              desc: 'Download your printable PDF report, scan QR verification, and ask our bilingual AI Soil Assistant.',
            },
          ].map((step) => (
            <div
              key={step.num}
              className="bg-white rounded-xl border border-[#244333]/10 p-6 space-y-3"
            >
              <div className="font-mono-num text-lg font-bold text-[#246B45]">{step.num}</div>
              <h3 className="font-display text-lg font-bold text-[#244333]">{step.title}</h3>
              <p className="text-sm text-[#244333]/75 leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Featured Laboratories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-3xl font-bold text-[#244333] tracking-tight">
              {t(language, 'featuredLabsTitle')}
            </h2>
            <p className="text-sm text-[#244333]/70 mt-1">
              Demo listings are clearly marked for presentation until real regional laboratories onboard.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('labs')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#246B45] hover:underline cursor-pointer"
          >
            Compare All Laboratories
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {loadingLabs ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-80 rounded-xl bg-white border border-[#244333]/10 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {featuredLabs.map((lab) => (
              <div
                key={lab.id}
                className="bg-white rounded-xl border border-[#244333]/10 overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div>
                  <div className="aspect-[4/3] bg-[#244333]/5 overflow-hidden">
                    <img
                      src={lab.imageUrl}
                      alt={lab.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs text-[#244333]/70">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#246B45]">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {lab.verified ? 'Verified' : 'Pending Verification'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{lab.city}, {lab.district}</span>
                      {lab.isDemo && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Demo Data</span>
                        </>
                      )}
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#244333] leading-snug">
                      {lab.name}
                    </h3>
                    <p className="text-sm text-[#244333]/75 line-clamp-2">{lab.description}</p>
                    <div className="pt-2 flex items-center justify-between text-xs text-[#244333]/80 border-t border-[#244333]/10">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#246B45]" />
                        PIN {lab.pinCode}
                      </span>
                      <span className="font-mono-num font-semibold text-[#246B45]">
                        From ₹{lab.minPrice || 120}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="px-5 pb-5 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('lab-details', { labId: String(lab.id) })}
                    className="flex-1 py-2.5 text-xs font-semibold rounded-lg border border-[#244333]/20 text-[#244333] hover:bg-[#FAF8EF] transition-colors cursor-pointer"
                  >
                    View Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('book', { labId: String(lab.id) })}
                    className="flex-1 py-2.5 text-xs font-semibold rounded-lg bg-[#246B45] text-white hover:bg-[#1e5939] transition-colors cursor-pointer"
                  >
                    Book Test
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. Popular Soil Testing Services */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-3xl font-bold text-[#244333] tracking-tight">
              {t(language, 'popularServicesTitle')}
            </h2>
            <p className="text-sm text-[#244333]/70 mt-1">
              Configurable laboratory tests tailored to Indian soil profiles and seasonal crops.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('services')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#246B45] hover:underline cursor-pointer"
          >
            Explore All 8 Services
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {SOIL_SERVICES_HIGHLIGHTS.map((svc) => (
            <div
              key={svc.key}
              className="bg-white rounded-xl border border-[#244333]/10 p-6 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2.5">
                <FlaskConical className="w-5 h-5 text-[#246B45]" />
                <h3 className="font-display text-base font-bold text-[#244333]">{svc.name}</h3>
                <p className="text-sm text-[#244333]/75 leading-relaxed">{svc.summary}</p>
              </div>
              <div className="pt-3 border-t border-[#244333]/10 flex items-center justify-between text-xs">
                <span className="text-[#244333]/65">Est. {svc.turnaround}</span>
                <span className="font-mono-num font-semibold text-[#246B45]">{svc.typicalFee}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Why Choose SoilCare */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-2xl border border-[#244333]/10 overflow-hidden grid grid-cols-1 lg:grid-cols-2 items-stretch">
          <div className="p-8 lg:p-12 flex flex-col justify-center space-y-6">
            <h2 className="font-display text-3xl font-bold text-[#244333] tracking-tight text-balance">
              {t(language, 'whySoilCareTitle')}
            </h2>
            <div className="space-y-4 text-sm text-[#244333]/80 leading-relaxed">
              <div>
                <h4 className="font-display font-bold text-[#244333] text-base">
                  Verified Lab-Entered Readings Only
                </h4>
                <p className="mt-1">
                  SoilCare strictly records laboratory-measured pH, EC, NPK, and micronutrient values—never fabricated readings or estimates.
                </p>
              </div>
              <div>
                <h4 className="font-display font-bold text-[#244333] text-base">
                  Side-by-Side Lab Comparison & Sample Pickup
                </h4>
                <p className="mt-1">
                  Compare testing prices across nearby labs, check real slot availability, and choose farm collection where offered.
                </p>
              </div>
              <div>
                <h4 className="font-display font-bold text-[#244333] text-base">
                  QR-Enabled Soil Health Cards & Bilingual AI
                </h4>
                <p className="mt-1">
                  Scan any report QR code for verification and ask questions in English or ಕನ್ನಡ grounded in your actual soil data.
                </p>
              </div>
            </div>
            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('labs')}
                className="px-5 py-2.5 rounded-lg bg-[#246B45] text-white text-sm font-semibold hover:bg-[#1e5939] cursor-pointer"
              >
                Compare Laboratories
              </button>
              <button
                type="button"
                onClick={() => onNavigate('track')}
                className="px-5 py-2.5 rounded-lg border border-[#244333]/20 text-[#244333] text-sm font-semibold hover:bg-[#FAF8EF] cursor-pointer"
              >
                Track Sample
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 p-4 bg-[#FAF8EF]">
            <img
              src="/src/assets/images/farmer_soil_collection_1796658451858.jpg"
              alt="Farmer collecting composite soil sample with stainless steel auger"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover rounded-xl"
            />
            <img
              src="/src/assets/images/lab_agronomist_team_1796658451765.jpg"
              alt="Agricultural scientists analyzing soil test parameters in laboratory"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover rounded-xl"
            />
          </div>
        </div>
      </section>

      {/* 6. Farmer Testimonials (Clearly labelled demo stories) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h2 className="font-display text-3xl font-bold text-[#244333] tracking-tight">
            {t(language, 'testimonialsTitle')}
          </h2>
          <p className="text-sm text-[#244333]/70 mt-1">
            Illustrative farmer outcomes demonstrating SoilCare’s report-driven workflow.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              name: 'Ramesh Gowda',
              meta: 'Paddy & Ragi Farmer · Kanakapura, Ramanagara (Demo)',
              quote:
                'Before using SoilCare, I applied urea blindly every season. My verified lab report showed adequate Potassium but low Zinc, helping me balance inputs and improve paddy grain filling.',
            },
            {
              name: 'Lakshmi Devi',
              meta: 'Sugarcane Grower · Hinkal, Mysuru (Demo)',
              quote:
                'Comparing two labs by price and turnaround saved both travel time and cost. Tracking the sample step-by-step gave me confidence before sowing.',
            },
            {
              name: 'Basavaraj Patil',
              meta: 'Chilli & Pulse Farmer · Dharwad (Demo)',
              quote:
                'Having the Soil Health Card explained in simple Kannada through the AI Soil Assistant made pH and organic carbon numbers easy for our whole family to act on.',
            },
          ].map((item) => (
            <div
              key={item.name}
              className="bg-white rounded-xl border border-[#244333]/10 p-6 space-y-4"
            >
              <p className="text-sm text-[#244333]/85 leading-relaxed">“{item.quote}”</p>
              <div className="pt-3 border-t border-[#244333]/10">
                <div className="font-display font-bold text-sm text-[#244333]">{item.name}</div>
                <div className="text-xs text-[#244333]/65 mt-0.5">{item.meta}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 7. Frequently Asked Questions */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="font-display text-3xl font-bold text-[#244333] tracking-tight text-center mb-8">
          {t(language, 'faqTitle')}
        </h2>
        <div className="space-y-3">
          {FAQS.map((faq, idx) => {
            const isOpen = openFaqIdx === idx;
            return (
              <div
                key={faq.q}
                className="bg-white rounded-xl border border-[#244333]/10 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                  className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 font-display font-semibold text-[#244333] hover:bg-[#FAF8EF]/60 cursor-pointer"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#246B45] shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm text-[#244333]/80 leading-relaxed border-t border-[#244333]/10 pt-3">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-10 bg-[#246B45] text-white rounded-2xl p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="space-y-1.5">
            <h3 className="font-display text-2xl font-bold">Ready to test your farm soil?</h3>
            <p className="text-sm text-white/85">
              Book an appointment with a nearby soil laboratory in under 2 minutes.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('book')}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#E8B94F] text-[#244333] font-semibold text-sm hover:bg-[#dfb043] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileCheck2 className="w-4 h-4" />
            Book Soil Test Now
          </button>
        </div>
      </section>
    </div>
  );
};
