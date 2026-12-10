import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Spinner } from "@/shared/ui/spinner"

const buttonVariants = cva(
  "group/button relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[0.375rem] border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-[transform,box-shadow,filter,background-image,color,opacity] duration-150 outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:scale-[0.98] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-45 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary [background-image:var(--btn-primary-bg)] text-primary-foreground shadow-[var(--shadow-clerk-btn-primary)] hover:[background-image:var(--btn-primary-bg-hover)] active:not-aria-[haspopup]:[box-shadow:var(--shadow-clerk-btn-primary-active)]",
        outline:
          "bg-input-surface [background-image:var(--btn-outline-bg)] text-foreground shadow-[var(--shadow-clerk-btn-secondary)] hover:[background-image:var(--btn-outline-bg-hover)] active:not-aria-[haspopup]:[box-shadow:var(--shadow-clerk-btn-secondary-active)] aria-expanded:bg-muted aria-expanded:text-foreground",
        secondary:
          "bg-secondary [background-image:var(--btn-secondary-bg)] text-secondary-foreground shadow-[var(--shadow-clerk-btn-secondary)] hover:[background-image:var(--btn-secondary-bg-hover)] active:not-aria-[haspopup]:[box-shadow:var(--shadow-clerk-btn-secondary-active)] aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
        ghost:
          "hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:hover:bg-muted/50",
        destructive:
          "[background-image:var(--btn-destructive-bg)] text-destructive shadow-[var(--shadow-clerk-btn-secondary)] hover:[background-image:var(--btn-destructive-bg-hover)] active:not-aria-[haspopup]:[box-shadow:var(--shadow-clerk-btn-secondary-active)] focus-visible:border-destructive/40 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40",
        link: "text-primary underline-offset-4 hover:underline active:scale-100",
      },
      size: {
        default:
          "h-10 gap-2 px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        xs: "h-8 gap-1 rounded-[0.375rem] px-2.5 text-xs has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-3.5",
        sm: "h-9 gap-1.5 rounded-[0.375rem] px-3.5 text-[0.8125rem] has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-11 gap-2 px-5 has-data-[icon=inline-end]:pr-4 has-data-[icon=inline-start]:pl-4",
        icon: "size-10 rounded-[0.375rem] max-md:size-11",
        "icon-xs":
          "size-8 rounded-[0.375rem] max-md:size-10 [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm":
          "size-9 rounded-[0.375rem] max-md:size-11",
        "icon-lg": "size-11 rounded-[0.375rem]",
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
