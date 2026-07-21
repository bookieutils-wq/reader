/** Prefix a public asset path with Vite's configured deployment base. */
export function withBasePath(
  assetPath: string,
  basePath: string = import.meta.env.BASE_URL,
): string {
  const cleanPath = assetPath.replace(/^\/+/, '');
  const normalizedBase = basePath.endsWith('/') ? basePath : `${basePath}/`;
  return `${normalizedBase}${cleanPath}`;
}
