import type * as React from "react"
import { cn } from "cn"

type SpinnerSize = "sm" | "md" | "lg"

const SPINNER_SIZE_CLASSES: Record<SpinnerSize, string> = {
  sm: "size-3",
  md: "size-4",
  lg: "size-6",
}

const SPINNER_BLADE_INDICES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const

interface SpinnerProps extends React.HTMLAttributes<HTMLSpanElement> {
  size?: SpinnerSize
}

function Spinner({ className, size = "md", ...props }: SpinnerProps) {
  return (
    <span
      data-slot="spinner"
      role="status"
      aria-label="Loading"
      className={cn("relative inline-block shrink-0", SPINNER_SIZE_CLASSES[size], className)}
      {...props}
    >
      {SPINNER_BLADE_INDICES.map((idx) => (
        <span key={idx} className="spinner-blade" aria-hidden="true" />
      ))}
    </span>
  )
}

export { Spinner }
