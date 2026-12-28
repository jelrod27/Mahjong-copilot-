import type { ReactNode } from 'react';
import Link from 'next/link';
import { JsonLd } from '@/components/JsonLd';
import { breadcrumbJsonLd } from '@/lib/structuredData';
import { GuideLinks } from './GuideLinks';

export function Guide({ path, title, intro, children }: {
  path: string;
  title: string;
  intro: string;
  children: ReactNode;
}) {
  const isReference = path.startsWith('/reference/');
  const parent = isReference ? { name: 'Reference', path: '/reference' } : { name: 'Home', path: '/' };
  return (
    <article className="mx-auto max-w-3xl pb-8">
      <JsonLd data={breadcrumbJsonLd([...(isReference ? [parent] : []), { name: title, path }])} />
      <header className="mb-6 border-b border-border py-6">
        <Link href={parent.path} className="text-sm font-semibold text-info hover:underline">← {parent.name}</Link>
        <h1 className="mt-4 font-display text-title-lg font-bold text-highlight sm:text-display">{title}</h1>
        <p className="mt-3 max-w-prose text-body-lg text-foreground">{intro}</p>
      </header>
      <div className="space-y-6 leading-relaxed [&_a]:text-info [&_a]:underline [&_a]:underline-offset-4 [&_section]:space-y-2 [&_section>h2]:text-title-sm [&_section>h2]:font-bold">
        {children}
      </div>
      {isReference && <GuideLinks current={path} />}
    </article>
  );
}
