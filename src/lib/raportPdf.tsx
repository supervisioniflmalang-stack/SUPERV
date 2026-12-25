import {
  Document,
  Font,
  Image,
  Link,
  Page,
  pdf,
  StyleSheet,
  Text,
  View,
} from '@react-pdf/renderer';
import JSZip from 'jszip';
import type { AppearancePdfOptions } from './appearanceService';
import { DEFAULT_COPY_MAP } from './copyDefaults';
import type { PublishedRaport } from './types';
import {
  formatRaportScore,
  formatWeightPct,
  getSnapshotAttachments,
  resolveLogoDisplayConfig,
  sanitizePdfFilename,
} from './raportUtils';

const IOS_BG = '#F2F2F7';
const CARD_BG = '#FFFFFF';
const CARD_SOFT = '#F7F8FB';
const NAVY = '#0F2544';
const TEAL = '#0D9488';
const TEAL_DARK = '#0B6B63';
const TEAL_LIGHT = '#ECFDF9';
const TEAL_BORDER = '#99F6E4';
const BLUE = '#2563EB';
const SLATE = '#1E3454';
const MUTED = '#2D435E';
const HAIRLINE = '#D8E1EC';
const AMBER_BG = '#FFFBEB';
const AMBER_BORDER = '#FDE68A';
const AMBER_TEXT = '#92400E';

let fontsInitialized = false;
let activeFontFamily = 'Helvetica';

async function canLoadFontUrl(url: string): Promise<boolean> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3500);
    const res = await fetch(url, { method: 'HEAD', signal: ctrl.signal });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

export async function ensurePdfFonts(): Promise<string> {
  if (fontsInitialized) return activeFontFamily;
  fontsInitialized = true;

  try {
    Font.registerEmojiSource({
      format: 'png',
      url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/',
    });
  } catch {
    // Safe fallback if emoji source registration fails
  }

  const regularUrl =
    'https://cdn.jsdelivr.net/gh/notofonts/latin-greek-cyrillic@main/fonts/NotoSans/hinted/ttf/NotoSans-Regular.ttf';
  const boldUrl =
    'https://cdn.jsdelivr.net/gh/notofonts/latin-greek-cyrillic@main/fonts/NotoSans/hinted/ttf/NotoSans-Bold.ttf';

  const [hasReg, hasBold] = await Promise.all([
    canLoadFontUrl(regularUrl),
    canLoadFontUrl(boldUrl),
  ]);

  if (hasReg && hasBold) {
    try {
      Font.register({
        family: 'NotoSansIFL',
        fonts: [
          { src: regularUrl, fontWeight: 'normal' },
          { src: boldUrl, fontWeight: 'bold' },
        ],
      });
      activeFontFamily = 'NotoSansIFL';
    } catch {
      activeFontFamily = 'Helvetica';
    }
  } else {
    activeFontFamily = 'Helvetica';
  }

  Font.registerHyphenationCallback((word) => [word]);
  return activeFontFamily;
}

interface TocPages {
  transparansi: number;
  pesan: number;
  lampiran: number;
}

interface RaportDocumentProps {
  snapshot: PublishedRaport;
  fontFamily: string;
  tocPages: TocPages;
  appearancePdf?: AppearancePdfOptions;
  pdfCopy?: Record<string, string>;
  onTrackPage?: (section: keyof TocPages, pageNumber: number) => void;
}

