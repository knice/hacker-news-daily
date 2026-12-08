# Hacker News Morning Snapshot

This is an AWS Lambda application that ran on Node 18 for 9 years. It ran on a schedule job every weekday morning at 7 AM (`cron(0 14 ? * 2-6 *)`). It fetched the latest five stories from a Hacker News proxy and posted the stories in a Slack message using a webhook URL.

Your job is to recreate this application as a Cloudflare worker. Update the application code to a modern Node runtime version and current Javascript coding standards and best practices, focusing on efficiency and performance.

Here's what the app should do:

1. Fetch the first eight stories from the front page of Hacker News or a sufficient proxy
2. Format those stories as a payload for a Slack message
3. Send them to the Slack web hook URL

## Decisions

1. Prepare this application to work on Cloudflare workers
2. Test it locally using Cloudflare's developer cli tools
3. The original was written in Claudia.js, you do not need to keep this app in the same framework
4. Previously, the app did not properly link top stories that were Hacker New posts. Fix that
5. Explore using hono.js, or no framework if that makes more sense
6. Write proper tests. so we know it works as expected
7. The original app fetched five stories. This app should fetch eight
8. If there is a better source that can fetch the *most popular* stories of the last day rather than just the current eight on the homepage, suggest that source for consideration
9. The AWS template.yaml file is only there for reference. I have no plans to deploy this to AWS in the future
10. Deploy it to Cloudflare or add the commands to do so as node scripts
11. Use atomic git commits
12. Only add node packages as needed and with consultation