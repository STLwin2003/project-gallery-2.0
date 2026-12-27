import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';

import {
  MAX_PROJECT_IMAGE_BYTES,
  deleteProjectImageObjects,
  uploadProjectImage,
  validateProjectImageFile,
} from '@/services/storage.service';
import type { Database } from '@/types/database';

function makeFile(name: string, type: string, size: number): File {
  const file = new File(['image-bytes'], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

function makeStorageClient(options: {
  uploadError?: unknown;
  publicUrl?: string;
  removeError?: unknown;
}) {
  const upload = vi.fn().mockResolvedValue({ error: options.uploadError ?? null });
  const remove = vi.fn().mockResolvedValue({ error: options.removeError ?? null });
  const getPublicUrl = vi.fn(() => ({
    data: { publicUrl: options.publicUrl ?? 'https://cdn.example.com/project-images/x.webp' },
  }));
  const from = vi.fn(() => ({ upload, remove, getPublicUrl }));
  return {
    client: { storage: { from } } as unknown as SupabaseClient<Database>,
    from,
    upload,
    remove,
    getPublicUrl,
  };
}

describe('storage.service', () => {
  it('validates allowed image types, non-empty files, and the 5 MB limit', () => {
    expect(validateProjectImageFile(makeFile('cover.webp', 'image/webp', 1024))).toBeNull();
    expect(validateProjectImageFile(makeFile('cover.jpg', 'image/jpeg', 1))).toBeNull();

    expect(validateProjectImageFile(makeFile('notes.txt', 'text/plain', 100))).toMatch(/jpeg/i);
    expect(validateProjectImageFile(makeFile('empty.png', 'image/png', 0))).toMatch(/empty/i);
    expect(
      validateProjectImageFile(makeFile('huge.png', 'image/png', MAX_PROJECT_IMAGE_BYTES + 1)),
    ).toMatch(/5 MB/i);
  });

  it('uploads cover and screenshot files to unique, sanitized bucket paths', async () => {
    const fake = makeStorageClient({ publicUrl: 'https://cdn.example.com/public.webp' });
    const uuidSpy = vi
      .spyOn(crypto, 'randomUUID')
      .mockReturnValueOnce('00000000-0000-4000-8000-000000000001')
      .mockReturnValueOnce('00000000-0000-4000-8000-000000000002')
      .mockReturnValueOnce('00000000-0000-4000-8000-000000000003')
      .mockReturnValueOnce('00000000-0000-4000-8000-000000000004');

    try {
      const cover = await uploadProjectImage(fake.client, {
        folderId: 'project/../weird id',
        file: makeFile('../../cover.PNG', 'image/png', 1000),
        kind: 'cover',
      });
      expect(cover).toEqual({
        publicUrl: 'https://cdn.example.com/public.webp',
        storagePath: 'projects/projectweirdid/cover-00000000-0000-4000-8000-000000000001.png',
      });

      const screenshot = await uploadProjectImage(fake.client, {
        folderId: 'project-1',
        file: makeFile('screen.webp', 'image/webp', 1000),
        kind: 'screenshot',
      });
      expect(screenshot.storagePath).toBe(
        'projects/project-1/screenshots/00000000-0000-4000-8000-000000000002.webp',
      );

      await uploadProjectImage(fake.client, {
        folderId: '///',
        file: makeFile('screen.jpg', 'image/jpeg', 1000),
        kind: 'cover',
      });
    } finally {
      uuidSpy.mockRestore();
    }

    expect(fake.from).toHaveBeenCalledWith('project-images');
    expect(fake.upload).toHaveBeenNthCalledWith(
      1,
      'projects/projectweirdid/cover-00000000-0000-4000-8000-000000000001.png',
      expect.any(File),
      { contentType: 'image/png', upsert: false },
    );
    expect(fake.upload.mock.calls[1]?.[0]).not.toContain('screen.webp');
    expect(fake.upload.mock.calls[1]?.[0]).toContain('screenshots/');
    expect(fake.upload.mock.calls[2]?.[0]).toBe(
      'projects/00000000-0000-4000-8000-000000000003/cover-00000000-0000-4000-8000-000000000004.jpg',
    );
  });

  it('rejects invalid files before calling storage and maps upload failures', async () => {
    const fake = makeStorageClient({ uploadError: { message: 'payload too large' } });

    await expect(
      uploadProjectImage(fake.client, {
        folderId: 'project-1',
        file: makeFile('notes.txt', 'text/plain', 100),
        kind: 'cover',
      }),
    ).rejects.toMatchObject({
      code: 'upload-failed',
      message: 'Choose a JPEG, PNG, WebP, or AVIF image.',
    });
    expect(fake.upload).not.toHaveBeenCalled();

    await expect(
      uploadProjectImage(fake.client, {
        folderId: 'project-1',
        file: makeFile('cover.png', 'image/png', 100),
        kind: 'cover',
      }),
    ).rejects.toMatchObject({
      code: 'upload-failed',
      message: 'We couldn’t upload that image. Check the file type and size, then try again.',
    });
  });

  it('reports a missing public URL after upload', async () => {
    const fake = makeStorageClient({ publicUrl: '' });

    await expect(
      uploadProjectImage(fake.client, {
        folderId: 'project-1',
        file: makeFile('cover.png', 'image/png', 100),
        kind: 'cover',
      }),
    ).rejects.toMatchObject({
      code: 'upload-failed',
      message: 'The image uploaded, but its public URL could not be created.',
    });
  });

  it('deduplicates storage cleanup paths and reports failures', async () => {
    const fake = makeStorageClient({});
    await expect(
      deleteProjectImageObjects(fake.client, [
        'projects/a/cover.webp',
        ' ',
        'projects/a/cover.webp',
        'projects/a/1.webp',
      ]),
    ).resolves.toBe(true);
    expect(fake.remove).toHaveBeenCalledWith(['projects/a/cover.webp', 'projects/a/1.webp']);

    await expect(deleteProjectImageObjects(fake.client, ['  ', ''])).resolves.toBe(true);
    expect(fake.remove).toHaveBeenCalledTimes(1);

    const failing = makeStorageClient({ removeError: { message: 'offline' } });
    await expect(deleteProjectImageObjects(failing.client, ['a.webp'])).resolves.toBe(false);

    const throwing = {
      storage: {
        from: vi.fn(() => ({
          remove: vi.fn().mockRejectedValue(new Error('network down')),
        })),
      },
    } as unknown as SupabaseClient<Database>;
    await expect(deleteProjectImageObjects(throwing, ['a.webp'])).resolves.toBe(false);
  });
});
