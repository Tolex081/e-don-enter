import type { Client } from "@libsql/client";
import type { Reader } from "./server.mjs";
export const MAX_BODY: number;
export function createApi(options: {
  db: Client; perMinute?: number;
  readers?: { near: Reader; deep: Reader[]; start?: { block: number; count: number }; rest?: number; pause?: number; now?: () => number };
}): { handle(name: "send" | "read" | "notes", request: Request, ip: string): Promise<Response> };
