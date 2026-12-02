// Arquivo: src/components/ui/Input.tsx
import * as React from "react"
import { cn } from "@/lib/utils"

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean
  leftIcon?: React.ReactNode
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, error = false, leftIcon, id, ...props }, ref) => {
    return (
      <div className="relative w-full">
        {leftIcon && (
          <div
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-brandMuted transition-colors group-focus-within:text-brandPink"
            aria-hidden="true"
          >
            {leftIcon}
          </div>
        )}
        <input
          type={type}
          id={id}
          className={cn(
            "flex h-12 w-full rounded-xl border bg-[#111722]/90 px-4 py-3 text-base sm:text-base text-textPrimary placeholder:text-brandMuted font-sans",
            "transition-all duration-200 outline-none",
            leftIcon ? "pl-11" : "pl-4",
            error
              ? "border-danger focus:border-danger focus:ring-2 focus:ring-danger/30 shadow-[0_0_12px_rgba(239,68,68,0.25)]"
              : "border-brandBorder hover:border-brandBorder/80 focus:border-brandPink focus:ring-2 focus:ring-brandPink/30 focus:shadow-[0_0_15px_rgba(255,8,127,0.25)]",
            "disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-[#080B12]",
            className
          )}
          ref={ref}
          aria-invalid={error ? "true" : undefined}
          {...props}
        />
      </div>
    )
  }
)
Input.displayName = "Input"

export { Input }