function createStyles(fontFamily: string, appearancePdf?: AppearancePdfOptions) {
  const hasCoverBg = Boolean(appearancePdf?.coverBgJpeg);
  const hasPageBg = Boolean(appearancePdf?.pageBgJpeg);
  const alpha = Math.max(0.88, Math.min(0.98, appearancePdf?.cardOpacity ?? 0.90));
  const radius = Math.max(12, Math.min(26, appearancePdf?.cardRadius ?? 18));
  const smallRadius = Math.max(10, radius - 4);
  const accent = appearancePdf?.accentHex ?? TEAL;
  const accentDark = appearancePdf?.accentDarkHex ?? TEAL_DARK;

  const glassCardBg = hasPageBg ? `rgba(255, 255, 255, ${alpha.toFixed(2)})` : CARD_BG;
  const coverGlassBg = hasCoverBg
    ? `rgba(255, 255, 255, ${Math.min(0.96, alpha + 0.04).toFixed(2)})`
    : CARD_BG;
  const glassBorder = hasPageBg ? 'rgba(255, 255, 255, 0.92)' : HAIRLINE;
  const coverBorder = hasCoverBg ? 'rgba(255, 255, 255, 0.94)' : HAIRLINE;
  const softHeaderBg = hasPageBg
    ? `rgba(241, 245, 249, ${Math.min(0.96, alpha + 0.06).toFixed(2)})`
    : CARD_SOFT;
  const navyGlassBg = hasPageBg || hasCoverBg ? 'rgba(12, 31, 58, 0.92)' : NAVY;
  const subtleDivider = hasPageBg ? 'rgba(15, 37, 68, 0.16)' : HAIRLINE;
  const rowDivider = hasPageBg ? 'rgba(15, 37, 68, 0.10)' : '#E2E8F0';
  const msgSupBg = hasPageBg
    ? `rgba(236, 253, 249, ${Math.min(0.96, alpha + 0.05).toFixed(2)})`
    : TEAL_LIGHT;
  const warnBg = hasPageBg
    ? `rgba(255, 251, 235, ${Math.min(0.97, alpha + 0.06).toFixed(2)})`
    : AMBER_BG;

  return StyleSheet.create({
    pageBgImage: {
      position: 'absolute',
      top: 0,
      left: 0,
      width: 595.28,
      height: 841.89,
    },
    glassShadowWrap: {
      position: 'relative',
    },
    glassShadowLayer: {
      position: 'absolute',
      top: 4,
      left: 2,
      right: -2,
      bottom: -4,
      borderRadius: radius,
      backgroundColor: 'rgba(15, 37, 68, 0.08)',
    },
    // Cover Page (clean iOS light / Liquid Glass canvas)
    coverPage: {
      fontFamily,
      backgroundColor: IOS_BG,
      paddingTop: 64,
      paddingBottom: 42,
      paddingHorizontal: 46,
      justifyContent: 'space-between',
    },
    coverHeaderArea: {
      marginBottom: 28,
    },
    coverLogoFallback: {
      backgroundColor: NAVY,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 28,
    },
    coverLogoFallbackText: {
      color: '#FFFFFF',
      fontSize: 22,
      fontWeight: 'bold',
      letterSpacing: 1,
    },
    coverOrgLabel: {
      fontSize: 10.5,
      color: accentDark,
      fontWeight: 'bold',
      letterSpacing: 0.4,
      marginBottom: 10,
    },
    coverDocTitle: {
      fontSize: 16,
      color: hasCoverBg ? SLATE : MUTED,
      fontWeight: 'bold',
      marginBottom: 10,
    },
    coverMemberHeroName: {
      fontSize: 30,
      fontWeight: 'bold',
      color: NAVY,
      lineHeight: 1.18,
      marginBottom: 12,
    },
    coverPeriodPill: {
      alignSelf: 'flex-start',
      backgroundColor: coverGlassBg,
      borderWidth: 1,
      borderColor: coverBorder,
      borderRadius: 999,
      paddingVertical: 6,
      paddingHorizontal: 14,
      marginTop: 4,
    },
    coverPeriodPillText: {
      fontSize: 10,
      color: NAVY,
      fontWeight: 'bold',
    },
    coverAccentLine: {
      height: 3,
      width: 56,
      borderRadius: 999,
      backgroundColor: accent,
      marginBottom: 22,
    },
    coverMetaCard: {
      backgroundColor: coverGlassBg,
      borderRadius: radius,
      borderWidth: 1.2,
      borderColor: coverBorder,
      paddingVertical: 10,
      paddingHorizontal: 22,
    },
    coverMetaRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: rowDivider,
    },
    coverMetaRowLast: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 12,
    },
    coverMetaKey: {
      fontSize: 10,
      color: MUTED,
      width: '34%',
    },
    coverMetaVal: {
      fontSize: 11,
      color: NAVY,
      fontWeight: 'bold',
      width: '66%',
      textAlign: 'right',
    },
    coverFooter: {
      borderTopWidth: 1,
      borderTopColor: subtleDivider,
      paddingTop: 14,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    coverFooterText: {
      fontSize: 9,
      color: hasCoverBg ? SLATE : MUTED,
    },

    // Standard Content Page
    page: {
      fontFamily,
      backgroundColor: IOS_BG,
      paddingTop: 62,
      paddingBottom: 52,
      paddingHorizontal: 40,
      color: NAVY,
    },
    header: {
      position: 'absolute',
      top: 20,
      left: 40,
      right: 40,
      paddingBottom: 8,
      borderBottomWidth: 1,
      borderBottomColor: subtleDivider,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    headerLeft: {
      fontSize: 8.5,
      fontWeight: 'bold',
      color: NAVY,
    },
    headerRight: {
      fontSize: 8.5,
      color: MUTED,
    },
    footer: {
      position: 'absolute',
      bottom: 18,
      left: 40,
      right: 40,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: subtleDivider,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    footerText: {
      fontSize: 8,
      color: hasPageBg ? SLATE : MUTED,
    },

    // Typography
    sectionKicker: {
      fontSize: 9,
      color: accentDark,
      fontWeight: 'bold',
      marginBottom: 3,
    },
    sectionTitle: {
      fontSize: 22,
      fontWeight: 'bold',
      color: NAVY,
      marginBottom: 6,
    },
    sectionDesc: {
      fontSize: 9.5,
      color: MUTED,
      lineHeight: 1.5,
      marginBottom: 16,
    },
    subTitle: {
      fontSize: 12,
      fontWeight: 'bold',
      color: NAVY,
      marginBottom: 8,
      marginTop: 12,
    },
    bodyText: {
      fontSize: 9.5,
      color: SLATE,
      lineHeight: 1.5,
    },

    // TOC iOS Grouped Card
    tocCard: {
      backgroundColor: glassCardBg,
      borderWidth: 1.2,
      borderColor: glassBorder,
      borderRadius: radius,
      overflow: 'hidden',
      marginTop: 4,
    },
    tocRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 16,
      paddingHorizontal: 20,
      borderBottomWidth: 1,
      borderBottomColor: rowDivider,
      textDecoration: 'none',
    },
    tocRowLast: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 16,
      paddingHorizontal: 20,
      textDecoration: 'none',
    },
    tocLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      flex: 1,
      paddingRight: 10,
    },
    tocIndexBadge: {
      width: 28,
      height: 28,
      borderRadius: 9,
      backgroundColor: TEAL_LIGHT,
      justifyContent: 'center',
      alignItems: 'center',
    },
    tocNum: {
      fontSize: 10,
      fontWeight: 'bold',
      color: TEAL_DARK,
    },
    tocLabel: {
      fontSize: 11.5,
      fontWeight: 'bold',
      color: NAVY,
    },
    tocDesc: {
      fontSize: 8.5,
      color: MUTED,
      marginTop: 2,
    },
    tocPagePill: {
      backgroundColor: IOS_BG,
      borderRadius: 999,
      paddingVertical: 5,
      paddingHorizontal: 11,
    },
    tocPageNum: {
      fontSize: 9.5,
      fontWeight: 'bold',
      color: NAVY,
    },

    // Big Score Hero Card (Navy Glass)
    scoreHero: {
      backgroundColor: navyGlassBg,
      borderRadius: radius,
      borderWidth: hasPageBg ? 1.2 : 0,
      borderColor: 'rgba(255, 255, 255, 0.28)',
      paddingVertical: 22,
      paddingHorizontal: 24,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 14,
    },
    scoreHeroLabel: {
      fontSize: 9,
      color: '#5EEAD4',
      fontWeight: 'bold',
      marginBottom: 4,
    },
    scoreHeroValue: {
      fontSize: 34,
      fontWeight: 'bold',
      color: '#FFFFFF',
      lineHeight: 1.05,
    },
    scoreHeroSub: {
      fontSize: 8.5,
      color: '#CBD5E1',
      marginTop: 6,
      maxWidth: 300,
    },
    gradeBadge: {
      backgroundColor: accent,
      borderRadius: smallRadius,
      paddingVertical: 12,
      paddingHorizontal: 18,
      alignItems: 'center',
      minWidth: 116,
    },
    gradeBadgeLabel: {
      fontSize: 8,
      color: '#CCFBF1',
      marginBottom: 2,
    },
    gradeBadgeValue: {
      fontSize: 14,
      fontWeight: 'bold',
      color: '#FFFFFF',
      textAlign: 'center',
    },

    // Warning Box
    warningBox: {
      backgroundColor: warnBg,
      borderWidth: 1,
      borderColor: AMBER_BORDER,
      borderRadius: smallRadius,
      padding: 12,
      marginBottom: 14,
    },
    warningText: {
      fontSize: 8.5,
      color: AMBER_TEXT,
      lineHeight: 1.45,
    },

    // Three Component Cards with horizontal bars
    compRow: {
      flexDirection: 'row',
      gap: 10,
      marginBottom: 14,
    },
    compCard: {
      flex: 1,
      backgroundColor: glassCardBg,
      borderRadius: smallRadius,
      borderWidth: 1.1,
      borderColor: glassBorder,
      padding: 14,
    },
    compTitle: {
      fontSize: 9.5,
      fontWeight: 'bold',
      color: NAVY,
      marginBottom: 2,
    },
    compWeight: {
      fontSize: 8,
      color: MUTED,
      marginBottom: 10,
    },
    compValue: {
      fontSize: 20,
      fontWeight: 'bold',
      color: NAVY,
      marginBottom: 8,
    },
    barTrack: {
      height: 7,
      borderRadius: 999,
      backgroundColor: '#E6EAF0',
      overflow: 'hidden',
      marginBottom: 8,
    },
    compDetail: {
      fontSize: 8,
      color: MUTED,
      lineHeight: 1.38,
    },

    // Formula Card
    formulaCard: {
      backgroundColor: glassCardBg,
      borderWidth: 1.1,
      borderColor: glassBorder,
      borderRadius: smallRadius,
      padding: 14,
      marginBottom: 12,
    },
    formulaTitle: {
      fontSize: 9.5,
      fontWeight: 'bold',
      color: NAVY,
      marginBottom: 4,
    },
    formulaText: {
      fontSize: 8.5,
      color: SLATE,
      lineHeight: 1.5,
    },

    // Grouped Table Card
    tableCard: {
      backgroundColor: glassCardBg,
      borderWidth: 1.1,
      borderColor: glassBorder,
      borderRadius: smallRadius,
      overflow: 'hidden',
      marginBottom: 10,
    },
    tHead: {
      flexDirection: 'row',
      backgroundColor: softHeaderBg,
      paddingVertical: 8,
      paddingHorizontal: 14,
      borderBottomWidth: 1,
      borderBottomColor: subtleDivider,
    },
    tHeadCell: {
      fontSize: 8.5,
      fontWeight: 'bold',
      color: MUTED,
    },
    tRow: {
      flexDirection: 'row',
      paddingVertical: 8,
      paddingHorizontal: 14,
      borderTopWidth: 1,
      borderTopColor: rowDivider,
      alignItems: 'center',
    },
    tRowFirst: {
      flexDirection: 'row',
      paddingVertical: 8,
      paddingHorizontal: 14,
      alignItems: 'center',
    },
    tRowActive: {
      flexDirection: 'row',
      paddingVertical: 8,
      paddingHorizontal: 14,
      borderTopWidth: 1,
      borderTopColor: TEAL_BORDER,
      backgroundColor: msgSupBg,
      alignItems: 'center',
    },
    tCell: {
      fontSize: 9,
      color: NAVY,
      lineHeight: 1.4,
    },
    tCellRight: {
      fontSize: 9,
      color: NAVY,
      fontWeight: 'bold',
      textAlign: 'right',
    },

    // Message Cards
    msgCardSuperior: {
      backgroundColor: msgSupBg,
      borderWidth: 1.1,
      borderColor: TEAL_BORDER,
      borderRadius: smallRadius,
      padding: 15,
      marginBottom: 14,
    },
    msgCard: {
      backgroundColor: glassCardBg,
      borderWidth: 1.1,
      borderColor: glassBorder,
      borderRadius: smallRadius,
      padding: 14,
      marginBottom: 9,
    },
    msgIndex: {
      fontSize: 8.5,
      fontWeight: 'bold',
      color: accentDark,
      marginBottom: 4,
    },
    msgBody: {
      fontSize: 9.5,
      color: NAVY,
      lineHeight: 1.55,
    },

    // Attachment Card
    linkCard: {
      borderWidth: 1.1,
      borderColor: glassBorder,
      backgroundColor: glassCardBg,
      borderRadius: smallRadius,
      padding: 15,
      marginBottom: 10,
    },
    linkCardTitle: {
      fontSize: 10.5,
      fontWeight: 'bold',
      color: NAVY,
    },
    linkCardUrl: {
      fontSize: 8.5,
      color: accentDark,
      textDecoration: 'underline',
      marginTop: 5,
    },
    linkCardMissing: {
      fontSize: 9,
      color: MUTED,
    },

    noteCard: {
      backgroundColor: glassCardBg,
      borderWidth: 1.1,
      borderColor: glassBorder,
      borderRadius: smallRadius,
      padding: 14,
      marginTop: 14,
    },
    noteText: {
      fontSize: 8.5,
      color: hasPageBg ? SLATE : MUTED,
      lineHeight: 1.5,
    },
  });
}

