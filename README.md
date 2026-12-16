# Hacker News Morning Snapshot

A Cloudflare Worker that posts the eight most popular Hacker News stories of the last 24 hours to Slack. It runs every weekday at 13:42 UTC.

## How it works

1. A Cron Trigger (`42 13 * * MON-FRI`) calls the `scheduled` handler in [src/index.js](src/index.js).
2. [src/hacker-news.js](src/hacker-news.js) gets the stories from the [Algolia Hacker News API](https://hn.algolia.com/api) in one request.
3. [src/slack.js](src/slack.js) builds a Block Kit message with a title and a details line for each story and posts it to the Slack webhook.

Each title links to the article. Text posts (Ask HN, Tell HN) have no article, so the title links to the Hacker News discussion. The comment count always links to the discussion.

The Worker has no runtime dependencies. Wrangler is the only dev dependency.

## Setup

Node 22 or later is necessary.

```bash
npm install
```

```bash
cp .env.example .env
```

Put your Slack webhook URL in `.env`. Wrangler loads this file for local development only.

## Commands

| Command | Use |
| --- | --- |
| `npm test` | Run the unit tests with the Node test runner. No network access. |
| `npm run dev` | Start the Worker locally on port 8787. |
| `npm run trigger` | Send a cron event to the local Worker. **This posts to the Slack webhook in `.env`.** |
| `npm run secret` | Save `SLACK_WEBHOOK_URL` as a secret on Cloudflare. |
| `npm run deploy` | Deploy the Worker and its Cron Trigger to Cloudflare. |
| `npm run logs` | Show live logs from the deployed Worker. |

## Deploy

Cloudflare deploys the Worker on each push to `main` on GitHub. The deploy does not run the tests, so run `npm test` before you push.

`npm run deploy` does a manual deploy from your computer. Log in one time with `npx wrangler login` first.

The webhook URL is a secret on Cloudflare. To change it, run `npm run secret` and paste the new URL when Wrangler asks for it.

The Worker has no public URL. It runs only on the schedule.

## Schedule

Cloudflare cron expressions use UTC. 13:42 UTC is 5:42 AM Pacific Standard Time and 6:42 AM Pacific Daylight Time. Change `triggers.crons` in [wrangler.jsonc](wrangler.jsonc) to move it.
