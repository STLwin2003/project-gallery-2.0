import type { SupabaseClient } from '@supabase/supabase-js';

import { AdminDataError } from '@/services/admin-error';
import type { Database } from '@/types/database';

export const PROJECT_IMAGE_BUCKET = 'project-images';
export const MAX_PROJECT_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_PROJECT_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
] as const;

const MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

type StorageClient = SupabaseClient<Database>;

export interface UploadedProjectImage {
  publicUrl: string;
  storagePath: string;
}

/** Client-side UX validation; the Storage bucket remains the enforcement point. */
export function validateProjectImageFile(file: File): string | null {
  if (!(ALLOWED_PROJECT_IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return 'Choose a JPEG, PNG, WebP, or AVIF image.';
  }
  if (file.size <= 0) return 'That file is empty. Choose another image.';
  if (file.size > MAX_PROJECT_IMAGE_BYTES) return 'Images must be 5 MB or smaller.';
  return null;
}

function safeFolderId(value: string): string {
  const cleaned = value.replace(/[^a-zA-Z0-9_-]/g, '');
  return cleaned || crypto.randomUUID();
}

/**
 * Uploads a project cover or screenshot with a unique object path. Never uses
 * a user-controlled filename directly in the storage key.
 */
export async function uploadProjectImage(
  client: StorageClient,
  options: { folderId: string; file: File; kind: 'cover' | 'screenshot' },
): Promise<UploadedProjectImage> {
  const { folderId, file, kind } = options;
  const validationMessage = validateProjectImageFile(file);
  if (validationMessage) throw new AdminDataError('upload-failed', validationMessage);

  const extension = MIME_EXTENSIONS[file.type] ?? 'bin';
  const folder = safeFolderId(folderId);
  const id = crypto.randomUUID();
  const storagePath =
    kind === 'cover'
      ? `projects/${folder}/cover-${id}.${extension}`
      : `projects/${folder}/screenshots/${id}.${extension}`;

  const { error } = await client.storage
    .from(PROJECT_IMAGE_BUCKET)
    .upload(storagePath, file, { contentType: file.type, upsert: false });

  if (error) {
    throw new AdminDataError(
      'upload-failed',
      'We couldn’t upload that image. Check the file type and size, then try again.',
    );
  }

  const {
    data: { publicUrl },
  } = client.storage.from(PROJECT_IMAGE_BUCKET).getPublicUrl(storagePath);

  if (!publicUrl) {
    throw new AdminDataError(
      'upload-failed',
      'The image uploaded, but its public URL could not be created.',
    );
  }

  return { publicUrl, storagePath };
}

/**
 * Best-effort cleanup after a database change. Returns false when the storage
 * request failed so the UI can mention harmless orphaned objects.
 */
export async function deleteProjectImageObjects(
  client: StorageClient,
  storagePaths: readonly string[],
): Promise<boolean> {
  const paths = [...new Set(storagePaths.filter((path) => path.trim().length > 0))];
  if (paths.length === 0) return true;

  try {
    const { error } = await client.storage.from(PROJECT_IMAGE_BUCKET).remove(paths);
    return !error;
  } catch {
    return false;
  }
}
