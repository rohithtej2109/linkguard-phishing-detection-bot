"use client";

import React from "react";
import { CheckCircle2, AlertTriangle, Info, X } from "lucide-react";

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: "success" | "error" | "info";
}

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0">
      {toasts.map((t) => {
        const border =
          t.tone === "success"
            ? "border-[#10B981]/35 bg-[#121826]/95"
            : t.tone === "error"
            ? "border-[#EF4444]/40 bg-[#121826]/95"
            : "border-[#00D1FF]/35 bg-[#121826]/95";
        const Icon =
          t.tone === "success"
            ? CheckCircle2
            : t.tone === "error"
            ? AlertTriangle
            : Info;
        const iconColor =
          t.tone === "success"
            ? "text-[#10B981]"
            : t.tone === "error"
            ? "text-[#EF4444]"
            : "text-[#00D1FF]";

        return (
          <div
            key={t.id}
            className={`flex items-start gap-3 rounded-lg border p-3.5 shadow-2xl backdrop-blur-md transition-all ${border}`}
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#F8FAFC]">{t.title}</p>
              {t.description && (
                <p className="mt-0.5 text-xs text-[#94A3B8]">{t.description}</p>
              )}
            </div>
            <button
              onClick={() => onDismiss(t.id)}
              className="rounded p-0.5 text-[#64748B] hover:bg-[#1A2234] hover:text-[#F8FAFC]"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
