import { ImagePlus, RefreshCw, Save, Trash2, Upload } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';

import { buttonStyles } from '@/components/common/buttonStyles';
import { Field } from '@/components/common/Field';
import { FormAlert } from '@/components/common/FormAlert';
import { fieldDescriptionId, inputStyles, textareaStyles } from '@/components/common/formStyles';
import { ProjectImagesEditor } from '@/features/admin/components/ProjectImagesEditor';
import {
  useCreateAdminProject,
  useRemoveProjectImageObjects,
  useUpdateAdminProject,
  useUploadProjectImage,
} from '@/features/admin/hooks';
import {
  hasValidationErrors,
  normalizeProjectInput,
  parseTechnologies,
  slugifyTitle,
  validateProjectInput,
  type ProjectField,
  type ProjectValidationErrors,
} from '@/features/admin/validation';
import { ProjectCover } from '@/features/projects/components/ProjectCover';
import { isAdminDataError } from '@/services/admin-error';
import { validateProjectImageFile } from '@/services/storage.service';
import type { AdminCategory, AdminProject, AdminProjectInput } from '@/types/admin';
import type { ProjectStatus } from '@/types/project';
import { cn } from '@/utils/cn';

interface ProjectFormState {
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  objectives: string;
  categoryId: string;
  coverImage: string;
  coverStoragePath: string;
  technologies: string;
  githubUrl: string;
  demoUrl: string;
  status: ProjectStatus;
  isFeatured: boolean;
}

const emptyFormState: ProjectFormState = {
  title: '',
  slug: '',
  shortDescription: '',
  description: '',
  objectives: '',
  categoryId: '',
  coverImage: '',
  coverStoragePath: '',
  technologies: '',
  githubUrl: '',
  demoUrl: '',
  status: 'draft',
  isFeatured: false,
};

function toFormState(project: AdminProject): ProjectFormState {
  return {
    title: project.title,
    slug: project.slug,
    shortDescription: project.shortDescription,
    description: project.description,
    objectives: project.objectives ?? '',
    categoryId: project.categoryId ?? '',
    coverImage: project.coverImage ?? '',
    coverStoragePath: project.coverStoragePath ?? '',
    technologies: project.technologies.join(', '),
    githubUrl: project.githubUrl ?? '',
    demoUrl: project.demoUrl ?? '',
    status: project.status,
    isFeatured: project.isFeatured,
  };
}

function buildInput(state: ProjectFormState): AdminProjectInput {
  return {
    title: state.title,
    slug: state.slug,
    shortDescription: state.shortDescription,
    description: state.description,
    objectives: state.objectives || null,
    categoryId: state.categoryId || null,
    coverImage: state.coverImage || null,
    coverStoragePath: state.coverStoragePath || null,
    technologies: parseTechnologies(state.technologies),
    githubUrl: state.githubUrl || null,
    demoUrl: state.demoUrl || null,
    status: state.status,
    isFeatured: state.isFeatured,
  };
}

function errorMessage(error: unknown, fallback: string): string {
  return isAdminDataError(error) ? error.message : fallback;
}

interface AdminProjectFormProps {
  project?: AdminProject;
  categories: AdminCategory[];
  initialNotice?: string | null;
}

