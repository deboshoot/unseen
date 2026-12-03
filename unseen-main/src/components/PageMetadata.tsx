import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useI18n } from '@/i18n/I18nProvider';
import { getPageMetadata } from '@/lib/page-metadata';

function setHeadTag(tag: 'meta' | 'link', key: string, name: string, attribute: 'content' | 'href', value?: string) {
  const existing = document.head.querySelector(`${tag}[${key}="${name}"]`);
  if (value === undefined) {
    existing?.remove();
    return;
  }
  const element = existing ?? document.createElement(tag);
  element.setAttribute(key, name);
  element.setAttribute(attribute, value);
  if (!existing) document.head.append(element);
}

export default function PageMetadata() {
  const { pathname } = useLocation();
  const { locale } = useI18n();

  useEffect(() => {
    const page = getPageMetadata(pathname, locale);
    document.title = page?.title ?? 'UNSEEN';
    setHeadTag('link', 'rel', 'canonical', 'href', page?.canonical);
    setHeadTag('meta', 'name', 'robots', 'content', page ? undefined : 'noindex');
    setHeadTag('meta', 'name', 'description', 'content', page?.description);
    setHeadTag('meta', 'property', 'og:title', 'content', page?.title);
    setHeadTag('meta', 'property', 'og:description', 'content', page?.description);
    setHeadTag('meta', 'property', 'og:url', 'content', page?.canonical);
    setHeadTag('meta', 'name', 'twitter:title', 'content', page?.title);
    setHeadTag('meta', 'name', 'twitter:description', 'content', page?.description);
  }, [pathname, locale]);

  return null;
}
