"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarFooter,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from "@/components/ui/sidebar";
import { navItems } from "@/constants/navItems";

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <Sidebar>
      <SidebarHeader className="p-4 border-b border-border/20">
        <Link href="/" className="block">
          <span className="block font-display text-sm text-highlight ds-text-glow-strong leading-relaxed">
            16-BIT
            <br />
            MAHJONG
          </span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map(({ href, label, icon: Icon }) => {
                const isActive =
                  href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(href) ||
                      // The Parlour is a play mode with no nav slot of its own;
                      // treat it as part of Play rather than adding an 8th item.
                      (href === "/play" && pathname.startsWith("/parlour"));
                return (
                  <SidebarMenuItem key={href}>
                    <SidebarMenuButton
                      isActive={isActive}
                      className="h-10 text-foreground hover:text-accent transition-colors"
                      render={<Link href={href} aria-current={isActive ? "page" : undefined} />}
                    >
                      <span aria-hidden className={isActive ? "text-accent" : "text-muted-foreground"}>
                        {isActive ? "►" : " "}
                      </span>
                      <Icon size={18} className={isActive ? "text-accent" : ""} />
                      <span className="font-medium">{label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="p-4 border-t border-border/10 bg-elevated/50 backdrop-blur-xs group-data-[collapsible=icon]:hidden">
        <div className="rounded-sm border border-info/20 bg-info/5 p-3 text-center">
          <p className="font-display text-[9px] text-info tracking-tighter">
            GUEST PLAY
          </p>
          <p className="mt-2 font-sans text-xs text-muted-foreground leading-relaxed">
            Solo progress stays on this device. Invite a friend as a guest.
          </p>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
