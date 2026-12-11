'use client';

import { useState } from 'react';
import { LIMIT_FAN, paymentForFan, PAYMENT_RULES } from '@/content/scoringReference';

export function PaymentCalculator() {
  const [faan, setFaan] = useState(3);
  const base = paymentForFan(faan);
  const { discard, selfDraw } = PAYMENT_RULES;
  const points = (multiplier: number) => (base * multiplier).toLocaleString('en-US');
  return (
    <section className="rounded-xl border border-border bg-surface p-5">
      <h2>How many points do I collect?</h2>
      <p className="text-sm text-muted-foreground">
        Enter the final total, including any self-draw bonus. Both examples use the same faan
        to show who pays. Check that your hand meets the room’s minimum before claiming a win.
      </p>
      <label className="flex items-center gap-4 py-2">
        Final faan
        <select className="rounded-lg bg-elevated px-4 py-2 font-bold text-foreground"
          value={faan} onChange={e => setFaan(Number(e.target.value))}>
          {Array.from({ length: LIMIT_FAN + 1 }, (_, i) => (
            <option key={i} value={i}>{i === LIMIT_FAN ? i + '+' : i}</option>
          ))}
        </select>
      </label>
      <div role="status" className="space-y-3">
        <p>Base payment of <strong>{points(1)}</strong> points</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div role="group" aria-labelledby="discard-title" className="rounded-lg bg-background p-4">
            <h3 id="discard-title">Win on a discard</h3>
            <strong className="text-title-lg text-highlight">{points(discard.totalMultiplier)} points</strong>
            <p className="text-sm text-muted-foreground">The discarder pays {points(discard.discarderMultiplier)}. The other two pay {points(discard.otherMultiplier)} each.</p>
          </div>
          <div role="group" aria-labelledby="draw-title" className="rounded-lg bg-background p-4">
            <h3 id="draw-title">Win on a self-draw</h3>
            {faan === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">A self-draw earns at least one faan.</p>
            ) : (
              <>
                <strong className="text-title-lg text-highlight">{points(selfDraw.totalMultiplier)} points</strong>
                <p className="text-sm text-muted-foreground">All three opponents pay {points(selfDraw.perOpponentMultiplier)} each.</p>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
