"use client"

import * as React from "react"
import { Drawer as DrawerPrimitive } from "@base-ui/react/drawer"
import { cn } from "cn"
import {
  ActiveModalPortalProvider,
  useActiveModalPortalContainer,
} from "@/shared/ui/active-modal-portal"
import { HotkeysScopeGate } from "@/shared/ui/app-hotkeys-provider"

type DrawerContextProps = {
  hasSnapPoints: boolean
  modal: DrawerPrimitive.Root.Props["modal"]
  open: boolean
  showSwipeHandle: boolean
  stacked: boolean
  swipeDirection: NonNullable<DrawerPrimitive.Root.Props["swipeDirection"]>
}

const DrawerContext = React.createContext<DrawerContextProps | null>(null)

function useDrawer() {
  const context = React.useContext(DrawerContext)

  if (!context) {
    throw new Error("useDrawer must be used within a Drawer.")
  }

  return context
}

function Drawer({
  modal = true,
  open,
  defaultOpen,
  onOpenChange,
  showSwipeHandle = false,
  stacked = false,
  snapPoints,
  swipeDirection = "down",
  ...props
}: DrawerPrimitive.Root.Props & {
  showSwipeHandle?: boolean
  stacked?: boolean
}) {
  const [internalOpen, setInternalOpen] = React.useState(Boolean(defaultOpen))
  const resolvedOpen = open !== undefined ? open : internalOpen
  const hasSnapPoints = snapPoints != null && snapPoints.length > 0
  const contextValue = React.useMemo(
    () => ({ hasSnapPoints, modal, open: resolvedOpen, showSwipeHandle, stacked, swipeDirection }),
    [hasSnapPoints, modal, resolvedOpen, showSwipeHandle, stacked, swipeDirection]
  )

  return (
    <DrawerContext.Provider value={contextValue}>
      <DrawerPrimitive.Root
        data-slot="drawer"
        modal={modal}
        open={open}
        defaultOpen={defaultOpen}
        onOpenChange={(nextOpen, eventDetails) => {
          if (open === undefined) {
            setInternalOpen(nextOpen)
          }
          onOpenChange?.(nextOpen, eventDetails)
        }}
        snapPoints={snapPoints}
        swipeDirection={swipeDirection}
        {...props}
      />
    </DrawerContext.Provider>
  )
}

function DrawerTrigger({ ...props }: DrawerPrimitive.Trigger.Props) {
  return <DrawerPrimitive.Trigger data-slot="drawer-trigger" {...props} />
}

function DrawerPortal({ ...props }: DrawerPrimitive.Portal.Props) {
  return <DrawerPrimitive.Portal data-slot="drawer-portal" {...props} />
}

function DrawerClose({ ...props }: DrawerPrimitive.Close.Props) {
  return <DrawerPrimitive.Close data-slot="drawer-close" {...props} />
}

function DrawerOverlay({
  className,
  forceRender = true,
  ...props
}: DrawerPrimitive.Backdrop.Props) {
  return (
    <DrawerPrimitive.Backdrop
      data-slot="drawer-overlay"
      forceRender={forceRender}
      className={cn(
        "fixed inset-0 z-50 min-h-dvh bg-black/55 opacity-[max(var(--drawer-overlay-min-opacity,0),calc(1-var(--drawer-swipe-progress,0)))] transition-opacity duration-350 ease-[cubic-bezier(0.32,0.72,0,1)] select-none data-ending-style:pointer-events-none data-ending-style:opacity-0 data-starting-style:opacity-0 data-swiping:duration-0 supports-backdrop-filter:backdrop-blur-[2px] supports-[-webkit-touch-callout:none]:absolute",
        className
      )}
      {...props}
    />
  )
}

function DrawerSwipeHandle({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-swipe-handle"
      aria-hidden="true"
      className={cn(
        "relative z-10 flex shrink-0 cursor-grab transition-opacity duration-200 group-data-[swipe-axis=x]/drawer-popup:h-full group-data-[swipe-axis=x]/drawer-popup:w-3 group-data-[swipe-axis=x]/drawer-popup:items-center group-data-[swipe-axis=y]/drawer-popup:h-3.5 group-data-[swipe-axis=y]/drawer-popup:w-full group-data-[swipe-axis=y]/drawer-popup:justify-center group-data-[swipe-direction=down]/drawer-popup:items-end group-data-[swipe-direction=left]/drawer-popup:order-last group-data-[swipe-direction=left]/drawer-popup:justify-start group-data-[swipe-direction=right]/drawer-popup:justify-end group-data-[swipe-direction=up]/drawer-popup:order-last group-data-[swipe-direction=up]/drawer-popup:items-start after:block after:shrink-0 after:rounded-full after:bg-white/25 group-data-[swipe-axis=x]/drawer-popup:after:h-24 group-data-[swipe-axis=x]/drawer-popup:after:w-1 group-data-[swipe-axis=y]/drawer-popup:after:h-1 group-data-[swipe-axis=y]/drawer-popup:after:w-10 active:cursor-grabbing",
        className
      )}
      {...props}
    />
  )
}

