/**
 * Escapes RegExp metacharacters so user-supplied search strings are matched literally.
 */
export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
