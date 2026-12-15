const FLAG_COLORS = ["#5A3378", "#D5B57B", "#B4532A", "#2F6B4F"] as const;

const FLAGS = Array.from({ length: 30 }, (_, i) => {
  const t = i / 29;
  const sag = Math.round(
    12 * Math.sin(Math.PI * 2 * t) * (t < 0.5 ? 1 : 0.2) + 6 * Math.sin(Math.PI * t),
  );
  return {
    id: i,
    color: FLAG_COLORS[i % 4],
    marginTop: Math.max(0, sag),
    delay: `${((i % 6) * -0.45).toFixed(2)}s`,
  };
});

/** Animated 30-flag Corsican festival bunting strung across the hero banner. */
export function BuntingGarland() {
  return (
    <div aria-hidden="true" className="relative -mt-1 h-[44px] w-full overflow-hidden">
      <svg
        viewBox="0 0 1440 24"
        preserveAspectRatio="none"
        className="absolute left-0 top-0 h-[24px] w-full"
      >
        <path
          d="M0 2 Q360 26 720 4 T1440 2"
          stroke="#FFFFFF"
          strokeWidth="1.5"
          fill="none"
          opacity="0.8"
        />
      </svg>
      <div className="absolute inset-0 flex justify-around px-[10px]">
        {FLAGS.map((flag) => (
          <span
            key={flag.id}
            className={`flag ${flag.id % 2 === 1 ? "hidden sm:block" : "block"}`}
            style={{
              marginTop: `${flag.marginTop}px`,
              width: 0,
              height: 0,
              borderLeft: "15px solid transparent",
              borderRight: "15px solid transparent",
              borderTop: `32px solid ${flag.color}`,
              animationDelay: flag.delay,
              filter: "drop-shadow(0 2px 2px rgba(0,0,0,.3))",
            }}
          />
        ))}
      </div>
    </div>
  );
}
