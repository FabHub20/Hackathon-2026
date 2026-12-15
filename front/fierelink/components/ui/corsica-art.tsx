/**
 * Bespoke festive Corsican editorial SVG illustrations using the strict project palette
 * (#5A3378 violet, #D5B57B gold/sand, #FAF8F5 warm cream, #FFFFFF white).
 */

export function FestiveBuntingStrip({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 600 28"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={`block h-6 w-full ${className}`}
    >
      <path d="M0 3 Q150 14 300 3 T600 3" fill="none" stroke="#D5B57B" strokeWidth="2.5" />
      <polygon points="18,4 46,6 31,24" fill="#D5B57B" stroke="#000000" strokeWidth="1.2" />
      <polygon points="58,7 86,8 71,26" fill="#FFFFFF" stroke="#000000" strokeWidth="1.2" />
      <polygon points="98,8 126,9 112,26" fill="#D5B57B" stroke="#000000" strokeWidth="1.2" />
      <polygon points="140,8 168,8 154,26" fill="#F3E9D6" stroke="#000000" strokeWidth="1.2" />
      <polygon points="182,7 210,6 196,25" fill="#D5B57B" stroke="#000000" strokeWidth="1.2" />
      <polygon points="224,6 252,4 238,23" fill="#FFFFFF" stroke="#000000" strokeWidth="1.2" />
      <polygon points="266,4 294,3 280,22" fill="#D5B57B" stroke="#000000" strokeWidth="1.2" />
      <polygon points="310,4 338,6 324,24" fill="#F3E9D6" stroke="#000000" strokeWidth="1.2" />
      <polygon points="352,7 380,8 366,26" fill="#D5B57B" stroke="#000000" strokeWidth="1.2" />
      <polygon points="394,8 422,9 408,26" fill="#FFFFFF" stroke="#000000" strokeWidth="1.2" />
      <polygon points="436,8 464,8 450,26" fill="#D5B57B" stroke="#000000" strokeWidth="1.2" />
      <polygon points="478,7 506,6 492,25" fill="#F3E9D6" stroke="#000000" strokeWidth="1.2" />
      <polygon points="520,6 548,4 534,23" fill="#D5B57B" stroke="#000000" strokeWidth="1.2" />
      <polygon points="560,4 588,3 574,22" fill="#FFFFFF" stroke="#000000" strokeWidth="1.2" />
    </svg>
  );
}

/** Stylized Corsican mountains, pine forest, golden sun and village stalls silhouette. */
export function CorsicaLandscapeSvg({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 800 220"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    >
      {/* Golden Mediterranean sun + warm halo */}
      <circle cx="670" cy="64" r="44" fill="#D5B57B" opacity="0.25" />
      <circle cx="670" cy="64" r="28" fill="#D5B57B" />

      {/* Distant Corsican mountain ridge */}
      <path
        d="M0 175 L110 105 L215 150 L345 78 L465 142 L590 92 L715 145 L800 112 L800 220 L0 220 Z"
        fill="#43235C"
        opacity="0.55"
      />
      {/* Mid pine hills */}
      <path
        d="M0 190 Q160 132 320 178 T640 165 T800 182 L800 220 L0 220 Z"
        fill="#3A1D50"
        opacity="0.75"
      />

      {/* Pine & chestnut tree silhouettes */}
      <g fill="#D5B57B" opacity="0.85">
        <polygon points="75,186 89,144 103,186" />
        <polygon points="98,192 110,156 122,192" />
        <polygon points="690,188 705,142 720,188" />
        <polygon points="722,194 735,158 748,194" />
      </g>

      {/* Festive market tent silhouette */}
      <g transform="translate(525 146)">
        <polygon points="0,24 14,4 78,4 92,24" fill="#D5B57B" stroke="#000000" strokeWidth="1.5" />
        <rect x="8" y="24" width="76" height="32" fill="#FAF8F5" stroke="#000000" strokeWidth="1.5" />
        <rect x="34" y="34" width="24" height="22" rx="3" fill="#5A3378" />
      </g>

      {/* Festive bunting draped across top */}
      <path d="M0 24 Q200 58 400 24 T800 24" fill="none" stroke="#D5B57B" strokeWidth="2.5" />
      <polygon points="52,32 78,36 62,56" fill="#D5B57B" />
      <polygon points="108,40 134,42 119,62" fill="#FAF8F5" />
      <polygon points="168,42 194,42 181,62" fill="#D5B57B" />
      <polygon points="228,40 254,38 242,58" fill="#FAF8F5" />
      <polygon points="286,34 312,30 301,50" fill="#D5B57B" />
      <polygon points="452,32 478,36 462,56" fill="#FAF8F5" />
      <polygon points="512,40 538,42 523,62" fill="#D5B57B" />
      <polygon points="572,42 598,42 585,62" fill="#FAF8F5" />
    </svg>
  );
}

/** Compact illustrated poster header for Fair cards when no cover image is set. */
export function FairPosterArt({ editionLabel }: { editionLabel?: string }) {
  return (
    <div className="relative h-32 w-full overflow-hidden rounded-t-[0.8rem] border-b-[1.5px] border-text-dark bg-primary">
      <CorsicaLandscapeSvg className="absolute inset-0 h-full w-full" />
      {editionLabel && (
        <span className="absolute right-3 top-3 inline-flex items-center rounded-full border-[1.5px] border-text-dark bg-secondary px-3 py-1 text-sm font-extrabold text-text-dark">
          ★ {editionLabel}
        </span>
      )}
    </div>
  );
}
