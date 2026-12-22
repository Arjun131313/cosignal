"use client";

import { useState } from "react";
import { Button } from "@/components/ui";

export function CopyButton({ text, about }: { text: string; about: string }) {
  const [said, setSaid] = useState("");
  return (
    <span className="flex flex-wrap items-center gap-3">
      <Button
        type="button"
        size="sm"
        variant="secondary"
        onClick={() =>
          navigator.clipboard.writeText(text).then(
            () => setSaid("Copied"),
            () => setSaid("Could not copy. Open the loan and select the text instead."),
          )
        }
      >
        Copy as text<span className="sr-only"> for {about}</span>
      </Button>
      <span role="status" className="text-sm text-ink-600">
        {said}
      </span>
    </span>
  );
}
