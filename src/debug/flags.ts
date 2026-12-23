/**
 * Debug tooling is compiled in only for `vite dev` and for the QA build (`npm run build:qa`, VITE_PBM_DEBUG=1).
 * In the production build both operands are replaced by constants, so every `if (DEBUG)` branch and the dynamic
 * import of the debug module are removed by the minifier — players never get window.__pbm or the debug panel.
 */
export const DEBUG: boolean = import.meta.env.DEV || import.meta.env.VITE_PBM_DEBUG === '1';
