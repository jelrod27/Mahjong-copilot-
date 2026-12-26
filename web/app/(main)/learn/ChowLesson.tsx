'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { tileSvgSrc } from '@/lib/tileArt';

const options = [
  ['29-bamboos-4', 'Four Bamboo', 'Right number, different suit. Look for four circles.'],
  ['20-circles-4', 'Four Dots', 'Exactly. Three, four and five Dots make a chow.'],
  ['22-circles-6', 'Six Dots', 'Six skips a number. What comes between three and five?'],
];

function Face({ id, name }: { id: string; name: string }) {
  return (
    <Image unoptimized src={tileSvgSrc(id)} alt={name} width={68} height={96}
      className="w-12 rounded-md bg-[#fffdf1] shadow-[0_3px_#d2bc90,0_6px_#88372e] sm:w-16" />
  );
}

export default function ChowLesson() {
  const [choice, setChoice] = useState<number>();
  return (
    <section aria-labelledby="chow-title"
      className="grid items-center gap-6 rounded-2xl bg-[#faf4e8] p-5 text-[#28282b] md:grid-cols-2 md:p-10">
      <div>
        <p className="font-mono text-xs font-bold uppercase tracking-widest text-[#953426]">Try a move</p>
        <h2 id="chow-title" className="my-3 font-display text-4xl leading-tight md:text-5xl">
          Three in <em className="text-[#aa3f31]">a row.</em>
        </h2>
        <p className="max-w-sm">A run is three consecutive numbers in the same suit. In Hong Kong mahjong, we call it a chow.</p>
        <Link href="/play/game?table=guided"
          className="mt-5 inline-flex rounded-lg bg-[#a43c30] px-5 py-3 font-bold text-white hover:underline">
          Play a guided hand →
        </Link>
      </div>
      <div className="rounded-[36px] bg-[#f1dcae] px-2 py-5 text-center">
        <p className="mb-5 font-display text-2xl">Which tile fits?</p>
        <div className="flex justify-center gap-2">
          <Face id="19-circles-3" name="Three Dots" />
          {choice === 1 ? <Face id="20-circles-4" name="Four Dots" /> :
            <span className="grid w-12 place-items-center rounded-md border-2 border-dashed border-[#996134] text-3xl sm:w-16">?</span>}
          <Face id="21-circles-5" name="Five Dots" />
        </div>
        <div className="my-7 flex justify-center gap-3">
          {options.map(([id, name], index) => (
            <button key={id} type="button" aria-pressed={index === choice} onClick={() => setChoice(index)}
              className="cursor-pointer rounded-md outline-offset-4 hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-black aria-pressed:outline-2 aria-pressed:outline-[#963326]">
              <Face id={id} name={name} />
            </button>
          ))}
        </div>
        <p role="status" className="mx-auto min-h-11 max-w-xs text-sm">
          {choice === undefined ? 'Pick the missing tile from these three.' : options[choice][2]}
        </p>
      </div>
    </section>
  );
}
