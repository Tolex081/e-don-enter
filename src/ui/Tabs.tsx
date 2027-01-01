import { useEffect } from "react";
import { Icon } from "./parts";

export type Tab = "sales" | "staff" | "prices";
const tabs = [["sales", "Sales", "list"], ["staff", "Attendants", "people"], ["prices", "Prices", "tag"]] as const;

/** `calls` counts things on a page that need the owner, so a closed page never hides a problem. */
export function Tabs({ now, calls }: { now: Tab; calls: Partial<Record<Tab, number>> }) {
  useEffect(() => { window.scrollTo({ top: 0 }); }, [now]);
  return (
    <nav className="tabs" aria-label="Your shop">
      {tabs.map(([id, text, icon]) => (
        <a key={id} href={`#/owner/${id}`} aria-current={id === now ? "page" : undefined}>
          <span className="pill"><Icon name={icon} />{!!calls[id] && <b><span className="unseen">, needs a look: </span>{calls[id]}</b>}</span>
          {text}</a>
      ))}
    </nav>
  );
}
