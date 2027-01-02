import "@fontsource-variable/atkinson-hyperlegible-next";
import "@fontsource-variable/ojuju";
import { initSdk } from "@anomaorg/anoma-app-sdk";
import { StrictMode, useEffect, useState, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import { flush } from "./shop";
import { LIVE } from "./mode";
import { clearOldDemo } from "./store";
import { Compare } from "./ui/Compare";
import { Home } from "./ui/Home";
import { OwnerScreen } from "./ui/Owner";
import { useRepeat } from "./ui/parts";
import { PayScreen } from "./ui/Pay";
import { PicturesScreen } from "./ui/Pictures";
import { Join, StaffScreen } from "./ui/Staff";
import "./style.css";

const useHash = () => useSyncExternalStore(
  n => { window.addEventListener("hashchange", n); return () => window.removeEventListener("hashchange", n); },
  () => window.location.hash,
);

// Without https, someone on the same Wi-Fi could change the shop's address or read the owner's secret.
const unsafe = LIVE && !window.isSecureContext;

function App() {
  const hash = useHash();
  const [ready, setReady] = useState<"loading" | "yes" | "failed">("loading");
  useEffect(() => { initSdk().then(() => setReady("yes"), () => setReady("failed")); }, []);
  useRepeat(flush, 3000);
  const [, route = "", code = ""] = hash.split("/");
  // These two need no keys, so they never wait for the rest of the app to load.
  const open = route === "compare" ? <Compare /> : !["owner", "staff", "join", "pay", "pictures"].includes(route) ? <Home /> : null;
  useEffect(() => { window.scrollTo({ top: 0 }); }, [route]);
  return (
    <>
      <p className="demo-strip">{LIVE ? "Real money. This app is new, so use small amounts." : "Demo. Pretend money only."}</p>
      <main data-person={route === "owner" ? "owner" : route === "staff" || route === "join" ? "staff" : route === "pay" || route === "pictures" ? "customer" : undefined}>
        {unsafe && <div className="page"><h1>This address isn't secure</h1><p className="lead">Real money needs an address that starts with https. You can still try the app with pretend money.</p>
          <a className="button primary" href="/demo/">Open the demo</a></div>}
        {!unsafe && open}
        {!unsafe && !open && ready === "loading" && <div className="page"><p className="lead" role="status">Opening…</p></div>}
        {!unsafe && !open && ready === "failed" && <div className="page"><p className="lead" role="alert">The app didn't open fully. Check your internet and reload the page.</p>
          <button className="primary" onClick={() => window.location.reload()}>Reload</button></div>}
        {!unsafe && !open && ready === "yes" && (route === "owner" ? <OwnerScreen page={code} /> : route === "staff" ? <StaffScreen />
          : route === "join" ? <Join key={code} code={code} /> : route === "pay" ? <PayScreen key={hash} hash={hash} /> : route === "pictures" ? <PicturesScreen /> : null)}
      </main>
    </>
  );
}

clearOldDemo();
createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
