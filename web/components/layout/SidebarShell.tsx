"use client";

import { useState } from "react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/AppSidebar";
import BottomNav from "@/components/layout/BottomNav";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useBrowserValue } from "@/hooks/useBrowserValue";

const sidebarCookie = /(?:^|;\s*)sidebar_state=(true|false)/;
const wideScreen = "(min-width: 1280px)";

function readSidebarCookie(): boolean | null {
  try {
    const match = document.cookie.match(sidebarCookie);
    return match ? match[1] === "true" : null;
  } catch {
    return null;
  }
}

// Hydrate the state painted by the inline script, even if the viewport has since changed.
function initialSidebarOpen() {
  return typeof document !== "undefined" &&
    document.querySelector('[data-slot="sidebar"]')?.getAttribute("data-state") === "expanded";
}

export function SidebarShell({ children }: { children: React.ReactNode }) {
  const isXl = useMediaQuery(wideScreen);
  const storedPreference = useBrowserValue<boolean | null | undefined>(readSidebarCookie, undefined);

  // Precedence, highest first: what the user just did, what they chose in a
  // previous session, and otherwise the viewport. Expressing it as one
  // fallback chain removes the pair of effects this used to need, along with
  // the frame where the sidebar rendered closed before either could correct it.
  const [toggledThisSession, setToggledThisSession] = useState<boolean | null>(null);
  const open = storedPreference === undefined
    ? initialSidebarOpen()
    : toggledThisSession ?? storedPreference ?? isXl;

  return (
    <SidebarProvider open={open} onOpenChange={setToggledThisSession}>
      <AppSidebar />
      {/* Set the sidebar itself before first paint so its links and gap agree. */}
      {storedPreference === undefined && (
        <script id="initial-sidebar-state">{`{
          let saved;
          try { saved = document.cookie.match(${sidebarCookie})?.[1]; } catch {}
          if (saved ? saved === "true" : matchMedia("${wideScreen}").matches) {
            const sidebar = document.currentScript.previousElementSibling;
            sidebar.dataset.state = "expanded";
            sidebar.dataset.collapsible = "";
          }
        }`}</script>
      )}
      <div className="flex-1 flex flex-col min-h-screen overflow-x-hidden">
        <header className="lg:hidden flex items-center gap-3 p-3 bg-elevated border-b border-border/20">
          <SidebarTrigger />
          <span className="font-display text-[10px] text-highlight ds-text-glow-strong">
            16-BIT MAHJONG
          </span>
        </header>

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 lg:px-6 pb-20 lg:pb-8 pt-4 lg:pt-6">
          {children}
        </main>

        <BottomNav />
      </div>
    </SidebarProvider>
  );
}
