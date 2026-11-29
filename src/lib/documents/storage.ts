import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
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

/** Opens the camera so a permit or tag can be photographed on the spot (phones only). */
export async function takePhoto(): Promise<PickedFile | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) throw new Error('Camera access is off. Turn it on in iPhone Settings to take photos.');
  const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.6 });
  if (result.canceled || !result.assets[0]) return null;
  const asset = result.assets[0];
  const stamp = new Date().toISOString().slice(0, 10);
  return {
    name: asset.fileName ?? `photo-${stamp}.jpg`,
    mimeType: asset.mimeType ?? 'image/jpeg',
    size: asset.fileSize ?? 0,
    uri: asset.uri,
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

export async function deleteAllFiles(userId: string) {
  if (!supabase) return;
  for (;;) {
    const { data } = await supabase.storage.from(BUCKET).list(userId, { limit: 100 });
    if (!data?.length) return;
    const { error } = await supabase.storage.from(BUCKET).remove(data.map((file) => `${userId}/${file.name}`));
    if (error) throw new Error(error.message);
  }
}

export async function deleteFile(path: string) {
  if (!supabase || !path) return;
  await supabase.storage.from(BUCKET).remove([path]);
}
