import Link from "next/link";
import { buttonClass } from "@/components/ui";

export default function NotFound() {
  return (
    <main id="main" className="mx-auto max-w-xl px-6 py-24 text-center">
      <h1 className="font-display text-3xl">Page not found</h1>
      <p className="mt-2 text-ink-700">The page may have moved, or you may not have access to it.</p>
      <Link href="/" className={buttonClass("secondary", "md", "mt-6")}>
        Go to the home page
      </Link>
    </main>
  );
}
