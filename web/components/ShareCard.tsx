import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { cards, type Card } from '@/lib/shareCards';
import { TOKENS } from '@/lib/designTokens';

// Prerender from the same local harbour artwork as the landing page.
export async function renderCard(key: Card) {
  const art = await readFile(join(process.cwd(), 'public/harbour/night.png'), 'base64');
  const { heading, sub } = cards[key];
  return new ImageResponse(
    <div style={{
      display: 'flex', width: '100%', height: '100%', flexDirection: 'column',
      backgroundColor: TOKENS.background, backgroundImage: `url(data:image/png;base64,${art})`,
      backgroundSize: '100% 100%', color: TOKENS.foreground,
    }}>
      <div style={{
        display: 'flex', flexDirection: 'column', padding: '48px 64px', height: '100%',
        backgroundImage: 'linear-gradient(180deg, #14132b 0%, #14132bd9 40%, #14132b00 82%)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', color: TOKENS.highlight, fontSize: 32, letterSpacing: 5 }}>
          16-BIT MAHJONG
        </div>
        <div style={{ display: 'flex', fontSize: 88, fontWeight: 700, marginTop: 28 }}>{heading}</div>
        <div style={{ display: 'flex', fontSize: 34, marginTop: 12 }}>{sub}</div>
        <div style={{ display: 'flex', marginTop: 'auto', alignSelf: 'flex-start',
          backgroundColor: TOKENS.background, color: TOKENS.info, padding: '8px 16px', fontSize: 26 }}>
          16bitmahjong.co
        </div>
      </div>
    </div>,
    { width: 1200, height: 630 },
  );
}