function ProjectFormFields({
  categories,
  state,
  errors,
  onChange,
  onTitleChange,
  onSlugChange,
}: {
  categories: AdminCategory[];
  state: ProjectFormState;
  errors: ProjectValidationErrors;
  onChange: <Key extends keyof ProjectFormState>(key: Key, value: ProjectFormState[Key]) => void;
  onTitleChange: (value: string) => void;
  onSlugChange: (value: string) => void;
}) {
  const descriptionId = (field: ProjectField, id: string, hint = false) =>
    fieldDescriptionId(id, errors[field], hint);

  return (
    <>
      <section
        aria-labelledby="project-basics-heading"
        className="shadow-card rounded-[1.75rem] border border-ink/10 bg-surface p-6 sm:p-8"
      >
        <div>
          <h2 id="project-basics-heading" className="text-xl font-bold tracking-[-0.03em] text-ink">
            Basics
          </h2>
          <p className="mt-1.5 text-sm leading-6 text-ink-soft">
            The title, slug, and summaries shown on project cards and detail pages.
          </p>
        </div>

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <Field id="project-title" label="Title" error={errors.title}>
            <input
              id="project-title"
              value={state.title}
              maxLength={120}
              required
              autoComplete="off"
              aria-invalid={errors.title ? true : undefined}
              aria-describedby={descriptionId('title', 'project-title')}
              onChange={(event) => onTitleChange(event.target.value)}
              className={inputStyles}
              placeholder="Atlas Notes"
            />
          </Field>
          <Field
            id="project-slug"
            label="Slug"
            error={errors.slug}
            hint="Used in /projects/your-slug. Lowercase letters, numbers, and hyphens."
          >
            <input
              id="project-slug"
              value={state.slug}
              maxLength={80}
              required
              autoComplete="off"
              spellCheck={false}
              aria-invalid={errors.slug ? true : undefined}
              aria-describedby={descriptionId('slug', 'project-slug', true)}
              onChange={(event) => onSlugChange(event.target.value)}
              className={cn(inputStyles, 'font-mono text-[0.82rem]')}
              placeholder="atlas-notes"
            />
          </Field>
        </div>

        <div className="mt-5 space-y-5">
          <Field
            id="project-short-description"
            label="Short description"
            error={errors.shortDescription}
            hint={`${state.shortDescription.trim().length}/200 characters. Appears on cards and previews.`}
          >
            <textarea
              id="project-short-description"
              value={state.shortDescription}
              maxLength={200}
              rows={2}
              required
              aria-invalid={errors.shortDescription ? true : undefined}
              aria-describedby={descriptionId(
                'shortDescription',
                'project-short-description',
                true,
              )}
              onChange={(event) => onChange('shortDescription', event.target.value)}
              className={cn(textareaStyles, 'min-h-20')}
              placeholder="A one- or two-sentence summary of what the project does."
            />
          </Field>

          <Field
            id="project-description"
            label="Full description"
            error={errors.description}
            hint="Plain text with line breaks. Shown in the project write-up."
          >
            <textarea
              id="project-description"
              value={state.description}
              rows={7}
              required
              aria-invalid={errors.description ? true : undefined}
              aria-describedby={descriptionId('description', 'project-description', true)}
              onChange={(event) => onChange('description', event.target.value)}
              className={textareaStyles}
              placeholder="Explain the problem, the approach, and what makes the project useful."
            />
          </Field>

          <Field
            id="project-objectives"
            label="Objectives"
            optional
            error={errors.objectives}
            hint="Optional goals or outcomes, one per line."
          >
            <textarea
              id="project-objectives"
              value={state.objectives}
              rows={4}
              aria-invalid={errors.objectives ? true : undefined}
              aria-describedby={descriptionId('objectives', 'project-objectives', true)}
              onChange={(event) => onChange('objectives', event.target.value)}
              className={textareaStyles}
              placeholder={
                'Make research notes pleasant to revisit.\nKeep every note easy to find.'
              }
            />
          </Field>
        </div>
      </section>

      <section
        aria-labelledby="project-details-heading"
        className="shadow-card rounded-[1.75rem] border border-ink/10 bg-surface p-6 sm:p-8"
      >
        <div>
          <h2
            id="project-details-heading"
            className="text-xl font-bold tracking-[-0.03em] text-ink"
          >
            Classification and links
          </h2>
          <p className="mt-1.5 text-sm leading-6 text-ink-soft">
            Help visitors filter the gallery and find the source or live demo.
          </p>
        </div>

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <Field id="project-category" label="Category">
            <select
              id="project-category"
              value={state.categoryId}
              onChange={(event) => onChange('categoryId', event.target.value)}
              className={inputStyles}
            >
              <option value="">Uncategorized</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </Field>

          <Field
            id="project-technologies"
            label="Technologies"
            error={errors.technologies}
            hint="Comma-separated tags, up to 20 (for example React, TypeScript, Supabase)."
          >
            <input
              id="project-technologies"
              value={state.technologies}
              autoComplete="off"
              aria-invalid={errors.technologies ? true : undefined}
              aria-describedby={descriptionId('technologies', 'project-technologies', true)}
              onChange={(event) => onChange('technologies', event.target.value)}
              className={inputStyles}
              placeholder="React, TypeScript, Supabase"
            />
          </Field>

          <Field id="project-github" label="GitHub URL" optional error={errors.githubUrl}>
            <input
              id="project-github"
              type="url"
              inputMode="url"
              value={state.githubUrl}
              autoComplete="off"
              aria-invalid={errors.githubUrl ? true : undefined}
              aria-describedby={descriptionId('githubUrl', 'project-github')}
              onChange={(event) => onChange('githubUrl', event.target.value)}
              className={inputStyles}
              placeholder="https://github.com/you/project"
            />
          </Field>

          <Field id="project-demo" label="Live demo URL" optional error={errors.demoUrl}>
            <input
              id="project-demo"
              type="url"
              inputMode="url"
              value={state.demoUrl}
              autoComplete="off"
              aria-invalid={errors.demoUrl ? true : undefined}
              aria-describedby={descriptionId('demoUrl', 'project-demo')}
              onChange={(event) => onChange('demoUrl', event.target.value)}
              className={inputStyles}
              placeholder="https://project.example.com"
            />
          </Field>
        </div>
      </section>
    </>
  );
}

