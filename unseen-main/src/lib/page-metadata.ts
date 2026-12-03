import pages from '../content/page-metadata.json';

export const siteOrigin = 'https://unseenfoundation.app';
export const publicPagePaths = Object.keys(pages);

type MetadataLocale = keyof (typeof pages)['/'];
const catalog: Record<string, Partial<Record<MetadataLocale, string[]>> & { it: string[] }> = pages;

export function getPageMetadata(pathname: string, locale: MetadataLocale = 'it') {
  const path = pathname.replace(/\/+$/, '').toLowerCase() || '/';
  if (!Object.prototype.hasOwnProperty.call(catalog, path)) return null;
  const page = catalog[path];
  const [title, description] = page[locale] ?? page.it;
  return { title, description, canonical: `${siteOrigin}${path}` };
}
