"use client"

import * as React from "react"
import { Menu as MenuPrimitive } from "@base-ui/react/menu"
import { cn } from "cn"
import { ChevronRightIcon, CheckIcon } from "lucide-react"
import { Spinner } from "@/shared/ui/spinner"

interface DropdownMenuAsyncContextValue {
  beginPending: () => void
  endPending: () => void
  closeMenu: () => void
}

const DropdownMenuAsyncContext = React.createContext<DropdownMenuAsyncContextValue | null>(null)

function DropdownMenu({
  onOpenChange,
  actionsRef,
  ...props
}: MenuPrimitive.Root.Props) {
  const internalActionsRef = React.useRef<MenuPrimitive.Root.Actions | null>(null)
  const [pendingCount, setPendingCount] = React.useState(0)

  const composedActionsRef = React.useMemo<
    React.RefObject<MenuPrimitive.Root.Actions | null>
  >(
    () => ({
      get current() {
        return internalActionsRef.current
      },
      set current(nextActions) {
        internalActionsRef.current = nextActions
        if (actionsRef) {
          actionsRef.current = nextActions
        }
      },
    }),
    [actionsRef]
  )

  const contextValue = React.useMemo<DropdownMenuAsyncContextValue>(
    () => ({
      beginPending: () => setPendingCount((count) => count + 1),
      endPending: () => setPendingCount((count) => Math.max(0, count - 1)),
      closeMenu: () => internalActionsRef.current?.close(),
    }),
    []
  )

  const handleOpenChange: NonNullable<MenuPrimitive.Root.Props["onOpenChange"]> = (
    nextOpen,
    eventDetails
  ) => {
    if (!nextOpen && pendingCount > 0) {
      if (
        eventDetails.reason !== "escape-key" &&
        eventDetails.reason !== "imperative-action"
      ) {
        eventDetails.cancel()
        return
      }
    }
    onOpenChange?.(nextOpen, eventDetails)
  }

  return (
    <DropdownMenuAsyncContext.Provider value={contextValue}>
      <MenuPrimitive.Root
        data-slot="dropdown-menu"
        actionsRef={composedActionsRef}
        onOpenChange={handleOpenChange}
        {...props}
      />
    </DropdownMenuAsyncContext.Provider>
  )
}

function DropdownMenuPortal({ ...props }: MenuPrimitive.Portal.Props) {
  return <MenuPrimitive.Portal data-slot="dropdown-menu-portal" {...props} />
}

function DropdownMenuTrigger({ ...props }: MenuPrimitive.Trigger.Props) {
  return <MenuPrimitive.Trigger data-slot="dropdown-menu-trigger" {...props} />
}

function DropdownMenuContent({
  align = "start",
  alignOffset = 0,
  side = "bottom",
  sideOffset = 4,
  className,
  ...props
}: MenuPrimitive.Popup.Props &
  Pick<
    MenuPrimitive.Positioner.Props,
    "align" | "alignOffset" | "side" | "sideOffset"
  >) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Positioner
        className="isolate z-50 outline-none"
        align={align}
        alignOffset={alignOffset}
        side={side}
        sideOffset={sideOffset}
      >
        <MenuPrimitive.Popup
          data-slot="dropdown-menu-content"
          className={cn("z-50 max-h-(--available-height) w-(--anchor-width) min-w-32 origin-(--transform-origin) overflow-x-hidden overflow-y-auto rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 outline-none data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:overflow-hidden data-closed:fade-out-0 data-closed:zoom-out-95", className )}
          {...props}
        />
      </MenuPrimitive.Positioner>
    </MenuPrimitive.Portal>
  )
}

function DropdownMenuGroup({ ...props }: MenuPrimitive.Group.Props) {
  return <MenuPrimitive.Group data-slot="dropdown-menu-group" {...props} />
}

