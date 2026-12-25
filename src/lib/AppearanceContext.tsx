import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  loadAppearanceBundle,
  normalizeAppearanceConfig,
  readDeviceAppearancePrefs,
  saveDeviceAppearancePrefs,
} from './appearanceService';
import {
  ACCENT_PALETTES,
  DEFAULT_APPEARANCE_CONFIG,
  DEFAULT_DEVICE_PREFS,
  MESH_PRESETS,
  type AppearanceConfig,
  type BackgroundPhotoDoc,
  type BackgroundSlot,
  type DeviceAppearancePrefs,
} from './appearanceTypes';

interface AppearanceContextValue {
  config: AppearanceConfig;
  photos: Partial<Record<BackgroundSlot, BackgroundPhotoDoc>>;
  devicePrefs: DeviceAppearancePrefs;
  activeSlot: BackgroundSlot;
  setActiveSlot: (slot: BackgroundSlot) => void;
  setPreviewDraft: (
    draft: {
      config: AppearanceConfig;
      photos?: Partial<Record<BackgroundSlot, BackgroundPhotoDoc>>;
    } | null
  ) => void;
  setSavedAppearance: (
    nextConfig: AppearanceConfig,
    nextPhotos: Partial<Record<BackgroundSlot, BackgroundPhotoDoc>>
  ) => void;
  updateDevicePrefs: (patch: Partial<DeviceAppearancePrefs>) => void;
  refreshAppearance: () => Promise<void>;
  isDarkBackdrop: boolean;
  effectiveAnimations: boolean;
  effectiveReduceGlass: boolean;
  loaded: boolean;
}

const AppearanceContext = createContext<AppearanceContextValue>({
  config: DEFAULT_APPEARANCE_CONFIG,
  photos: {},
  devicePrefs: DEFAULT_DEVICE_PREFS,
  activeSlot: 'member',
  setActiveSlot: () => {},
  setPreviewDraft: () => {},
  setSavedAppearance: () => {},
  updateDevicePrefs: () => {},
  refreshAppearance: async () => {},
  isDarkBackdrop: false,
  effectiveAnimations: true,
  effectiveReduceGlass: false,
  loaded: false,
});

function applyCssTokens(
  cfg: AppearanceConfig,
  devicePrefs: DeviceAppearancePrefs,
  isDarkBackdrop: boolean,
  hasPhotoBg: boolean
) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const accent = ACCENT_PALETTES[cfg.accent] ?? ACCENT_PALETTES.teal;

  // Keep a readable floor so dark ink on frosted white glass stays >= 4.5:1 contrast
  const rawOpacity = cfg.glassOpacity / 100;
  const baseOpacity = Math.max(hasPhotoBg ? 0.80 : 0.68, Math.min(0.95, rawOpacity + 0.18));
  const barOpacity = Math.max(0.76, Math.min(0.92, baseOpacity + 0.02));
  const modalOpacity = Math.max(0.86, Math.min(0.96, baseOpacity + 0.10));
  const formOpacity = Math.max(0.84, Math.min(0.95, baseOpacity + 0.08));

  root.style.setProperty('--glass-blur', `${cfg.glassBlur}px`);
  root.style.setProperty('--glass-opacity', baseOpacity.toFixed(2));
  root.style.setProperty('--glass-bar-opacity', barOpacity.toFixed(2));
  root.style.setProperty('--glass-modal-opacity', modalOpacity.toFixed(2));
  root.style.setProperty('--glass-form-opacity', formOpacity.toFixed(2));
  root.style.setProperty('--glass-radius', `${cfg.cardRadius}px`);
  root.style.setProperty('--glass-radius-tight', `${Math.max(12, cfg.cardRadius - 4)}px`);

  root.style.setProperty('--accent', accent.main);
  root.style.setProperty('--accent-dark', accent.dark);
  root.style.setProperty('--accent-soft', accent.soft);

  root.dataset.reduceGlass = devicePrefs.reduceGlass ? 'true' : 'false';
  root.dataset.noAnim = !cfg.animationsEnabled || devicePrefs.disableAnimations ? 'true' : 'false';
  root.dataset.darkBg = isDarkBackdrop ? 'true' : 'false';
  root.dataset.photoBg = hasPhotoBg ? 'true' : 'false';
}

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [savedConfig, setSavedConfig] = useState<AppearanceConfig>(() =>
    normalizeAppearanceConfig(null)
  );
  const [savedPhotos, setSavedPhotos] = useState<
    Partial<Record<BackgroundSlot, BackgroundPhotoDoc>>
  >({});
  const [previewDraft, setPreviewDraft] = useState<{
    config: AppearanceConfig;
    photos?: Partial<Record<BackgroundSlot, BackgroundPhotoDoc>>;
  } | null>(null);
  const [devicePrefs, setDevicePrefs] = useState<DeviceAppearancePrefs>(() =>
    readDeviceAppearancePrefs()
  );
  const [activeSlot, setActiveSlot] = useState<BackgroundSlot>('login');
  const [loaded, setLoaded] = useState(false);

  const refreshAppearance = useCallback(async () => {
    const bundle = await loadAppearanceBundle();
    setSavedConfig(bundle.config);
    setSavedPhotos(bundle.photos);
    setLoaded(true);
  }, []);

  useEffect(() => {
    refreshAppearance();
  }, [refreshAppearance]);

  const effectiveConfig = previewDraft?.config ?? savedConfig;
  const effectivePhotos = previewDraft?.photos ?? savedPhotos;

  const isDarkBackdrop = useMemo(() => {
    const photo = effectivePhotos[activeSlot];
    if (photo?.dataUrl) {
      return photo.luminance < 110;
    }
    return MESH_PRESETS[effectiveConfig.preset]?.isDark ?? false;
  }, [effectiveConfig.preset, effectivePhotos, activeSlot]);

  const hasPhotoBg = Boolean(effectivePhotos[activeSlot]?.dataUrl);

  useEffect(() => {
    applyCssTokens(effectiveConfig, devicePrefs, isDarkBackdrop, hasPhotoBg);
  }, [effectiveConfig, devicePrefs, isDarkBackdrop, hasPhotoBg]);

  const updateDevicePrefs = useCallback((patch: Partial<DeviceAppearancePrefs>) => {
    setDevicePrefs((prev) => {
      const next = { ...prev, ...patch };
      saveDeviceAppearancePrefs(next);
      return next;
    });
  }, []);

  const setSavedAppearance = useCallback(
    (
      nextConfig: AppearanceConfig,
      nextPhotos: Partial<Record<BackgroundSlot, BackgroundPhotoDoc>>
    ) => {
      setSavedConfig(normalizeAppearanceConfig(nextConfig));
      setSavedPhotos(nextPhotos);
      setPreviewDraft(null);
    },
    []
  );

  const value = useMemo<AppearanceContextValue>(
    () => ({
      config: effectiveConfig,
      photos: effectivePhotos,
      devicePrefs,
      activeSlot,
      setActiveSlot,
      setPreviewDraft,
      setSavedAppearance,
      updateDevicePrefs,
      refreshAppearance,
      isDarkBackdrop,
      effectiveAnimations: effectiveConfig.animationsEnabled && !devicePrefs.disableAnimations,
      effectiveReduceGlass: devicePrefs.reduceGlass,
      loaded,
    }),
    [
      effectiveConfig,
      effectivePhotos,
      devicePrefs,
      activeSlot,
      setSavedAppearance,
      updateDevicePrefs,
      refreshAppearance,
      isDarkBackdrop,
      loaded,
    ]
  );

  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function useAppearance(): AppearanceContextValue {
  return useContext(AppearanceContext);
}
