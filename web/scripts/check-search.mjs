// Check the built HTML before hydration, including pages that depend on client state.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer, get } from 'node:http';
import next from 'next';
import { JSDOM } from 'jsdom';

const origin = 'https://16bitmahjong.co';
const port = 3197;
const local = 'http://127.0.0.1:' + port;

async function read(path) {
  const response = await fetch(local + path, { redirect: 'manual', signal: AbortSignal.timeout(15000) });
  assert.equal(response.status, 200, path + ' must return 200');
  return response;
}

async function checkSearch() {
  const xml = await (await read('/sitemap.xml')).text();
  const sitemap = new JSDOM(xml, { contentType: 'text/xml' });
  const paths = [...sitemap.window.document.querySelectorAll('loc')].map(node => {
    const url = new URL(node.textContent);
    assert.equal(url.href, origin + url.pathname);
    return url.pathname;
  });
  sitemap.window.close();
  assert(paths.includes('/') && paths.includes('/multiplayer/lobby'));
  assert.equal(paths.length, new Set(paths).size);

  const titles = new Set();
  const descriptions = new Set();
  const images = new Set();
  const links = new Map();
  for (const path of paths) {
    const response = await read(path);
    assert.doesNotMatch(response.headers.get('x-robots-tag') ?? '', /noindex/i, path);
    const { window } = new JSDOM(await response.text(), { url: origin + path });
    const doc = window.document;
    const one = selector => {
      const matches = doc.querySelectorAll(selector);
      assert.equal(matches.length, 1, path + ' needs one ' + selector);
      return matches[0];
    };
    for (const tag of doc.querySelectorAll('meta[name="robots"],meta[name="googlebot"]')) {
      assert.doesNotMatch(tag.content, /noindex|none/i, path);
    }
    assert.equal(one('link[rel="canonical"]').href, origin + path);
    assert(one('h1').textContent.trim(), path + ' has an empty heading');
    const title = one('title').textContent.trim();
    const description = one('meta[name="description"]').content.trim();
    assert(title && !titles.has(title), path + ' missing or duplicate title');
    assert(description && !descriptions.has(description), path + ' missing or duplicate description');
    titles.add(title);
    descriptions.add(description);
    const image = new URL(one('meta[property="og:image"]').content);
    assert.equal(image.origin, origin);
    assert.equal(one('meta[name="twitter:image"]').content, image.href);
    assert(one('meta[property="og:image:alt"]').content.trim());
    images.add(image.pathname);
    const graph = [...doc.querySelectorAll('script[type="application/ld+json"]')]
      .flatMap(script => JSON.parse(script.textContent));
    assert(graph.some(node => node['@type'] === 'WebSite' && node.url === origin), path);
    if (path.startsWith('/learn/')) {
      assert(graph.some(node => node['@type'] === 'BreadcrumbList'), path);
      const type = path.split('/').length === 4 ? 'LearningResource' : 'Course';
      assert(graph.some(node => node['@type'] === type && node.url === origin + path), path);
    }
    links.set(path, [...doc.querySelectorAll('a[href]')].map(a => new URL(a.href))
      .filter(url => url.origin === origin && !url.search).map(url => url.pathname));
    window.close();
  }
  const reachable = new Set(['/']);
  for (const path of reachable) {
    for (const link of links.get(path) ?? []) if (links.has(link)) reachable.add(link);
  }
  assert.deepEqual(paths.filter(path => !reachable.has(path)), [], 'No public link path from home');
  for (const path of [...images, '/apple-icon.png', '/favicon.ico']) {
    const response = await read(path);
    assert.match(response.headers.get('content-type') ?? '', /^image\//, path);
    assert((await response.arrayBuffer()).byteLength > 0);
  }
  for (const [path, card] of [
    ['/play/game?daily=1&friend=win-4', 'daily'], ['/multiplayer/game/TEST1234', 'friends'],
    ['/play/game?daily=1&daily=0', 'daily'], ['/play/game?daily=0&daily=1', 'solo'],
    ['/settings'], ['/progress'],
  ]) {
    const { window } = new JSDOM(await (await read(path)).text());
    assert.match(window.document.querySelector('meta[name="robots"]')?.content ?? '', /noindex/i, path);
    if (card) {
      const meta = window.document.querySelector('meta[property="og:image"]');
      assert.equal(meta.content, origin + '/share/' + card, path);
      // Next may stream metadata after the head. Exclude hydration scripts.
      for (const field of window.document.querySelectorAll('meta, title, link[rel="canonical"]')) {
        assert.doesNotMatch(field.outerHTML, /win-4|TEST1234/, path);
      }
    }
    window.close();
  }
  const file = 'google22de8b3bc7c7c2e7.html';
  assert.equal((await (await read('/' + file)).text()).trim(), 'google-site-verification: ' + file);
  const legacy = 'mahjong-copilot.vercel.app';
  for (const [host, path, status] of [
    [legacy, '/', 308], [legacy, '/reference/scoring?test=1', 308],
    ['www.16bitmahjong.co', '/multiplayer/lobby?mode=casual', 308],
    [legacy, '/play/game', 200], [legacy, '/learn/1', 200], [legacy, '/multiplayer/lobby', 200],
  ]) {
    const response = await new Promise((resolve, reject) => {
      get(local + path, { headers: { host } }, resolve).on('error', reject);
    });
    response.resume();
    assert.equal(response.statusCode, status, host + path);
    if (status === 308) assert.equal(response.headers.location, origin + path, host);
    else assert.match(response.headers['x-robots-tag'] ?? '', /noindex/, path);
  }
  console.log(`Verified ${paths.length} reachable canonical pages, ${images.size} cards, private exclusions, host redirects and Google ownership file.`);
}

const app = next({ dev: false, hostname: '127.0.0.1', port });
const server = createServer(app.getRequestHandler());
try {
  await app.prepare();
  server.listen(port, '127.0.0.1');
  await once(server, 'listening');
  assert.match(await (await read('/robots.txt')).text(), /Sitemap: https:\/\/16bitmahjong\.co\/sitemap\.xml/);
  await checkSearch();
} catch (error) {
  // Next installs an uncaught exception handler, so fail CI explicitly.
  console.error(error);
  process.exitCode = 1;
} finally {
  server.close();
  await app.close();
}
