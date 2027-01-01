import { useMemo, useState } from "react";
import { secretFrom, wordsOf } from "../core/words";
import { restoreShop } from "../shop";
import { load, save, type Owner } from "../store";
import { Field, TopBar } from "./parts";

/** Real money only. Nobody can be invited until the owner has written the words down. */
export function SaveWords({ owner }: { owner: Owner }) {
  const words = useMemo(() => wordsOf(owner.master), [owner.master]);
  const [checking, setChecking] = useState(false);
  const [typed, setTyped] = useState(["", ""]);
  const [wrong, setWrong] = useState(false);
  const [ask] = useState(() => {
    const first = Math.floor(Math.random() * 6);
    return [first, 6 + Math.floor(Math.random() * 6)];
  });
  if (!checking)
    return (
      <><TopBar title="Write down your 12 words" back="#/" />
        <div className="page">
          <p className="lead">These words are the only way to get your shop's money back if you lose this phone. Write them on paper, in this order.</p>
          <ol className="words">{words.map((w, i) => <li key={i}>{w}</li>)}</ol>
          <p className="note">Anyone who has these words can take your money. Don't photograph them or send them to anyone, including your attendants.</p>
          <button className="primary" onClick={() => setChecking(true)}>I have written them down</button>
        </div></>
    );
  const check = (e: React.FormEvent) => {
    e.preventDefault();
    if (ask.every((n, i) => typed[i]!.trim().toLowerCase() === words[n])) save("ede2:owner", { ...load("ede2:owner")!, saved: true });
    else setWrong(true);
  };
  return (
    <><TopBar title="Check your words" back="#/" />
      <form className="page" onSubmit={check} noValidate>
        <p className="lead">Look at your paper and type these two words.</p>
        {ask.map((n, i) => (
          <Field key={n} label={`Word ${n + 1}`}>
            <input value={typed[i]} autoCapitalize="none" autoComplete="off" spellCheck={false} autoFocus={i === 0}
              onChange={e => { setTyped(typed.map((t, j) => (j === i ? e.target.value : t))); setWrong(false); }} />
          </Field>
        ))}
        {wrong && <p className="error" role="alert">Those don't match. Check your paper, or look at the words again.</p>}
        <button className="primary" type="submit">Finish</button>
        <button className="quiet" type="button" onClick={() => { setChecking(false); setWrong(false); }}>Show the words again</button>
      </form></>
  );
}

export function Restore({ onBack }: { onBack: () => void }) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const restore = async (e: React.FormEvent) => {
    e.preventDefault();
    const master = secretFrom(text);
    if (!master) return setError("Those words don't work. Check the spelling and the order. There should be 12.");
    setBusy(true);
    window.history.replaceState(null, "", "#/owner/sales");
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    await restoreShop(master).catch(() => { setError("Can't connect right now. Check your internet, then try again."); setBusy(false); });
  };
  return (
    <><TopBar title="Bring back my shop" back="#/" />
      <form className="page" onSubmit={restore} noValidate>
        <Field label="Your 12 words, in order" error={error}>
          <textarea rows={4} value={text} autoCapitalize="none" autoComplete="off" spellCheck={false} autoFocus
            onChange={e => { setText(e.target.value); setError(undefined); }} />
        </Field>
        <button className="primary" type="submit" disabled={busy}>{busy ? "Looking for your shop…" : "Bring back my shop"}</button>
        <button className="quiet" type="button" onClick={onBack}>Set up a new shop instead</button>
      </form></>
  );
}
