import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const badgeVariants = cva(
  "group/badge relative inline-flex h-5.5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-md border-0 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ring-1 ring-inset transition-all focus-visible:ring-[3px] focus-visible:ring-ring/50 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default:
          "bg-sky-500/12 text-sky-800 ring-sky-500/25 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-400/25",
        secondary:
          "bg-slate-900/6 text-slate-700 ring-slate-900/12 dark:bg-white/[0.06] dark:text-zinc-300 dark:ring-white/10",
        subtle:
          "bg-slate-900/6 text-slate-700 ring-slate-900/12 dark:bg-white/[0.06] dark:text-zinc-300 dark:ring-white/10",
        destructive:
          "bg-rose-500/12 text-rose-800 ring-rose-500/25 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/25",
        success:
          "bg-emerald-500/12 text-emerald-800 ring-emerald-600/25 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/25",
        squircleNeutral:
          "bg-slate-900/6 text-slate-700 ring-slate-900/12 dark:bg-white/[0.06] dark:text-zinc-300 dark:ring-white/10",
        squircleSky:
          "bg-sky-500/12 text-sky-800 ring-sky-500/25 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-400/25",
        squircleViolet:
          "bg-indigo-500/12 text-indigo-800 ring-indigo-500/25 dark:bg-indigo-500/18 dark:text-indigo-300 dark:ring-indigo-400/28",
        squircleAmber:
          "bg-amber-500/14 text-amber-900 ring-amber-500/28 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/25",
        squircleEmerald:
          "bg-emerald-500/12 text-emerald-800 ring-emerald-600/25 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/25",
        squircleDestructive:
          "bg-rose-500/12 text-rose-800 ring-rose-500/25 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/25",
        outline:
          "bg-slate-900/6 text-slate-700 ring-slate-900/12 dark:bg-white/[0.06] dark:text-zinc-300 dark:ring-white/10",
        ghost:
          "bg-transparent text-muted-foreground ring-transparent hover:bg-muted hover:text-foreground",
        link: "bg-transparent text-primary ring-transparent underline-offset-4 hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  })
}

export { Badge, badgeVariants }
