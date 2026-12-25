import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  ACCENT_PALETTES,
  ALL_BG_SLOTS,
  BG_SLOT_META,
  DEFAULT_APPEARANCE_CONFIG,
  DEFAULT_DEVICE_PREFS,
  DEFAULT_PHOTO_TRANSFORM,
  MESH_PRESETS,
  type AppearanceConfig,
  type BackgroundPhotoDoc,
  type BackgroundSlot,
  type DeviceAppearancePrefs,
  type PhotoTransform,
} from './appearanceTypes';
import { db, handleFirestoreError, OperationType } from './firebase';

const MAX_PHOTO_BYTES = 600 * 1024; // 600 KB binary target
const MAX_PHOTO_SIDE = 1600;
const DEVICE_PREFS_KEY = 'ifl_device_appearance_v1';

export function readDeviceAppearancePrefs(): DeviceAppearancePrefs {
  try {
    const raw = localStorage.getItem(DEVICE_PREFS_KEY);
    if (!raw) return { ...DEFAULT_DEVICE_PREFS };
    const parsed = JSON.parse(raw) as Partial<DeviceAppearancePrefs>;
    return {
      reduceGlass: Boolean(parsed.reduceGlass),
      disableAnimations: Boolean(parsed.disableAnimations),
    };
  } catch {
    return { ...DEFAULT_DEVICE_PREFS };
  }
}

