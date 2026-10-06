import * as React from "react";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";

export function Sheet({ open, onOpenChange, children }) {
  React.useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && open && onOpenChange) {
        onOpenChange(false);
      }
    };
    if (open) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onOpenChange]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity animate-in fade-in"
        onClick={() => onOpenChange && onOpenChange(false)}
      />
      {children}
    </div>
  );
}

export function SheetContent({ side = "left", className, children, onClose }) {
  const sideClass =
    side === "left"
      ? "left-0 top-0 h-full w-72 border-r animate-in slide-in-from-left duration-250"
      : "right-0 top-0 h-full w-72 border-l animate-in slide-in-from-right duration-250";

  return (
    <div
      className={cn(
        "fixed z-50 bg-card p-6 shadow-2xl border-border flex flex-col justify-between",
        sideClass,
        className
      )}
    >
      {onClose && (
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
        >
          <X className="h-4 w-4" />
          <span className="sr-only">Close</span>
        </button>
      )}
      {children}
    </div>
  );
}
