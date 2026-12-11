import { GLOSSARY } from '@/content/glossary';
import { BASE_POINTS, FAN_TABLE, LIMIT_HANDS, LIMIT_FAN, MAX_PAYMENT, paymentForFan } from '@/content/scoringReference';

/* ─────────────────────────────────────────
   Scoring Tab
   ───────────────────────────────────────── */

const PAYMENT_TABLE = Array.from({ length: LIMIT_FAN + 1 }, (_, fan) => ({
  fan: fan === LIMIT_FAN ? fan + '+' : String(fan),
  payment: paymentForFan(fan).toLocaleString('en-US'),
  label: fan === LIMIT_FAN ? 'Limit (cap)' : fan === 0 ? 'Chicken Hand' : '',
}));

export function ScoringTab() {
  return (
    <div className="space-y-6">
      {/* Formula */}
      <div className="rounded-xl bg-surface p-4 border-l-4 border-highlight">
        <p className="font-display text-[10px] text-highlight tracking-wider mb-2">PAYMENT FORMULA</p>
        <p className="text-lg font-sans text-info font-bold">
          Base = {BASE_POINTS} × 2<sup>fan</sup>
        </p>
        <p className="text-sm font-sans text-muted-foreground mt-1">
          Capped at {MAX_PAYMENT.toLocaleString('en-US')} points (limit hand) before the win-method multiplier below.
        </p>
      </div>

      {/* Fan Table */}
      <div>
        <h2 className="font-display text-xs text-info mb-3">FAN TABLE</h2>
        <div className="space-y-1">
          {FAN_TABLE.map(entry => (
            <div key={entry.name} className="rounded-xl bg-surface p-3 flex items-start gap-3">
              <span className="shrink-0 bg-highlight/20 text-highlight px-2 py-0.5 rounded text-sm font-sans font-bold min-w-[55px] text-center">
                {entry.fan}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-sans text-foreground font-bold">{entry.name}</p>
                <p className="text-sm text-muted-foreground leading-relaxed">{entry.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Payment Table */}
      <div>
        <h2 className="font-display text-xs text-info mb-3">BASE PAYMENT TABLE</h2>
        <div className="rounded-xl bg-surface overflow-hidden">
          <table className="w-full text-sm font-sans">
            <thead>
              <tr className="bg-elevated text-muted-foreground">
                <th className="text-left p-2">Fan</th>
                <th className="text-right p-2">Points</th>
                <th className="text-right p-2">Note</th>
              </tr>
            </thead>
            <tbody>
              {PAYMENT_TABLE.map(row => (
                <tr key={row.fan} className="border-t border-border/10">
                  <td className="p-2 text-highlight font-bold">{row.fan}</td>
                  <td className="p-2 text-right text-foreground">{row.payment}</td>
                  <td className="p-2 text-right text-muted-foreground text-xs">{row.label}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-muted-foreground mt-2">
          On a discard, the discarder pays double and the other two pay the base. On a self-draw, all three pay double.
        </p>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────
   Hands Tab
   ───────────────────────────────────────── */

export function HandsTab() {
  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-surface p-4 border-l-4 border-accent">
        <p className="font-display text-[10px] text-accent tracking-wider mb-1">LIMIT HANDS</p>
        <p className="text-sm font-sans text-muted-foreground">
          Worth maximum points ({MAX_PAYMENT.toLocaleString('en-US')} base). These are {LIMIT_FAN}+ fan or special patterns.
        </p>
      </div>

      {LIMIT_HANDS.map(hand => (
        <div key={hand.name} className="rounded-xl bg-surface p-4">
          <div className="flex items-center gap-2 mb-1">
            <h2 className="text-base font-sans text-foreground font-bold">{hand.name}</h2>
            <span className="text-sm text-highlight font-sans">{hand.chinese}</span>
          </div>
          <p className="text-sm font-sans text-muted-foreground leading-relaxed mb-2">
            {hand.description}
          </p>
          <div className="bg-elevated rounded px-3 py-1.5">
            <p className="text-xs font-sans text-info">{hand.example}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ─────────────────────────────────────────
   Glossary Tab
   ───────────────────────────────────────── */

export function GlossaryTab() {
  return (
    <div className="space-y-2">
      <p className="text-sm font-sans text-muted-foreground mb-4">
        {GLOSSARY.length} terms — common Hong Kong Mahjong vocabulary.
      </p>
      {GLOSSARY.map(entry => (
        <div key={entry.term} className="rounded-xl bg-surface p-3">
          <div className="flex items-center gap-2 mb-1">
            <h2 className="text-base font-sans text-info font-bold">{entry.term}</h2>
            <span className="text-sm text-highlight font-sans">{entry.chinese}</span>
          </div>
          <p className="text-sm font-sans text-muted-foreground leading-relaxed">
            {entry.definition}
          </p>
        </div>
      ))}
    </div>
  );
}
