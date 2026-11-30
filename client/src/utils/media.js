// ========================================================================
// Media URL Resolution & Fallback Utilities
// Resolves local /uploads/ URLs to active backend origin, handles fallbacks
// ========================================================================

import MarkdownIt from 'markdown-it';
import DOMPurify from 'dompurify';

export const DEFAULT_NEWS_IMAGE = 'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?auto=format&fit=crop&w=1200&q=80';
export const DEFAULT_AVATAR_IMAGE = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80';

/**
 * Returns the base URL of the backend API server (without /api or /v1)
 */
export const getBackendBaseUrl = () => {
  if (import.meta.env.VITE_BACKEND_URL) {
    return import.meta.env.VITE_BACKEND_URL.replace(/\/+$/, '');
  }
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL.replace(/\/api(\/v1)?\/?$/, '').replace(/\/+$/, '');
  }
  return 'https://api.jantajournal.in';
};

/**
 * Resolves any image URL to a full, loadable URL.
 * Handles full external URLs, data URLs, blobs, and relative /uploads/... paths.
 */
export const getMediaUrl = (url, fallback = '') => {
  if (!url || typeof url !== 'string') return fallback;
  const trimmed = url.trim();
  if (!trimmed) return fallback;

  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed;
  }

  const backendBase = getBackendBaseUrl();
  const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;

  if (!backendBase) {
    return cleanPath;
  }

  return `${backendBase}${cleanPath}`;
};

/**
 * Image onError handler to cleanly replace broken images with a fallback
 */
export const handleImageError = (e, fallback = DEFAULT_NEWS_IMAGE) => {
  if (e?.currentTarget && e.currentTarget.src !== fallback) {
    e.currentTarget.onerror = null; // Prevent infinite error loops
    e.currentTarget.src = fallback;
  }
};

// Imported articles use HTML, while the CMS toolbar inserts Markdown.
const markdown = new MarkdownIt({ html: true, breaks: true });
const renderImage = markdown.renderer.rules.image;
markdown.renderer.rules.image = (tokens, index, options, env, renderer) => {
  const image = renderImage(tokens, index, options, env, renderer);
  const alt = tokens[index].attrGet('alt');
  const caption = alt ? `<span class="article-photo-caption">${markdown.utils.escapeHtml(alt)}</span>` : '';
  return `<span class="article-photo">${image}${caption}</span>`;
};

export const formatArticleContent = (content) => {
  if (!content || typeof content !== 'string') return '';

  const body = DOMPurify.sanitize(markdown.render(content), {
    USE_PROFILES: { html: true },
    RETURN_DOM: true
  });
  for (const image of body.querySelectorAll('img[src]')) {
    const src = image.getAttribute('src');
    if (/^\/?uploads\//i.test(src)) image.setAttribute('src', getMediaUrl(src));
    image.loading = 'lazy';
  }
  return body.innerHTML;
};
