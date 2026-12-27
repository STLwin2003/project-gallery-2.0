import { ImagePlus, RefreshCw, Save, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';

import { buttonStyles } from '@/components/common/buttonStyles';
import { Field } from '@/components/common/Field';
import { FormAlert } from '@/components/common/FormAlert';
import { inputStyles } from '@/components/common/formStyles';
import { ConfirmDialog } from '@/features/admin/components/AdminStates';
import {
  useCreateAdminProjectImage,
  useDeleteAdminProjectImage,
  useRemoveProjectImageObjects,
  useUpdateAdminProjectImage,
  useUploadProjectImage,
} from '@/features/admin/hooks';
import { ProjectCover } from '@/features/projects/components/ProjectCover';
import { isAdminDataError } from '@/services/admin-error';
import { validateProjectImageFile, type UploadedProjectImage } from '@/services/storage.service';
import type { AdminProject } from '@/types/admin';
import type { ProjectImage } from '@/types/project';

function errorMessage(error: unknown, fallback: string): string {
  return isAdminDataError(error) ? error.message : fallback;
}

function ExistingImageRow({
  image,
  onNotice,
}: {
  image: ProjectImage;
  onNotice: (message: string) => void;
}) {
  const [altText, setAltText] = useState(image.altText ?? '');
  const [displayOrder, setDisplayOrder] = useState(String(image.displayOrder));
  const [rowError, setRowError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const updateMutation = useUpdateAdminProjectImage();
  const deleteMutation = useDeleteAdminProjectImage();
  const altId = `screenshot-alt-${image.id}`;
  const orderId = `screenshot-order-${image.id}`;

  const parsedOrder = Number(displayOrder);
  const orderValid = Number.isInteger(parsedOrder) && parsedOrder >= 0;
  const orderError = orderValid ? null : 'Use a whole number of 0 or more.';

  const save = () => {
    if (!orderValid) return;
    setRowError(null);
    updateMutation.mutate(
      { imageId: image.id, altText: altText.trim() || null, displayOrder: parsedOrder },
      {
        onSuccess: () => onNotice('Screenshot details saved.'),
        onError: (error) =>
          setRowError(errorMessage(error, 'We couldn’t update that screenshot. Please try again.')),
      },
    );
  };

  const remove = () => {
    setRowError(null);
    deleteMutation.mutate(image.id, {
      onSuccess: (result) => {
        setConfirmOpen(false);
        onNotice(
          result.storageCleanupFailed
            ? 'Screenshot removed from the project, but its storage file could not be deleted.'
            : 'Screenshot removed.',
        );
      },
      onError: (error) =>
        setRowError(errorMessage(error, 'We couldn’t remove that screenshot. Please try again.')),
    });
  };

  return (
    <li className="rounded-2xl border border-ink/10 bg-canvas/45 p-4">
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="aspect-[16/10] w-full shrink-0 overflow-hidden rounded-xl border border-ink/10 bg-canvas sm:w-44">
          <ProjectCover
            src={image.imageUrl}
            alt={image.altText ?? 'Project screenshot'}
            fallbackLabel="Screenshot placeholder"
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium text-ink-muted">{image.storagePath}</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_8rem]">
            <Field id={altId} label="Alt text" optional>
              <input
                id={altId}
                value={altText}
                maxLength={160}
                onChange={(event) => setAltText(event.target.value)}
                className={inputStyles}
                placeholder="Describe what the screenshot shows"
              />
            </Field>
            <Field id={orderId} label="Order" error={orderError}>
              <input
                id={orderId}
                type="number"
                min={0}
                step={1}
                value={displayOrder}
                aria-invalid={orderError ? true : undefined}
                onChange={(event) => setDisplayOrder(event.target.value)}
                className={inputStyles}
              />
            </Field>
          </div>
          {rowError && (
            <p role="alert" className="mt-2 text-xs font-semibold text-red-700">
              {rowError}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={save}
              disabled={updateMutation.isPending || deleteMutation.isPending || !orderValid}
              className={buttonStyles({ variant: 'secondary', size: 'sm' })}
            >
              {updateMutation.isPending ? (
                <RefreshCw className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="size-3.5" aria-hidden="true" />
              )}
              {updateMutation.isPending ? 'Saving…' : 'Save details'}
            </button>
            <button
              type="button"
              onClick={() => {
                setRowError(null);
                setConfirmOpen(true);
              }}
              disabled={updateMutation.isPending || deleteMutation.isPending}
              className={buttonStyles({
                variant: 'ghost',
                size: 'sm',
                className: 'text-red-700 hover:bg-red-50',
              })}
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              Remove
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Remove this screenshot?"
        description="The project keeps its other media. The screenshot row is deleted first, then its storage file is removed on a best-effort basis."
        confirmLabel="Remove screenshot"
        isPending={deleteMutation.isPending}
        error={confirmOpen ? rowError : null}
        onConfirm={remove}
        onCancel={() => {
          if (!deleteMutation.isPending) setConfirmOpen(false);
        }}
      />
    </li>
  );
}

/** Upload, edit metadata, reorder, and remove screenshots for a saved project. */
export function ProjectImagesEditor({ project }: { project: AdminProject }) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [altText, setAltText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const uploadMutation = useUploadProjectImage();
  const createMutation = useCreateAdminProjectImage();
  const cleanupMutation = useRemoveProjectImageObjects();

  const nextOrder =
    project.images.reduce((highest, image) => Math.max(highest, image.displayOrder), -1) + 1;

  const handleUpload = () => {
    const file = fileInputRef.current?.files?.[0];
    if (!file) {
      setError('Choose an image file first.');
      return;
    }
    const validation = validateProjectImageFile(file);
    if (validation) {
      setError(validation);
      return;
    }

    const attachUploadedImage = async (uploaded: UploadedProjectImage) => {
      try {
        await createMutation.mutateAsync({
          projectId: project.id,
          imageUrl: uploaded.publicUrl,
          storagePath: uploaded.storagePath,
          altText: altText.trim() || null,
          displayOrder: nextOrder,
        });
        setAltText('');
        if (fileInputRef.current) fileInputRef.current.value = '';
        setNotice('Screenshot added.');
      } catch (caught) {
        cleanupMutation.mutate([uploaded.storagePath]);
        setError(
          errorMessage(caught, 'The screenshot uploaded, but it could not be attached. Try again.'),
        );
      }
    };

    setError(null);
    setNotice(null);
    uploadMutation.mutate(
      { folderId: project.id, file, kind: 'screenshot' },
      {
        onSuccess: (uploaded) => {
          void attachUploadedImage(uploaded);
        },
        onError: (caught) =>
          setError(errorMessage(caught, 'We couldn’t upload that screenshot. Please try again.')),
      },
    );
  };

  const isBusy = uploadMutation.isPending || createMutation.isPending;

  return (
    <section
      aria-labelledby="project-screenshots-editor-heading"
      className="shadow-card rounded-[1.75rem] border border-ink/10 bg-surface p-6 sm:p-8"
    >
      <div>
        <h2
          id="project-screenshots-editor-heading"
          className="text-xl font-bold tracking-[-0.03em] text-ink"
        >
          Screenshots
        </h2>
        <p className="mt-1.5 text-sm leading-6 text-ink-soft">
          Upload JPEG, PNG, WebP, or AVIF images up to 5 MB. Lower order numbers appear first.
        </p>
      </div>

      {notice && (
        <FormAlert tone="success" className="mt-4">
          {notice}
        </FormAlert>
      )}
      {error && (
        <FormAlert tone="error" className="mt-4">
          {error}
        </FormAlert>
      )}

      {project.images.length === 0 ? (
        <p className="mt-5 rounded-2xl border border-dashed border-ink/15 p-5 text-sm text-ink-soft">
          No screenshots yet. Add one below to showcase the project.
        </p>
      ) : (
        <ul className="mt-5 space-y-3">
          {project.images.map((image) => (
            <ExistingImageRow
              key={`${image.id}:${image.altText ?? ''}:${image.displayOrder}`}
              image={image}
              onNotice={(message) => {
                setError(null);
                setNotice(message);
              }}
            />
          ))}
        </ul>
      )}

      <div className="mt-5 rounded-2xl border border-ink/10 bg-canvas/45 p-4">
        <h3 className="text-sm font-bold text-ink">Add a screenshot</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr]">
          <Field id="new-screenshot-file" label="Image file">
            <input
              ref={fileInputRef}
              id="new-screenshot-file"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="block w-full text-sm text-ink-soft file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-ink file:px-4 file:py-2 file:text-xs file:font-semibold file:text-white"
            />
          </Field>
          <Field id="new-screenshot-alt" label="Alt text" optional>
            <input
              id="new-screenshot-alt"
              value={altText}
              maxLength={160}
              onChange={(event) => setAltText(event.target.value)}
              className={inputStyles}
              placeholder="Describe the screenshot"
            />
          </Field>
        </div>
        <button
          type="button"
          onClick={handleUpload}
          disabled={isBusy}
          className={buttonStyles({ variant: 'secondary', size: 'sm', className: 'mt-3' })}
        >
          <ImagePlus className="size-3.5" aria-hidden="true" />
          {isBusy ? 'Uploading…' : 'Add screenshot'}
        </button>
      </div>
    </section>
  );
}
