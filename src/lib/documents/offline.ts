import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import type { DocumentRecord } from '../../types/models';
import { isSupabaseConfigured } from '../supabase/client';
import { getFileUrl } from './storage';

type PageRenderer = {
  renderPdfPage(uri: string, pageIndex: number, maxSide: number, outUri: string): Promise<number>;
};

const renderer = Platform.OS === 'ios' ? requireOptionalNativeModule<PageRenderer>('DocReader') : null;

export type Preview = {
  /** Something an <Image> can show: a saved picture of the document (or its first page). */
  imageUri: string | null;
  /** The full original file, for "Open full file". */
  fileUri: string | null;
  isPdf: boolean;
  pages?: number;
};

const isPdfDoc = (document: DocumentRecord) =>
  document.mimeType === 'application/pdf' || document.filePath.toLowerCase().endsWith('.pdf');

function fs() {
  // Loaded lazily so the web build never pulls in the native file system.
  return require('expo-file-system/legacy') as typeof import('expo-file-system/legacy');
}

function folder() {
  return `${fs().documentDirectory}permit-copies/`;
}

function names(document: DocumentRecord) {
  const base = `${folder()}${document.id}-v${document.version}`;
  return { pdf: `${base}.pdf`, picture: `${base}.jpg`, image: `${base}.img`, pages: `${base}.pages` };
}

/** A copy kept on the phone, so permits still open with no signal. Downloads it the first time when online. */
export async function getPreview(document: DocumentRecord): Promise<Preview> {
  const isPdf = isPdfDoc(document);
  if (!document.filePath) return { imageUri: null, fileUri: null, isPdf };
  // Preview mode: sample documents show a sample permit (clearly marked SAMPLE) instead of a real file.
  if (!isSupabaseConfigured()) {
    const { Image } = require('react-native') as typeof import('react-native');
    const asset = require('../../../assets/sample-permit.jpg');
    const uri: string =
      typeof asset === 'number' ? Image.resolveAssetSource(asset).uri : typeof asset === 'string' ? asset : (asset.uri ?? asset.default);
    return { imageUri: uri, fileUri: uri, isPdf: false };
  }

  if (Platform.OS === 'web') {
    const url = await getFileUrl(document.filePath);
    return { imageUri: isPdf ? null : url, fileUri: url, isPdf };
  }

  const files = fs();
  const paths = names(document);
  await files.makeDirectoryAsync(folder(), { intermediates: true }).catch(() => undefined);

  if (!isPdf) {
    if (!(await files.getInfoAsync(paths.image)).exists) {
      await files.downloadAsync(await getFileUrl(document.filePath), paths.image);
    }
    return { imageUri: paths.image, fileUri: paths.image, isPdf };
  }

  if (!(await files.getInfoAsync(paths.pdf)).exists) {
    await files.downloadAsync(await getFileUrl(document.filePath), paths.pdf);
  }
  let pages: number | undefined;
  if (renderer) {
    if (!(await files.getInfoAsync(paths.picture)).exists) {
      pages = await renderer.renderPdfPage(paths.pdf, 0, 1800, paths.picture);
      await files.writeAsStringAsync(paths.pages, String(pages)).catch(() => undefined);
    } else {
      pages = Number(await files.readAsStringAsync(paths.pages).catch(() => '1')) || 1;
    }
  }
  return { imageUri: renderer ? paths.picture : null, fileUri: paths.pdf, isPdf, pages };
}

/** Quietly saves copies of current documents so they're ready offline. Errors are ignored (no signal, etc). */
export async function saveCopiesForOffline(documents: DocumentRecord[]) {
  if (Platform.OS === 'web') return;
  for (const document of documents) {
    if (!document.isCurrent || !document.filePath) continue;
    await getPreview(document).catch(() => undefined);
  }
}

/** The picture as base64 for putting inside a PDF packet (phones only). */
export async function previewAsDataUri(document: DocumentRecord): Promise<string | null> {
  try {
    const preview = await getPreview(document);
    if (!preview.imageUri) return null;
    if (Platform.OS === 'web' || !preview.imageUri.startsWith('file:')) return preview.imageUri;
    const base64 = await fs().readAsStringAsync(preview.imageUri, { encoding: 'base64' });
    const type = preview.isPdf || document.mimeType === 'image/jpeg' ? 'image/jpeg' : document.mimeType || 'image/jpeg';
    return `data:${type};base64,${base64}`;
  } catch {
    return null;
  }
}

/** Removes the saved copies (on sign-out and account deletion). */
export async function clearOfflineCopies() {
  if (Platform.OS === 'web') return;
  await fs()
    .deleteAsync(folder(), { idempotent: true })
    .catch(() => undefined);
}
