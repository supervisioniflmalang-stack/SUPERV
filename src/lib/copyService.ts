import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { COPY_FIELDS, DEFAULT_COPY_MAP } from './copyDefaults';
import { db } from './firebase';

const SITE_COPY_COLLECTION = 'site_copy';
const SITE_COPY_DOC_ID = 'main';

export interface SiteCopyDoc {
  texts: Record<string, string>;
  updatedAt?: unknown;
}

const ALLOWED_KEYS = new Set(COPY_FIELDS.map((f) => f.key));
const MAX_LENGTH_BY_KEY = new Map(COPY_FIELDS.map((f) => [f.key, f.maxLength ?? 500]));

export function sanitizeCopyMap(raw: unknown): Record<string, string> {
  const result: Record<string, string> = { ...DEFAULT_COPY_MAP };
  if (!raw || typeof raw !== 'object') return result;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!ALLOWED_KEYS.has(k) || typeof v !== 'string') continue;
    const maxLen = MAX_LENGTH_BY_KEY.get(k) ?? 500;
    const trimmed = v.slice(0, maxLen).trim();
    if (trimmed.length > 0) {
      result[k] = trimmed;
    }
  }
  return result;
}

/** Public read of custom site copy (falls back silently to defaults on missing doc or permission error) */
export async function fetchSiteCopy(): Promise<Record<string, string>> {
  try {
    const snap = await getDoc(doc(db, SITE_COPY_COLLECTION, SITE_COPY_DOC_ID));
    if (!snap.exists()) return { ...DEFAULT_COPY_MAP };
    const data = snap.data() as Partial<SiteCopyDoc>;
    return sanitizeCopyMap(data?.texts);
  } catch {
    return { ...DEFAULT_COPY_MAP };
  }
}

/** Admin-only save of custom texts to /site_copy/main (stores only overridden non-empty strings) */
export async function saveSiteCopy(texts: Record<string, string>): Promise<Record<string, string>> {
  const sanitized = sanitizeCopyMap(texts);
  const overrides: Record<string, string> = {};
  for (const field of COPY_FIELDS) {
    const nextVal = sanitized[field.key];
    if (nextVal && nextVal !== field.defaultValue) {
      overrides[field.key] = nextVal;
    }
  }

  await setDoc(doc(db, SITE_COPY_COLLECTION, SITE_COPY_DOC_ID), {
    texts: overrides,
    updatedAt: serverTimestamp(),
  });
  return sanitized;
}

/** Admin-only reset of all texts back to built-in defaults */
export async function resetSiteCopy(): Promise<Record<string, string>> {
  await deleteDoc(doc(db, SITE_COPY_COLLECTION, SITE_COPY_DOC_ID));
  return { ...DEFAULT_COPY_MAP };
}
