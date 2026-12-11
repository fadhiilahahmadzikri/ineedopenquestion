"use client"

import * as React from "react"
import { cn } from "cn"

function TableCard({ className, ...props }: React.ComponentProps<"section">) {
  return (
    <section
      data-slot="table-card"
      className={cn(
        "group/table relative isolate flex flex-col overflow-hidden rounded-2xl bg-surface-tray p-1 ring-1 ring-border/75 shadow-[var(--shadow-clerk-tray)] [--section-tray-inset:0.25rem] [--section-card-px:1rem] sm:[--section-card-px:1.25rem] [--table-cell-px:1rem] sm:[--table-cell-px:1.25rem] [--table-cell-py:0.625rem]",
        className
      )}
      {...props}
    />
  )
}

function TableCardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="table-card-footer"
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 px-(--table-cell-px,1rem) py-2.5 text-xs text-muted-foreground",
        className
      )}
      {...props}
    />
  )
}

function Table({ className, ...props }: React.ComponentProps<"table">) {
  return (
    <div
      data-slot="table-container"
      className="relative w-full overflow-x-auto"
    >
      <table
        data-slot="table"
        className={cn("w-full border-separate border-spacing-0 caption-bottom text-sm", className)}
        {...props}
      />
    </div>
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      data-slot="table-header"
      className={cn("[&_tr]:border-0 [&_tr]:hover:bg-transparent", className)}
      {...props}
    />
  )
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn(
        "[&_tr>td]:bg-card [&_tr:hover>td]:bg-surface-row-hover [&_tr[data-state=selected]>td]:bg-muted [&_tr:first-child>td]:border-t [&_tr:first-child>td]:border-border/70 [&_tr:first-child>td]:shadow-[inset_0_1px_0_0_oklch(1_0_0/5%)] [&_tr:not(:last-child)>td]:border-b [&_tr:not(:last-child)>td]:border-border/55 [&_tr:last-child>td]:border-b [&_tr:last-child>td]:border-border/70 [&_tr>td:first-child]:border-l [&_tr>td:first-child]:border-border/70 [&_tr>td:last-child]:border-r [&_tr>td:last-child]:border-border/70 [&_tr:first-child>td:first-child]:rounded-tl-xl [&_tr:first-child>td:last-child]:rounded-tr-xl [&_tr:last-child>td:first-child]:rounded-bl-xl [&_tr:last-child>td:last-child]:rounded-br-xl",
        className
      )}
      {...props}
    />
  )
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn(
        "border-t bg-muted/50 font-medium [&>tr]:last:border-b-0",
        className
      )}
      {...props}
    />
  )
}

function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "group/table-row transition-colors has-aria-expanded:bg-surface-row-hover",
        className
      )}
      {...props}
    />
  )
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "h-9 px-(--table-cell-px,0.75rem) text-left align-middle text-xs font-medium tracking-tight whitespace-nowrap text-foreground/75 dark:text-muted-foreground [&:has([role=checkbox])]:pr-0",
        className
      )}
      {...props}
    />
  )
}

function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        "px-(--table-cell-px,0.75rem) py-(--table-cell-py,0.625rem) align-middle whitespace-nowrap transition-colors [&:has([role=checkbox])]:pr-0",
        className
      )}
      {...props}
    />
  )
}

function TableCaption({
  className,
  ...props
}: React.ComponentProps<"caption">) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("mt-4 text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

interface TableActionsHeadProps extends React.ComponentProps<"th"> {
  forceVisible?: boolean;
}

/**
 * Right-wall sliding table header rail: stays hidden past the right boundary at rest and
 * slides in right-to-left on table hover, keyboard focus, active selection, or touch screens.
 */
function TableActionsHead({
  className,
  children,
  forceVisible = false,
  ...props
}: TableActionsHeadProps) {
  return (
    <th
      scope="col"
      data-slot="table-actions-head"
      data-force-visible={forceVisible ? "true" : undefined}
      className={cn(
        "sticky right-0 z-20 h-9 w-3 min-w-3 p-0 text-right align-middle text-xs font-medium tracking-tight whitespace-nowrap text-foreground/75 dark:text-muted-foreground",
        className
      )}
      {...props}
    >
      <div
        data-slot="table-actions-clip"
        className="pointer-events-none absolute inset-y-0 right-0 flex items-center overflow-hidden"
      >
        <div
          data-slot="table-actions-drawer"
          className={cn(
            "pointer-events-auto flex items-center justify-end gap-1 rounded-l-lg bg-surface-tray/95 pr-4 pl-3 backdrop-blur-sm transition-[transform,opacity] duration-200 ease-out sm:pr-5",
            forceVisible
              ? "translate-x-0 opacity-100"
              : "translate-x-full opacity-0 group-hover/table:translate-x-0 group-hover/table:opacity-100 group-focus-within/table:translate-x-0 group-focus-within/table:opacity-100 [@media(hover:none)]:translate-x-0 [@media(hover:none)]:opacity-100",
          )}
        >
          {children}
        </div>
      </div>
    </th>
  )
}

interface TableActionsCellProps extends React.ComponentProps<"td"> {
  forceVisible?: boolean;
}

/**
 * Right-wall sliding row action drawer: hides off the right card edge when idle so rows
 * remain uncluttered and slides right-to-left on row hover, focus-within, open menu, or touch.
 */
function TableActionsCell({
  className,
  children,
  forceVisible = false,
  ...props
}: TableActionsCellProps) {
  return (
    <td
      data-slot="table-actions-cell"
      data-force-visible={forceVisible ? "true" : undefined}
      className={cn(
        "sticky right-0 z-10 w-3 min-w-3 bg-card p-0 text-right align-middle whitespace-nowrap transition-colors group-hover/table-row:bg-surface-row-hover group-has-aria-expanded/table-row:bg-surface-row-hover",
        className
      )}
      {...props}
    >
      <div
        data-slot="table-actions-clip"
        className="pointer-events-none absolute inset-y-0 right-0 flex items-center overflow-hidden"
      >
        <div
          data-slot="table-actions-drawer"
          className={cn(
            "pointer-events-auto flex items-center justify-end gap-1 rounded-l-xl bg-surface-row-hover/95 py-1 pr-4 pl-3 shadow-[-10px_0_18px_-8px_rgba(0,0,0,0.35)] backdrop-blur-sm transition-[transform,opacity] duration-200 ease-out sm:pr-5",
            forceVisible
              ? "translate-x-0 opacity-100"
              : "translate-x-full opacity-0 group-hover/table-row:translate-x-0 group-hover/table-row:opacity-100 group-focus-within/table-row:translate-x-0 group-focus-within/table-row:opacity-100 group-has-[[aria-expanded=true]]/table-row:translate-x-0 group-has-[[aria-expanded=true]]/table-row:opacity-100 [@media(hover:none)]:translate-x-0 [@media(hover:none)]:opacity-100",
          )}
        >
          {children}
        </div>
      </div>
    </td>
  )
}

export {
  Table,
  TableActionsCell,
  TableActionsHead,
  TableCard,
  TableCardFooter,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
}
