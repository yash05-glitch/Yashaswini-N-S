import React, { useState } from 'react';
import { Menu, Sprout, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { t } from '../lib/i18n.ts';
import { PageId } from '../types/soilcare.ts';

interface NavbarProps {
  currentPage: PageId;
  onNavigate: (page: PageId, params?: Record<string, string>) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ currentPage, onNavigate }) => {
  const { user, language, notifications } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const dashboardPage: PageId =
    user?.role === 'super_admin'
      ? 'super-admin'
      : user?.role === 'lab_admin'
        ? 'lab-dashboard'
        : 'farmer-dashboard';

  const navItems: Array<{ id: PageId; label: string }> = [
    { id: 'home', label: t(language, 'navHome') },
    { id: 'labs', label: t(language, 'navLabs') },
    { id: 'services', label: t(language, 'navServices') },
    { id: 'track', label: t(language, 'navTrack') },
    { id: 'my-reports', label: t(language, 'navReports') },
  ];

  const handleGo = (page: PageId) => {
    setMobileOpen(false);
    onNavigate(page);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAF8EF]/95 backdrop-blur-sm border-b border-[#244333]/10 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleGo('home')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#246B45] rounded-md"
        >
          <span className="w-8 h-8 rounded-lg bg-[#246B45] text-white flex items-center justify-center">
            <Sprout className="w-4 h-4" aria-hidden="true" />
          </span>
          <span className="font-display text-xl font-bold tracking-tight text-[#244333]">
            {t(language, 'brand')}
          </span>
        </button>

        {/* Zone 2: Primary Navigation Links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#244333]/80">
          {navItems.map((item) => {
            const isActive =
              currentPage === item.id ||
              (item.id === 'labs' && currentPage === 'lab-details') ||
              (item.id === 'my-reports' && currentPage === 'health-card');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleGo(item.id)}
                className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#246B45] border-[#246B45] font-semibold'
                    : 'border-transparent hover:text-[#246B45] hover:border-[#69A96B]/50'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action + Mobile Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleGo(user ? dashboardPage : 'auth')}
            className="hidden sm:inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-[#246B45] text-white hover:bg-[#1d5637] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {user
              ? `${t(language, 'dashboard')}${unreadCount > 0 ? ` (${unreadCount})` : ''}`
              : `${t(language, 'signIn')} / ${t(language, 'register')}`}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg text-[#244333] hover:bg-[#244333]/5"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden bg-white border-t border-[#244333]/10 px-4 py-4 space-y-2">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleGo(item.id)}
              className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                currentPage === item.id
                  ? 'bg-[#246B45]/10 text-[#246B45] font-semibold'
                  : 'text-[#244333] hover:bg-[#FAF8EF]'
              }`}
            >
              {item.label}
            </button>
          ))}
          <div className="pt-2 border-t border-[#244333]/10 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => handleGo('book')}
              className="w-full px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#E8B94F] text-[#244333]"
            >
              {t(language, 'navBook')}
            </button>
            <button
              type="button"
              onClick={() => handleGo(user ? dashboardPage : 'auth')}
              className="w-full px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#246B45] text-white"
            >
              {user ? t(language, 'dashboard') : `${t(language, 'signIn')} / ${t(language, 'register')}`}
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
