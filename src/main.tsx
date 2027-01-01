import "@fontsource-variable/atkinson-hyperlegible-next";
import "@fontsource-variable/ojuju";
import { initSdk } from "@anomaorg/anoma-app-sdk";
import { StrictMode, useEffect, useState, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import { flush } from "./shop";
import { LIVE } from "./mode";
import { clearOldDemo, clearPhone, useStored } from "./store";
import { Compare } from "./ui/Compare";
import { Canopy, Logo } from "./ui/Logo";
import { OwnerScreen } from "./ui/Owner";
import { Confirm, useRepeat } from "./ui/parts";
import { PayScreen } from "./ui/Pay";
import { Join, StaffScreen } from "./ui/Staff";
import "./style.css";

const useHash = () => useSyncExternalStore(
  n => { window.addEventListener("hashchange", n); return () => window.removeEventListener("hashchange", n); },
  () => window.location.hash,
);

function Home() {
  const owner = useStored("ede2:owner");
  const staff = useStored("ede2:staff");
  return (
    <><Canopy />
    <div className="page home">
      <Logo enter />
      <h1 lang="pcm">E Don Enter</h1>
      <p className="lead">Your staff can confirm the payment without seeing your money.</p>
      <div className="stack">
        <a className="button primary" href="#/owner">{owner ? `Open ${owner.shop} as the owner` : "I own the shop"}</a>
        <a className="button staff" href="#/staff">{staff ? `Take a payment as ${staff.name}` : "I'm an attendant"}</a>
      </div>
      <a className="button secondary" href="#/compare">See what this hides</a>
      <a className="quiet" href={LIVE ? "/demo/" : "/"}>{LIVE ? "Try it with pretend money first" : "Use real money"}</a>
      {(owner || staff) && (LIVE
        ? <Confirm label="Remove this shop from this phone" yes="Remove it" onYes={clearPhone}
            question={owner ? "You will need your 12 words to get the shop and its money back." : "You will need a new invitation from the owner to take payments again."} />
        : <Confirm label="Clear demo data" yes="Clear it" question="This removes the demo shop, attendants and sales from this phone." onYes={clearPhone} />)}
    </div></>
  );
}

// Without https, someone on the same Wi-Fi could change the shop's address or read the owner's secret.
const unsafe = LIVE && !window.isSecureContext;

function App() {
  const hash = useHash();
  const [ready, setReady] = useState<"loading" | "yes" | "failed">("loading");
  useEffect(() => { initSdk().then(() => setReady("yes"), () => setReady("failed")); }, []);
  useRepeat(flush, 3000);
  const [, route, code = ""] = hash.split("/");
  return (
    <>
      <p className="demo-strip">{LIVE ? "Real money. This app is new, so use small amounts." : "Demo. Pretend money only."}</p>
      <main data-person={route === "owner" ? "owner" : route === "staff" || route === "join" ? "staff" : route === "pay" ? "customer" : undefined}>
        {unsafe && <div className="page"><h1>This address isn't secure</h1><p className="lead">Real money needs an address that starts with https. You can still try the app with pretend money.</p>
          <a className="button primary" href="/demo/">Open the demo</a></div>}
        {!unsafe && route === "compare" && <Compare />}
        {!unsafe && route !== "compare" && ready === "loading" && <div className="page"><p className="lead" role="status">Opening…</p></div>}
        {!unsafe && route !== "compare" && ready === "failed" && <div className="page"><p className="lead" role="alert">The app didn't open fully. Check your internet and reload the page.</p>
          <button className="primary" onClick={() => window.location.reload()}>Reload</button></div>}
        {!unsafe && route !== "compare" && ready === "yes" && (route === "owner" ? <OwnerScreen page={code} /> : route === "staff" ? <StaffScreen />
          : route === "join" ? <Join key={code} code={code} /> : route === "pay" ? <PayScreen key={hash} hash={hash} /> : <Home />)}
      </main>
    </>
  );
}

clearOldDemo();
createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
