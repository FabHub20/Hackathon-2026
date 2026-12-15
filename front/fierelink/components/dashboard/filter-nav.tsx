import Link from "next/link";

/** Filters of a dashboard list as clean pill links, so each filtered view has its own address. */
export function FilterNav({
  label,
  items,
}: {
  label: string;
  items: { href: string; label: string; count: number; active: boolean }[];
}) {
  return (
    <nav aria-label={label} className="mb-6">
      <ul className="flex flex-wrap gap-2.5">
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={
                item.active
                  ? "inline-flex min-h-[46px] items-center rounded-[12px] bg-primary px-4 py-2 text-base font-bold text-white no-underline shadow-[0_4px_12px_rgba(90,51,120,0.22)] hover:text-white"
                  : "inline-flex min-h-[46px] items-center rounded-[12px] border border-track bg-bg-main px-4 py-2 text-base font-bold text-text-dark no-underline shadow-[0_2px_8px_rgba(60,30,10,0.04)] hover:border-primary hover:bg-violet-soft hover:text-primary"
              }
            >
              {`${item.label} (${item.count})`}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