function DropdownMenuLabel({
  className,
  inset,
  ...props
}: MenuPrimitive.GroupLabel.Props & {
  inset?: boolean
}) {
  return (
    <MenuPrimitive.GroupLabel
      data-slot="dropdown-menu-label"
      data-inset={inset}
      className={cn(
        "px-1.5 py-1 text-xs font-medium text-muted-foreground data-inset:pl-7",
        className
      )}
      {...props}
    />
  )
}

type DropdownMenuItemClickEvent = Parameters<
  NonNullable<MenuPrimitive.Item.Props["onClick"]>
>[0]

interface DropdownMenuItemProps extends MenuPrimitive.Item.Props {
  inset?: boolean
  variant?: "default" | "destructive"
  icon?: React.ReactNode
  trailing?: React.ReactNode
  pending?: boolean
  pendingLabel?: string
  onAsyncClick?: (event: DropdownMenuItemClickEvent) => Promise<unknown> | unknown
}

function DropdownMenuItem({
  className,
  inset,
  variant = "default",
  icon,
  trailing,
  pending,
  pendingLabel = "Memproses...",
  onAsyncClick,
  onClick,
  closeOnClick,
  disabled,
  children,
  ...props
}: DropdownMenuItemProps) {
  const menuCtx = React.useContext(DropdownMenuAsyncContext)
  const mountedRef = React.useRef(true)
  const [internalPending, setInternalPending] = React.useState(false)

  React.useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const isPending = Boolean(pending || internalPending)
  const hasAsyncLifecycle =
    onAsyncClick !== undefined ||
    pending !== undefined ||
    icon !== undefined ||
    trailing !== undefined

  const handleClick = async (event: DropdownMenuItemClickEvent) => {
    if (isPending) {
      event.preventDefault()
      return
    }
    onClick?.(event)
    if (event.defaultPrevented || !onAsyncClick) return

    const result = onAsyncClick(event)
    if (
      result !== null &&
      result !== undefined &&
      typeof (result as PromiseLike<unknown>).then === "function"
    ) {
      setInternalPending(true)
      menuCtx?.beginPending()
      try {
        await result
      } finally {
        if (mountedRef.current) {
          setInternalPending(false)
        }
        menuCtx?.endPending()
        menuCtx?.closeMenu()
      }
      return
    }

    if (closeOnClick ?? true) {
      menuCtx?.closeMenu()
    }
  }

  return (
    <MenuPrimitive.Item
      data-slot="dropdown-menu-item"
      data-inset={inset}
      data-variant={variant}
      data-pending={isPending ? "true" : undefined}
      aria-busy={isPending || undefined}
      disabled={Boolean(disabled || isPending)}
      closeOnClick={
        closeOnClick ?? (onAsyncClick !== undefined || pending !== undefined ? false : true)
      }
      onClick={onAsyncClick ? (event) => void handleClick(event) : onClick}
      className={cn(
        "group/dropdown-menu-item relative flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground not-data-[variant=destructive]:focus:**:text-accent-foreground data-inset:pl-7 data-[variant=destructive]:text-destructive data-[variant=destructive]:focus:bg-destructive/10 data-[variant=destructive]:focus:text-destructive dark:data-[variant=destructive]:focus:bg-destructive/20 data-disabled:pointer-events-none data-disabled:opacity-50 data-[pending=true]:opacity-90 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 data-[variant=destructive]:*:[svg]:text-destructive",
        className
      )}
      {...props}
    >
      {hasAsyncLifecycle ? (
        <>
          {icon}
          <span className="min-w-0 flex-1 truncate">
            {isPending ? pendingLabel : children}
          </span>
          {isPending ? (
            <Spinner
              data-slot="dropdown-menu-item-spinner"
              className="ml-auto size-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          ) : (
            trailing
          )}
        </>
      ) : (
        children
      )}
    </MenuPrimitive.Item>
  )
}

function DropdownMenuSub({ ...props }: MenuPrimitive.SubmenuRoot.Props) {
  return <MenuPrimitive.SubmenuRoot data-slot="dropdown-menu-sub" {...props} />
}

