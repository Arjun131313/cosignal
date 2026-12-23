"use client";

import type { ComponentProps } from "react";

/**
 * A photo at the top of a page, loaded first. It is a client component on
 * purpose: React adds a download hint for every eager <img> in a server
 * component, and those hints also fire when a link to that page is prefetched,
 * so other pages were downloading photos they never show.
 */
export function EagerPhoto({ alt, ...rest }: ComponentProps<"img"> & { alt: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img {...rest} alt={alt} loading="eager" fetchPriority="high" />;
}