function RaportPdfDocument({
  snapshot,
  fontFamily,
  tocPages,
  appearancePdf,
  pdfCopy,
  onTrackPage,
}: RaportDocumentProps) {
  const txt = (key: string) => pdfCopy?.[key]?.trim() || DEFAULT_COPY_MAP[key] || '';
  const styles = createStyles(fontFamily, appearancePdf);
  const logoCfg = resolveLogoDisplayConfig(snapshot.logoConfig);
  const sortedThresholds = [...snapshot.gradeThresholds].sort((a, b) => b.min - a.min);
  const attachments = getSnapshotAttachments(snapshot);
  const renderPageBg = (mode: 'cover' | 'content') => {
    const src = mode === 'cover' ? appearancePdf?.coverBgJpeg : appearancePdf?.pageBgJpeg;
    if (!src) return null;
    return <Image src={src} style={styles.pageBgImage} fixed />;
  };
  const publishedDateStr = snapshot.publishedAt?.toDate?.()
    ? snapshot.publishedAt.toDate().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

  const coverSize = Math.max(56, logoCfg.pdfSize);
  const coverPad = Math.min(logoCfg.padding, Math.floor(coverSize * 0.24));
  const coverInnerSize = Math.max(16, coverSize - coverPad * 2);
  const coverRadius =
    logoCfg.shape === 'circle' ? coverSize / 2 : logoCfg.shape === 'square' ? 8 : 20;
  const coverAlignItems = logoCfg.pdfAlign === 'center' ? 'center' : 'flex-start';
  const coverTextAlign = logoCfg.pdfAlign === 'center' ? 'center' : 'left';

  const renderPageChrome = () => (
    <>
      <View style={styles.header} fixed>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {logoCfg.showInPdfHeader && snapshot.logoDataUrl ? (
            <View
              style={{
                width: 18,
                height: 18,
                borderRadius: logoCfg.shape === 'circle' ? 9 : logoCfg.shape === 'square' ? 3 : 5,
                backgroundColor: logoCfg.bg === 'transparent' ? 'transparent' : '#FFFFFF',
                padding: logoCfg.bg === 'transparent' ? 0 : 1.5,
                justifyContent: 'center',
                alignItems: 'center',
                overflow: 'hidden',
              }}
            >
              <Image
                src={snapshot.logoDataUrl}
                style={{
                  width: logoCfg.bg === 'transparent' ? 18 : 15,
                  height: logoCfg.bg === 'transparent' ? 18 : 15,
                  objectFit: logoCfg.fit,
                }}
              />
            </View>
          ) : null}
          <Text style={styles.headerLeft}>
            {txt('pdf_header_prefix')} · {snapshot.periodName}
          </Text>
        </View>
        <Text style={styles.headerRight}>{snapshot.name}</Text>
      </View>
      <View style={styles.footer} fixed>
        <Text style={styles.footerText}>
          {txt('pdf_footer_left')}
        </Text>
        <Text
          style={styles.footerText}
          render={({ pageNumber, totalPages }) => `Halaman ${pageNumber} dari ${totalPages}`}
        />
      </View>
    </>
  );

  const track = (key: keyof TocPages) => (
    <Text
      style={{ fontSize: 0.5, opacity: 0, lineHeight: 0.1 }}
      render={({ pageNumber }) => {
        if (onTrackPage && pageNumber) onTrackPage(key, pageNumber);
        return '';
      }}
    />
  );

  const weightLabel = (key: 'kpi' | 'attendance' | 'peer') => {
    const cfg = snapshot.useEqualWeights
      ? '33,33%'
      : formatWeightPct(snapshot.configuredWeights[key], false);
    const norm = formatWeightPct(snapshot.normalizedWeights[key], false);
    if (snapshot.incompleteData && snapshot.normalizedWeights[key] > 0) {
      return `Bobot ${norm} (asal ${cfg})`;
    }
    if (snapshot.normalizedWeights[key] === 0) {
      return `Tidak dihitung (asal ${cfg})`;
    }
    return `Bobot ${cfg}`;
  };

  const componentCards = [
    {
      title: txt('pdf_comp_kpi_title'),
      weight: weightLabel('kpi'),
      value: snapshot.kpiScore,
      color: NAVY,
      detail: snapshot.kpiScore !== null ? 'Dari penilaian atasan' : 'Data belum tersedia',
    },
    {
      title: txt('pdf_comp_att_title'),
      weight: weightLabel('attendance'),
      value: snapshot.attendanceComponent,
      color: BLUE,
      detail: `Hadir: ${formatRaportScore(snapshot.attendanceRaw)} · Aktif: ${formatRaportScore(snapshot.activenessRaw)}`,
    },
    {
      title: txt('pdf_comp_peer_title'),
      weight: weightLabel('peer'),
      value: snapshot.peerScore,
      color: TEAL,
      detail: snapshot.peerOverridden
        ? 'Penyesuaian manual panitia'
        : `Skala 1–5: ${formatRaportScore(snapshot.peerRawMean)} (x20) · ${snapshot.peerRaterCount}/${snapshot.peerExpectedCount} penilai`,
    },
  ];

  return (
    <Document
      title={`${txt('pdf_header_prefix')} - ${snapshot.periodName} - ${snapshot.name}`}
      author={snapshot.organizationName}
      subject={`${txt('pdf_doc_title')} ${snapshot.periodName}`}
    >
      {/* 1. SAMPUL (Clean iOS-inspired Liquid Glass Cover) */}
      <Page size="A4" style={styles.coverPage}>
        {renderPageBg('cover')}
        <View>
          <View style={[styles.coverHeaderArea, { alignItems: coverAlignItems }]}>
            {snapshot.logoDataUrl ? (
              <View
                style={{
                  width: coverSize,
                  height: coverSize,
                  borderRadius: coverRadius,
                  backgroundColor: logoCfg.bg === 'transparent' ? 'transparent' : CARD_BG,
                  borderWidth: logoCfg.bg === 'transparent' ? 0 : 1,
                  borderColor: HAIRLINE,
                  padding: coverPad,
                  marginBottom: 28,
                  justifyContent: 'center',
                  alignItems: 'center',
                  overflow: 'hidden',
                }}
              >
                <Image
                  src={snapshot.logoDataUrl}
                  style={{
                    width: coverInnerSize,
                    height: coverInnerSize,
                    objectFit: logoCfg.fit,
                    borderRadius: logoCfg.shape === 'circle' ? coverInnerSize / 2 : 0,
                  }}
                />
              </View>
            ) : (
              <View
                style={[
                  styles.coverLogoFallback,
                  {
                    width: coverSize,
                    height: coverSize,
                    borderRadius: coverRadius,
                  },
                ]}
              >
                <Text style={styles.coverLogoFallbackText}>IFL</Text>
              </View>
            )}

            <Text style={[styles.coverOrgLabel, { textAlign: coverTextAlign }]}>
              {snapshot.organizationName}
            </Text>
            <Text style={[styles.coverDocTitle, { textAlign: coverTextAlign }]}>
              {txt('pdf_doc_title')}
            </Text>
            <Text style={[styles.coverMemberHeroName, { textAlign: coverTextAlign }]}>
              {snapshot.name}
            </Text>
            <View style={styles.coverPeriodPill}>
              <Text style={styles.coverPeriodPillText}>{snapshot.periodName}</Text>
            </View>
          </View>

          <View style={[styles.coverAccentLine, { alignSelf: coverAlignItems }]} />

          <View style={styles.glassShadowWrap}>
            {appearancePdf?.coverBgJpeg ? <View style={styles.glassShadowLayer} /> : null}
            <View style={styles.coverMetaCard}>
              <View style={styles.coverMetaRow}>
                <Text style={styles.coverMetaKey}>{txt('pdf_label_role')}</Text>
                <Text style={styles.coverMetaVal}>{snapshot.role || '—'}</Text>
              </View>
              <View style={styles.coverMetaRow}>
                <Text style={styles.coverMetaKey}>{txt('pdf_label_department')}</Text>
                <Text style={styles.coverMetaVal}>{snapshot.department || '—'}</Text>
              </View>
              <View style={styles.coverMetaRow}>
                <Text style={styles.coverMetaKey}>{txt('pdf_label_division')}</Text>
                <Text style={styles.coverMetaVal}>{snapshot.division || '—'}</Text>
              </View>
              <View style={styles.coverMetaRowLast}>
                <Text style={styles.coverMetaKey}>{txt('pdf_label_published')}</Text>
                <Text style={styles.coverMetaVal}>{publishedDateStr}</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.coverFooter}>
          <Text style={styles.coverFooterText}>
            {txt('pdf_cover_footer_left')}
          </Text>
          <Text style={styles.coverFooterText}>Versi {snapshot.version}</Text>
        </View>
      </Page>

      {/* 2. DAFTAR ISI */}
      <Page size="A4" style={styles.page}>
        {renderPageBg('content')}
        {renderPageChrome()}
        <Text style={styles.sectionKicker}>{txt('pdf_toc_kicker')}</Text>
        <Text style={styles.sectionTitle}>{txt('pdf_toc_title')}</Text>
        <Text style={styles.sectionDesc}>{txt('pdf_toc_desc')}</Text>

        <View style={styles.tocCard}>
          <Link src="#transparansi" style={styles.tocRow}>
            <View style={styles.tocLeft}>
              <View style={styles.tocIndexBadge}>
                <Text style={styles.tocNum}>01</Text>
              </View>
              <View>
                <Text style={styles.tocLabel}>{txt('pdf_sec1_title')}</Text>
                <Text style={styles.tocDesc}>
                  Nilai akhir, predikat, grafik tiga komponen, rumus, dan rentang nilai
                </Text>
              </View>
            </View>
            <View style={styles.tocPagePill}>
              <Text style={styles.tocPageNum}>Hal. {tocPages.transparansi}</Text>
            </View>
          </Link>

          <Link src="#pesan" style={styles.tocRow}>
            <View style={styles.tocLeft}>
              <View style={styles.tocIndexBadge}>
                <Text style={styles.tocNum}>02</Text>
              </View>
              <View>
                <Text style={styles.tocLabel}>{txt('pdf_sec2_title')}</Text>
                <Text style={styles.tocDesc}>
                  Catatan atasan (KPI) dan pesan anonim rekan sejawat apa adanya
                </Text>
              </View>
            </View>
            <View style={styles.tocPagePill}>
              <Text style={styles.tocPageNum}>Hal. {tocPages.pesan}</Text>
            </View>
          </Link>

          <Link src="#lampiran" style={styles.tocRowLast}>
            <View style={styles.tocLeft}>
              <View style={styles.tocIndexBadge}>
                <Text style={styles.tocNum}>03</Text>
              </View>
              <View>
                <Text style={styles.tocLabel}>{txt('pdf_sec3_title')}</Text>
                <Text style={styles.tocDesc}>
                  Rata-rata per pertanyaan dan tautan dokumen pendukung
                </Text>
              </View>
            </View>
            <View style={styles.tocPagePill}>
              <Text style={styles.tocPageNum}>Hal. {tocPages.lampiran}</Text>
            </View>
          </Link>
        </View>

        <View style={styles.noteCard}>
          <Text style={styles.noteText}>{txt('pdf_confidential_note')}</Text>
        </View>
      </Page>

      {/* 3. HALAMAN NILAI */}
      <Page size="A4" style={styles.page} id="transparansi">
        {renderPageBg('content')}
        {renderPageChrome()}
        {track('transparansi')}
        <Text style={styles.sectionKicker}>{txt('pdf_sec1_kicker')}</Text>
        <Text style={styles.sectionTitle}>{txt('pdf_sec1_title')}</Text>
        <Text style={styles.sectionDesc}>{txt('pdf_sec1_desc')}</Text>

        {/* Big Score & Grade Card */}
        <View style={styles.scoreHero}>
          <View>
            <Text style={styles.scoreHeroLabel}>{txt('pdf_score_final_label')} · {snapshot.periodName}</Text>
            <Text style={styles.scoreHeroValue}>{formatRaportScore(snapshot.finalScore)}</Text>
            <Text style={styles.scoreHeroSub}>
              Dihitung dari komponen yang tersedia sesuai bobot yang ditetapkan.
            </Text>
          </View>
          <View style={styles.gradeBadge}>
            <Text style={styles.gradeBadgeLabel}>{txt('pdf_score_grade_label')}</Text>
            <Text style={styles.gradeBadgeValue}>{snapshot.grade}</Text>
          </View>
        </View>

        {snapshot.incompleteData && (
          <View style={styles.warningBox}>
            <Text style={styles.warningText}>
              Data belum lengkap: Bagian tanpa data ({snapshot.missingComponents.join(', ')}) tidak dihitung 0. Nilai akhir dihitung proporsional dari komponen yang sudah masuk.
            </Text>
          </View>
        )}

        {/* Three Component Cards with Horizontal Bars */}
        <View style={styles.compRow}>
          {componentCards.map((card) => {
            const pct = card.value !== null ? Math.max(0, Math.min(100, card.value)) : 0;
            return (
              <View key={card.title} style={styles.compCard}>
                <Text style={styles.compTitle}>{card.title}</Text>
                <Text style={styles.compWeight}>{card.weight}</Text>
                <Text style={[styles.compValue, { color: card.value !== null ? card.color : MUTED }]}>
                  {formatRaportScore(card.value)}
                </Text>
                <View style={styles.barTrack}>
                  <View
                    style={{
                      height: '100%',
                      width: `${pct}%`,
                      borderRadius: 999,
                      backgroundColor: card.color,
                    }}
                  />
                </View>
                <Text style={styles.compDetail}>{card.detail}</Text>
              </View>
            );
          })}
        </View>

        {/* Rumus Perhitungan */}
        <View style={styles.formulaCard}>
          <Text style={styles.formulaTitle}>{txt('pdf_formula_title')}</Text>
          <Text style={styles.formulaText}>{snapshot.formulaText}</Text>
        </View>

        {/* Tabel Rentang Predikat */}
        <Text style={styles.subTitle}>{txt('pdf_threshold_title')}</Text>
        <View style={styles.tableCard}>
          <View style={styles.tHead}>
            <Text style={[styles.tHeadCell, { width: '55%' }]}>Rentang Nilai</Text>
            <Text style={[styles.tHeadCell, { width: '45%', textAlign: 'right' }]}>Predikat</Text>
          </View>
          {sortedThresholds.map((t, i) => {
            const upper = i === 0 ? '100' : `< ${sortedThresholds[i - 1].min}`;
            const rangeText = i === 0 ? `>= ${t.min}` : `${t.min} s.d. ${upper}`;
            const active = snapshot.grade === t.label;
            return (
              <View
                key={t.label}
                style={active ? styles.tRowActive : i === 0 ? styles.tRowFirst : styles.tRow}
              >
                <Text style={[styles.tCell, { width: '55%' }]}>{rangeText}</Text>
                <Text
                  style={[
                    styles.tCellRight,
                    { width: '45%', color: active ? TEAL_DARK : NAVY },
                  ]}
                >
                  {t.label}
                  {active ? '  (Predikat kamu)' : ''}
                </Text>
              </View>
            );
          })}
          {sortedThresholds.length > 0 && (
            <View
              style={
                snapshot.grade === snapshot.belowThresholdLabel ? styles.tRowActive : styles.tRow
              }
            >
              <Text style={[styles.tCell, { width: '55%' }]}>
                &lt; {sortedThresholds[sortedThresholds.length - 1].min}
              </Text>
              <Text
                style={[
                  styles.tCellRight,
                  {
                    width: '45%',
                    color: snapshot.grade === snapshot.belowThresholdLabel ? TEAL_DARK : NAVY,
                  },
                ]}
              >
                {snapshot.belowThresholdLabel}
                {snapshot.grade === snapshot.belowThresholdLabel ? '  (Predikat kamu)' : ''}
              </Text>
            </View>
          )}
        </View>
      </Page>

      {/* 4. PESAN-PESAN */}
      <Page size="A4" style={styles.page} id="pesan" wrap>
        {renderPageBg('content')}
        {renderPageChrome()}
        {track('pesan')}
        <Text style={styles.sectionKicker}>{txt('pdf_sec2_kicker')}</Text>
        <Text style={styles.sectionTitle}>{txt('pdf_sec2_title')}</Text>
        <Text style={styles.sectionDesc}>{txt('pdf_sec2_desc')}</Text>

        <Text style={styles.subTitle}>{txt('pdf_superior_note_title')}</Text>
        <View style={styles.msgCardSuperior}>
          <Text style={styles.msgIndex}>{txt('pdf_superior_note_title')}</Text>
          <Text style={styles.msgBody}>
            {snapshot.superiorNote?.trim()
              ? snapshot.superiorNote
              : 'Belum ada catatan dari atasan pada periode ini.'}
          </Text>
        </View>

        <Text style={styles.subTitle}>
          {txt('pdf_peer_msg_title')} ({snapshot.peerMessages.length})
        </Text>
        {snapshot.peerMessages.length === 0 ? (
          <View style={styles.msgCard}>
            <Text style={styles.bodyText}>Belum ada pesan dari rekan pada periode ini.</Text>
          </View>
        ) : (
          snapshot.peerMessages.map((msg, idx) => (
            <View key={idx} style={styles.msgCard} wrap={false}>
              <Text style={styles.msgIndex}>Pesan Anonim #{idx + 1}</Text>
              <Text style={styles.msgBody}>{msg}</Text>
            </View>
          ))
        )}
      </Page>

      {/* 5. LAMPIRAN (SEMUA DI AKHIR) */}
      <Page size="A4" style={styles.page} id="lampiran" wrap>
        {renderPageBg('content')}
        {renderPageChrome()}
        {track('lampiran')}
        <Text style={styles.sectionKicker}>{txt('pdf_sec3_kicker')}</Text>
        <Text style={styles.sectionTitle}>{txt('pdf_sec3_title')}</Text>
        <Text style={styles.sectionDesc}>{txt('pdf_sec3_desc')}</Text>

        {snapshot.peerItemAverages.length > 0 && (
          <View style={{ marginBottom: 14 }}>
            <Text style={styles.subTitle}>
              {txt('pdf_attach_item_title')} (Skala 1–5 · {snapshot.peerRaterCount} penilai)
            </Text>
            <View style={styles.tableCard}>
              <View style={styles.tHead}>
                <Text style={[styles.tHeadCell, { width: '9%' }]}>No</Text>
                <Text style={[styles.tHeadCell, { width: '75%' }]}>Pertanyaan</Text>
                <Text style={[styles.tHeadCell, { width: '16%', textAlign: 'right' }]}>Skor</Text>
              </View>
              {snapshot.peerItemAverages.map((item, idx) => (
                <View
                  key={item.id}
                  style={idx === 0 ? styles.tRowFirst : styles.tRow}
                  wrap={false}
                >
                  <Text style={[styles.tCell, { width: '9%', fontWeight: 'bold', color: MUTED }]}>
                    {idx + 1}
                  </Text>
                  <Text style={[styles.tCell, { width: '75%', paddingRight: 8 }]}>
                    {item.label}
                  </Text>
                  <Text style={[styles.tCellRight, { width: '16%', color: TEAL_DARK }]}>
                    {formatRaportScore(item.average)}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        <View>
          <Text style={styles.subTitle}>
            {snapshot.peerItemAverages.length > 0 ? 'Lampiran B · ' : ''}{txt('pdf_attach_link_title')}
          </Text>
          {attachments.length === 0 ? (
            <View style={styles.linkCard}>
              <Text style={styles.linkCardMissing}>
                Tidak ada tautan dokumen tambahan yang dilampirkan pada periode ini.
              </Text>
            </View>
          ) : (
            attachments.map((att, idx) => (
              <View key={att.id} style={styles.linkCard} wrap={false}>
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 3,
                  }}
                >
                  <Text style={[styles.linkCardTitle, { width: '76%' }]}>
                    {idx + 1}. {att.title}
                  </Text>
                  <Text
                    style={{
                      fontSize: 8,
                      fontWeight: 'bold',
                      color: att.scope === 'individual' ? NAVY : TEAL_DARK,
                    }}
                  >
                    {att.scope === 'individual'
                      ? 'Pribadi'
                      : att.scope === 'department'
                        ? 'Departemen'
                        : 'Umum'}
                  </Text>
                </View>
                {att.description ? <Text style={styles.bodyText}>{att.description}</Text> : null}
                <Link src={att.url} style={styles.linkCardUrl}>
                  {att.url}
                </Link>
              </View>
            ))
          )}
        </View>

        <View style={styles.noteCard} wrap={false}>
          <Text style={styles.noteText}>{txt('pdf_attach_note')}</Text>
        </View>
      </Page>
    </Document>
  );
}

/** Generate PDF blob with two-pass TOC page resolution so Daftar Isi page numbers are always exact. */
export async function generateRaportPdfBlob(
  snapshot: PublishedRaport,
  appearancePdf?: AppearancePdfOptions,
  pdfCopy?: Record<string, string>
): Promise<Blob> {
  const fontFamily = await ensurePdfFonts();
  const tracker: TocPages = { transparansi: 3, pesan: 4, lampiran: 5 };

  try {
    await pdf(
      <RaportPdfDocument
        snapshot={snapshot}
        fontFamily={fontFamily}
        tocPages={tracker}
        appearancePdf={appearancePdf}
        pdfCopy={pdfCopy}
        onTrackPage={(section, pageNumber) => {
          tracker[section] = pageNumber;
        }}
      />
    ).toBlob();
  } catch {
    // Fall back to default page estimates if Pass 1 hits an unexpected error
  }

  return pdf(
    <RaportPdfDocument
      snapshot={snapshot}
      fontFamily={fontFamily}
      tocPages={tracker}
      appearancePdf={appearancePdf}
      pdfCopy={pdfCopy}
    />
  ).toBlob();
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function downloadSingleRaportPdf(
  snapshot: PublishedRaport,
  appearancePdf?: AppearancePdfOptions,
  pdfCopy?: Record<string, string>
): Promise<void> {
  const blob = await generateRaportPdfBlob(snapshot, appearancePdf, pdfCopy);
  triggerBlobDownload(blob, sanitizePdfFilename(snapshot.periodName, snapshot.name));
}

export async function downloadRaportsZip(params: {
  periodName: string;
  snapshots: PublishedRaport[];
  appearancePdf?: AppearancePdfOptions;
  pdfCopy?: Record<string, string>;
  onProgress?: (done: number, total: number, currentName: string) => void;
}): Promise<void> {
  const { periodName, snapshots, appearancePdf, pdfCopy, onProgress } = params;
  const zip = new JSZip();

  for (let i = 0; i < snapshots.length; i++) {
    const snap = snapshots[i];
    onProgress?.(i + 1, snapshots.length, snap.name);
    const blob = await generateRaportPdfBlob(snap, appearancePdf, pdfCopy);
    const filename = sanitizePdfFilename(periodName, snap.name);
    zip.file(filename, blob);
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const safePeriod = periodName.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'Periode';
  triggerBlobDownload(zipBlob, `Raport_IFL_${safePeriod}_Semua.zip`);
}
