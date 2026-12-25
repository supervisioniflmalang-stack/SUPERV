import {
  AlertTriangle,
  CalendarClock,
  Camera,
  CheckCircle2,
  Download,
  Eye,
  FileBarChart2,
  KeyRound,
  Lock,
  Phone,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { useAppearance } from '../lib/AppearanceContext';
import { buildAppearancePdfOptions } from '../lib/appearanceService';
import { useBranding } from '../lib/BrandingContext';
import { useCopy } from '../lib/CopyContext';
import { getPdfCopySubset } from '../lib/copyDefaults';
import { formatReadableError } from '../lib/firebase';
import { downloadSingleRaportPdf, generateRaportPdfBlob } from '../lib/raportPdf';
import { fetchMemberPublishedRaport, verifyMemberRaportOtp } from '../lib/raportService';
import {
  formatRaportScore,
  formatWeightPct,
  resolveLogoDisplayConfig,
} from '../lib/raportUtils';
import type { MemberPortal, Period, PublishedRaport } from '../lib/types';
import { formatDeadlineId, getInitials } from '../lib/utils';
import { AnimatedNumber } from './AnimatedNumber';
import { MemberPortalHeader, type MemberNavKey } from './MemberPortalHeader';
import { ContentCardSkeleton } from './Skeleton';

interface MemberRaportViewProps {
  period: Period;
  codeHash: string;
  portal: MemberPortal;
  submittedCount: number;
  peerBadge?: string;
  onNavigate: (target: MemberNavKey) => void;
  onBack: () => void;
  onLogout: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const OTP_UNLOCK_SESSION_PREFIX = 'ifl_raport_otp_ok_';
const PROFILE_PHOTO_PREFIX = 'ifl_member_photo_v1_';

function compressProfilePhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File bukan gambar yang valid.'));
      img.onload = () => {
        const size = 240;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Browser tidak mendukung pemrosesan gambar.'));
          return;
        }
        const scale = Math.max(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

function formatWaDisplay(raw?: string): string {
  const digits = String(raw ?? '').trim();
  if (!digits) return 'Belum diisi panitia';
  return `+${digits}`;
}

/** Profil Saya: full modular member profile (photo, identity, WA, concise raport, period history, personal settings) */
export function MemberRaportView({
  period,
  codeHash,
  portal,
  submittedCount,
  peerBadge,
  onNavigate,
  onLogout,
  onNotify,
}: MemberRaportViewProps) {
  const { branding } = useBranding();
  const { copy, t } = useCopy();
  const { config: appearanceConfig, photos: appearancePhotos, devicePrefs, updateDevicePrefs } =
    useAppearance();

  const photoKey = `${PROFILE_PHOTO_PREFIX}${codeHash.slice(0, 24)}`;
  const [photoDataUrl, setPhotoDataUrl] = useState<string>(() => {
    try {
      return localStorage.getItem(photoKey) || '';
    } catch {
      return '';
    }
  });

  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<PublishedRaport | null>(null);
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);
  const [verifyingOtp, setVerifyingOtp] = useState(false);

  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [previewingPdf, setPreviewingPdf] = useState(false);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    try {
      setPhotoDataUrl(localStorage.getItem(photoKey) || '');
    } catch {
      setPhotoDataUrl('');
    }
  }, [photoKey]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const doc = await fetchMemberPublishedRaport(period.id, codeHash);
      if (!active) return;
      setSnapshot(doc);
      if (doc) {
        const key = `${OTP_UNLOCK_SESSION_PREFIX}${period.id}_${codeHash.slice(0, 16)}_v${doc.version}`;
        const alreadyOk = sessionStorage.getItem(key) === '1';
        setOtpVerified(!doc.otpRequired || doc.manualUnlocked || alreadyOk);
      }
      setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, [period.id, codeHash]);

  useEffect(() => {
    return () => {
      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
    };
  }, [pdfPreviewUrl]);

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressProfilePhoto(file);
      localStorage.setItem(photoKey, compressed);
      setPhotoDataUrl(compressed);
      onNotify('success', 'Foto profil disimpan di perangkat ini.');
    } catch (err) {
      onNotify('error', formatReadableError(err));
    }
  };

  const handleRemovePhoto = () => {
    try {
      localStorage.removeItem(photoKey);
    } catch {
      // Ignore storage error
    }
    setPhotoDataUrl('');
    onNotify('success', 'Foto profil dihapus dari perangkat ini.');
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (!snapshot || verifyingOtp) return;
    if (otpInput.trim().length !== 6) {
      setOtpError('Masukkan tepat 6 digit kode OTP dari email kamu.');
      return;
    }
    setVerifyingOtp(true);
    setOtpError(null);
    try {
      const ok = await verifyMemberRaportOtp(period.id, codeHash, otpInput.trim(), snapshot);
      if (!ok) {
        setOtpError('Kode OTP belum cocok. Cek lagi email terbaru dari panitia ya.');
        return;
      }
      const key = `${OTP_UNLOCK_SESSION_PREFIX}${period.id}_${codeHash.slice(0, 16)}_v${snapshot.version}`;
      sessionStorage.setItem(key, '1');
      setOtpVerified(true);
      onNotify('success', 'OTP cocok! Ringkasan raport kamu sudah terbuka.');
    } catch (err) {
      setOtpError(formatReadableError(err));
    } finally {
      setVerifyingOtp(false);
    }
  };

  const getMergedSnapshot = (snap: PublishedRaport): PublishedRaport => ({
    ...snap,
    logoDataUrl: branding.logoDataUrl || snap.logoDataUrl || '',
    logoConfig: resolveLogoDisplayConfig(
      branding.logoDataUrl ? branding : snap.logoConfig ?? branding
    ),
    organizationName: branding.organizationName || snap.organizationName,
  });

  const handleDownloadPdf = async () => {
    if (!snapshot) return;
    setDownloadingPdf(true);
    try {
      const appearancePdf = await buildAppearancePdfOptions(appearanceConfig, appearancePhotos);
      await downloadSingleRaportPdf(
        getMergedSnapshot(snapshot),
        appearancePdf,
        getPdfCopySubset(copy)
      );
      onNotify('success', 'File PDF raport kamu berhasil diunduh.');
    } catch (err) {
      onNotify('error', `Gagal membuat PDF: ${formatReadableError(err)}`);
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleOpenPreviewPdf = async () => {
    if (!snapshot) return;
    setPreviewingPdf(true);
    try {
      const appearancePdf = await buildAppearancePdfOptions(appearanceConfig, appearancePhotos);
      const blob = await generateRaportPdfBlob(
        getMergedSnapshot(snapshot),
        appearancePdf,
        getPdfCopySubset(copy)
      );
      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
      setPdfPreviewUrl(URL.createObjectURL(blob));
    } catch (err) {
      onNotify('error', `Gagal memuat pratinjau PDF: ${formatReadableError(err)}`);
    } finally {
      setPreviewingPdf(false);
    }
  };

  const components = snapshot
    ? [
        {
          label: t('pdf_comp_kpi_title'),
          value: snapshot.kpiScore,
          weight: snapshot.normalizedWeights.kpi,
          color: 'bg-[#0F2544]',
        },
        {
          label: t('pdf_comp_att_title'),
          value: snapshot.attendanceComponent,
          weight: snapshot.normalizedWeights.attendance,
          color: 'bg-[#2563EB]',
        },
        {
          label: t('pdf_comp_peer_title'),
          value: snapshot.peerScore,
          weight: snapshot.normalizedWeights.peer,
          color: 'bg-[#0B6B63]',
        },
      ]
    : [];

  const totalAssignments = portal.assignments.length;
  const roleLine =
    [portal.role, portal.department, portal.division].filter(Boolean).join(' · ') || 'Anggota IFL';

  return (
    <div className="min-h-dvh flex flex-col">
      <MemberPortalHeader
        active="profile"
        memberName={portal.evaluatorName}
        logoDataUrl={snapshot?.logoDataUrl}
        peerBadge={peerBadge}
        raportReady={Boolean(snapshot)}
        onNavigate={onNavigate}
        onLogout={onLogout}
      />

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-mobile-tabbar space-y-5 animate-page-enter">
        {/* 1. Identitas & Foto Profil */}
        <section
          className="ios-card-navy text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center gap-6 animate-card-enter"
          style={{ ['--stagger' as string]: 0 }}
        >
          <div className="flex flex-col items-center sm:items-start gap-2 shrink-0">
            <div className="relative w-24 h-24 rounded-[26px] bg-white/15 border border-white/25 overflow-hidden flex items-center justify-center text-[30px] font-bold">
              {photoDataUrl ? (
                <img
                  src={photoDataUrl}
                  alt={portal.evaluatorName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span>{getInitials(portal.evaluatorName)}</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <label className="min-h-[36px] px-3 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer press-scale">
                <Camera className="w-4 h-4" />
                <span>{photoDataUrl ? 'Ganti' : 'Foto'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
              {photoDataUrl && (
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-white flex items-center justify-center cursor-pointer press-scale"
                  aria-label="Hapus foto profil"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="min-w-0 flex-1 space-y-2 text-center sm:text-left">
            <p className="text-[14px] font-semibold text-[#5EEAD4]">
              {t('profile_title')}
            </p>
            <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight leading-tight break-words">
              {portal.evaluatorName}
            </h1>
            <p className="text-[16px] text-white/90">{roleLine}</p>
            <div className="pt-2 flex flex-wrap items-center justify-center sm:justify-start gap-x-5 gap-y-2 text-[14px] text-white/90">
              <span className="inline-flex items-center gap-1.5">
                <Phone className="w-4 h-4 text-[#5EEAD4]" />
                <span>WA: {formatWaDisplay(portal.whatsapp)}</span>
              </span>
              <span className="text-white/75">
                Foto profil tersimpan lokal di perangkat ini.
              </span>
            </div>
          </div>
        </section>

        {/* 2. Bagian Raport (Ringkas di Web, Lengkap di PDF) */}
        <section
          className="ios-card-form p-6 sm:p-7 space-y-5 animate-card-enter"
          style={{ ['--stagger' as string]: 1 }}
        >
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-[14px] bg-[#ECFDF9] text-[#0B6B63] flex items-center justify-center shrink-0">
              <FileBarChart2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-[20px] font-bold text-[#0F2544]">
                {t('profile_raport_section')}
              </h2>
              <p className="mt-1 text-[16px] text-[#334E68] leading-relaxed">
                {t('profile_raport_note')}
              </p>
            </div>
          </div>

          {loading ? (
            <ContentCardSkeleton rows={2} />
          ) : !snapshot ? (
            <div className="rounded-[20px] bg-white/80 border border-[#0F2544]/12 p-6 flex items-start gap-3.5">
              <Lock className="w-6 h-6 text-[#0F2544] shrink-0 mt-0.5" />
              <div>
                <p className="text-[16px] font-bold text-[#0F2544]">Raport belum terbit</p>
                <p className="mt-1 text-[16px] text-[#334E68] leading-relaxed">
                  Raport periode <strong>{period.name}</strong> masih disiapkan panitia HRD. Cek lagi setelah ada pemberitahuan terbit.
                </p>
              </div>
            </div>
          ) : !otpVerified ? (
            <div className="rounded-[20px] bg-white/85 border border-[#0F2544]/12 p-6 max-w-md space-y-4">
              <div className="flex items-center gap-2.5 text-[#0B6B63]">
                <KeyRound className="w-5 h-5" />
                <p className="text-[16px] font-bold text-[#0F2544]">Masukkan 6 digit kode OTP</p>
              </div>
              <p className="text-[16px] text-[#334E68] leading-relaxed">
                Raportmu sudah terbit. Tulis kode OTP yang panitia kirim ke emailmu untuk membuka ringkasan nilai dan mengunduh PDF.
              </p>
              <form onSubmit={handleVerifyOtp} className="space-y-3" noValidate>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => {
                    setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                    if (otpError) setOtpError(null);
                  }}
                  placeholder="6 digit OTP"
                  className="ios-input min-h-[54px] text-center font-mono text-[22px] font-bold tracking-[0.35em]"
                />
                {otpError && (
                  <p className="text-[14px] font-semibold text-[#991B1B]" role="alert">
                    {otpError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={verifyingOtp || otpInput.length !== 6}
                  className="ios-btn ios-btn-primary w-full"
                >
                  {verifyingOtp ? 'Memeriksa OTP...' : 'Buka Raport'}
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-5">
              {snapshot.incompleteData && (
                <div className="p-4 rounded-[18px] bg-[#FFFBEB] border border-[#FDE68A] text-[15px] text-[#78350F] flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                  <p>
                    Sebagian komponen ({snapshot.missingComponents.join(', ')}) belum tersedia sehingga tidak dihitung 0.
                  </p>
                </div>
              )}

              {/* Concise Summary Header */}
              <div className="rounded-[22px] bg-[#0C1F3A] text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div>
                  <p className="text-[14px] font-semibold text-[#5EEAD4]">
                    {snapshot.periodName} · Versi {snapshot.version}
                  </p>
                  <p className="mt-1 text-[44px] font-bold leading-none tabular-nums">
                    {snapshot.finalScore !== null ? (
                      <AnimatedNumber value={snapshot.finalScore} decimals={2} />
                    ) : (
                      '—'
                    )}
                  </p>
                  <p className="mt-2 inline-flex items-center gap-1.5 text-[16px] font-bold text-[#99F6E4]">
                    <CheckCircle2 className="w-5 h-5" />
                    <span>Predikat: {snapshot.grade}</span>
                  </p>
                </div>

                <div className="flex flex-col sm:items-end gap-2.5">
                  <button
                    type="button"
                    disabled={downloadingPdf}
                    onClick={handleDownloadPdf}
                    className="ios-btn ios-btn-primary w-full sm:w-auto"
                  >
                    <Download className="w-5 h-5" />
                    <span>{downloadingPdf ? 'Membuat PDF...' : t('profile_download_pdf_btn')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={previewingPdf}
                    onClick={handleOpenPreviewPdf}
                    className="ios-btn bg-white/15 hover:bg-white/25 border border-white/25 text-white w-full sm:w-auto"
                  >
                    <Eye className="w-5 h-5" />
                    <span>{previewingPdf ? 'Menyiapkan...' : t('profile_preview_pdf_btn')}</span>
                  </button>
                </div>
              </div>

              {/* 3 Components Only on Web */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {components.map((comp) => (
                  <div
                    key={comp.label}
                    className="p-4 rounded-[18px] bg-white/85 border border-[#0F2544]/12 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[16px] font-bold text-[#0F2544] leading-snug">
                        {comp.label}
                      </p>
                      <span className="text-[13px] font-bold text-[#334E68] tabular-nums shrink-0">
                        {comp.weight > 0 ? formatWeightPct(comp.weight, false) : '—'}
                      </span>
                    </div>
                    <p className="text-[30px] font-bold text-[#0F2544] tabular-nums leading-none">
                      {comp.value !== null ? formatRaportScore(comp.value) : '—'}
                    </p>
                    <div className="w-full h-2.5 bg-[#E2E8F0] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full progress-fill ${comp.color}`}
                        style={{
                          transform: `scaleX(${
                            comp.value !== null ? Math.max(0, Math.min(1, comp.value / 100)) : 0
                          })`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* 3. Riwayat Periode */}
        <section
          className="ios-card-form p-6 sm:p-7 space-y-4 animate-card-enter"
          style={{ ['--stagger' as string]: 2 }}
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-[14px] bg-[#E8EEF6] text-[#0F2544] flex items-center justify-center shrink-0">
              <CalendarClock className="w-5 h-5" />
            </div>
            <h2 className="text-[20px] font-bold text-[#0F2544]">
              {t('profile_history_section')}
            </h2>
          </div>

          <div className="rounded-[18px] bg-white/85 border border-[#0F2544]/12 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-[16px] font-bold text-[#0F2544]">{period.name}</p>
              <p className="mt-0.5 text-[14px] text-[#334E68]">
                {period.deadline
                  ? `Tenggat ${formatDeadlineId(period.deadline)}`
                  : period.isOpen
                    ? 'Periode aktif'
                    : 'Periode selesai'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[14px] font-semibold">
              <span className="text-[#0F2544] tabular-nums">
                Penilaian teman: {submittedCount}/{totalAssignments}
              </span>
              <span className={snapshot ? 'text-[#0B6B63]' : 'text-[#334E68]'}>
                {snapshot ? 'Raport terbit' : 'Menunggu raport'}
              </span>
            </div>
          </div>
        </section>

        {/* 4. Pengaturan Pribadi (Perangkat Ini) */}
        <section
          className="ios-card-form p-6 sm:p-7 space-y-4 animate-card-enter"
          style={{ ['--stagger' as string]: 3 }}
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-[14px] bg-[#ECFDF9] text-[#0B6B63] flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-5 h-5" />
            </div>
            <h2 className="text-[20px] font-bold text-[#0F2544]">
              {t('profile_prefs_section')}
            </h2>
          </div>

          <div className="divide-y divide-[#0F2544]/10">
            <div className="py-3.5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[16px] font-semibold text-[#0F2544]">Kurangi efek kaca</p>
                <p className="text-[14px] text-[#334E68]">
                  Kartu lebih padat agar tulisan makin tajam dan hemat baterai.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={devicePrefs.reduceGlass}
                aria-label="Kurangi efek kaca"
                data-checked={devicePrefs.reduceGlass ? 'true' : 'false'}
                onClick={() => updateDevicePrefs({ reduceGlass: !devicePrefs.reduceGlass })}
                className="ios-switch"
              >
                <span className="ios-switch-thumb" />
              </button>
            </div>
            <div className="py-3.5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[16px] font-semibold text-[#0F2544]">Matikan animasi</p>
                <p className="text-[14px] text-[#334E68]">
                  Hentikan gerak latar dan transisi di perangkat ini saja.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={devicePrefs.disableAnimations}
                aria-label="Matikan animasi"
                data-checked={devicePrefs.disableAnimations ? 'true' : 'false'}
                onClick={() => updateDevicePrefs({ disableAnimations: !devicePrefs.disableAnimations })}
                className="ios-switch"
              >
                <span className="ios-switch-thumb" />
              </button>
            </div>
          </div>
        </section>

        <p className="text-center text-[14px] text-[#334E68] pt-1">
          {t('member_closing_text')}
        </p>
      </main>

      {/* PDF Preview Modal / Bottom Sheet */}
      {pdfPreviewUrl && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-5 bg-[#09182E]/55 animate-backdrop-fade"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-4xl h-[92dvh] sm:h-[90vh] glass-modal animate-sheet-up rounded-t-[28px] sm:rounded-[28px] overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-[#0F2544]/10 flex items-center justify-between gap-3">
              <h3 className="text-[18px] font-bold text-[#0F2544]">
                Pratinjau PDF Raport
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={downloadingPdf}
                  className="ios-btn ios-btn-primary min-h-[44px] px-4 text-[15px]"
                >
                  <Download className="w-4 h-4" />
                  <span>Unduh</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(pdfPreviewUrl);
                    setPdfPreviewUrl(null);
                  }}
                  className="w-11 h-11 rounded-full flex items-center justify-center text-[#0F2544] hover:bg-[#0F2544]/10 cursor-pointer press-scale"
                  aria-label="Tutup pratinjau PDF"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <iframe
              title="Pratinjau Raport PDF"
              src={pdfPreviewUrl}
              className="flex-1 w-full bg-[#E2E8F0]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
