import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Spinner } from "@/shared/ui/spinner"

const buttonVariants = cva(
  "group/button relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[0.375rem] border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none before:pointer-events-none before:absolute before:inset-0 before:bg-linear-to-b before:transition-opacity hover:before:opacity-0 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:scale-[0.98] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-45 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[var(--shadow-clerk-btn-primary)] before:from-white/18 before:to-transparent dark:before:from-white/40 dark:before:to-black/[0.06] hover:bg-primary/90",
        outline:
          "bg-background text-foreground shadow-[var(--shadow-clerk-btn-secondary)] before:from-transparent before:from-30% before:to-black/[0.04] dark:bg-[oklch(0.195_0.012_258)] dark:before:to-black/18 hover:bg-muted dark:hover:bg-[oklch(0.23_0.013_258)] aria-expanded:bg-muted aria-expanded:text-foreground",
        secondary:
          "bg-secondary text-secondary-foreground shadow-[var(--shadow-clerk-btn-secondary)] before:from-transparent before:from-30% before:to-black/[0.05] dark:before:to-black/18 hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)] aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
        ghost:
          "before:hidden hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:hover:bg-muted/50",
        destructive:
          "bg-destructive/12 text-destructive shadow-[var(--shadow-clerk-btn-secondary)] before:from-white/10 before:to-transparent hover:bg-destructive/22 focus-visible:border-destructive/40 focus-visible:ring-destructive/20 dark:bg-destructive/22 dark:hover:bg-destructive/32 dark:focus-visible:ring-destructive/40",
        link: "before:hidden text-primary underline-offset-4 hover:underline active:scale-100",
      },
      size: {
        default:
          "h-10 gap-2 px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        xs: "h-8 gap-1 rounded-[min(var(--radius-md),10px)] px-2.5 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-3.5",
        sm: "h-9 gap-1.5 rounded-[min(var(--radius-md),12px)] px-3.5 text-[0.8125rem] in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-11 gap-2 px-5 has-data-[icon=inline-end]:pr-4 has-data-[icon=inline-start]:pl-4",
        icon: "size-10 max-md:size-11",
        "icon-xs":
          "size-8 max-md:size-10 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm":
          "size-9 max-md:size-11 rounded-[min(var(--radius-md),12px)] in-data-[slot=button-group]:rounded-lg",
        "icon-lg": "size-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  loading = false,
  disabled,
  children,
  ...props
}: ButtonPrimitive.Props &
  VariantProps<typeof buttonVariants> & {
    loading?: boolean
  }) {
  const isIconSize =
    size === "icon" || size === "icon-xs" || size === "icon-sm" || size === "icon-lg"

  return (
    <ButtonPrimitive
      data-slot="button"
      disabled={Boolean(disabled || loading)}
      aria-busy={loading || undefined}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    >
      {loading && isIconSize ? (
        <Spinner className="size-4" aria-hidden="true" />
      ) : (
        <>
          {loading ? <Spinner data-icon="inline-start" aria-hidden="true" /> : null}
          {children}
        </>
      )}
    </ButtonPrimitive>
  )
}

export { Button, buttonVariants }
