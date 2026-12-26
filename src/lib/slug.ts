import type { Provider } from './types';

export function slugify(title: string) {
  return title.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'judul';
}

// Format: `${provider}-${slugify(title)}~${encodeURIComponent(id)}`
// '~' separator survives Next.js param decoding (which turns %2D back into '-').
export function mediaSlug(provider: Provider, title: string, id: string) {
  return `${provider}-${slugify(title)}~${encodeURIComponent(id)}`;
}

export function mediaId(slug: string) {
  const sep = slug.lastIndexOf('~');
  if (sep >= 0) return decodeURIComponent(slug.slice(sep + 1));
  // legacy format fallback
  return decodeURIComponent(slug.slice(slug.lastIndexOf('-') + 1));
}
