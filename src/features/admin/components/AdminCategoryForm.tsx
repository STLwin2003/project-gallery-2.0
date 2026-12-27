import { PencilLine, Plus, RefreshCw, Save, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';

import { buttonStyles } from '@/components/common/buttonStyles';
import { Field } from '@/components/common/Field';
import { FormAlert } from '@/components/common/FormAlert';
import { fieldDescriptionId, inputStyles, textareaStyles } from '@/components/common/formStyles';
import { useCreateAdminCategory, useUpdateAdminCategory } from '@/features/admin/hooks';
import {
  hasValidationErrors,
  normalizeCategoryInput,
  slugifyTitle,
  validateCategoryInput,
  type CategoryField,
  type CategoryValidationErrors,
} from '@/features/admin/validation';
import { isAdminDataError } from '@/services/admin-error';
import type { AdminCategory, AdminCategoryInput } from '@/types/admin';
import { cn } from '@/utils/cn';

interface CategoryFormProps {
  category?: AdminCategory;
  onSaved: (message: string) => void;
  onCancel: () => void;
}

interface CategoryFormState {
  name: string;
  slug: string;
  description: string;
}

function errorMessage(error: unknown): string {
  return isAdminDataError(error)
    ? error.message
    : 'We couldn’t save this category. Please try again.';
}

/** Inline create/edit form for an administrator category. */
export function AdminCategoryForm({ category, onSaved, onCancel }: CategoryFormProps) {
  const isEdit = category !== undefined;
  const [state, setState] = useState<CategoryFormState>({
    name: category?.name ?? '',
    slug: category?.slug ?? '',
    description: category?.description ?? '',
  });
  const [slugTouched, setSlugTouched] = useState(isEdit);
  const [errors, setErrors] = useState<CategoryValidationErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const createMutation = useCreateAdminCategory();
  const updateMutation = useUpdateAdminCategory();
  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  const updateField = (field: CategoryField, value: string) => {
    setState((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const input: AdminCategoryInput = {
      name: state.name,
      slug: state.slug,
      description: state.description || null,
    };
    const validation = validateCategoryInput(input);
    if (hasValidationErrors(validation)) {
      setErrors(validation);
      setFormError('Check the highlighted fields and try again.');
      return;
    }

    const normalized = normalizeCategoryInput(input);
    setErrors({});
    setFormError(null);

    if (category) {
      updateMutation.mutate(
        { categoryId: category.id, input: normalized },
        {
          onSuccess: (saved) => onSaved(`“${saved.name}” was updated.`),
          onError: (caught) => setFormError(errorMessage(caught)),
        },
      );
    } else {
      createMutation.mutate(normalized, {
        onSuccess: (saved) => onSaved(`“${saved.name}” was created.`),
        onError: (caught) => setFormError(errorMessage(caught)),
      });
    }
  };

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      aria-label={isEdit ? `Edit ${category.name}` : 'Create category'}
      className="rounded-2xl border border-ink/10 bg-canvas/45 p-4 sm:p-5"
    >
      {formError && (
        <FormAlert tone="error" className="mb-4">
          {formError}
        </FormAlert>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          id={isEdit ? `category-name-${category.id}` : 'category-name-new'}
          label="Name"
          error={errors.name}
        >
          <input
            id={isEdit ? `category-name-${category.id}` : 'category-name-new'}
            value={state.name}
            maxLength={50}
            required
            autoComplete="off"
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={fieldDescriptionId(
              isEdit ? `category-name-${category.id}` : 'category-name-new',
              errors.name,
            )}
            onChange={(event) => {
              const value = event.target.value;
              setState((current) => ({
                ...current,
                name: value,
                slug: slugTouched ? current.slug : slugifyTitle(value),
              }));
              setErrors((current) => ({ ...current, name: undefined, slug: undefined }));
            }}
            className={inputStyles}
            placeholder="Web Apps"
          />
        </Field>

        <Field
          id={isEdit ? `category-slug-${category.id}` : 'category-slug-new'}
          label="Slug"
          error={errors.slug}
          hint="Lowercase letters, numbers, and hyphens; must be unique."
        >
          <input
            id={isEdit ? `category-slug-${category.id}` : 'category-slug-new'}
            value={state.slug}
            maxLength={60}
            required
            autoComplete="off"
            spellCheck={false}
            aria-invalid={errors.slug ? true : undefined}
            aria-describedby={fieldDescriptionId(
              isEdit ? `category-slug-${category.id}` : 'category-slug-new',
              errors.slug,
              true,
            )}
            onChange={(event) => {
              setSlugTouched(true);
              updateField('slug', event.target.value.toLowerCase());
            }}
            className={cn(inputStyles, 'font-mono text-[0.82rem]')}
            placeholder="web-apps"
          />
        </Field>
      </div>

      <Field
        id={isEdit ? `category-description-${category.id}` : 'category-description-new'}
        label="Description"
        optional
        error={errors.description}
        className="mt-4"
        hint={`${state.description.trim().length}/240 characters.`}
      >
        <textarea
          id={isEdit ? `category-description-${category.id}` : 'category-description-new'}
          value={state.description}
          maxLength={240}
          rows={2}
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={fieldDescriptionId(
            isEdit ? `category-description-${category.id}` : 'category-description-new',
            errors.description,
            true,
          )}
          onChange={(event) => updateField('description', event.target.value)}
          className={cn(textareaStyles, 'min-h-20')}
          placeholder="What kinds of projects belong in this category?"
        />
      </Field>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="submit" disabled={isSubmitting} className={buttonStyles({ size: 'sm' })}>
          {isSubmitting ? (
            <RefreshCw className="size-3.5 animate-spin" aria-hidden="true" />
          ) : isEdit ? (
            <Save className="size-3.5" aria-hidden="true" />
          ) : (
            <Plus className="size-3.5" aria-hidden="true" />
          )}
          {isSubmitting ? 'Saving…' : isEdit ? 'Save category' : 'Create category'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className={buttonStyles({ variant: 'ghost', size: 'sm' })}
        >
          <X className="size-3.5" aria-hidden="true" />
          Cancel
        </button>
        {isEdit && (
          <span className="ml-auto inline-flex items-center gap-1.5 self-center text-xs font-medium text-ink-muted">
            <PencilLine className="size-3.5" aria-hidden="true" />
            Editing “{category.name}”
          </span>
        )}
      </div>
    </form>
  );
}
