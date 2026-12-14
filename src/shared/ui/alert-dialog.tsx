"use client"

import * as React from "react"
import { AlertDialog as AlertDialogPrimitive } from "@base-ui/react/alert-dialog"
import { cn } from "cn"

import { Button } from "@/shared/ui/button"
import { HotkeysScopeGate } from "@/shared/ui/app-hotkeys-provider"
import { partitionModalFooter } from "./partition-modal-footer"

const AlertDialogHotkeyStateContext = React.createContext<{ open: boolean }>({ open: true })

function AlertDialog({ open, defaultOpen, onOpenChange, ...props }: AlertDialogPrimitive.Root.Props) {
  const [internalOpen, setInternalOpen] = React.useState(Boolean(defaultOpen))
  const resolvedOpen = open !== undefined ? open : internalOpen

  return (
    <AlertDialogHotkeyStateContext.Provider value={{ open: resolvedOpen }}>
      <AlertDialogPrimitive.Root
        data-slot="alert-dialog"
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
    </AlertDialogHotkeyStateContext.Provider>
  )
}

function AlertDialogTrigger({ ...props }: AlertDialogPrimitive.Trigger.Props) {
  return (
    <AlertDialogPrimitive.Trigger data-slot="alert-dialog-trigger" {...props} />
  )
}

function AlertDialogPortal({ ...props }: AlertDialogPrimitive.Portal.Props) {
  return (
    <AlertDialogPrimitive.Portal data-slot="alert-dialog-portal" {...props} />
  )
}

function AlertDialogOverlay({
  className,
  stacked = false,
  forceRender = true,
  ...props
}: AlertDialogPrimitive.Backdrop.Props & { stacked?: boolean }) {
  return (
    <AlertDialogPrimitive.Backdrop
      data-slot="alert-dialog-overlay"
      forceRender={forceRender}
      className={cn(
        "fixed inset-0 isolate bg-black/60 duration-100 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
        stacked ? "z-[75]" : "z-[60]",
        className
      )}
      {...props}
    />
  )
}

function AlertDialogContent({
  className,
  size = "default",
  stacked = false,
  children,
  hotkeyScope,
  hotkeyExclusive = true,
  ...props
}: AlertDialogPrimitive.Popup.Props & {
  size?: "default" | "sm"
  stacked?: boolean
  hotkeyScope?: string | null
  hotkeyExclusive?: boolean
}) {
  const { open } = React.useContext(AlertDialogHotkeyStateContext)
  const { bodyNodes, footerNodes } = partitionModalFooter(children, AlertDialogFooter)
  const innerContent = (
    <>
      <div
        data-slot="alert-dialog-card"
        className="grid min-h-0 flex-1 gap-4 overflow-y-auto rounded-xl bg-card p-4 ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)] dark:ring-white/[0.08]"
      >
        {bodyNodes}
      </div>
      {footerNodes}
    </>
  )

  return (
    <AlertDialogPortal>
      <AlertDialogOverlay stacked={stacked} />
      <AlertDialogPrimitive.Popup
        data-slot="alert-dialog-content"
        data-size={size}
        className={cn(
          "group/alert-dialog-content fixed top-1/2 left-1/2 flex max-h-[90dvh] -translate-x-1/2 -translate-y-1/2 flex-col overflow-clip rounded-2xl bg-surface-tray p-1.5 text-card-foreground ring-1 ring-border/80 shadow-[var(--shadow-clerk-dialog)] duration-100 outline-none dark:ring-white/[0.06] data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
          stacked ? "z-[75]" : "z-[60]",
          size === "sm"
            ? "w-full max-w-xs"
            : "w-fit min-w-[min(22rem,calc(100vw-2rem))] max-w-[min(34rem,calc(100vw-2rem))]",
          className
        )}
        {...props}
      >
        {hotkeyScope === null ? (
          innerContent
        ) : (
          <HotkeysScopeGate scope={hotkeyScope} exclusive={hotkeyExclusive} enabled={open}>
            {innerContent}
          </HotkeysScopeGate>
        )}
      </AlertDialogPrimitive.Popup>
    </AlertDialogPortal>
  )
}

function AlertDialogHeader({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-dialog-header"
      className={cn(
        "grid grid-rows-[auto_1fr] place-items-center gap-1.5 text-center has-data-[slot=alert-dialog-media]:grid-rows-[auto_auto_1fr] has-data-[slot=alert-dialog-media]:gap-x-4 sm:group-data-[size=default]/alert-dialog-content:place-items-start sm:group-data-[size=default]/alert-dialog-content:text-left sm:group-data-[size=default]/alert-dialog-content:has-data-[slot=alert-dialog-media]:grid-rows-[auto_1fr]",
        className
      )}
      {...props}
    />
  )
}

function AlertDialogFooter({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-dialog-footer"
      className={cn(
        "flex flex-col-reverse gap-2 px-4 pt-2.5 pb-1.5 group-data-[size=sm]/alert-dialog-content:grid group-data-[size=sm]/alert-dialog-content:grid-cols-2 sm:flex-row sm:flex-wrap sm:justify-end",
        className
      )}
      {...props}
    />
  )
}

function AlertDialogMedia({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-dialog-media"
      className={cn(
        "mb-2 inline-flex size-10 items-center justify-center rounded-md bg-muted sm:group-data-[size=default]/alert-dialog-content:row-span-2 *:[svg:not([class*='size-'])]:size-6",
        className
      )}
      {...props}
    />
  )
}

function AlertDialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Title>) {
  return (
    <AlertDialogPrimitive.Title
      data-slot="alert-dialog-title"
      className={cn(
        "font-heading text-base leading-snug font-semibold tracking-[-0.015em] text-foreground sm:group-data-[size=default]/alert-dialog-content:group-has-data-[slot=alert-dialog-media]/alert-dialog-content:col-start-2",
        className
      )}
      {...props}
    />
  )
}

function AlertDialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Description>) {
  return (
    <AlertDialogPrimitive.Description
      data-slot="alert-dialog-description"
      className={cn(
        "text-sm text-balance text-muted-foreground md:text-pretty *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground",
        className
      )}
      {...props}
    />
  )
}

function AlertDialogAction({
  className,
  ...props
}: React.ComponentProps<typeof Button>) {
  return (
    <Button
      data-slot="alert-dialog-action"
      className={cn(className)}
      {...props}
    />
  )
}

function AlertDialogCancel({
  className,
  variant = "outline",
  size = "default",
  ...props
}: AlertDialogPrimitive.Close.Props &
  Pick<React.ComponentProps<typeof Button>, "variant" | "size">) {
  return (
    <AlertDialogPrimitive.Close
      data-slot="alert-dialog-cancel"
      className={cn(className)}
      render={<Button variant={variant} size={size} />}
      {...props}
    />
  )
}

export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogOverlay,
  AlertDialogPortal,
  AlertDialogTitle,
  AlertDialogTrigger,
}