/** Create/edit form covering project fields, cover upload, publishing, and screenshots. */
export function AdminProjectForm({
  project,
  categories,
  initialNotice = null,
}: AdminProjectFormProps) {
  const navigate = useNavigate();
  const isEdit = project !== undefined;
  const draftFolderId = useRef<string>(crypto.randomUUID());
  const [state, setState] = useState<ProjectFormState>(() =>
    project ? toFormState(project) : emptyFormState,
  );
  const [slugTouched, setSlugTouched] = useState(isEdit);
  const [errors, setErrors] = useState<ProjectValidationErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(initialNotice);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverInputKey, setCoverInputKey] = useState(0);
  const [coverError, setCoverError] = useState<string | null>(null);

  const uploadMutation = useUploadProjectImage();
  const createMutation = useCreateAdminProject();
  const updateMutation = useUpdateAdminProject(project?.id ?? '');
  const cleanupMutation = useRemoveProjectImageObjects();

  const isSubmitting =
    uploadMutation.isPending ||
    createMutation.isPending ||
    updateMutation.isPending ||
    cleanupMutation.isPending;

  const updateField = <Key extends keyof ProjectFormState>(
    key: Key,
    value: ProjectFormState[Key],
  ) => {
    setState((current) => ({ ...current, [key]: value }));
    if (key in errors) {
      setErrors((current) => ({ ...current, [key]: undefined }));
    }
  };

  const handleTitleChange = (value: string) => {
    setState((current) => ({
      ...current,
      title: value,
      slug: slugTouched ? current.slug : slugifyTitle(value),
    }));
    setErrors((current) => ({ ...current, title: undefined, slug: undefined }));
  };

  const handleSlugChange = (value: string) => {
    setSlugTouched(true);
    updateField('slug', value.toLowerCase());
  };

  const handleCoverFileChange = (file: File | null) => {
    setCoverError(null);
    if (!file) {
      setCoverFile(null);
      return;
    }
    const validationMessage = validateProjectImageFile(file);
    if (validationMessage) {
      setCoverFile(null);
      setCoverInputKey((key) => key + 1);
      setCoverError(validationMessage);
      return;
    }
    setCoverFile(file);
  };

  const clearCover = () => {
    setCoverFile(null);
    setCoverInputKey((key) => key + 1);
    setCoverError(null);
    updateField('coverImage', '');
    updateField('coverStoragePath', '');
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const input = buildInput(state);
    const validationErrors = validateProjectInput(input);
    if (hasValidationErrors(validationErrors)) {
      setErrors(validationErrors);
      setFormError('Check the highlighted fields and try again.');
      setNotice(null);
      if (validationErrors.title) document.getElementById('project-title')?.focus();
      return;
    }

    setErrors({});
    setFormError(null);
    setNotice(null);

    let uploadedPath: string | null = null;
    try {
      let coverImage = input.coverImage;
      let coverStoragePath = input.coverStoragePath;

      if (coverFile) {
        const uploaded = await uploadMutation.mutateAsync({
          folderId: project?.id ?? draftFolderId.current,
          file: coverFile,
          kind: 'cover',
        });
        uploadedPath = uploaded.storagePath;
        coverImage = uploaded.publicUrl;
        coverStoragePath = uploaded.storagePath;
      }

      const payload = normalizeProjectInput({
        ...input,
        coverImage,
        coverStoragePath,
      });

      let saved: AdminProject;
      if (project) {
        saved = await updateMutation.mutateAsync(payload);
      } else {
        saved = await createMutation.mutateAsync(payload);
      }

      const previousCoverPath = project?.coverStoragePath ?? null;
      const staleCoverPaths =
        previousCoverPath && previousCoverPath !== saved.coverStoragePath
          ? [previousCoverPath]
          : [];
      let cleanupFailed = false;
      if (staleCoverPaths.length > 0) {
        try {
          cleanupFailed = !(await cleanupMutation.mutateAsync(staleCoverPaths));
        } catch {
          cleanupFailed = true;
        }
      }

      if (!project) {
        await navigate(`/admin/projects/${saved.id}/edit`, {
          replace: true,
          state: {
            notice: cleanupFailed
              ? `“${saved.title}” was created, but the previous cover file could not be removed from storage.`
              : `“${saved.title}” was created. Add screenshots below whenever you’re ready.`,
          },
        });
        return;
      }

      setCoverFile(null);
      setCoverInputKey((key) => key + 1);
      setState(toFormState(saved));
      setSlugTouched(true);
      setNotice(
        cleanupFailed
          ? `“${saved.title}” was saved, but the previous cover file could not be removed from storage. It is now a harmless orphan object.`
          : `“${saved.title}” was saved.`,
      );
    } catch (caught) {
      if (uploadedPath) {
        try {
          await cleanupMutation.mutateAsync([uploadedPath]);
        } catch {
          // Best-effort cleanup; the save error is the actionable message.
        }
      }
      setFormError(
        errorMessage(caught, 'We couldn’t save this project. Check your connection and try again.'),
      );
    }
  };

  return (
    <div className="space-y-6">
      {notice && (
        <FormAlert tone="success" className="max-w-3xl">
          {notice}
        </FormAlert>
      )}
      {formError && (
        <FormAlert tone="error" className="max-w-3xl">
          {formError}
        </FormAlert>
      )}

      <form noValidate onSubmit={(event) => void handleSubmit(event)} className="space-y-6">
        <ProjectFormFields
          categories={categories}
          state={state}
          errors={errors}
          onChange={updateField}
          onTitleChange={handleTitleChange}
          onSlugChange={handleSlugChange}
        />

        <section
          aria-labelledby="project-cover-heading"
          className="shadow-card rounded-[1.75rem] border border-ink/10 bg-surface p-6 sm:p-8"
        >
          <div>
            <h2
              id="project-cover-heading"
              className="text-xl font-bold tracking-[-0.03em] text-ink"
            >
              Cover image
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-ink-soft">
              JPEG, PNG, WebP, or AVIF up to 5 MB. Shown on cards and at the top of the project
              page. Without a cover, a styled fallback is used.
            </p>
          </div>

          {coverError && (
            <FormAlert tone="error" className="mt-4">
              {coverError}
            </FormAlert>
          )}

          <div className="mt-5 grid gap-5 md:grid-cols-[16rem_1fr]">
            <div className="aspect-[16/10] overflow-hidden rounded-2xl border border-ink/10 bg-canvas">
              <ProjectCover
                src={state.coverImage || null}
                alt={`${state.title.trim() || 'Project'} cover preview`}
                fallbackLabel="No cover image yet"
                fallbackTitle={state.title.trim() || 'New project'}
              />
            </div>

            <div className="min-w-0 space-y-4">
              <Field
                id="project-cover-upload"
                label={state.coverImage ? 'Replace cover with an upload' : 'Upload a cover image'}
                hint={
                  coverFile
                    ? `Selected: ${coverFile.name} (${Math.max(1, Math.round(coverFile.size / 1024))} KB). Uploaded when you save.`
                    : 'Choose a file here, or paste an https:// image URL below. A selected file takes precedence on save.'
                }
              >
                <input
                  key={coverInputKey}
                  id="project-cover-upload"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  onChange={(event) => handleCoverFileChange(event.target.files?.[0] ?? null)}
                  className="block w-full text-sm text-ink-soft file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-ink file:px-4 file:py-2 file:text-xs file:font-semibold file:text-white"
                />
              </Field>

              <Field
                id="project-cover-url"
                label="Or use an image URL"
                optional
                error={errors.coverImage}
              >
                <input
                  id="project-cover-url"
                  type="url"
                  inputMode="url"
                  value={state.coverImage}
                  autoComplete="off"
                  disabled={Boolean(coverFile)}
                  aria-invalid={errors.coverImage ? true : undefined}
                  aria-describedby={fieldDescriptionId('project-cover-url', errors.coverImage)}
                  onChange={(event) => {
                    setCoverFile(null);
                    setCoverInputKey((key) => key + 1);
                    updateField('coverImage', event.target.value);
                    updateField('coverStoragePath', '');
                  }}
                  className={inputStyles}
                  placeholder="https://images.example.com/cover.webp"
                />
              </Field>

              {state.coverImage && (
                <button
                  type="button"
                  onClick={clearCover}
                  disabled={isSubmitting}
                  className={buttonStyles({
                    variant: 'ghost',
                    size: 'sm',
                    className: 'text-red-700 hover:bg-red-50',
                  })}
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  Remove cover
                </button>
              )}
            </div>
          </div>
        </section>

        <section
          aria-labelledby="project-publish-heading"
          className="shadow-card rounded-[1.75rem] border border-ink/10 bg-surface p-6 sm:p-8"
        >
          <div>
            <h2
              id="project-publish-heading"
              className="text-xl font-bold tracking-[-0.03em] text-ink"
            >
              Publishing
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-ink-soft">
              Drafts and archived projects stay hidden from visitors. Publishing stamps the first
              publish date automatically.
            </p>
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-[1fr_1.4fr] sm:items-start">
            <Field id="project-status" label="Status" error={errors.status}>
              <select
                id="project-status"
                value={state.status}
                aria-invalid={errors.status ? true : undefined}
                aria-describedby={fieldDescriptionId('project-status', errors.status)}
                onChange={(event) => updateField('status', event.target.value as ProjectStatus)}
                className={inputStyles}
              >
                <option value="draft">Draft — hidden from visitors</option>
                <option value="published">Published — visible in the gallery</option>
                <option value="archived">Archived — hidden, kept for reference</option>
              </select>
            </Field>

            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-ink/10 bg-canvas/45 p-4">
              <input
                type="checkbox"
                checked={state.isFeatured}
                onChange={(event) => updateField('isFeatured', event.target.checked)}
                className="mt-0.5 size-4 accent-accent"
              />
              <span>
                <span className="block text-sm font-bold text-ink">Feature this project</span>
                <span className="mt-0.5 block text-xs leading-5 text-ink-muted">
                  Featured published projects can appear in the homepage showcase.
                </span>
              </span>
            </label>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-ink/10 pt-5">
            <button type="submit" disabled={isSubmitting} className={buttonStyles({ size: 'md' })}>
              {isSubmitting ? (
                <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
              ) : isEdit ? (
                <Save className="size-4" aria-hidden="true" />
              ) : (
                <Upload className="size-4" aria-hidden="true" />
              )}
              {isSubmitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create project'}
            </button>
            <Link
              to="/admin/projects"
              className={buttonStyles({ variant: 'secondary', size: 'md' })}
            >
              Back to projects
            </Link>
            {isEdit && project && (
              <Link
                to={`/projects/${project.slug}`}
                className={buttonStyles({ variant: 'ghost', size: 'md', className: 'ml-auto' })}
              >
                <ImagePlus className="size-4" aria-hidden="true" />
                Preview project
              </Link>
            )}
          </div>
        </section>
      </form>

      {isEdit && project && <ProjectImagesEditor project={project} />}
    </div>
  );
}
