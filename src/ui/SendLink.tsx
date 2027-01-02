import { useState } from "react";
import { LIVE } from "../mode";

/** For a customer who isn't in the shop. The link opens the same page as the QR code. */
export function SendLink({ link, shop, price }: { link: string; shop: string; price: string }) {
  const [copied, setCopied] = useState<boolean>();
  const text = `${LIVE ? "" : "Demo, pretend money. "}Pay ${shop} ${price} privately here: ${link}`.replaceAll("\u00a0", " ");
  const copy = async () => {
    // Copying is blocked on http:// addresses, so the link is shown to copy by hand instead.
    try { await navigator.clipboard.writeText(link); setCopied(true); } catch { setCopied(false); }
  };
  return (
    <div className="way">
      <p>Send this to a customer who isn't here. It works for 24 hours.</p>
      <a className="button primary" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">Send on WhatsApp</a>
      <div className={typeof navigator.share === "function" ? "row" : "stack"}>
        {/* Closing the share menu is not a fault, so there is nothing to report. */}
        {typeof navigator.share === "function" && <button className="secondary" onClick={() => void navigator.share({ text }).catch(() => undefined)}>Another app</button>}
        <button className="secondary" onClick={copy}>Copy link</button>
      </div>
      {copied !== undefined && <p role="status">{copied ? "Link copied." : "Press and hold the link below to copy it."}</p>}
      {copied === false && <input readOnly value={link} aria-label="Payment link" onFocus={e => e.target.select()} />}
      <p className="muted">Anyone with the link can see the shop and the price, but not who pays.</p>
    </div>
  );
}
