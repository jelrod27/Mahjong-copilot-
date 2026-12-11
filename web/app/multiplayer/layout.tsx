import Link from 'next/link';
import './night-shift.css';

export default function MultiplayerLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="night-shift">
      <nav aria-label="Room navigation">
        <Link className="night-logo" href="/">16-Bit Mahjong</Link>
        <Link href="/play">Play solo</Link>
      </nav>
      {children}
    </main>
  );
}
