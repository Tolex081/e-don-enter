import type { ReactNode } from "react";

// What the market sells. All drawn for this app, in the umbrella's colours, each standing on y = 92.
const goods: Record<string, ReactNode> = {
  tomatoes: <>
    <g fill="#e23b2e"><circle cx="28" cy="44" r="14" /><circle cx="68" cy="44" r="14" /><circle cx="48" cy="34" r="15" /><circle cx="48" cy="52" r="14" /></g>
    <g fill="#ff7a66"><circle cx="43" cy="28" r="3.500" /><circle cx="23" cy="39" r="3" /><circle cx="63" cy="39" r="3" /></g>
    <path d="M42 20q6 4 6 4t7-4q-2 6-7 7-5-1-6-7z" fill="#0b8a4a" />
    <path d="M8 54h80c0 22-14 38-40 38S8 76 8 54z" fill="var(--cobalt)" />
    <path d="M12 64l9 9 9-9 9 9 9-9 9 9 9-9 9 9 9-9" fill="none" stroke="var(--sun)" strokeWidth="4" strokeLinejoin="round" /></>,
  plantain: <>
    <path d="M14 26c-2 36 20 62 62 64 9 0 11-9 3-11C50 74 34 56 30 24c-1-8-15-7-16 2z" fill="#f2b100" />
    <path d="M28 18c0 34 18 56 54 60 9 1 11-8 4-11C60 58 48 42 44 16c-1-8-16-7-16 2z" fill="var(--sun)" />
    <path d="M34 24c3 24 16 40 40 48" fill="none" stroke="#e0a000" strokeWidth="3" strokeLinecap="round" />
    <path d="M14 22q2-12 16-14l14 2-2 8z" fill="#7a5a12" /></>,
  bread: <>
    <path d="M6 48c0-18 14-26 42-26s42 8 42 26v36a8 8 0 0 1-8 8H14a8 8 0 0 1-8-8z" fill="#c8691f" />
    <path d="M15 50c0-12 11-18 33-18s33 6 33 18v28a6 6 0 0 1-6 6H21a6 6 0 0 1-6-6z" fill="#ffe2b0" />
    <g fill="#f0c582"><circle cx="32" cy="52" r="3" /><circle cx="50" cy="46" r="2.500" /><circle cx="62" cy="58" r="3.500" /><circle cx="40" cy="68" r="2.500" /><circle cx="58" cy="74" r="2.500" /></g></>,
  cloth: <>
    <rect x="6" y="66" width="84" height="26" rx="10" fill="var(--pink)" /><rect x="10" y="42" width="76" height="26" rx="10" fill="var(--turquoise)" /><rect x="14" y="18" width="68" height="26" rx="10" fill="var(--orange)" />
    <g fill="none" stroke="#fff" strokeWidth="3.500"><path d="M16 79l7-7 7 7-7 7zM38 79l7-7 7 7-7 7zM60 79l7-7 7 7-7 7z" /><circle cx="26" cy="55" r="6" /><circle cx="48" cy="55" r="6" /><circle cx="70" cy="55" r="6" /><path d="M22 36l6-9 6 9 6-9 6 9 6-9 6 9 6-9 6 9" strokeLinejoin="round" /></g></>,
  bag: <>
    <path d="M30 44V30a18 18 0 0 1 36 0v14" fill="none" stroke="var(--ink)" strokeWidth="6" strokeLinecap="round" />
    <path d="M14 38h68l7 46a8 8 0 0 1-8 8H15a8 8 0 0 1-8-8z" fill="var(--pink)" />
    <path d="M12 54h72l2 14H10z" fill="var(--sun)" />
    <path d="M18 61l7-6 7 6-7 6zM41 61l7-6 7 6-7 6zM64 61l7-6 7 6-7 6z" fill="var(--ink)" /></>,
  oil: <>
    <rect x="38" y="4" width="20" height="14" rx="4" fill="var(--cobalt)" />
    <path d="M40 18h16v8c0 6 14 8 14 22v36a8 8 0 0 1-8 8H34a8 8 0 0 1-8-8V48c0-14 14-16 14-22z" fill="#f2621a" />
    <rect x="26" y="52" width="44" height="24" fill="#fff" /><circle cx="48" cy="64" r="8" fill="var(--sun)" />
    <path d="M34 46c0-6 5-8 8-12" fill="none" stroke="#ffb083" strokeWidth="4" strokeLinecap="round" /></>,
  shoe: <>
    <path d="M6 76V46c8 5 17 3 22-6l6-8 24 24c8 7 20 6 28 12 5 4 4 8 4 8z" fill="var(--turquoise)" />
    <path d="M6 76V60c16 4 20 14 20 16zM90 76H64c0-8 8-12 16-11 8 2 10 7 10 11z" fill="#0c8f99" />
    <path d="M36 46l10-5M43 53l10-5M50 60l10-5" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
    <path d="M4 76h88v8a8 8 0 0 1-8 8H12a8 8 0 0 1-8-8z" fill="#fff" stroke="var(--ink)" strokeWidth="3" /></>,
  phone: <>
    <rect x="22" y="6" width="52" height="86" rx="10" fill="var(--ink)" /><rect x="28" y="13" width="40" height="72" rx="5" fill="var(--sun)" />
    <path d="M28 60l13-12 10 9 17-17v40a5 5 0 0 1-5 5H33a5 5 0 0 1-5-5z" fill="var(--orange)" /><circle cx="42" cy="30" r="7" fill="#fff" /></>,
};
export const names = Object.keys(goods);
export const Good = ({ name, className }: { name: string; className?: string }) =>
  <svg className={className ?? "good"} viewBox="0 0 96 96" aria-hidden="true">{goods[name]}</svg>;

const cloths = ["var(--pink)", "var(--sun)", "var(--turquoise)", "var(--orange)", "var(--cobalt)"];
/** The umbrella seen from above, turning. */
export const Brolly = ({ className = "brolly", style }: { className?: string; style?: React.CSSProperties }) => {
  const at = (i: number) => `${(100 * Math.cos((i * Math.PI) / 5)).toFixed(2)} ${(100 * Math.sin((i * Math.PI) / 5)).toFixed(2)}`;
  return (
    <svg className={className} style={style} viewBox="-112 -112 224 224" aria-hidden="true">
      {Array.from({ length: 10 }, (_, i) => <path key={i} fill={cloths[i % 5]} d={`M0 0L${at(i)}A36 36 0 0 1 ${at(i + 1)}z`} />)}
      <g stroke="rgb(23 18 63 / 0.14)" strokeWidth="1.500">{Array.from({ length: 10 }, (_, i) => <path key={i} d={`M0 0L${at(i)}`} />)}</g>
      <circle r="6" fill="#fff" />
    </svg>
  );
};
