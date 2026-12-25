// What the Worker and the tools on our own machine agree on. It is a file of its own because Cloudflare reads every
// export of worker.js as something it can call.

/** Limits for one day (UTC). `votes` counts every press, so voting and taking it back over and over ends too. */
export const LIMIT = { votes: 100, votesAll: 10000, notes: 5, notesAll: 300, text: 1000, body: 8000 };
/** Handled notes are deleted after this many days. */
export const KEEP_DAYS = 30;
/** The only pages the site has: up to four small folder names, or the "not found" page. */
export const PAGE = /^\/(?:[a-z0-9][a-z0-9.-]*\/){0,4}(?:404\.html)?$/;

/** Visitor text without anything invisible: control codes, text direction tricks, hidden letters. Line ends stay. */
export const clean = (s) => String(s).replace(/\r\n?/g, '\n').replace(/(?!\n)[\p{Cc}\p{Cf}\p{Cs}\p{Co}\u2028\u2029]/gu, ' ').trim();
