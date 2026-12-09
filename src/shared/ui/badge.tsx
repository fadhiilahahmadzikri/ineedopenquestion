import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const badgeVariants = cva(
  "group/badge relative inline-flex h-5.5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-md border-0 px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap shadow-[inset_0_-1px_0_0_oklch(0_0_0/8%),inset_0_1px_0_0_oklch(1_0_0/45%)] transition-all focus-visible:ring-[3px] focus-visible:ring-ring/50 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default:
          "bg-gradient-to-b from-sky-100 to-sky-200 text-sky-950 [a]:hover:from-sky-50",
        secondary:
          "bg-gradient-to-b from-slate-200 to-slate-300 text-slate-900 [a]:hover:from-slate-100",
        subtle:
          "bg-gradient-to-b from-slate-200/90 to-slate-300/90 text-slate-900",
        destructive:
          "bg-gradient-to-b from-rose-100 to-rose-200 text-rose-950",
        success:
          "bg-gradient-to-b from-emerald-100 to-emerald-200 text-emerald-950",
        squircleNeutral:
          "bg-gradient-to-b from-slate-200 to-slate-300 text-slate-900",
        squircleSky:
          "bg-gradient-to-b from-sky-100 to-sky-200 text-sky-950",
        squircleViolet:
          "bg-gradient-to-b from-violet-100 to-indigo-200 text-indigo-950",
        squircleAmber:
          "bg-gradient-to-b from-amber-100 to-amber-200 text-amber-950",
        squircleEmerald:
          "bg-gradient-to-b from-emerald-100 to-emerald-200 text-emerald-950",
        squircleDestructive:
          "bg-gradient-to-b from-rose-100 to-rose-200 text-rose-950",
        outline:
          "bg-gradient-to-b from-slate-200/90 to-slate-300/90 text-slate-900",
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
