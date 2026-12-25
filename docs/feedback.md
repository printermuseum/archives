# Votes and notes

The site is plain files on GitHub Pages. One small Cloudflare Worker takes the thumbs up and down, and the notes. It writes them to a
D1 database and does nothing else.

```
page → feedback.printermuseum.xyz (feedback/worker.js) → D1 → tools/feedback.mjs, run by a maintainer → GitHub issue, if it is worth one
```

- **A vote is only counted.** It never opens an issue.
- **A note waits** until a maintainer reads it. Notes are private; an issue is public, so read a note before you turn it into one.
- **No personal data.** The database holds the page, the day, the vote or text, and a code for the visitor that works for one day.
- **Limits:** one vote for each page, 60 votes and 5 notes a day from one visitor, 300 notes a day in all.

## Read and act

```
node tools/feedback.mjs                # votes, and new notes; says when we already have the printer
node tools/feedback.mjs issue 12 15    # one issue for these notes, then mark them
node tools/feedback.mjs done 13 14     # handled, or spam
```

It needs a Cloudflare API token with **Account → D1 → Edit** in `~/.secrets/cloudflare-museum`, and `gh` signed in.

## Set up, or move to another Cloudflare account

The zone `printermuseum.xyz` must be in the same account as the Worker.

1. `cd feedback && npx wrangler d1 create museum-feedback`, and put the id it prints into `wrangler.toml`.
2. `npx wrangler d1 execute museum-feedback --remote --file schema.sql`
3. `npx wrangler deploy`
4. Set the repository variable `FEEDBACK_URL` to `https://feedback.printermuseum.xyz` and run the Pages workflow.

To bring the old data along, use `wrangler d1 export` in the old account and `wrangler d1 execute --file` in the new one.
With `FEEDBACK_URL` empty, the site shows no votes, and "Missing a printer?" opens the GitHub form.
