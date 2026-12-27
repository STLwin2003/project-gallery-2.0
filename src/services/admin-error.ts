export type AdminDataErrorCode =
  | 'not-configured'
  | 'load-failed'
  | 'save-failed'
  | 'delete-failed'
  | 'duplicate'
  | 'not-found'
  | 'category-in-use'
  | 'invalid-input'
  | 'upload-failed'
  | 'action-failed';

/** User-safe error surfaced by administrator data access. */
export class AdminDataError extends Error {
  readonly code: AdminDataErrorCode;

  constructor(code: AdminDataErrorCode, message: string) {
    super(message);
    this.name = 'AdminDataError';
    this.code = code;
  }
}

export function isAdminDataError(error: unknown): error is AdminDataError {
  return error instanceof AdminDataError;
}
