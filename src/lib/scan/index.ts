import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import type { PickedFile } from '../documents/storage';

type DocReader = {
  readImage(uri: string): Promise<string[]>;
  readPdf(uri: string, maxPages: number): Promise<string[]>;
};

// The on-device reader (Apple Vision + PDFKit) only exists in the iPhone build.
const reader = Platform.OS === 'ios' ? requireOptionalNativeModule<DocReader>('DocReader') : null;

export const canReadDocuments = !!reader;
export const canScanWithCamera = Platform.OS === 'ios';

function asFileUri(path: string) {
  return path.startsWith('file:') ? path : `file://${path}`;
}

/** Reads the text on a photo or PDF, row by row. Returns null when this device can't read documents. */
export async function readDocumentText(file: PickedFile): Promise<string[] | null> {
  if (!reader) return null;
  if (file.mimeType === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
    return reader.readPdf(file.uri, 3);
  }
  if (file.mimeType.startsWith('image/')) return reader.readImage(file.uri);
  return null;
}

/**
 * Opens the iPhone document camera (finds the page edges, flattens and crops it).
 * One page comes back as a JPEG; several pages are combined into one PDF.
 */
export async function scanWithCamera(): Promise<{ file: PickedFile; pages: string[] } | null> {
  if (!canScanWithCamera) return null;
  const DocumentScanner = require('react-native-document-scanner-plugin').default;
  const result = await DocumentScanner.scanDocument({ croppedImageQuality: 85 });
  const pages: string[] = (result?.scannedImages ?? []).map(asFileUri);
  if (!pages.length) return null;

  const stamp = new Date().toISOString().slice(0, 10);
  const { File } = require('expo-file-system');
  if (pages.length === 1) {
    const first = pages[0]!;
    const info = new File(first);
    return { pages, file: { name: `scan-${stamp}.jpg`, mimeType: 'image/jpeg', size: info.size ?? 0, uri: first } };
  }

  const Print = require('expo-print');
  const images = await Promise.all(pages.map((page) => new File(page).base64()));
  const html = `<html><head><style>@page{margin:0}body{margin:0}img{display:block;width:100%;height:100vh;object-fit:contain;page-break-after:always}</style></head><body>${images
    .map((data: string) => `<img src="data:image/jpeg;base64,${data}"/>`)
    .join('')}</body></html>`;
  const { uri } = await Print.printToFileAsync({ html, margins: { left: 0, right: 0, top: 0, bottom: 0 } });
  const pdf = new File(uri);
  return { pages, file: { name: `scan-${stamp}.pdf`, mimeType: 'application/pdf', size: pdf.size ?? 0, uri } };
}

/** Reads every scanned page (up to 3) and joins the rows. */
export async function readScannedPages(pages: string[]) {
  if (!reader) return null;
  const rows: string[] = [];
  for (const page of pages.slice(0, 3)) rows.push(...(await reader.readImage(page)));
  return rows;
}
