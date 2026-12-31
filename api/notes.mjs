import { answer } from "../server/online.mjs";

export default { fetch: request => answer("notes", request) };
