import type { AdminMember } from './types';

export const MAX_EMAILS_PER_RUN = 50;

export function escapeHtml(text: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHeaderValue(value: string): string {
  return String(value ?? '').replace(/[\r\n]+/g, ' ').trim();
}

export function isValidRecipientEmail(email: string): boolean {
  const clean = email.trim();
  const lower = clean.toLowerCase();
  if (!clean || lower === 'belum ada' || clean === '-') return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean);
}

export function encodeBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function encodeBase64UrlUtf8(str: string): string {
  return encodeBase64Utf8(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeRfc2047Subject(subject: string): string {
  const clean = sanitizeHeaderValue(subject);
  return `=?UTF-8?B?${encodeBase64Utf8(clean)}?=`;
}

export interface InvitationEmailContent {
  subject: string;
  plainBody: string;
  htmlBody: string;
}

export function buildInvitationEmail(member: AdminMember, formUrl: string): InvitationEmailContent {
  const nama = member.name.trim();
  const jabatan = member.role.trim();
  const departemen = member.department.trim();
  const divisi = member.division.trim();
  const kodeUnik = member.code.trim();
  const safeUrl = sanitizeHeaderValue(formUrl);

  const namaEsc = escapeHtml(nama);
  const jabatanEsc = escapeHtml(jabatan);
  const departemenEsc = escapeHtml(departemen);
  const divisiEsc = escapeHtml(divisi);
  const kodeUnikEsc = escapeHtml(kodeUnik);
  const urlEsc = escapeHtml(safeUrl);

  const subject = `Undangan Peer Assessment — Kode Akses Evaluasi Internal | ${nama}`;

  const plainBody =
    `Halo ${nama},\n\n` +
    (departemen ? `Departemen: ${departemen}\n` : '') +
    (divisi ? `Divisi: ${divisi}\n` : '') +
    (jabatan ? `Jabatan: ${jabatan}\n` : '') +
    `\nBerikut kode unik Anda untuk mengisi peer assessment: ${kodeUnik}\n` +
    `Silakan isi formulir pada tautan berikut:\n${safeUrl}\n\n` +
    `Salam,\nSupervision & Recruitment - Human Resource Development`;

  const htmlBody = `
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#eef2f7; margin:0; padding:32px 14px; font-family:'Segoe UI', Roboto, Arial, Helvetica, sans-serif; color:#0f172a;">
        <tr>
          <td align="center">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:580px; background-color:#ffffff; border-radius:14px; overflow:hidden; border:1px solid #dbe3ee; box-shadow:0 10px 30px rgba(15,23,42,0.08);">

              <!-- Top Accent Bar -->
              <tr>
                <td style="height:5px; background:linear-gradient(90deg,#f59e0b,#2563eb,#38bdf8); font-size:0; line-height:0;">&nbsp;</td>
              </tr>

              <!-- Header -->
              <tr>
                <td style="background:linear-gradient(135deg,#0b132b 0%,#1c2541 55%,#1d4ed8 100%); padding:28px 32px; color:#ffffff;">
                  <div style="display:inline-block; background-color:rgba(255,255,255,0.14); border:1px solid rgba(255,255,255,0.22); border-radius:999px; padding:4px 12px; font-size:11px; font-weight:600; letter-spacing:1.2px; text-transform:uppercase; color:#e2e8f0; margin-bottom:12px;">
                    IFL Chapter Malang &bull; Evaluasi Internal
                  </div>
                  <h1 style="margin:0; font-size:22px; font-weight:700; line-height:1.3; letter-spacing:-0.2px; color:#ffffff;">
                    Peer Assessment — Akses Kode Unik
                  </h1>
                  <p style="margin:8px 0 0; font-size:13px; line-height:1.5; color:#cbd5e1;">
                    Undangan resmi pengisian evaluasi sejawat periode berjalan.
                  </p>
                </td>
              </tr>

              <!-- Body -->
              <tr>
                <td style="padding:30px 32px 24px;">
                  <p style="margin:0 0 14px; font-size:15px; line-height:1.6; color:#0f172a;">
                    Halo <strong>${namaEsc}</strong>,
                  </p>
                  <p style="margin:0 0 20px; font-size:14px; line-height:1.7; color:#334155;">
                    Berikut adalah kode unik personal Anda untuk mengisi formulir <strong>Peer Assessment</strong>. Mohon gunakan kode ini secara tepat agar data evaluasi tercatat sesuai profil Anda.
                  </p>

                  ${
                    departemen || divisi || jabatan
                      ? `
                  <!-- Profil Anggota -->
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f8fafc; border:1px solid #e2e8f0; border-left:4px solid #1d4ed8; border-radius:8px; margin:0 0 22px;">
                    <tr>
                      <td style="padding:12px 16px; font-size:13px; line-height:1.65; color:#1e293b;">
                        ${departemen ? `<div><span style="color:#64748b; font-weight:600;">Departemen:</span> <strong style="color:#0f172a;">${departemenEsc}</strong></div>` : ''}
                        ${divisi ? `<div><span style="color:#64748b; font-weight:600;">Divisi:</span> <strong style="color:#0f172a;">${divisiEsc}</strong></div>` : ''}
                        ${jabatan ? `<div><span style="color:#64748b; font-weight:600;">Jabatan:</span> <strong style="color:#0f172a;">${jabatanEsc}</strong></div>` : ''}
                      </td>
                    </tr>
                  </table>`
                      : ''
                  }

                  <!-- Kotak Kode Unik -->
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:linear-gradient(180deg,#f8fafc 0%,#f1f5f9 100%); border:1.5px dashed #64748b; border-radius:12px; margin:0 0 24px;">
                    <tr>
                      <td align="center" style="padding:20px 18px;">
                        <div style="font-size:11px; font-weight:700; letter-spacing:1.4px; text-transform:uppercase; color:#475569; margin-bottom:10px;">
                          Kode Unik Anda
                        </div>
                        <div style="user-select:all; -webkit-user-select:all; display:inline-block;">
                          <code style="font-family:'Courier New', Consolas, Monaco, monospace; font-size:23px; font-weight:700; letter-spacing:3px; color:#0b132b; background-color:#ffffff; border:1px solid #cbd5e1; border-radius:8px; padding:10px 18px; display:inline-block; box-shadow:0 2px 6px rgba(15,23,42,0.06);">
                            ${kodeUnikEsc}
                          </code>
                        </div>
                      </td>
                    </tr>
                  </table>

                  <!-- Tombol CTA -->
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 20px;">
                    <tr>
                      <td align="center">
                        <a href="${urlEsc}" target="_blank" style="background-color:#1d4ed8; color:#ffffff; text-decoration:none; font-size:14px; font-weight:600; padding:13px 28px; border-radius:8px; display:inline-block; letter-spacing:0.2px;">
                          Buka Formulir Peer Assessment &rarr;
                        </a>
                      </td>
                    </tr>
                  </table>

                  <p style="margin:0 0 24px; font-size:12px; line-height:1.6; color:#64748b; text-align:center;">
                    Jika tombol tidak dapat dibuka, salin tautan berikut ke browser:<br>
                    <a href="${urlEsc}" target="_blank" style="color:#1d4ed8; text-decoration:underline; word-break:break-all;">${urlEsc}</a>
                  </p>

                  <!-- Salam Penutup -->
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-top:1px solid #e2e8f0; padding-top:18px;">
                    <tr>
                      <td style="font-size:13.5px; line-height:1.65; color:#1e293b;">
                        Salam,<br>
                        <strong style="color:#0f172a;">Supervision &amp; Recruitment - Human Resource Development</strong>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>

              <!-- Footer -->
              <tr>
                <td style="background-color:#f8fafc; border-top:1px solid #e2e8f0; padding:14px 24px; font-size:11.5px; color:#64748b; text-align:center;">
                  Email otomatis &bull; Mohon jaga kerahasiaan kode unik Anda dan jangan membalas pesan ini.
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    `;

  return { subject, plainBody, htmlBody };
}

export class GmailAuthExpiredError extends Error {
  constructor() {
    super('Sesi izin Gmail berakhir. Silakan klik Hubungkan Gmail untuk mengirim ulang.');
    this.name = 'GmailAuthExpiredError';
  }
}

export async function sendInvitationViaGmail(params: {
  accessToken: string;
  member: AdminMember;
  formUrl: string;
}): Promise<void> {
  const { accessToken, member, formUrl } = params;
  const recipient = sanitizeHeaderValue(member.email);
  const { subject, plainBody, htmlBody } = buildInvitationEmail(member, formUrl);
  const boundary = `ifl_pa_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;

  const mimeLines = [
    `To: ${recipient}`,
    `Subject: ${encodeRfc2047Subject(subject)}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    encodeBase64Utf8(plainBody),
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    encodeBase64Utf8(htmlBody),
    '',
    `--${boundary}--`,
  ];

  const raw = encodeBase64UrlUtf8(mimeLines.join('\r\n'));

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw }),
  });

  if (res.status === 401) {
    throw new GmailAuthExpiredError();
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    let message = `HTTP ${res.status}`;
    try {
      const parsed = JSON.parse(errText) as { error?: { message?: string } };
      if (parsed.error?.message) message = parsed.error.message;
    } catch {
      if (errText) message = errText.slice(0, 180);
    }
    throw new Error(message);
  }
}

