import type { Client } from "@libsql/client";
import type { Reader } from "./server.mjs";
export const MAX_BODY: number;
export function createApi(options: {
  db: Client; perMinute?: number;
  /** Keeps the program awake until this work is done, on hosts that stop it after each answer. */
  keep?: (work: Promise<unknown>) => void;
  /** Told why a chain service could not help. */
  log?: (reason: string) => void;
  getRates?: () => Promise<{ at: number; rates: Record<string, number> }>;
  readers?: { near: Reader; deep: Reader[]; start?: { block: number; count: number }; rest?: number; pause?: number; now?: () => number };
}): { handle(name: "send" | "read" | "notes" | "rates", request: Request, ip: string): Promise<Response> };
