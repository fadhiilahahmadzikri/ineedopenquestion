"use client"

import * as React from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { cn } from "cn"

import { Button } from "@/shared/ui/button"
import { ActiveModalPortalProvider } from "@/shared/ui/active-modal-portal"
import { HotkeysScopeGate } from "@/shared/ui/app-hotkeys-provider"
import { XIcon } from "lucide-react"
import { extractSingleFormElement, partitionModalFooter } from "./partition-modal-footer"

const DialogHotkeyStateContext = React.createContext<{ open: boolean }>({ open: true })

function Dialog({ open, defaultOpen, onOpenChange, ...props }: DialogPrimitive.Root.Props) {
  const [internalOpen, setInternalOpen] = React.useState(Boolean(defaultOpen))
  const resolvedOpen = open !== undefined ? open : internalOpen

  return (
    <DialogHotkeyStateContext.Provider value={{ open: resolvedOpen }}>
      <DialogPrimitive.Root
        data-slot="dialog"
        open={open}
        defaultOpen={defaultOpen}
        onOpenChange={(nextOpen, eventDetails) => {
          if (open === undefined) {
            setInternalOpen(nextOpen)
          }
          onOpenChange?.(nextOpen, eventDetails)
        }}
        {...props}
      />
    </DialogHotkeyStateContext.Provider>
  )
}

function DialogTrigger({ ...props }: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({ ...props }: DialogPrimitive.Portal.Props) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose({ ...props }: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({
  className,
  forceRender = true,
  stacked = false,
  ...props
}: DialogPrimitive.Backdrop.Props & { stacked?: boolean }) {
  return (
    <DialogPrimitive.Backdrop
      data-slot="dialog-overlay"
      forceRender={forceRender}
      className={cn(
        "fixed inset-0 isolate bg-black/65 duration-100 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
        stacked ? "z-[70]" : "z-50",
        className
      )}
      {...props}
    />
  )
}

function DialogContent({
  className,
  cardClassName,
  children,
  showCloseButton = true,
  flush = false,
  stacked = false,
  hotkeyScope,
  hotkeyExclusive = true,
  ...props
}: DialogPrimitive.Popup.Props & {
  showCloseButton?: boolean;
  flush?: boolean;
  stacked?: boolean;
  cardClassName?: string;
  hotkeyScope?: string | null;
  hotkeyExclusive?: boolean;
}) {
  const { open } = React.useContext(DialogHotkeyStateContext)
  const portalRef = React.useRef<HTMLDivElement | null>(null)
  const { bodyNodes, footerNodes } = partitionModalFooter(children, DialogFooter)
  const formElement = footerNodes.length === 0 ? extractSingleFormElement(bodyNodes) : null

  const innerCardClasses = cn(
    "relative flex min-h-0 flex-1 flex-col rounded-xl bg-card ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)] dark:ring-white/[0.08]",
    flush ? "gap-0 overflow-hidden p-0" : "gap-4 overflow-y-auto p-4 sm:p-5",
    cardClassName,
  )

  const closeButtonNode = showCloseButton ? (
    <DialogPrimitive.Close
      data-slot="dialog-close"
      render={
        <Button
          variant="ghost"
          className="absolute top-3 right-3 z-20"
          size="icon-sm"
        />
      }
    >
      <XIcon />
      <span className="sr-only">Close</span>
    </DialogPrimitive.Close>
  ) : null

  let shellChildren: React.ReactNode
  if (formElement) {
    const formParts = partitionModalFooter(formElement.props.children, DialogFooter)
    shellChildren = React.cloneElement(
      formElement,
      { className: "flex min-h-0 flex-1 flex-col" },
      <>
        <div data-slot="dialog-card" className={innerCardClasses}>
          {closeButtonNode}
          {formParts.bodyNodes}
        </div>
        {formParts.footerNodes}
      </>,
    )
  } else {
    shellChildren = (
      <>
        <div data-slot="dialog-card" className={innerCardClasses}>
          {closeButtonNode}
          {bodyNodes}
        </div>
        {footerNodes}
      </>
    )
  }

  const scopedShellChildren =
    hotkeyScope === null ? (
      shellChildren
    ) : (
      <HotkeysScopeGate
        scope={hotkeyScope}
        exclusive={hotkeyExclusive}
        enabled={open}
        allowScopes={["global"]}
      >
        {shellChildren}
      </HotkeysScopeGate>
    )

  return (
    <DialogPortal ref={portalRef}>
      <ActiveModalPortalProvider value={portalRef}>
        <DialogOverlay stacked={stacked} />
        <DialogPrimitive.Popup
          data-slot="dialog-content"
          className={cn(
            "fixed top-1/2 left-1/2 flex max-h-[90dvh] w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl bg-surface-tray p-1.5 text-sm text-card-foreground ring-1 ring-border/80 shadow-[var(--shadow-clerk-dialog)] duration-100 outline-none sm:max-w-sm dark:ring-white/[0.06] data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
            stacked ? "z-[70]" : "z-50",
            className
          )}
          {...props}
        >
          {scopedShellChildren}
        </DialogPrimitive.Popup>
      </ActiveModalPortalProvider>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-2", className)}
      {...props}
    />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean;
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "flex flex-col-reverse gap-2 px-4 pt-2.5 pb-1.5 sm:flex-row sm:flex-wrap sm:justify-end sm:px-5",
        className
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close render={<Button variant="outline" />}>
          Close
        </DialogPrimitive.Close>
      )}
    </div>
  )
}

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn(
        "font-heading text-base leading-snug font-semibold tracking-[-0.015em] text-foreground",
        className
      )}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: DialogPrimitive.Description.Props) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(
        "text-sm text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground",
        className
      )}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
