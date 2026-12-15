import Image from "next/image";

import brandMark from "@/public/brand/fierelink-mark.png";

/** FiereLink logo: the Corsica emblem from the official logo + Bricolage Grotesque wordmark. */
export function BrandLogo({
  title,
  inverted = false,
}: {
  title: string;
  /** True on dark/purple/hero backgrounds, false on light backgrounds. */
  inverted?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-[10px]">
      {/* The emblem keeps its cream tile so the violet outline stays visible on purple backgrounds. */}
      <Image
        src={brandMark}
        alt=""
        width={40}
        height={40}
        loading="eager"
        className={`size-10 shrink-0 rounded-[10px] ${
          inverted
            ? "shadow-[0_4px_12px_rgba(0,0,0,0.25)]"
            : "ring-1 ring-primary/15"
        }`}
      />
      <span
        className={`disp text-[22px] font-extrabold ${
          inverted ? "text-white" : "text-primary"
        }`}
      >
        {title}
      </span>
    </span>
  );
}
