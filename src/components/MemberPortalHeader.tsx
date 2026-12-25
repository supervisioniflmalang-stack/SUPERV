import { ClipboardCheck, Home, LogOut, UserCircle2, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { useCopy } from '../lib/CopyContext';
import { BrandLogo } from './BrandLogo';
import { FloatingBottomTabBar, SegmentedGlassTabs, type SlidingTabItem } from './SlidingTabBar';

export type MemberNavKey = 'home' | 'peer' | 'raters' | 'profile';

interface MemberPortalHeaderProps {
  active: MemberNavKey;
  memberName: string;
  logoDataUrl?: string;
  portalTitle?: string;
  peerBadge?: string;
  ratersBadge?: string;
  raportReady?: boolean;
  labels?: Partial<Record<MemberNavKey, string>>;
  onNavigate: (target: MemberNavKey) => void;
  onLogout: () => void;
  children?: ReactNode;
}

export function MemberPortalHeader({
  active,
  memberName,
  logoDataUrl,
  portalTitle,
  peerBadge,
  ratersBadge,
  raportReady,
  labels,
  onNavigate,
  onLogout,
  children,
}: MemberPortalHeaderProps) {
  const { t } = useCopy();
  const navItems: Array<SlidingTabItem<MemberNavKey>> = [
    { key: 'home', label: labels?.home || t('nav_home') || 'Beranda', icon: Home },
    { key: 'peer', label: labels?.peer || t('nav_peer') || 'Nilai Teman', icon: ClipboardCheck, badge: peerBadge },
    { key: 'raters', label: labels?.raters || t('nav_raters') || 'Penilaiku', icon: Users, badge: ratersBadge },
    { key: 'profile', label: labels?.profile || t('nav_profile') || 'Profil Saya', icon: UserCircle2, dot: Boolean(raportReady) },
  ];

  const activeLabel = navItems.find((item) => item.key === active)?.label ?? 'Beranda';

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row">
      {/* Desktop Liquid Glass Sidebar (matches AdminPortal) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-72 lg:shrink-0 glass-sidebar sticky top-0 h-dvh">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="px-5 h-16 flex items-center gap-3 border-b border-[#0F2544]/[0.08] text-left cursor-pointer"
        >
          <BrandLogo
            size="sm"
            brandingOverride={logoDataUrl ? { logoDataUrl } : undefined}
          />
          <div className="min-w-0">
            <span className="block text-[15px] font-bold text-[#0F2544] tracking-tight truncate">
              {portalTitle || t('app_title')}
            </span>
            <span className="block text-[13px] text-[#334E68]">Portal Anggota</span>
          </div>
        </button>

        <nav className="flex-1 p-3.5 space-y-1.5 overflow-y-auto" aria-label="Menu Anggota">
          <p className="px-3 pb-1 text-[13px] font-semibold text-[#334E68]">Menu Utama</p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = active === item.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onNavigate(item.key)}
                className={`w-full min-h-[46px] px-3.5 rounded-full text-[15px] flex items-center gap-3 press-scale transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#0F2544] text-white font-semibold shadow-sm'
                    : 'text-[#0F2544] font-medium hover:bg-[#0F2544]/[0.08]'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span className="flex-1 text-left truncate">{item.label}</span>
                {item.badge ? (
                  <span
                    className={`text-[13px] font-semibold tabular-nums shrink-0 ${
                      isActive ? 'text-[#5EEAD4]' : 'text-[#334E68]'
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : item.dot ? (
                  <span
                    aria-label="Raport tersedia"
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      isActive ? 'bg-[#5EEAD4]' : 'bg-[#0B6B63]'
                    }`}
                  />
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#0F2544]/[0.08] space-y-1.5">
          <p className="text-[14px] font-semibold text-[#0F2544] truncate px-2 pb-1">
            {memberName}
          </p>
          <button
            type="button"
            onClick={onLogout}
            className="w-full min-h-[44px] px-3.5 rounded-full text-[14px] font-semibold text-[#991B1B] hover:bg-[#FEF2F2] flex items-center gap-2.5 cursor-pointer press-scale"
          >
            <LogOut className="w-4 h-4" />
            <span>{t('nav_logout')}</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 glass-header safe-top-pad">
          <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="flex lg:hidden items-center gap-3 min-w-0 cursor-pointer shrink-0 press-scale"
              >
                <BrandLogo
                  size="sm"
                  brandingOverride={logoDataUrl ? { logoDataUrl } : undefined}
                />
                <span className="text-[16px] font-bold text-[#0F2544] tracking-tight truncate">
                  {portalTitle || t('app_title')}
                </span>
              </button>
              <span className="hidden lg:block text-[20px] font-bold text-[#0F2544] tracking-tight truncate">
                {activeLabel}
              </span>
            </div>

            <div className="hidden md:flex lg:hidden">
              <SegmentedGlassTabs
                items={navItems}
                active={active}
                onSelect={onNavigate}
                ariaLabel="Menu Anggota"
              />
            </div>

            <div className="flex lg:hidden items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onLogout}
                className="min-h-[44px] px-3.5 rounded-full flex items-center gap-1.5 text-[15px] font-semibold text-[#0F2544] hover:bg-[#0F2544]/[0.08] cursor-pointer press-scale"
              >
                <LogOut className="w-[18px] h-[18px]" />
                <span>{t('nav_logout')}</span>
              </button>
            </div>
          </div>
        </header>

        {children}
      </div>

      {/* Mobile Floating Bottom Tab Bar (unchanged) */}
      <FloatingBottomTabBar
        items={navItems}
        active={active}
        onSelect={onNavigate}
        ariaLabel="Navigasi Utama Anggota"
      />
    </div>
  );
}
