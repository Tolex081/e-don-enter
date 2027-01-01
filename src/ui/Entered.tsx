const colours = ["var(--sun)", "var(--pink)", "var(--turquoise)", "var(--orange)", "#fff"];

/** The logo's coin, landed. It carries the tick, so the answer is clear without any movement or colour. */
export const Coin = () => (
  <svg className="coin-in" viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="32" r="31" fill="var(--sun)" />
    <circle cx="32" cy="32" r="25.500" fill="none" stroke="var(--ink)" strokeOpacity="0.16" strokeWidth="2" />
    <path d="M19 33.500l9 9L45.500 23" fill="none" stroke="var(--ink)" strokeWidth="6.500" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** Scraps of the umbrella thrown up when money lands. Nothing shows for people who ask for less movement. */
export const Confetti = () => (
  <div className="confetti" aria-hidden="true">
    {Array.from({ length: 30 }, (_, i) => {
      // Spread evenly around an upward fan, each a little different, and the same every time.
      const angle = (-170 + (160 * i) / 29) * (Math.PI / 180), far = 34 + ((i * 37) % 30);
      return <i key={i} className={i % 3 === 0 ? "dot" : undefined} style={{
        background: colours[i % 5], animationDelay: `${480 + ((i * 53) % 120)}ms`,
        "--x": `${(Math.cos(angle) * far).toFixed(1)}vmin`, "--y": `${(Math.sin(angle) * far * 0.62).toFixed(1)}vmin`, "--turn": `${((i * 97) % 540) - 270}deg`,
      } as React.CSSProperties} />;
    })}
  </div>
);
