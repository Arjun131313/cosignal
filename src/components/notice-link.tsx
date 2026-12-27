"use client";

import { NOTICE_ID } from "./notice-id";

/** Goes to the email notice and opens it. Before any script has loaded it still goes there, and one press opens it. */
export function NoticeLink({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <a
      href={`#${NOTICE_ID}`}
      className={className}
      onClick={() => {
        const notice = document.getElementById(NOTICE_ID);
        if (notice instanceof HTMLDetailsElement) notice.open = true;
      }}
    >
      {children}
    </a>
  );
}
