import { PublicPage } from "@/components/site-chrome";
import { EvidenceBadge, Photo } from "@/components/market/primitives";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <PublicPage>
      <div className="wrap grid gap-12 py-10 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-20 lg:py-16">
        <div className="mx-auto w-full max-w-md lg:mx-0">{children}</div>
        <aside className="relative hidden min-h-[36rem] overflow-hidden rounded-2xl lg:block" aria-label="How records work">
          <div className="absolute inset-0">
            <Photo stem="hero-roofs" size="lg" alt="" />
          </div>
          <div className="absolute inset-x-6 bottom-6 rounded-xl bg-white p-6 shadow-[var(--shadow-lift)]">
            <p className="font-display text-lg text-ink-900">Every figure says how we know it.</p>
            <ul className="mt-4 grid gap-3 text-sm text-ink-700">
              <li className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <EvidenceBadge evidence="self" /> One side entered it.
              </li>
              <li className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <EvidenceBadge evidence="both" /> Operator and investor each confirmed it.
              </li>
              <li className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <EvidenceBadge evidence="verified" /> Checked against another source.
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </PublicPage>
  );
}
