import sanitizeHtml from 'sanitize-html';

/**
 * Whitelist for HTML produced by the admin's TipTap editor.
 * Content is written by trusted admins, but we still sanitize so a stolen
 * admin session can't inject scripts into public pages.
 */
const options = {
  allowedTags: [
    'p', 'h2', 'h3', 'h4', 'strong', 'b', 'em', 'i', 'u', 's', 'mark', 'a', 'br', 'hr',
    'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'span', 'div',
    'img', 'figure', 'figcaption', 'video', 'source', 'iframe',
    'table', 'thead', 'tbody', 'tr', 'th', 'td', 'colgroup', 'col', 'kbd', 'sub', 'sup',
  ],
  allowedAttributes: {
    a: ['href', 'target', 'rel'],
    img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
    video: ['src', 'controls', 'poster', 'width', 'height', 'preload', 'playsinline'],
    source: ['src', 'type'],
    iframe: ['src', 'width', 'height', 'allow', 'allowfullscreen', 'frameborder'],
    div: ['data-youtube-video', 'data-callout', 'class'],
    pre: ['class'],
    code: ['class'],
    span: ['class'],
    th: ['colspan', 'rowspan', 'colwidth'],
    td: ['colspan', 'rowspan', 'colwidth'],
    col: ['style'],
    p: ['style'],
    h2: ['style', 'id'],
    h3: ['style', 'id'],
    h4: ['style', 'id'],
  },
  allowedStyles: {
    '*': { 'text-align': [/^(left|right|center|justify)$/] },
    col: { 'min-width': [/^\d+px$/], width: [/^\d+px$/] },
  },
  allowedSchemes: ['https', 'http', 'mailto'],
  allowedSchemesByTag: { img: ['https', 'http'], video: ['https'], source: ['https'] },
  allowedIframeHostnames: ['www.youtube.com', 'www.youtube-nocookie.com', 'youtube.com', 'player.vimeo.com'],
  transformTags: {
    a: (tagName, attribs) => ({
      tagName,
      attribs: { ...attribs, rel: 'noopener noreferrer', ...(attribs.href?.startsWith('http') ? { target: '_blank' } : {}) },
    }),
    img: (tagName, attribs) => ({ tagName, attribs: { ...attribs, loading: 'lazy' } }),
  },
};

export const cleanHtml = (html) => sanitizeHtml(String(html || ''), options);
export const cleanText = (text) => sanitizeHtml(String(text || ''), { allowedTags: [], allowedAttributes: {} }).trim();
