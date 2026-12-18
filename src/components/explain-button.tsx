"use client";

import { useState } from "react";
import { buttonClass } from "@/components/ui";

/**
 * Buttons are never disabled (the demonstration's rule). If something is
 * missing, pressing the button says what, instead of doing nothing.
 */
export function ExplainButton({
  onClick,
  onBlocked,
  missing,
  variant = "primary",
  children,
}: {
  onClick: () => void;
  onBlocked?: () => void;
  missing: string | null;
  variant?: "primary" | "secondary";
  children: React.ReactNode;
}) {
  const [shown, setShown] = useState<string | null>(null);
  return (
    <div className="grid justify-items-start gap-2">
      <button
        type="button"
        className={buttonClass(variant)}
        onClick={() => {
          if (missing) {
            setShown(missing);
            onBlocked?.();
          } else {
            setShown(null);
            onClick();
          }
        }}
      >
        {children}
      </button>
      {shown && missing && (
        <p role="alert" className="text-sm text-rust-700">
          {missing}
        </p>
      )}
    </div>
  );
}

