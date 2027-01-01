import type { Client } from "@libsql/client";
export function openDb(config: { url: string; authToken?: string }): Promise<Client>;
