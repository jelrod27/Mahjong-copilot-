import type { MetadataRoute } from 'next';
import { AllLevels } from '@/content';
import { SITE_URL } from '@/lib/siteMetadata';

// Only stable public destinations. Saved progress, settings, live hands and
// guest rooms have no public content and must stay out of the sitemap.
export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    '/', '/play', '/multiplayer/lobby', '/daily', '/practice', '/parlour', '/cosmetics',
    '/reference', '/reference/rules', '/reference/scoring', '/reference/hands', '/reference/glossary',
    '/about', '/contact', '/credits', '/privacy',
    '/learn',
    ...AllLevels.flatMap(level => [
      `/learn/${level.id}`,
      ...level.lessons.map(lesson => `/learn/${level.id}/${lesson.id}`),
    ]),
  ];
  return paths.map(path => ({ url: SITE_URL + path }));
}
