"use client";

import React from "react";
import { ShieldAlert, RefreshCw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen bg-[#0B0F17] text-[#F8FAFC] flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-[#EF4444]/35 bg-[#121826] p-7 text-center shadow-2xl">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10">
          <ShieldAlert className="h-6 w-6 text-[#EF4444]" />
        </div>
        <h2 className="mt-4 text-lg font-semibold text-[#F8FAFC]">
          LinkGuard Console Interrupted
        </h2>
        <p className="mt-2 text-xs text-[#94A3B8] break-words">
          {error?.message || "An unexpected client error occurred."}
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#00D1FF] px-4 py-2 text-xs font-semibold text-[#0B0F17] hover:bg-[#38BDF8]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Reload Console
        </button>
      </div>
    </div>
  );
}
