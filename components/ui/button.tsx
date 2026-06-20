import { type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement>;

export function Button({ className, type = "button", ...props }: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center rounded-md border border-accent/55 bg-accent px-4 py-2 text-sm font-semibold text-textPrimary transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-45",
        className,
      )}
      type={type}
      {...props}
    />
  );
}
