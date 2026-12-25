import { ClipboardCheck, Home, LogOut, UserCircle2, Users } from 'lucide-react';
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
}: MemberPortalHeaderProps) {
  const { t } = useCopy();
  const navItems: Array<SlidingTabItem<MemberNavKey>> = [
    { key: 'home', label: labels?.home || t('nav_home') || 'Beranda', icon: Home },
    { key: 'peer', label: labels?.peer || t('nav_peer') || 'Nilai Teman', icon: ClipboardCheck, badge: peerBadge },
    { key: 'raters', label: labels?.raters || t('nav_raters') || 'Penilaiku', icon: Users, badge: ratersBadge },
    { key: 'profile', label: labels?.profile || t('nav_profile') || 'Profil Saya', icon: UserCircle2, dot: Boolean(raportReady) },
  ];

  return (
    <>
      <header className="sticky top-0 z-30 glass-header safe-top-pad">
        <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-3 min-w-0 cursor-pointer shrink-0 press-scale"
          >
            <BrandLogo
              size="sm"
              brandingOverride={logoDataUrl ? { logoDataUrl } : undefined}
            />
            <span className="text-[16px] font-bold text-[#0F2544] tracking-tight truncate">
              {portalTitle || t('app_title')}
            </span>
          </button>

          <div className="hidden md:flex">
            <SegmentedGlassTabs
              items={navItems}
              active={active}
              onSelect={onNavigate}
              ariaLabel="Menu Anggota"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden lg:inline text-[14px] font-semibold text-[#1E3454] max-w-[160px] truncate">
              {memberName}
            </span>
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

      <FloatingBottomTabBar
        items={navItems}
        active={active}
        onSelect={onNavigate}
        ariaLabel="Navigasi Utama Anggota"
      />
    </>
  );
}
