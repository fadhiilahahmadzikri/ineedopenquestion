'use client';

import { PanelLeftCloseIcon, PanelLeftOpenIcon } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useSidebar } from '@/shared/ui/sidebar';

// The icon shows what the click will do: close an open sidebar, open a closed one.
export function SidebarToggle() {
  const { open, openMobile, isMobile, toggleSidebar } = useSidebar();
  const sidebarOpen = isMobile ? openMobile : open;

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="-ml-1 text-muted-foreground hover:text-foreground"
      aria-label="Toggle sidebar"
      aria-expanded={sidebarOpen}
      onClick={toggleSidebar}
    >
      {sidebarOpen ? (
        <PanelLeftCloseIcon className="size-4" aria-hidden="true" />
      ) : (
        <PanelLeftOpenIcon className="size-4" aria-hidden="true" />
      )}
    </Button>
  );
}
