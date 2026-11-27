// Arquivo: src/components/ui/Badge.tsx
import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center rounded-lg border px-2.5 py-0.5 text-xs font-sport font-bold uppercase tracking-wider transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#FF087F] focus:ring-offset-2 shadow-sm active:scale-95",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-gradient-to-r from-[#FF087F] to-[#FF2692] text-white shadow-[#FF087F]/20",
        pink:
          "border-transparent bg-gradient-to-r from-[#FF087F] to-[#FF2692] text-white shadow-[#FF087F]/20",
        lime:
          "border-transparent bg-gradient-to-r from-[#A3FF12] to-[#B5FF38] text-[#080B12] font-black shadow-[#A3FF12]/20",
        secondary:
          "border-[#273244] bg-[#1C2635] text-[#9AA7B8] hover:text-[#F4F6FA]",
        destructive:
          "border-transparent bg-gradient-to-r from-[#EF4444] to-[#DC2626] text-white shadow-red-500/20",
        outline: 
          "text-[#F4F6FA] border-[#273244] bg-[#111722]/60 hover:bg-[#1C2635] hover:border-[#FF087F]/40",
        success:
          "border-transparent bg-gradient-to-r from-[#22C55E] to-[#16A34A] text-white shadow-emerald-500/20",
        warning:
          "border-transparent bg-gradient-to-r from-[#F59E0B] to-[#D97706] text-[#080B12] font-black shadow-amber-500/20",
        info:
          "border-transparent bg-gradient-to-r from-[#38BDF8] to-[#0284C7] text-white shadow-cyan-500/20",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }