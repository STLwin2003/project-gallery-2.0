import { clsx, type ClassValue } from 'clsx';

/** Joins conditional class names without trying to merge conflicting utilities. */
export function cn(...inputs: ClassValue[]): string {
  return clsx(inputs);
}