export function saveDeviceAppearancePrefs(prefs: DeviceAppearancePrefs): void {
  try {
    localStorage.setItem(DEVICE_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota issues
  }
}

function clamp(n: number, min: number, max: number, fallback: number): number {
  if (typeof n !== 'number' || Number.isNaN(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function normalizeTransform(raw?: Partial<PhotoTransform>): PhotoTransform {
  return {
    x: clamp(raw?.x ?? 0, -100, 100, 0),
    y: clamp(raw?.y ?? 0, -100, 100, 0),
    zoom: clamp(raw?.zoom ?? 1, 1, 2.5, 1),
    rotate: clamp(raw?.rotate ?? 0, -180, 180, 0),
  };
}

export function normalizeAppearanceConfig(raw?: Partial<AppearanceConfig> | null): AppearanceConfig {
  const base = DEFAULT_APPEARANCE_CONFIG;
  if (!raw) {
    return {
      ...base,
      transforms: {
        login: { ...DEFAULT_PHOTO_TRANSFORM },
        member: { ...DEFAULT_PHOTO_TRANSFORM },
        admin: { ...DEFAULT_PHOTO_TRANSFORM },
        pdf_cover: { ...DEFAULT_PHOTO_TRANSFORM },
        pdf_page: { ...DEFAULT_PHOTO_TRANSFORM },
      },
    };
  }
  const preset = raw.preset && raw.preset in MESH_PRESETS ? raw.preset : base.preset;
  const accentKeys = ['teal', 'navy', 'blue', 'violet', 'rose', 'emerald'];
  const accent = raw.accent && accentKeys.includes(raw.accent) ? raw.accent : base.accent;
  const rawTransforms = raw.transforms ?? ({} as Partial<Record<BackgroundSlot, PhotoTransform>>);
  return {
    preset,
    accent,
    photoBlur: clamp(raw.photoBlur ?? base.photoBlur, 0, 30, base.photoBlur),
    brightness: clamp(raw.brightness ?? base.brightness, 50, 150, base.brightness),
    saturation: clamp(raw.saturation ?? base.saturation, 40, 180, base.saturation),
    overlayDarkness: clamp(raw.overlayDarkness ?? base.overlayDarkness, 0, 70, base.overlayDarkness),
    glassBlur: clamp(raw.glassBlur ?? base.glassBlur, 4, 40, base.glassBlur),
    glassOpacity: clamp(raw.glassOpacity ?? base.glassOpacity, 20, 85, base.glassOpacity),
    cardRadius: clamp(raw.cardRadius ?? base.cardRadius, 14, 36, base.cardRadius),
    pdfCardOpacity: clamp(raw.pdfCardOpacity ?? base.pdfCardOpacity, 45, 96, base.pdfCardOpacity),
    animationsEnabled: raw.animationsEnabled !== false,
    transforms: {
      login: normalizeTransform(rawTransforms.login),
      member: normalizeTransform(rawTransforms.member),
      admin: normalizeTransform(rawTransforms.admin),
      pdf_cover: normalizeTransform(rawTransforms.pdf_cover),
      pdf_page: normalizeTransform(rawTransforms.pdf_page),
    },
  };
}

export async function loadAppearanceBundle(): Promise<{
  config: AppearanceConfig;
  photos: Partial<Record<BackgroundSlot, BackgroundPhotoDoc>>;
}> {
  const photos: Partial<Record<BackgroundSlot, BackgroundPhotoDoc>> = {};
  let config = normalizeAppearanceConfig(null);

  try {
    const cfgSnap = await getDoc(doc(db, 'appearance', 'config'));
    if (cfgSnap.exists()) {
      config = normalizeAppearanceConfig(cfgSnap.data() as Partial<AppearanceConfig>);
    }
  } catch {
    // Gracefully fall back to built-in mesh preset
  }

  await Promise.all(
    ALL_BG_SLOTS.map(async (slot) => {
      try {
        const snap = await getDoc(doc(db, 'appearance', BG_SLOT_META[slot].docId));
        if (snap.exists()) {
          const d = snap.data() as Partial<BackgroundPhotoDoc>;
          if (typeof d.dataUrl === 'string' && d.dataUrl.startsWith('data:image/')) {
            photos[slot] = {
              slot,
              dataUrl: d.dataUrl,
              luminance: typeof d.luminance === 'number' ? d.luminance : 128,
              transform: normalizeTransform(d.transform ?? config.transforms[slot]),
            };
          }
        }
      } catch {
        // Ignore single slot error and fall back to built-in mesh gradient
      }
    })
  );

  return { config, photos };
}

export async function saveAppearanceConfig(config: AppearanceConfig): Promise<void> {
  const normalized = normalizeAppearanceConfig(config);
  try {
    await setDoc(doc(db, 'appearance', 'config'), {
      preset: normalized.preset,
      accent: normalized.accent,
      photoBlur: Math.round(normalized.photoBlur),
      brightness: Math.round(normalized.brightness),
      saturation: Math.round(normalized.saturation),
      overlayDarkness: Math.round(normalized.overlayDarkness),
      glassBlur: Math.round(normalized.glassBlur),
      glassOpacity: Math.round(normalized.glassOpacity),
      cardRadius: Math.round(normalized.cardRadius),
      pdfCardOpacity: Math.round(normalized.pdfCardOpacity),
      animationsEnabled: normalized.animationsEnabled,
      transforms: normalized.transforms,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'appearance/config');
  }
}

export async function saveBackgroundPhotoDoc(
  slot: BackgroundSlot,
  photo: BackgroundPhotoDoc | null
): Promise<void> {
  const docId = BG_SLOT_META[slot].docId;
  const ref = doc(db, 'appearance', docId);
  try {
    if (!photo) {
      await deleteDoc(ref);
      return;
    }
    if (photo.dataUrl.length > 850000) {
      throw new Error('Ukuran foto terlalu besar setelah kompresi. Coba pilih foto lain.');
    }
    await setDoc(ref, {
      slot,
      dataUrl: photo.dataUrl,
      luminance: Math.round(clamp(photo.luminance, 0, 255, 128)),
      transform: normalizeTransform(photo.transform),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `appearance/${docId}`);
  }
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    img.src = src;
  });
}

function computeCanvasLuminance(ctx: CanvasRenderingContext2D, w: number, h: number): number {
  const sampleW = 32;
  const sampleH = 32;
  const off = document.createElement('canvas');
  off.width = sampleW;
  off.height = sampleH;
  const octx = off.getContext('2d');
  if (!octx) return 128;
  octx.drawImage(ctx.canvas, 0, 0, w, h, 0, 0, sampleW, sampleH);
  const data = octx.getImageData(0, 0, sampleW, sampleH).data;
  let sum = 0;
  const total = sampleW * sampleH;
  for (let i = 0; i < data.length; i += 4) {
    sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
  }
  return Math.round(sum / total);
}

/** Compress uploaded photo to max 1600px longest side and <= 600 KB JPEG */
export async function compressBackgroundFile(
  file: File
): Promise<{ dataUrl: string; luminance: number }> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Pilih file gambar (JPG, PNG, atau WebP).');
  }
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Gagal membaca file foto.'));
    reader.readAsDataURL(file);
  });

  const img = await loadImageElement(rawUrl);
  let targetW = img.naturalWidth || img.width;
  let targetH = img.naturalHeight || img.height;

  if (targetW > MAX_PHOTO_SIDE || targetH > MAX_PHOTO_SIDE) {
    const scale = MAX_PHOTO_SIDE / Math.max(targetW, targetH);
    targetW = Math.max(1, Math.round(targetW * scale));
    targetH = Math.max(1, Math.round(targetH * scale));
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Browser tidak mendukung pengolahan gambar.');

  ctx.fillStyle = '#0F2544';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const luminance = computeCanvasLuminance(ctx, targetW, targetH);

  // Iteratively lower quality / dimensions until under 600 KB binary (~800k base64 chars)
  let quality = 0.86;
  let dataUrl = canvas.toDataURL('image/jpeg', quality);
  const estimateBytes = (url: string) => Math.floor(((url.length - url.indexOf(',') - 1) * 3) / 4);

  while (estimateBytes(dataUrl) > MAX_PHOTO_BYTES && quality > 0.42) {
    quality -= 0.1;
    dataUrl = canvas.toDataURL('image/jpeg', quality);
  }

  if (estimateBytes(dataUrl) > MAX_PHOTO_BYTES) {
    const shrink = 0.72;
    const sCanvas = document.createElement('canvas');
    sCanvas.width = Math.max(1, Math.round(targetW * shrink));
    sCanvas.height = Math.max(1, Math.round(targetH * shrink));
    const sCtx = sCanvas.getContext('2d');
    if (sCtx) {
      sCtx.drawImage(canvas, 0, 0, sCanvas.width, sCanvas.height);
      dataUrl = sCanvas.toDataURL('image/jpeg', 0.68);
    }
  }

  if (estimateBytes(dataUrl) > MAX_PHOTO_BYTES) {
    throw new Error('Foto masih terlalu besar (>600 KB). Coba gunakan foto dengan resolusi lebih ringan.');
  }

  return { dataUrl, luminance };
}

/** Check if canvas 2D filter blur is supported (missing on some Safari versions) */
function supportsCanvasFilter(): boolean {
  try {
    const c = document.createElement('canvas');
    const ctx = c.getContext('2d');
    return Boolean(ctx && 'filter' in ctx);
  } catch {
    return false;
  }
}

/** Fallback blur without ctx.filter: iterative downscale -> upscale smooth blur */
function applyFallbackBlur(source: HTMLCanvasElement, target: HTMLCanvasElement, passes = 3): void {
  const w = source.width;
  const h = source.height;
  let cur = source;
  for (let i = 0; i < passes; i++) {
    const factor = i === 0 ? 12 : 16;
    const sw = Math.max(16, Math.round(w / factor));
    const sh = Math.max(16, Math.round(h / factor));
    const small = document.createElement('canvas');
    small.width = sw;
    small.height = sh;
    const sCtx = small.getContext('2d');
    if (!sCtx) break;
    sCtx.imageSmoothingEnabled = true;
    sCtx.imageSmoothingQuality = 'high';
    sCtx.drawImage(cur, 0, 0, sw, sh);

    const big = document.createElement('canvas');
    big.width = w;
    big.height = h;
    const bCtx = big.getContext('2d');
    if (!bCtx) break;
    bCtx.imageSmoothingEnabled = true;
    bCtx.imageSmoothingQuality = 'high';
    bCtx.drawImage(small, 0, 0, w, h);
    cur = big;
  }
  const tCtx = target.getContext('2d');
  if (tCtx) {
    tCtx.drawImage(cur, 0, 0, w, h);
  }
}

/** Generate an A4-proportioned JPEG background for @react-pdf/renderer (simulated glass backdrop) */
export async function renderA4BackgroundJpeg(params: {
  config: AppearanceConfig;
  photo?: BackgroundPhotoDoc | null;
  transform?: PhotoTransform;
  mode: 'cover' | 'content';
}): Promise<string> {
  const { config, photo, mode } = params;
  const transform = normalizeTransform(params.transform ?? photo?.transform);
  // 840x1188 keeps JPEG sharp while ensuring final PDF stays well under 3 MB
  const width = 840;
  const height = 1188;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  if (photo?.dataUrl) {
    try {
      const img = await loadImageElement(photo.dataUrl);
      const rawCanvas = document.createElement('canvas');
      rawCanvas.width = width;
      rawCanvas.height = height;
      const rCtx = rawCanvas.getContext('2d');
      if (rCtx) {
        // Cover-fit + user pan/zoom/rotate
        const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
        const boxAspect = width / height;
        let drawW = width;
        let drawH = height;
        if (imgAspect > boxAspect) {
          drawH = height;
          drawW = height * imgAspect;
        } else {
          drawW = width;
          drawH = width / imgAspect;
        }

        rCtx.save();
        rCtx.fillStyle = MESH_PRESETS[config.preset].base;
        rCtx.fillRect(0, 0, width, height);
        rCtx.translate(
          width / 2 + (transform.x / 100) * width * 0.4,
          height / 2 + (transform.y / 100) * height * 0.4
        );
        rCtx.rotate((transform.rotate * Math.PI) / 180);
        rCtx.scale(transform.zoom, transform.zoom);
        if (supportsCanvasFilter()) {
          const b = clamp(config.brightness, 60, 145, 100);
          const s = clamp(config.saturation, 40, 180, 110);
          rCtx.filter = `brightness(${b}%) saturate(${s}%)`;
        }
        rCtx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
        rCtx.restore();

        if (mode === 'content') {
          if (supportsCanvasFilter()) {
            ctx.save();
            ctx.filter = `blur(24px) saturate(${Math.min(160, config.saturation)}%)`;
            // Draw slightly oversized to prevent white halo edges from blur
            ctx.drawImage(rawCanvas, -36, -36, width + 72, height + 72);
            ctx.restore();
          } else {
            applyFallbackBlur(rawCanvas, canvas, 3);
          }
          // Soft light veil on content pages so dark text stays effortless to read
          ctx.fillStyle = 'rgba(245, 247, 252, 0.34)';
          ctx.fillRect(0, 0, width, height);
        } else {
          ctx.drawImage(rawCanvas, 0, 0);
          // Subtle overlay to guarantee cover title readability
          const darkAlpha = Math.max(0.05, (config.overlayDarkness / 100) * 0.45);
          ctx.fillStyle = `rgba(255, 255, 255, ${photo.luminance < 115 ? 0.56 : 0.28})`;
          ctx.fillRect(0, 0, width, height);
          if (darkAlpha > 0.14 && photo.luminance > 180) {
            ctx.fillStyle = `rgba(15, 37, 68, ${Math.min(0.18, darkAlpha * 0.4)})`;
            ctx.fillRect(0, 0, width, height);
          }
        }
        return canvas.toDataURL('image/jpeg', mode === 'cover' ? 0.78 : 0.68);
      }
    } catch {
      // Fall through to mesh preset
    }
  }

  // Built-in colorful mesh preset rendered onto A4 canvas
  const preset = MESH_PRESETS[config.preset];
  ctx.fillStyle = preset.isDark ? '#E7ECF6' : preset.base;
  ctx.fillRect(0, 0, width, height);

  const spots: Array<[number, number, number, string, number]> = [
    [width * 0.14, height * 0.1, width * 0.85, preset.blobs[0], mode === 'cover' ? 0.52 : 0.34],
    [width * 0.92, height * 0.18, width * 0.78, preset.blobs[1], mode === 'cover' ? 0.48 : 0.3],
    [width * 0.12, height * 0.9, width * 0.82, preset.blobs[2], mode === 'cover' ? 0.42 : 0.26],
    [width * 0.86, height * 0.84, width * 0.76, preset.blobs[3], mode === 'cover' ? 0.46 : 0.28],
  ];

  for (const [cx, cy, r, hex, alpha] of spots) {
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    const rgb = hexToRgb(hex);
    grad.addColorStop(0, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`);
    grad.addColorStop(1, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  if (mode === 'content') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(0, 0, width, height);
  }
  return canvas.toDataURL('image/jpeg', 0.72);
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export interface AppearancePdfOptions {
  coverBgJpeg?: string;
  pageBgJpeg?: string;
  cardOpacity?: number; // 0.45 - 0.96
  cardRadius?: number; // 14 - 36
  accentHex?: string;
  accentDarkHex?: string;
}

export async function buildAppearancePdfOptions(
  config: AppearanceConfig,
  photos: Partial<Record<BackgroundSlot, BackgroundPhotoDoc>>
): Promise<AppearancePdfOptions> {
  const coverPhoto = photos.pdf_cover ?? photos.login ?? null;
  const pagePhoto = photos.pdf_page ?? photos.pdf_cover ?? photos.member ?? null;
  const coverTransform = photos.pdf_cover
    ? config.transforms.pdf_cover
    : photos.login
      ? config.transforms.login
      : undefined;
  const pageTransform = photos.pdf_page
    ? config.transforms.pdf_page
    : photos.pdf_cover
      ? config.transforms.pdf_cover
      : photos.member
        ? config.transforms.member
        : undefined;

  const [coverBgJpeg, pageBgJpeg] = await Promise.all([
    renderA4BackgroundJpeg({
      config,
      photo: coverPhoto,
      transform: coverTransform,
      mode: 'cover',
    }),
    renderA4BackgroundJpeg({
      config,
      photo: pagePhoto,
      transform: pageTransform,
      mode: 'content',
    }),
  ]);

  const accent = ACCENT_PALETTES[config.accent] ?? ACCENT_PALETTES.teal;
  return {
    coverBgJpeg: coverBgJpeg || undefined,
    pageBgJpeg: pageBgJpeg || undefined,
    cardOpacity: Math.max(0.45, Math.min(0.96, config.pdfCardOpacity / 100)),
    cardRadius: Math.max(12, Math.min(28, config.cardRadius)),
    accentHex: accent.main,
    accentDarkHex: accent.dark,
  };
}

