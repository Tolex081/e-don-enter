import type { Client } from "@libsql/client";
export type Log = { eventName: string; logIndex?: number; blockNumber: bigint | string; blockTimestamp?: bigint | string; transactionHash: string; args: any };
/** One way of asking about BNB Chain. */
export type Reader = {
  head(): Promise<{ block: number; at: number }>; count(block: number): Promise<number>;
  logs(from: number, to: number): Promise<Log[]>; timeOf(block: number): Promise<number>;
};
export function startServer(options?: {
  port?: number; host?: string; file?: string; dist?: string; perMinute?: number; trustProxy?: boolean;
  getRates?: () => Promise<{ at: number; rates: Record<string, number> }>;
  readers?: { near: Reader; deep: Reader[]; start?: { block: number; count: number }; rest?: number; pause?: number; now?: () => number };
}): Promise<{ url: string; port: number; db: Client; close(): Promise<void> }>;
