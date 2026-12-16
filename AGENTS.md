# Hacker News Morning Snapshot

A Cloudflare Worker that posts the five most popular Hacker News stories of the last day to Slack on weekday mornings. Read [README.md](README.md) first for setup, commands, deploy steps and the schedule. This file holds only what the README does not.

## History

This app ran for 9 years as an AWS Lambda function on Node 18, written with Claudia.js. It was rebuilt as a Cloudflare Worker in December 2026. The Lambda code is in git history (commit `9d51a26`). There are no plans to deploy to AWS again, so do not add AWS tooling.

## Rules

1. Use atomic git commits with Conventional Commits prefixes. Do not add AI attribution.
2. Add node packages only when necessary, and ask the owner first.
3. Do not post to the real Slack webhook without permission from the owner. See "Local runs" below.
4. Do not push or deploy without permission from the owner. Each push to `main` on GitHub deploys the Worker.

## Decisions already made

Do not reopen these without a reason from the owner.

- **No framework.** The Worker has only a `scheduled` handler and no routes, so Hono gives no benefit.
- **No runtime dependencies.** `fetch`, `URLSearchParams` and `AbortSignal.timeout` do all the work.
- **Algolia, not Firebase.** The Algolia search API gives the top stories of the last 24 hours in one request. The official Firebase API gives the current home page order and needs one request for the list and one for each story. The owner tried the Firebase home page feed in December 2026 and went back to Algolia. Algolia's `front_page` tag sorts by points, not by home page position, so it is not a substitute for Firebase.
- **Tests use `node:test`.** The owner chose this over `vitest` with `@cloudflare/vitest-pool-workers` to keep Wrangler as the only dev dependency. The tests run in Node, not in the Workers runtime.
- **JavaScript with JSDoc types.** There is no TypeScript and no build step.
- **Block Kit, not Slack attachments.** The app used legacy attachments until December 2026, but Slack does not make links in an attachment footer clickable. Each story is a `section` block for the title and a `context` block for the small details line. The gap between blocks is wider than it was with attachments.

## Code conventions

- ES modules, no semicolons, single quotes, two-space indent. There is no linter or formatter; match the existing files.
- `src/hacker-news.js` and `src/slack.js` call the global `fetch`. Tests replace it with `t.mock.method(globalThis, 'fetch', ...)`. Keep it that way so no test uses the network.
- The `Story` typedef in `src/hacker-news.js` is the contract between the two modules.
- Test files must end in `.test.js`. The test script uses a glob so that helper files such as `test/fixtures.js` do not run as tests.

## Things that are easy to get wrong

- **Algolia query.** An empty query on `/api/v1/search` sorts by points. `/api/v1/search_by_date` sorts by date and is the wrong endpoint. Text posts have no `url` attribute in the response at all.
- **Algolia from a shell.** URL-encode the `>` in `numericFilters` (`created_at_i%3E...`) when you use `curl`, or the API returns an error.
- **Time window.** The handler uses `controller.scheduledTime`, not `Date.now()`, so a late or repeated run gets the same 24-hour window.
- **Slack escaping.** Message text must escape `&`, `<` and `>`. A raw `|` or `>` in a URL ends the link early. `src/slack.js` handles both; keep the tests for them.
- **Slack name and icon.** `username` and `icon_emoji` work only with legacy incoming webhooks. App-based webhooks ignore them.
- **Cron syntax.** Cloudflare counts days of the week from 1 = Sunday, which is different from standard cron. Use day names (`MON-FRI`) to prevent mistakes. Times are UTC.
- **Environment variable.** The name is `SLACK_WEBHOOK_URL`. The Lambda app used `SlackWebhookUrl`.
- **`GET /` returns 500 in `wrangler dev`.** This is correct. The Worker has no `fetch` handler.

## Local runs without a real Slack post

`npm run trigger` posts to the webhook in `.env`. To do a full local run safely, point the Worker at a local HTTP server instead:

1. Start a small server that accepts a POST and returns `ok`, for example on port 8798.
2. Write a temporary env file outside the repo with `SLACK_WEBHOOK_URL=http://127.0.0.1:8798/hook`.
3. Run `npx wrangler dev --test-scheduled --env-file <that file>`.
4. Request `http://localhost:8787/__scheduled?cron=42+13+*+*+MON-FRI` and look for `Sent 5 stories to Slack.` in the Wrangler output.

`npx wrangler deploy --dry-run` checks the config and the bundle without a Cloudflare login.

## Deploys

- Cloudflare deploys the Worker on each push to `main` on GitHub. The owner set this up in the Cloudflare dashboard, so the repo has no workflow file for it.
- The deploy does not run the tests. Run `npm test` before each commit and before each push.
- `SLACK_WEBHOOK_URL` is set as a secret on Cloudflare. A deploy does not change it.