function DrawerContent({
  className,
  children,
  ...props
}: DrawerPrimitive.Popup.Props) {
  const { hasSnapPoints, modal, open, showSwipeHandle, stacked, swipeDirection } = useDrawer()
  const parentPortalContainer = useActiveModalPortalContainer()
  const ownPortalRef = React.useRef<HTMLDivElement | null>(null)
  const portalContainer =
    modal === false && stacked && parentPortalContainer ? parentPortalContainer : undefined
  const activeProvidedPortal = portalContainer ?? ownPortalRef
  const swipeAxis =
    swipeDirection === "down" || swipeDirection === "up" ? "y" : "x"

  const innerContent = (
    <DrawerPrimitive.Content
      data-slot="drawer-content"
      className="flex min-h-0 flex-1 flex-col overflow-hidden overscroll-contain rounded-[inherit] select-text group-data-swiping/drawer-popup:select-none"
    >
      {children}
    </DrawerPrimitive.Content>
  )

  return (
    <DrawerPortal ref={ownPortalRef} container={portalContainer} data-slot="drawer-portal">
      <ActiveModalPortalProvider value={activeProvidedPortal}>
        {modal === true && (
          <DrawerOverlay
            data-snap-points={hasSnapPoints ? "" : undefined}
            className={stacked ? "z-[60]" : undefined}
          />
        )}
        <DrawerPrimitive.Viewport
          data-slot="drawer-viewport"
          data-modal={modal}
          className={cn("pointer-events-none fixed inset-0 select-none", stacked ? "z-[60]" : "z-50")}
        >
          <DrawerPrimitive.Popup
            data-slot="drawer-popup"
            data-swipe-axis={swipeAxis}
            data-snap-points={hasSnapPoints ? "" : undefined}
            className={cn(
              "group/drawer-popup pointer-events-auto fixed flex max-h-[85dvh] min-h-0 flex-col bg-popover text-sm text-popover-foreground transition-[transform,opacity] duration-350 ease-[cubic-bezier(0.32,0.72,0,1)] will-change-transform outline-none select-none data-swiping:duration-0",
              stacked ? "z-[60]" : "z-50",
              "data-[swipe-axis=y]:inset-x-0 data-[swipe-axis=x]:inset-y-0 data-[swipe-axis=x]:w-3/4 data-[swipe-axis=x]:sm:max-w-sm",
              // Bottom sheet (slides cleanly up/down via hardware transform)
              "data-[swipe-direction=down]:bottom-0 data-[swipe-direction=down]:rounded-t-2xl data-[swipe-direction=down]:border-t data-[swipe-direction=down]:[transform:translate3d(0,calc(var(--drawer-snap-point-offset,0px)+var(--drawer-swipe-movement-y,0px)),0)] data-[swipe-direction=down]:data-starting-style:[transform:translate3d(0,100%,0)] data-[swipe-direction=down]:data-ending-style:[transform:translate3d(0,100%,0)]",
              // Top sheet
              "data-[swipe-direction=up]:top-0 data-[swipe-direction=up]:rounded-b-2xl data-[swipe-direction=up]:border-b data-[swipe-direction=up]:[transform:translate3d(0,calc(var(--drawer-snap-point-offset,0px)+var(--drawer-swipe-movement-y,0px)),0)] data-[swipe-direction=up]:data-starting-style:[transform:translate3d(0,-100%,0)] data-[swipe-direction=up]:data-ending-style:[transform:translate3d(0,-100%,0)]",
              // Left sheet
              "data-[swipe-direction=left]:left-0 data-[swipe-direction=left]:rounded-r-2xl data-[swipe-direction=left]:border-r data-[swipe-direction=left]:[transform:translate3d(var(--drawer-swipe-movement-x,0px),0,0)] data-[swipe-direction=left]:data-starting-style:[transform:translate3d(-100%,0,0)] data-[swipe-direction=left]:data-ending-style:[transform:translate3d(-100%,0,0)]",
              // Right sheet
              "data-[swipe-direction=right]:right-0 data-[swipe-direction=right]:rounded-l-2xl data-[swipe-direction=right]:border-l data-[swipe-direction=right]:[transform:translate3d(var(--drawer-swipe-movement-x,0px),0,0)] data-[swipe-direction=right]:data-starting-style:[transform:translate3d(100%,0,0)] data-[swipe-direction=right]:data-ending-style:[transform:translate3d(100%,0,0)]",
              "data-starting-style:opacity-0 data-ending-style:opacity-0",
              className
            )}
            {...props}
          >
            {showSwipeHandle && <DrawerSwipeHandle />}
            {modal === true ? (
              <HotkeysScopeGate scope="drawer" exclusive enabled={open}>
                {innerContent}
              </HotkeysScopeGate>
            ) : (
              innerContent
            )}
          </DrawerPrimitive.Popup>
        </DrawerPrimitive.Viewport>
      </ActiveModalPortalProvider>
    </DrawerPortal>
  )
}

function DrawerHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-header"
      className={cn(
        "flex shrink-0 flex-col gap-0.5 p-4 pb-0 text-left md:gap-0.5",
        className
      )}
      {...props}
    />
  )
}

function DrawerFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-footer"
      className={cn("mt-auto flex shrink-0 flex-col gap-2 p-4 pt-0", className)}
      {...props}
    />
  )
}

function DrawerTitle({ className, ...props }: DrawerPrimitive.Title.Props) {
  return (
    <DrawerPrimitive.Title
      data-slot="drawer-title"
      className={cn(
        "font-heading text-base font-medium text-foreground",
        className
      )}
      {...props}
    />
  )
}

function DrawerDescription({
  className,
  ...props
}: DrawerPrimitive.Description.Props) {
  return (
    <DrawerPrimitive.Description
      data-slot="drawer-description"
      className={cn("text-sm text-balance text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Drawer,
  DrawerPortal,
  DrawerOverlay,
  DrawerSwipeHandle,
  DrawerTrigger,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerFooter,
  DrawerTitle,
  DrawerDescription,
}
