// Arquivo: src/components/ui/Button.tsx
import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-sport font-bold text-sm uppercase tracking-wider transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080B12] disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]",
  {
    variants: {
      variant: {
        // Variante Principal: Rosa FutLendas oficial (#FF087F)
        neonPink:
          "bg-gradient-to-r from-[#FF087F] via-[#FF2692] to-[#FF087F] text-white shadow-[0_0_20px_rgba(255,8,127,0.45)] hover:shadow-[0_0_30px_rgba(255,8,127,0.7)] hover:brightness-110 focus-visible:ring-[#FF087F]",
        primary:
          "bg-gradient-to-r from-[#FF087F] via-[#FF2692] to-[#FF087F] text-white shadow-[0_0_20px_rgba(255,8,127,0.45)] hover:shadow-[0_0_30px_rgba(255,8,127,0.7)] hover:brightness-110 focus-visible:ring-[#FF087F]",
        // Variante Secundária: Verde-Limão oficial (#A3FF12)
        neonGreen:
          "bg-gradient-to-r from-[#A3FF12] via-[#B5FF38] to-[#A3FF12] text-[#080B12] font-black shadow-[0_0_20px_rgba(163,255,18,0.45)] hover:shadow-[0_0_30px_rgba(163,255,18,0.7)] hover:brightness-110 focus-visible:ring-[#A3FF12]",
        default:
          "bg-gradient-to-r from-[#FF087F] to-[#FF2692] text-white shadow-lg shadow-[#FF087F]/25 hover:shadow-xl hover:shadow-[#FF087F]/40 hover:brightness-110 focus-visible:ring-[#FF087F]",
        destructive:
          "bg-gradient-to-r from-[#EF4444] to-[#DC2626] text-white shadow-lg hover:shadow-[#EF4444]/30 focus-visible:ring-[#EF4444]",
        outline:
          "border-2 border-[#273244] bg-[#111722]/80 backdrop-blur-sm text-[#F4F6FA] hover:border-[#FF087F]/50 hover:bg-[#1C2635] hover:shadow-[0_0_15px_rgba(255,8,127,0.25)] focus-visible:ring-[#FF087F]",
        secondary:
          "bg-[#1C2635] text-[#F4F6FA] hover:bg-[#222E40] border border-[#273244] hover:border-[#FF087F]/30 focus-visible:ring-white/20",
        ghost:
          "text-[#9AA7B8] hover:text-[#F4F6FA] hover:bg-[#1C2635]/60 focus-visible:ring-white/20",
        link:
          "text-[#FF087F] underline-offset-4 hover:underline hover:text-[#FF2692] p-0 h-auto font-medium lowercase tracking-normal",
      },
      size: {
        default: "h-12 px-6 py-3",
        sm: "h-9 rounded-lg px-4 text-xs",
        lg: "h-14 rounded-xl px-8 text-base tracking-widest",
        icon: "h-11 w-11",
      },
    },
    defaultVariants: {
      variant: "neonPink",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
  isLoading?: boolean
  loadingText?: string
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      asChild = false,
      isLoading = false,
      loadingText,
      children,
      disabled,
      ...props
    },
    ref
  ) => {
    if (asChild) {
      return (
        <Slot
          className={cn(buttonVariants({ variant, size, className }))}
          ref={ref}
          {...props}
        >
          {children}
        </Slot>
      )
    }

    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || isLoading}
        aria-busy={isLoading}
        {...props}
      >
        {isLoading && (
          <Loader2
            className="h-4 w-4 animate-spin text-current"
            aria-hidden="true"
          />
        )}
        {isLoading && loadingText ? loadingText : children}
      </button>
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
