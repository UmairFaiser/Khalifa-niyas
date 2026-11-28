import { notFound } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Design labs (bookmark card designer, scatter field, break harness, dialog
 * demo) are tools, not product pages. They stay usable with `next dev` and
 * return 404 in a production build so they are never published.
 */
export default function LabsLayout({ children }: { children: ReactNode }) {
  if (process.env.NODE_ENV === "production") notFound();
  return children;
}
