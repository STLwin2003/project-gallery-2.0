import { useEffect } from 'react';

import { siteConfig } from '@/config/site';

const defaultTitle = `${siteConfig.name} — A home for the things I build`;

/** Keeps the document title in sync with the current public page. */
export function useDocumentTitle(title?: string | null) {
  useEffect(() => {
    document.title = title ? `${title} — ${siteConfig.name}` : defaultTitle;
  }, [title]);
}
