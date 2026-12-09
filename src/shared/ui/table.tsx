"use client"

import * as React from "react"
import { cn } from "cn"

function TableCard({ className, ...props }: React.ComponentProps<"section">) {
  return (
    <section
      data-slot="table-card"
      className={cn(
        "relative isolate flex flex-col overflow-hidden rounded-2xl bg-surface-tray p-1 ring-1 ring-border/75 shadow-[var(--shadow-clerk-tray)] [--table-cell-px:0.875rem] [--table-cell-py:0.625rem]",
        className
      )}
      {...props}
    />
  )
}

function TableCardToolbar({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="table-card-toolbar"
      className={cn(
        "flex flex-wrap items-center justify-between gap-2.5 px-3 py-2.5 sm:px-4",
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
        "flex flex-wrap items-center justify-between gap-3 px-3 py-2.5 text-xs text-foreground/70 dark:text-muted-foreground sm:px-4",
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

export {
  Table,
  TableCard,
  TableCardToolbar,
  TableCardFooter,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
}
