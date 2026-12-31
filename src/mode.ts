/** The site is real money. The same site under /demo is pretend money, with its own separate data. */
export const LIVE = typeof location !== "undefined" && !/^\/demo(\/|$)/.test(location.pathname);
