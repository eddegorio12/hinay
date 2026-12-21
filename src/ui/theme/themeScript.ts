/**
 * Content Security Policy hash of the pre-paint theme script in index.html.
 *
 * The CSP meta tag (task 7.5) must list this value in script-src. It is the
 * base64 SHA-256 of the exact text between <script> and </script>, so any edit
 * to that script, including whitespace, changes it. themeScript.test.ts recomputes
 * it from index.html and fails if this constant is stale. To recompute by hand, see
 * docs/design-system.md ("CSP hash of the theme script").
 *
 * This file must stay free of browser APIs: Node-side tests import it.
 */
export const THEME_SCRIPT_CSP_HASH = 'sha256-9or5aDLD2MRcygppWFdBxueorGSM+bNReUBEfofcLSs=';

/** Contents of every inline (no src attribute) <script> element in an HTML document. */
export function inlineScripts(html: string): string[] {
  return [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1] ?? '');
}
