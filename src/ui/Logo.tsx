/** The letter E, open like a doorway, with a coin going in. Keep it the same as public/icon.svg. */
export const Logo = ({ enter = false }: { enter?: boolean }) => (
  <svg className={enter ? "logo enter" : "logo"} viewBox="0 0 64 64" aria-hidden="true">
    <rect width="64" height="64" rx="15" fill="var(--cobalt)" />
    <path fill="#fff" d="M19 10h29a5 5 0 0 1 5 5v1.5a5 5 0 0 1-5 5H26V28h9.3a10.5 10.5 0 0 0 0 8H26v6.5h22a5 5 0 0 1 5 5V49a5 5 0 0 1-5 5H19a8 8 0 0 1-8-8V18a8 8 0 0 1 8-8z" />
    <circle className="coin" cx="45" cy="32" r="7.8" fill="var(--sun)" />
  </svg>
);

const panels = ["var(--orange)", "var(--pink)", "var(--sun)", "var(--turquoise)", "var(--cobalt)"];

/** A market umbrella seen from the shade underneath it. */
export const Canopy = () => (
  <div className="canopy" aria-hidden="true">
    {/* Each panel is its own picture, so a cheap phone can move it without drawing the awning again. The still copy behind hides any gap. */}
    {[false, true].flatMap(moves => panels.map((fill, i) => {
      const x = i * 80, bend = (at: number) => 200 + (at - 200) * 0.86;
      return (
        <svg key={`${fill}${moves}`} className={moves ? "breeze" : undefined} style={moves ? { animationDelay: `${i * -0.9}s` } : undefined} viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice">
          <path fill={fill} d={`M200 -70Q${bend(x)} 0 ${x} 168a40 30 0 0 0 80 0Q${bend(x + 80)} 0 200 -70z`} />
        </svg>
      );
    }))}
  </div>
);
