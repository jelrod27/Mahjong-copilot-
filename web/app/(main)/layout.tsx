import Link from "next/link";
import { REPO_URL } from "@/lib/siteMetadata";
import { SidebarShell } from "@/components/layout/SidebarShell";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SidebarShell>
      {children}
      <footer className="mx-auto mt-12 flex max-w-4xl flex-wrap justify-center gap-x-5 border-t border-border py-4 text-sm text-muted-foreground">
        <Link className="py-2 hover:underline" href="/about">About</Link>
        <Link className="py-2 hover:underline" href="/contact">Contact</Link>
        <Link className="py-2 hover:underline" href="/credits">Credits</Link>
        <Link className="py-2 hover:underline" href="/privacy">Privacy</Link>
        <a className="py-2 hover:underline" href={REPO_URL}>GitHub</a>
      </footer>
    </SidebarShell>
  );
}
