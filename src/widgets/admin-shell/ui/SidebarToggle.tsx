'use client';

import { PanelLeftCloseIcon, PanelLeftOpenIcon } from 'lucide-react';
import { APP_HOTKEYS } from '@/shared/hotkeys';
import { ActionIconButton } from '@/shared/ui/action-icon-button';
import { ShortcutHint } from '@/shared/ui/shortcut-hint';
import { useSidebar } from '@/shared/ui/sidebar';

// The icon shows what the click will do: close an open sidebar, open a closed one.
export function SidebarToggle() {
  const { open, openMobile, isMobile, toggleSidebar } = useSidebar();
  const sidebarOpen = isMobile ? openMobile : open;

  return (
    <div className="flex items-center gap-1.5">
      <ActionIconButton
        label="Toggle sidebar"
        hotkey={APP_HOTKEYS['nav.sidebarToggle']}
        variant="ghost"
        size="icon"
        className="-ml-1 text-muted-foreground hover:text-foreground"
        aria-expanded={sidebarOpen}
        onClick={toggleSidebar}
        icon={
          sidebarOpen ? (
            <PanelLeftCloseIcon className="size-4" aria-hidden="true" />
          ) : (
            <PanelLeftOpenIcon className="size-4" aria-hidden="true" />
          )
        }
      />
      <ShortcutHint hotkey={APP_HOTKEYS['nav.sidebarToggle']} revealOnMod />
    </div>
  );
}
