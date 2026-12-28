import type { Metadata } from 'next';

import { shareImage } from './shareCards';

// Always use the public origin, including in preview builds. Preview pages
// are independently marked noindex by the root layout.
export const SITE_URL = 'https://16bitmahjong.co';

export const SITE_NAME = '16-Bit Mahjong';
export const REPO_URL = 'https://github.com/jelrod27/16bitmahjong';

/** Appended by Next via the root layout's title.template. */
export const TITLE_SUFFIX = ` — ${SITE_NAME}`;

/**
 * Build a page's metadata with a canonical URL.
 *
 * `path` is root-relative and becomes the canonical, which is the half that
 * actually resolves duplicate-content ambiguity; a unique title alone does not.
 */
export function pageMetadata({
  title,
  description,
  path,
  sharePath = path,
  noindex = false,
}: {
  title: string;
  description: string;
  /**
   * Root-relative canonical. Omit for dynamic routes that have no single
   * canonical instance — emitting a path with a literal `[param]` segment
   * would advertise a URL that does not exist.
   */
  path?: string;
  /** Share a fixed public image for a private or parameterized session. */
  sharePath?: string;
  noindex?: boolean;
}): Metadata {
  const images = [shareImage(sharePath)];
  return {
    title,
    description,
    ...(path ? { alternates: { canonical: path } } : {}),
    openGraph: {
      title: `${title}${TITLE_SUFFIX}`,
      description,
      ...(path ? { url: path } : {}),
      siteName: SITE_NAME,
      type: 'website',
      images,
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title}${TITLE_SUFFIX}`,
      description,
      images,
    },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
  };
}
