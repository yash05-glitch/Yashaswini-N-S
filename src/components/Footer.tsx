import React from 'react';
import { Sprout } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { t } from '../lib/i18n.ts';
import { PageId } from '../types/soilcare.ts';

interface FooterProps {
  onNavigate: (page: PageId) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const { language } = useAuth();

  return (
    <footer className="bg-[#1b3628] text-[#FAF8EF]/90 border-t border-[#244333]/20 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="md:col-span-1 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-[#69A96B] text-[#1b3628] flex items-center justify-center">
                <Sprout className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className="font-display text-xl font-bold text-white">SoilCare</span>
            </div>
            <p className="text-sm text-[#FAF8EF]/75 leading-relaxed">{t(language, 'tagline')}</p>
            <p className="text-xs text-[#FAF8EF]/60 leading-relaxed">
              Connecting farmers and soil-testing laboratories across India with transparent booking,
              tracking, and verified Soil Health Cards.
            </p>
          </div>

          <div>
            <h4 className="font-display text-sm font-semibold text-white mb-4">Farmer Portal</h4>
            <ul className="space-y-2.5 text-sm text-[#FAF8EF]/75">
              <li>
                <button type="button" onClick={() => onNavigate('labs')} className="hover:text-[#E8B94F] transition-colors cursor-pointer">
                  Find Laboratories
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('book')} className="hover:text-[#E8B94F] transition-colors cursor-pointer">
                  Book Soil Test
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('track')} className="hover:text-[#E8B94F] transition-colors cursor-pointer">
                  Track Soil Sample
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('my-reports')} className="hover:text-[#E8B94F] transition-colors cursor-pointer">
                  Digital Soil Reports
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('ai-assistant')} className="hover:text-[#E8B94F] transition-colors cursor-pointer">
                  AI Soil Assistant (EN / ಕನ್ನಡ)
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-display text-sm font-semibold text-white mb-4">Organization</h4>
            <ul className="space-y-2.5 text-sm text-[#FAF8EF]/75">
              <li>
                <button type="button" onClick={() => onNavigate('about')} className="hover:text-[#E8B94F] transition-colors cursor-pointer">
                  About Us
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('services')} className="hover:text-[#E8B94F] transition-colors cursor-pointer">
                  Soil Testing Services
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('contact')} className="hover:text-[#E8B94F] transition-colors cursor-pointer">
                  Contact & Farmer Help
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('auth')} className="hover:text-[#E8B94F] transition-colors cursor-pointer">
                  Sign In / Demo Accounts
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('super-admin')} className="hover:text-[#E8B94F] transition-colors cursor-pointer">
                  Admin Panel
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="font-display text-sm font-semibold text-white mb-4">Helpdesk & Support</h4>
            <p className="text-sm text-[#FAF8EF]/80">Agri Tech Support Center, Bengaluru, Karnataka</p>
            <p className="text-sm font-mono-num text-[#E8B94F]">+91 80 4120 8899</p>
            <p className="text-sm text-[#FAF8EF]/75">helpdesk@soilcare.in</p>
            <p className="text-xs text-[#FAF8EF]/55 pt-1">
              Mon–Sat · 8:30 AM – 6:30 PM IST
            </p>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#FAF8EF]/60">
          <p>© {new Date().getFullYear()} SoilCare Smart Soil Testing Portal. All laboratory reports show verified lab entries only.</p>
          <p>Supports English & ಕನ್ನಡ · Powered by PostgreSQL & Google Maps Platform</p>
        </div>
      </div>
    </footer>
  );
};
