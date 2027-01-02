// Carries the picture code's messages between the two phones. The secret part is in core/pictures.ts.
import { answerHello, MEET, newCode, sayHello, type Code } from "../core/pictures";
import { LIVE } from "../mode";
import { poll, post, publicChannel } from "./relay";

/** After this the attendant's phone shows new pictures, and guesses at the old ones are worth nothing. */
export const CODE_LIFE_MS = 5 * 60_000;
/** Each answer is one guess for someone who doesn't know the pictures, so a code gives only a few. */
export const MAX_ANSWERS = 4;
const WINDOW_MS = 5 * 60_000;

// Mailboxes change with the time, so they never fill up. The attendant also listens one step either side, as two phones' clocks differ.
const mailbox = (code: Code, step: number) => publicChannel(`pictures:${LIVE ? "live" : "demo"}:${Math.floor(Date.now() / WINDOW_MS) + step}:${code.slice(0, MEET).join("")}`);

/** The attendant's side. Call `listen` again and again while the pictures are on the screen. */
export function offer() {
  let code = newCode(), made = Date.now(), answers = 0;
  const read = new Map<string, number>();
  return {
    code: () => code,
    async listen(request: string) {
      if (answers >= MAX_ANSWERS || Date.now() - made > CODE_LIFE_MS) { code = newCode(); made = Date.now(); answers = 0; read.clear(); }
      const boxes = [-1, 0, 1].map(step => mailbox(code, step)), logs = await poll(boxes);
      for (const [i, box] of boxes.entries()) {
        const log = logs[i] ?? [], from = read.get(box);
        read.set(box, log.length);
        // What was there before these pictures were on the screen can't be about them.
        for (const e of from === undefined ? [] : log.slice(from)) {
          const reply = answers < MAX_ANSWERS && answerHello(code, box, e.blob, request);
          if (reply) { answers++; await post(box, reply); }
        }
      }
    },
  };
}

const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

/** The customer's side. Returns null if no phone answers to these pictures. Throws if the relay can't be reached. */
export async function lookUp(code: Code, patience = 12_000): Promise<string | null> {
  const box = mailbox(code, 0), hello = sayHello(code, box), until = Date.now() + patience;
  await post(box, hello.blob);
  const done = new Set<number>();
  let reached = false;
  while (Date.now() < until) {
    await wait(700);
    const log = await poll([box]).then(([l = []]) => { reached = true; return l; }, () => []);
    for (const e of log) {
      if (done.has(e.seq) || !hello.isMine(e.blob)) continue;
      done.add(e.seq);
      const found = hello.open(e.blob);
      if (typeof found === "string") return found;
      // Someone sending many answers is guessing, and could be trying to send this customer to the wrong shop.
      if (done.size >= MAX_ANSWERS) return null;
    }
  }
  if (!reached) throw new Error("Can't connect");
  return null;
}
