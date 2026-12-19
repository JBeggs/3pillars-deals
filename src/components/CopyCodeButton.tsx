"use client";

import { useState } from "react";

type CopyCodeButtonProps = {
  code: string;
};

export function CopyCodeButton({ code }: CopyCodeButtonProps) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setStatus("copied");
      window.setTimeout(() => setStatus("idle"), 1600);
    } catch (error) {
      console.error("Could not copy promo code:", error);
      setStatus("failed");
    }
  }

  const label =
    status === "copied" ? "Copied" : status === "failed" ? "Copy failed" : "Copy code";

  return (
    <button
      type="button"
      onClick={copyCode}
      className="min-h-11 shrink-0 rounded-md border border-line bg-background px-3 py-2 text-sm font-medium text-foreground hover:border-accent"
    >
      {label}
    </button>
  );
}
