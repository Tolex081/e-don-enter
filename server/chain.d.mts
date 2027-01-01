import type { Client, InStatement } from "@libsql/client";
import type { Reader } from "./server.mjs";
export function chainTables(start?: { block: number; count: number }): InStatement[];
export function createChain(o: {
  db: Client; near: Reader; deep: Reader[]; now?: () => number; rest?: number; pause?: number;
  keep?: (work: Promise<unknown>) => void;
}): { fresh(): Promise<void>; after(block: number): Promise<{ rows: unknown[]; upTo: number; more: boolean; age: number | null }> };
