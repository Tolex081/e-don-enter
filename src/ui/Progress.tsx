import { useEffect, useState } from "react";
import { heard, type Hint } from "../pay/hints";
import { useRepeat } from "./parts";

const ago = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return s < 2 ? "just now" : s < 60 ? `${s} seconds ago` : `${Math.floor(s / 60)} min ago`;
};

/** What has happened so far. Only the last step comes from the money itself. */
export function Progress({ address, since, checked }: { address: string; since: number; checked?: number }) {
  const [hints, setHints] = useState<Set<Hint>>(new Set());
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  useRepeat(async () => {
    if (!hints.has("paying")) await heard(address).then(setHints, () => undefined);
  }, 2000);
  const paying = hints.has("paying"), opened = paying || hints.has("opened");
  const waited = Math.max(0, Math.floor((now - since) / 1000));
  const steps = [["Customer scanned the code", opened], ["Customer went to pay", paying], ["Money entered", false]] as const;
  const at = steps.findIndex(([, done]) => !done);
  return (
    <div className="progress">
      <ol className="stages">
        {steps.map(([text, done], i) => (
          <li key={text} className={done ? "done" : undefined} aria-current={i === at ? "step" : undefined}>
            {text}<span>{done ? "Done" : i === 2 ? "Checking" : i === at ? "Waiting" : ""}</span></li>
        ))}
      </ol>
      <p className="muted">{checked ? `Last checked ${ago(now - checked)}. ` : ""}Waiting for {Math.floor(waited / 60)}:{String(waited % 60).padStart(2, "0")}.</p>
    </div>
  );
}
