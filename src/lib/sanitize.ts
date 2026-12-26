import { decode } from 'he';

// Return plain text for React text nodes, never HTML markup for injection.
export function stripHtml(input: unknown): string {
  if (typeof input !== 'string') return '';
  return decode(input).replace(/<[^<>]+>/g, ' ').replace(/\s+/gu, ' ').trim();
}