function DropdownMenuSubTrigger({
  className,
  inset,
  children,
  ...props
}: MenuPrimitive.SubmenuTrigger.Props & {
  inset?: boolean
}) {
  return (
    <MenuPrimitive.SubmenuTrigger
      data-slot="dropdown-menu-sub-trigger"
      data-inset={inset}
      className={cn(
        "flex cursor-default items-center gap-1.5 rounded-md px-1.5 py-1 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground not-data-[variant=destructive]:focus:**:text-accent-foreground data-inset:pl-7 data-popup-open:bg-accent data-popup-open:text-accent-foreground data-open:bg-accent data-open:text-accent-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    >
      {children}
      <ChevronRightIcon className="ml-auto" />
    </MenuPrimitive.SubmenuTrigger>
  )
}

function DropdownMenuSubContent({
  align = "start",
  alignOffset = -3,
  side = "right",
  sideOffset = 0,
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuContent>) {
  return (
    <DropdownMenuContent
      data-slot="dropdown-menu-sub-content"
      className={cn("w-auto min-w-[96px] rounded-lg bg-popover p-1 text-popover-foreground shadow-lg ring-1 ring-foreground/10 duration-100 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95", className )}
      align={align}
      alignOffset={alignOffset}
      side={side}
      sideOffset={sideOffset}
      {...props}
    />
  )
}

function DropdownMenuCheckboxItem({
  className,
  children,
  checked,
  inset,
  ...props
}: MenuPrimitive.CheckboxItem.Props & {
  inset?: boolean
}) {
  return (
    <MenuPrimitive.CheckboxItem
      data-slot="dropdown-menu-checkbox-item"
      data-inset={inset}
      className={cn(
        "relative flex cursor-default items-center gap-1.5 rounded-md py-1 pr-8 pl-1.5 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground focus:**:text-accent-foreground data-inset:pl-7 data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      checked={checked}
      {...props}
    >
      <span
        className="pointer-events-none absolute right-2 flex items-center justify-center"
        data-slot="dropdown-menu-checkbox-item-indicator"
      >
        <MenuPrimitive.CheckboxItemIndicator>
          <CheckIcon
          />
        </MenuPrimitive.CheckboxItemIndicator>
      </span>
      {children}
    </MenuPrimitive.CheckboxItem>
  )
}

function DropdownMenuRadioGroup({ ...props }: MenuPrimitive.RadioGroup.Props) {
  return (
    <MenuPrimitive.RadioGroup
      data-slot="dropdown-menu-radio-group"
      {...props}
    />
  )
}

function DropdownMenuRadioItem({
  className,
  children,
  inset,
  ...props
}: MenuPrimitive.RadioItem.Props & {
  inset?: boolean
}) {
  return (
    <MenuPrimitive.RadioItem
      data-slot="dropdown-menu-radio-item"
      data-inset={inset}
      className={cn(
        "relative flex cursor-default items-center gap-1.5 rounded-md py-1 pr-8 pl-1.5 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground focus:**:text-accent-foreground data-inset:pl-7 data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    >
      <span
        className="pointer-events-none absolute right-2 flex items-center justify-center"
        data-slot="dropdown-menu-radio-item-indicator"
      >
        <MenuPrimitive.RadioItemIndicator>
          <CheckIcon
          />
        </MenuPrimitive.RadioItemIndicator>
      </span>
      {children}
    </MenuPrimitive.RadioItem>
  )
}

function DropdownMenuSeparator({
  className,
  ...props
}: MenuPrimitive.Separator.Props) {
  return (
    <MenuPrimitive.Separator
      data-slot="dropdown-menu-separator"
      className={cn("-mx-1 my-1 h-px bg-border", className)}
      {...props}
    />
  )
}

function DropdownMenuShortcut({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="dropdown-menu-shortcut"
      className={cn(
        "ml-auto text-xs tracking-widest text-muted-foreground group-focus/dropdown-menu-item:text-accent-foreground",
        className
      )}
      {...props}
    />
  )
}

export {
  DropdownMenu,
  DropdownMenuPortal,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
}
