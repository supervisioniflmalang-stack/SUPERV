/**
 * Kerangka email yang mengikuti tampilan web (latar teal muda, hero navy, kartu putih, tombol pil).
 * Semua argumen HTML harus sudah di-escape oleh pemanggil.
 */
const FONT = "-apple-system,'SF Pro Text','Plus Jakarta Sans','Segoe UI',Roboto,Arial,sans-serif";
const MONO = "'JetBrains Mono',SFMono-Regular,Menlo,Consolas,monospace";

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
  return `
<table ${table} bgcolor="#DFF3F4" style="background:#DFF3F4; font-family:${FONT}; color:#0F2544;">
  <tr><td align="center" style="padding:24px 12px;">
    <table ${table} style="max-width:560px;">
      <tr><td style="padding:0 6px 14px; font-size:16px; font-weight:700; color:#0F2544;">Portal Anggota IFL</td></tr>
      <tr><td bgcolor="#0C1F3A" style="background:#0C1F3A; border-radius:28px; padding:28px 26px;">
        <p style="margin:0 0 12px; font-size:14px; font-weight:600; color:#5EEAD4;">${p.kickerHtml}</p>
        <h1 style="margin:0; font-size:26px; line-height:1.2; font-weight:700; color:#FFFFFF;">${p.titleHtml}</h1>
        <p style="margin:12px 0 0; font-size:15px; line-height:1.6; color:#E2E8F0;">${p.leadHtml}</p>
      </td></tr>
      <tr><td style="height:14px; font-size:0; line-height:0;">&nbsp;</td></tr>
      <tr><td bgcolor="#FFFFFF" style="background:#FFFFFF; border-radius:24px; padding:28px 26px;">
        <p style="margin:0 0 10px; font-size:16px; color:#0F2544;">${p.greetingHtml}</p>
        ${p.bodyHtml}
        <p style="margin:22px 0 8px; font-size:14px; font-weight:600; color:#0F2544;">${p.codeLabel}</p>
        <table ${table}>
          <tr><td align="center" bgcolor="#F4F7FA" style="background:#F4F7FA; border:1px solid #CBD5E1; border-radius:14px; padding:16px 10px;">
            <span style="font-family:${MONO}; font-size:30px; font-weight:700; letter-spacing:9px; color:#0F2544; -webkit-user-select:all; user-select:all;">${p.codeHtml}</span>
          </td></tr>
        </table>
        <p style="margin:12px 0 0; text-align:center;">
          <a href="${p.copyUrlHtml}" target="_blank" style="display:inline-block; background:#FFFFFF; border:1px solid #CBD5E1; border-radius:999px; padding:10px 22px; font-size:14px; font-weight:600; color:#0F2544; text-decoration:none;">&#128203; Salin kode</a>
        </p>
        <p style="margin:10px 0 22px; font-size:12px; line-height:1.6; color:#4A607A; text-align:center;">${p.codeNote}</p>
        <a href="${p.ctaUrlHtml}" target="_blank" style="display:block; background:#0B6B63; border-radius:999px; padding:15px 20px; font-size:16px; font-weight:600; color:#FFFFFF; text-decoration:none; text-align:center;">${p.ctaLabel}</a>
        <p style="margin:16px 0 0; font-size:12px; line-height:1.6; color:#4A607A; text-align:center;">Tombol tidak bisa dibuka? Salin tautan ini ke browser:<br><a href="${p.ctaUrlHtml}" style="color:#0B6B63; word-break:break-all;">${p.ctaUrlHtml}</a></p>
      </td></tr>
      <tr><td style="padding:18px 8px 0; font-size:13px; line-height:1.6; color:#1E3454; text-align:center;">
        Salam, Supervision &amp; Recruitment (Human Resources Development).<br>
        <span style="font-size:12px; color:#4A607A;">Email otomatis. Jaga kerahasiaan kodemu dan jangan membalas pesan ini.</span>
      </td></tr>
    </table>
  </td></tr>
</table>`;
}
