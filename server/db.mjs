// The same SQL runs on a file on this computer and on Turso when the site is online.
export async function openDb({ url = ":memory:", authToken } = {}) {
  const { createClient } = await (/^(file:|:memory:)/.test(url) ? import("@libsql/client") : import("@libsql/client/web"));
  return createClient({ url, authToken });
}
