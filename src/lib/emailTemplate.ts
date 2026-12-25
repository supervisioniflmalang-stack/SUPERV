/**
 * Kerangka email bergaya Liquid Glass (iOS 27) yang selaras dengan tampilan web Portal Anggota IFL:
 * latar mesh teal-biru lembut, bilah atas kaca mengambang, hero navy kaca berlapis,
 * kartu formulir kaca buram, kotak kode bergaya ios-input, dan tombol kapsul dengan kilau tepi.
 * Progressive enhancement: backdrop-filter & radial-gradient tampil penuh di Apple Mail / iOS Mail /
 * modern webmail & preview iframe; warna solid menjadi fallback bersih di Gmail / Outlook.
 * Semua argumen HTML harus sudah di-escape oleh pemanggil.
 */
const FONT = "-apple-system,'SF Pro Display','SF Pro Text','Plus Jakarta Sans',system-ui,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif";
const MONO = "'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace";

/** Link ke halaman "Salin kode" di web (email tidak bisa menjalankan JavaScript). */
export function buildCopyUrl(appUrl: string, code: string): string {
  return `${appUrl.split('#')[0]}#salin=${encodeURIComponent(code)}`;
}

export function renderEmail(p: {
  kickerHtml: string;
  titleHtml: string;
  leadHtml: string;
  greetingHtml: string;
  bodyHtml: string;
  codeLabel: string;
  codeHtml: string;
  copyUrlHtml: string;
  codeNote: string;
  ctaLabel: string;
  ctaUrlHtml: string;
}): string {
  const table = 'role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"';

  const outerBg = [
    'background-color:#DFF3F4',
    'background-image:radial-gradient(circle at 12% 8%, rgba(13,148,136,0.34) 0%, rgba(13,148,136,0) 44%),radial-gradient(circle at 90% 10%, rgba(56,189,248,0.38) 0%, rgba(56,189,248,0) 46%),radial-gradient(circle at 16% 92%, rgba(94,234,212,0.36) 0%, rgba(94,234,212,0) 48%),radial-gradient(circle at 88% 88%, rgba(15,37,68,0.20) 0%, rgba(15,37,68,0) 46%),radial-gradient(circle at 50% 0%, rgba(255,255,255,0.58) 0%, rgba(255,255,255,0) 52%)',
    `font-family:${FONT}`,
    'color:#0F2544',
  ].join('; ');

  const glassHeader = [
    'background-color:#FFFFFF',
    'background:linear-gradient(180deg, rgba(255,255,255,0.82) 0%, rgba(255,255,255,0.68) 100%)',
    '-webkit-backdrop-filter:blur(22px) saturate(185%)',
    'backdrop-filter:blur(22px) saturate(185%)',
    'border:1px solid rgba(255,255,255,0.82)',
    'border-radius:999px',
    'box-shadow:inset 1px 1px 0 rgba(255,255,255,0.95), inset 0 -1px 0 rgba(255,255,255,0.35), 0 12px 28px -14px rgba(9,24,46,0.22), 0 2px 8px rgba(9,24,46,0.05)',
    'padding:10px 18px 10px 12px',
  ].join('; ');

  const brandMark = [
    'display:inline-block',
    'width:30px',
    'height:30px',
    'line-height:30px',
    'text-align:center',
    'border-radius:10px',
    'background-color:#0F2544',
    'background:linear-gradient(145deg, #17345D 0%, #0F2544 62%, #0B6B63 100%)',
    'box-shadow:inset 0 1px 0 rgba(255,255,255,0.28), 0 4px 10px -4px rgba(9,24,46,0.45)',
    'color:#FFFFFF',
    'font-size:11px',
    'font-weight:700',
    'letter-spacing:0.04em',
    'vertical-align:middle',
  ].join('; ');

  const heroGlass = [
    'background-color:#0C1F3A',
    'background-image:radial-gradient(circle at 92% 10%, rgba(94,234,212,0.26) 0%, rgba(13,148,136,0.12) 38%, rgba(12,31,58,0) 68%),linear-gradient(152deg, rgba(12,31,58,0.94) 0%, rgba(15,37,68,0.90) 60%, rgba(11,107,99,0.78) 100%)',
    '-webkit-backdrop-filter:blur(24px) saturate(190%)',
    'backdrop-filter:blur(24px) saturate(190%)',
    'border:1px solid rgba(255,255,255,0.28)',
    'border-radius:28px',
    'box-shadow:inset 1px 1px 0 rgba(255,255,255,0.36), inset -1px -1px 0 rgba(94,234,212,0.18), 0 24px 52px -20px rgba(9,24,46,0.48)',
    'padding:30px 28px 24px',
  ].join('; ');

  const bodyGlass = [
    'background-color:#FFFFFF',
    'background:linear-gradient(180deg, rgba(255,255,255,0.90) 0%, rgba(255,255,255,0.78) 100%)',
    '-webkit-backdrop-filter:blur(24px) saturate(185%)',
    'backdrop-filter:blur(24px) saturate(185%)',
    'border:1px solid rgba(255,255,255,0.82)',
    'border-radius:26px',
    'box-shadow:inset 1px 1px 0 rgba(255,255,255,0.96), inset -1px -1px 0 rgba(255,255,255,0.40), 0 22px 48px -20px rgba(9,24,46,0.26), 0 4px 14px -4px rgba(9,24,46,0.08)',
    'padding:30px 28px 28px',
  ].join('; ');

  const codeWell = [
    'background-color:#F4F7FA',
    'background:linear-gradient(180deg, rgba(244,247,250,0.92) 0%, rgba(255,255,255,0.82) 100%)',
    'border:1px solid rgba(15,37,68,0.16)',
    'border-radius:18px',
    'box-shadow:inset 0 2px 6px rgba(9,24,46,0.06), 0 1px 0 rgba(255,255,255,0.95)',
    'padding:18px 12px',
  ].join('; ');

  const secondaryBtn = [
    'display:inline-block',
    'background-color:#FFFFFF',
    'background:linear-gradient(180deg, rgba(255,255,255,0.96) 0%, rgba(248,250,252,0.86) 100%)',
    'border:1px solid rgba(15,37,68,0.16)',
    'border-radius:999px',
    'box-shadow:inset 0 1px 0 rgba(255,255,255,0.98), 0 6px 16px -8px rgba(15,37,68,0.20)',
    'padding:11px 26px',
    'font-size:14px',
    'font-weight:600',
    'color:#0F2544',
    'text-decoration:none',
    'letter-spacing:-0.01em',
  ].join('; ');

  const primaryBtn = [
    'display:block',
    'background-color:#0B6B63',
    'background:linear-gradient(180deg, #0E857B 0%, #0B6B63 100%)',
    'border:1px solid rgba(255,255,255,0.22)',
    'border-radius:999px',
    'box-shadow:inset 0 1px 0 rgba(255,255,255,0.36), 0 12px 26px -10px rgba(11,107,99,0.58)',
    'padding:15px 22px',
    'font-size:16px',
    'font-weight:600',
    'color:#FFFFFF',
    'text-decoration:none',
    'text-align:center',
    'letter-spacing:-0.01em',
  ].join('; ');

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>Portal Anggota IFL</title>
</head>
<body style="margin:0; padding:0; background-color:#DFF3F4; -webkit-font-smoothing:antialiased;">
<table ${table} bgcolor="#DFF3F4" style="${outerBg}">
  <tr>
    <td align="center" style="padding:26px 14px 32px;">
      <table ${table} style="max-width:560px; width:100%;">
        <!-- Floating Liquid Glass Header -->
        <tr>
          <td style="padding:0 0 16px;">
            <table ${table} style="${glassHeader}">
              <tr>
                <td align="left" style="vertical-align:middle;">
                  <span style="${brandMark}">IFL</span>
                  <span style="display:inline-block; margin-left:10px; font-size:15px; font-weight:700; color:#0F2544; letter-spacing:-0.02em; vertical-align:middle;">Portal Anggota IFL</span>
                </td>
                <td align="right" style="vertical-align:middle; font-size:12px; font-weight:600; color:#334E68; white-space:nowrap;">
                  Evaluasi Internal
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Navy Liquid Glass Hero -->
        <tr>
          <td bgcolor="#0C1F3A" style="${heroGlass}">
            <p style="margin:0 0 12px; font-size:13px; font-weight:600; letter-spacing:0.01em; color:#5EEAD4;">${p.kickerHtml}</p>
            <h1 style="margin:0; font-size:28px; line-height:1.18; font-weight:700; letter-spacing:-0.025em; color:#FFFFFF;">${p.titleHtml}</h1>
            <p style="margin:12px 0 0; font-size:15px; line-height:1.58; color:rgba(255,255,255,0.90);">${p.leadHtml}</p>
            <table ${table} style="margin-top:20px;">
              <tr>
                <td style="border-top:1px solid rgba(255,255,255,0.20); padding-top:14px; font-size:12px; font-weight:500; color:rgba(255,255,255,0.82); letter-spacing:0.005em;">
                  Akses pribadi &amp; terlindungi &middot; Indonesian Future Leaders Malang
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <tr><td style="height:14px; font-size:0; line-height:0;">&nbsp;</td></tr>

        <!-- Frosted White Liquid Glass Card -->
        <tr>
          <td bgcolor="#FFFFFF" style="${bodyGlass}">
            <p style="margin:0 0 10px; font-size:17px; line-height:1.45; color:#0F2544; letter-spacing:-0.01em;">${p.greetingHtml}</p>
            <div style="font-size:15px; line-height:1.68; color:#334E68;">
              ${p.bodyHtml}
            </div>

            <p style="margin:24px 0 10px; font-size:14px; font-weight:600; color:#0F2544;">${p.codeLabel}</p>
            <table ${table}>
              <tr>
                <td align="center" bgcolor="#F4F7FA" style="${codeWell}">
                  <span style="font-family:${MONO}; font-size:32px; line-height:1.1; font-weight:700; letter-spacing:10px; padding-left:10px; color:#0F2544; font-variant-numeric:tabular-nums; -webkit-user-select:all; user-select:all;">${p.codeHtml}</span>
                </td>
              </tr>
            </table>

            <p style="margin:14px 0 0; text-align:center;">
              <a href="${p.copyUrlHtml}" target="_blank" style="${secondaryBtn}">Salin kode</a>
            </p>
            <p style="margin:10px 0 24px; font-size:13px; line-height:1.55; color:#334E68; text-align:center;">${p.codeNote}</p>

            <a href="${p.ctaUrlHtml}" target="_blank" style="${primaryBtn}">${p.ctaLabel}</a>

            <table ${table} style="margin-top:22px;">
              <tr>
                <td style="border-top:1px solid rgba(15,37,68,0.10); padding-top:16px; font-size:12px; line-height:1.6; color:#334E68; text-align:center;">
                  Tombol tidak bisa dibuka? Salin tautan ini ke browser:<br>
                  <a href="${p.ctaUrlHtml}" style="color:#0B6B63; font-weight:600; text-decoration:none; word-break:break-all;">${p.ctaUrlHtml}</a>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Quiet Footer -->
        <tr>
          <td style="padding:20px 10px 0; font-size:13px; line-height:1.6; color:#1E3454; text-align:center;">
            <strong>Salam, Supervision &amp; Recruitment</strong> (Human Resources Development)<br>
            <span style="font-size:12px; color:#334E68;">Email otomatis. Jaga kerahasiaan kodemu dan jangan membalas pesan ini.</span>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}
