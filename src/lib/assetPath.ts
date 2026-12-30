const RAW_BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export const BASE_PATH = RAW_BASE_PATH.replace(/\/+$/, "");

/**
 * Prefixes root-relative `public/` asset paths with `NEXT_PUBLIC_BASE_PATH`
 * (e.g. `/BlueLock_project_playarena`) so images resolve on GitHub Pages
 * project sites while staying root-relative in local development.
 */
export function withBasePath(path: string, basePath: string = BASE_PATH): string {
  if (!path) return path;
  if (/^(?:https?:|data:|blob:)/i.test(path)) return path;
  const normalizedBase = basePath.replace(/\/+$/, "");
  if (!normalizedBase) return path;
  if (path === normalizedBase || path.startsWith(`${normalizedBase}/`)) return path;
  return `${normalizedBase}${path.startsWith("/") ? path : `/${path}`}`;
}
