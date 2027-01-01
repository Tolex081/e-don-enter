import QRCode from "qrcode";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { formatAmount } from "../core/amount";
import { TOKENS, type Symbol } from "../core/tokens";

const paths = {
  pause: "M9 6v12M15 6v12",
  play: "M8 5.500v13l10.500-6.500z",
  list: "M6 3.500h12v17l-3-2-3 2-3-2-3 2zM9.500 8.500h5M9.500 12.500h5",
  people: "M9 11a3.500 3.500 0 100-7 3.500 3.500 0 000 7zM2.500 20a6.500 6.500 0 0113 0M16 4.500a3.500 3.500 0 010 6.200M18.500 14.200a6.500 6.500 0 013 5.800",
  tag: "M3.500 11.500v-8h8l9 9-8 8zM8 8h.01",
  del: "M9 5.500h12v13H9L3 12zM12.500 9.500l5 5M17.500 9.500l-5 5",
  check: "M4 12.5l5.5 5.5L20 7",
  short: "M12 7v6M12 17h.01M12 3a9 9 0 100 18 9 9 0 000-18z",
  stop: "M7 7l10 10M17 7L7 17",
  offline: "M3 3l18 18M8.5 15.5a5 5 0 017 0M5 12a10 10 0 014-2.4M19 12a10 10 0 00-5-2.7M12 19h.01",
  back: "M15 5l-7 7 7 7",
  eye: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5z",
  hidden: "M4 4l16 16M9.5 6A9 9 0 0112 5.5C18 5.5 21.5 12 21.5 12a16 16 0 01-2.700 3.400M6 8a16 16 0 00-3.5 4S6 18.5 12 18.5a9 9 0 004-1",
};
export const Icon = ({ name }: { name: keyof typeof paths }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name]} /></svg>
);

export const money = (units: bigint, symbol: Symbol) =>
  `${formatAmount(units, TOKENS[symbol].decimals)}\u00a0${symbol}`;

export const go = (hash: string) => { window.location.hash = hash; };

/** The coloured top of every screen, with the umbrella's edge hanging from it. Each person has their own colour. */
export function TopBar({ title, back, children }: { title: string; back?: string; children?: ReactNode }) {
  return (
    <header className="topbar">
      <div className="inside">
        <div className="title">
          {back !== undefined && <a className="back" href={back} aria-label="Go back"><Icon name="back" /></a>}
          <h1>{title}</h1>
        </div>
        {children}
      </div>
    </header>
  );
}

/** A person's first letter in their own umbrella colour, so an owner can tell attendants apart quickly. */
export const Badge = ({ name, n }: { name: string; n: number }) =>
  <span className={`badge c${n % 5}`} aria-hidden="true">{[...name][0]?.toUpperCase()}</span>;

export function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {error && <span className="error" role="alert">{error}</span>}
    </label>
  );
}

export function Qr({ link, label, children }: { link: string; label: string; children: ReactNode }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let live = true;
    void QRCode.toString(link, { type: "svg", errorCorrectionLevel: "L", margin: 2, color: { dark: "#14183d" } })
      .then(s => { if (live) setSvg(s); });
    return () => { live = false; };
  }, [link]);
  return (
    <figure className="qr">
      <div role="img" aria-label={label} dangerouslySetInnerHTML={{ __html: svg }} />
      <figcaption>{children}</figcaption>
    </figure>
  );
}

/** Asks once more, in place, before something that cannot be undone. */
export function Confirm({ label, question, yes, onYes }: {
  label: string; question: string; yes: string; onYes: () => void;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <button className="quiet" onClick={() => setAsking(true)}>{label}</button>;
  return (
    <div className="confirm" role="group" aria-label={label}>
      <p>{question}</p>
      <div className="row">
        <button className="secondary" onClick={() => setAsking(false)} autoFocus>Go back</button>
        <button className="secondary" onClick={onYes}>{yes}</button>
      </div>
    </div>
  );
}

/** Runs `look` now and every `ms`, one at a time, until the screen closes. */
export function useRepeat(look: () => Promise<void>, ms: number) {
  const latest = useRef(look);
  latest.current = look;
  useEffect(() => {
    let live = true;
    let timer = 0;
    const run = async () => {
      // A phone in a pocket has nobody to tell, so it stops asking until someone looks again.
      if (!document.hidden) await latest.current();
      if (live) timer = window.setTimeout(run, ms);
    };
    void run();
    return () => { live = false; window.clearTimeout(timer); };
  }, [ms]);
}
