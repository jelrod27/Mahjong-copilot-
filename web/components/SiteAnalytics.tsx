'use client';

import { Analytics } from '@vercel/analytics/react';

/** Never attach invitation codes or challenge results to analytics. */
export default function SiteAnalytics() {
  return (
    <Analytics beforeSend={event => {
      const url = new URL(event.url);
      url.pathname = url.pathname.replace(/^\/multiplayer\/game\/[^/]+/, '/multiplayer/game/room');
      url.search = '';
      url.hash = '';
      return { ...event, url: url.toString() };
    }} />
  );
}