export function buildRaportOtpEmail(params: {
  member: AdminMember;
  periodName: string;
  otp: string;
  appUrl: string;
}): InvitationEmailContent {
  const { member, periodName, otp, appUrl } = params;
  const nama = member.name.trim();
  const safeUrl = sanitizeHeaderValue(appUrl);
  const namaEsc = escapeHtml(nama);
  const periodEsc = escapeHtml(periodName);
  const otpEsc = escapeHtml(otp);
  const urlEsc = escapeHtml(safeUrl);

  const subject = `Kode OTP Raport Anggota IFL — ${periodName} | ${nama}`;
  const plainBody =
    `Halo ${nama},\n\n` +
    `Raport Anggota IFL (${periodName}) Anda sudah diterbitkan.\n` +
    `Gunakan kode OTP berikut untuk membuka raport Anda: ${otp}\n\n` +
    `Buka aplikasi: ${safeUrl}\n` +
    `Kode OTP berlaku selama 24 jam. Jangan bagikan kode ini kepada siapa pun.\n\n` +
    `Salam,\nSupervision & Recruitment - Human Resource Development`;

  const htmlBody = `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#eef2f7; margin:0; padding:28px 14px; font-family:'Segoe UI', Roboto, Arial, Helvetica, sans-serif; color:#0f172a;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:540px; background-color:#ffffff; border-radius:14px; overflow:hidden; border:1px solid #dbe3ee;">
            <tr>
              <td style="background:#0F2544; padding:24px 28px; color:#ffffff;">
                <p style="margin:0 0 6px; font-size:11px; font-weight:700; letter-spacing:1.2px; text-transform:uppercase; color:#5EEAD4;">IFL &bull; ${periodEsc}</p>
                <h1 style="margin:0; font-size:20px; font-weight:700; color:#ffffff;">Kode OTP Raport Anggota</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:26px 28px;">
                <p style="margin:0 0 12px; font-size:14px; color:#0f172a;">Halo <strong>${namaEsc}</strong>,</p>
                <p style="margin:0 0 18px; font-size:13.5px; line-height:1.6; color:#334155;">
                  Raport Anggota Anda untuk <strong>${periodEsc}</strong> telah diterbitkan. Setelah masuk menggunakan kode unik 5 digit, masukkan kode OTP di bawah ini untuk membuka menu <strong>Raport Saya</strong>:
                </p>
                <div style="text-align:center; padding:18px; background:#F8FAFC; border:1.5px dashed #0D9488; border-radius:10px; margin:0 0 20px;">
                  <div style="font-size:11px; font-weight:700; letter-spacing:1.2px; text-transform:uppercase; color:#475569; margin-bottom:8px;">Kode OTP (Berlaku 24 Jam)</div>
                  <code style="font-family:'Courier New', monospace; font-size:26px; font-weight:700; letter-spacing:6px; color:#0F2544;">${otpEsc}</code>
                </div>
                <p style="text-align:center; margin:0 0 20px;">
                  <a href="${urlEsc}" target="_blank" style="background:#0D9488; color:#ffffff; text-decoration:none; font-size:13.5px; font-weight:600; padding:12px 24px; border-radius:8px; display:inline-block;">Buka Profil &amp; Raport &rarr;</a>
                </p>
                <p style="margin:0; font-size:12px; color:#64748B; border-top:1px solid #E2E8F0; padding-top:14px;">
                  Salam,<br><strong style="color:#0F2544;">Supervision &amp; Recruitment - Human Resource Development</strong>
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  `;

  return { subject, plainBody, htmlBody };
}

export async function sendRaportOtpViaGmail(params: {
  accessToken: string;
  member: AdminMember;
  periodName: string;
  otp: string;
  appUrl: string;
}): Promise<void> {
  const { accessToken, member, periodName, otp, appUrl } = params;
  const recipient = sanitizeHeaderValue(member.email);
  const { subject, plainBody, htmlBody } = buildRaportOtpEmail({
    member,
    periodName,
    otp,
    appUrl,
  });
  const boundary = `ifl_otp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;

  const mimeLines = [
    `To: ${recipient}`,
    `Subject: ${encodeRfc2047Subject(subject)}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    encodeBase64Utf8(plainBody),
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    encodeBase64Utf8(htmlBody),
    '',
    `--${boundary}--`,
  ];

  const raw = encodeBase64UrlUtf8(mimeLines.join('\r\n'));

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw }),
  });

  if (res.status === 401) {
    throw new GmailAuthExpiredError();
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    let message = `HTTP ${res.status}`;
    try {
      const parsed = JSON.parse(errText) as { error?: { message?: string } };
      if (parsed.error?.message) message = parsed.error.message;
    } catch {
      if (errText) message = errText.slice(0, 180);
    }
    throw new Error(message);
  }
}

