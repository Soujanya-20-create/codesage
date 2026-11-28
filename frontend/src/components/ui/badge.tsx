import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium", {
  variants: {
    variant: {
      default: "bg-[var(--primary)]/15 text-[var(--primary)]",
      secondary: "bg-[var(--surface-elevated)] text-[var(--text-secondary)]",
      success: "bg-[#22C55E]/15 text-[#22C55E]",
      warning: "bg-[#F59E0B]/15 text-[#F59E0B]",
      destructive: "bg-[#EF4444]/15 text-[#EF4444]",
      outline: "border border-[var(--border)] text-[var(--text-secondary)]",
    },
  },
  defaultVariants: { variant: "default" },
});

export function Badge({ className, variant, ...props }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
