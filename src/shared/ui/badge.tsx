import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const badgeVariants = cva(
  "group/badge relative inline-flex h-5.5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-md border-0 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap transition-all focus-visible:ring-[3px] focus-visible:ring-ring/50 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:ring-2 aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default:
          "bg-sky-500/14 text-sky-800 dark:bg-sky-500/18 dark:text-sky-300",
        secondary:
          "bg-foreground/[0.07] text-foreground/80 dark:bg-white/[0.08] dark:text-foreground/85",
        subtle:
          "bg-foreground/[0.07] text-foreground/80 dark:bg-white/[0.08] dark:text-foreground/85",
        destructive:
          "bg-rose-500/14 text-rose-800 dark:bg-rose-500/18 dark:text-rose-300",
        success:
          "bg-emerald-500/14 text-emerald-800 dark:bg-emerald-500/18 dark:text-emerald-300",
        squircleNeutral:
          "bg-foreground/[0.07] text-foreground/80 dark:bg-white/[0.08] dark:text-foreground/85",
        squircleSky:
          "bg-sky-500/14 text-sky-800 dark:bg-sky-500/18 dark:text-sky-300",
        squircleViolet:
          "bg-indigo-500/14 text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-300",
        squircleAmber:
          "bg-amber-500/16 text-amber-900 dark:bg-amber-500/18 dark:text-amber-300",
        squircleEmerald:
          "bg-emerald-500/14 text-emerald-800 dark:bg-emerald-500/18 dark:text-emerald-300",
        squircleDestructive:
          "bg-rose-500/14 text-rose-800 dark:bg-rose-500/18 dark:text-rose-300",
        outline:
          "bg-foreground/[0.07] text-foreground/80 dark:bg-white/[0.08] dark:text-foreground/85",
        ghost:
          "bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
        link: "bg-transparent text-primary underline-offset-4 hover:underline",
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
