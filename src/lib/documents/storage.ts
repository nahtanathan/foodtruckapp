import * as DocumentPicker from 'expo-document-picker';
import { Platform } from 'react-native';
import { supabase } from '../supabase/client';

const BUCKET = 'documents';

export type PickedFile = {
  name: string;
  mimeType: string;
  size: number;
  uri: string;
  webFile?: File;
};

export async function pickFile(): Promise<PickedFile | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/pdf', 'image/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || !result.assets[0]) return null;
  const asset = result.assets[0];
  return {
    name: asset.name,
    mimeType: asset.mimeType ?? (asset.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg'),
    size: asset.size ?? 0,
    uri: asset.uri,
    webFile: Platform.OS === 'web' ? (asset.file as File | undefined) : undefined,
  };
}

export async function uploadFile(userId: string, documentId: string, file: PickedFile) {
  if (!supabase) throw new Error('Cloud storage is not connected.');
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-80);
  const path = `${userId}/${documentId}-${safeName}`;
  const body = file.webFile ?? (await (await fetch(file.uri)).arrayBuffer());
  const { error } = await supabase.storage.from(BUCKET).upload(path, body, {
    contentType: file.mimeType,
    upsert: false,
  });
  if (error) throw new Error(error.message);
  return path;
}

export async function getFileUrl(path: string) {
  if (!supabase) throw new Error('Cloud storage is not connected.');
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 60 * 10);
  if (error || !data) throw new Error(error?.message ?? 'Could not open the file.');
  return data.signedUrl;
}

export async function deleteFile(path: string) {
  if (!supabase || !path) return;
  await supabase.storage.from(BUCKET).remove([path]);
}
