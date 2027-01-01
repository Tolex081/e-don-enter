// What the attendant's phone says out loud when money enters. It never says the amount, because customers can hear it.
import { load } from "./store";

export type Voice = "pcm" | "en" | "off";
export const SAYINGS: [Voice, string][] = [["pcm", "E don enter!"], ["en", "It has entered"], ["off", "Nothing"]];

let audio: AudioContext | undefined;
/** Phones stay silent until the person has touched the page, so every touch gets the sound ready. */
export function getReady() {
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume();
  } catch { /* This phone has no sound. The screen still turns green. */ }
}

function chime(from: AudioContext) {
  for (const [i, pitch] of [659.25, 987.77].entries()) {
    const at = from.currentTime + i * 0.16, tone = from.createOscillator(), loud = from.createGain();
    tone.frequency.value = pitch;
    loud.gain.setValueAtTime(0, at);
    loud.gain.linearRampToValueAtTime(0.5, at + 0.015);
    loud.gain.exponentialRampToValueAtTime(0.001, at + 0.5);
    tone.connect(loud).connect(from.destination);
    tone.start(at); tone.stop(at + 0.55);
  }
}

export function announce(voice = load("ede2:voice")) {
  const words = SAYINGS.find(([v]) => v === voice);
  if (!words || voice === "off") return;
  try {
    if (audio?.state === "running") chime(audio);
    const speech = window.speechSynthesis, say = new SpeechSynthesisUtterance(words[1]);
    const voices = speech.getVoices();
    const best = voices.find(v => /^en[-_]NG/i.test(v.lang)) ?? voices.find(v => /^en/i.test(v.lang));
    if (best) say.voice = best;
    say.lang = best?.lang ?? "en-NG";
    say.rate = 0.95;
    window.setTimeout(() => { speech.cancel(); speech.speak(say); }, 450);
  } catch { /* No speaking voice on this phone. The chime and the green screen are enough. */ }
}
