import * as React from "react";
import { cn } from "@/lib/utils";
import { CheckCircle2, AlertTriangle, Info, X } from "lucide-react";

export function Toast({ message, isError = false, type = "info", onClose }) {
  if (!message) return null;

  const isSuccess = !isError && type !== "warning" && type !== "info";
  const isWarning = type === "warning";

  return (
    <div
      className={cn(
        "fixed bottom-5 right-5 z-50 flex items-center space-x-3 px-4 py-3 rounded-2xl border shadow-2xl backdrop-blur-xl animate-in slide-in-from-bottom-5 duration-200 max-w-md",
        isError
          ? "bg-rose-950/90 text-rose-200 border-rose-800/80 shadow-rose-950/40"
          : isWarning
          ? "bg-amber-950/90 text-amber-200 border-amber-800/80 shadow-amber-950/40"
          : "bg-card/95 text-foreground border-border shadow-xl"
      )}
    >
      {isError ? (
        <AlertTriangle className="h-5 w-5 text-rose-400 shrink-0" />
      ) : isWarning ? (
        <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0" />
      ) : (
        <CheckCircle2 className="h-5 w-5 text-primary shrink-0" />
      )}

      <div className="flex-1 text-xs font-medium leading-relaxed">
        {typeof message === "string" ? message : message.text}
      </div>

      {onClose && (
        <button
          onClick={onClose}
          className="rounded p-1 text-muted-foreground hover:text-foreground transition-colors"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
