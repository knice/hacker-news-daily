import { fetchTopStories } from './hacker-news.js'
import { buildSlackMessage, sendSlackMessage } from './slack.js'

const STORY_COUNT = 8

export default {
  /**
   * Cron Trigger handler. A thrown error marks the invocation as failed in
   * the Cloudflare dashboard and logs.
   *
   * @param {ScheduledController} controller
   * @param {{ SLACK_WEBHOOK_URL?: string }} env
   */
  async scheduled(controller, env) {
    if (!env.SLACK_WEBHOOK_URL) {
      throw new Error('SLACK_WEBHOOK_URL is not set')
    }

    const stories = await fetchTopStories({
      limit: STORY_COUNT,
      now: controller.scheduledTime,
    })

    if (stories.length === 0) {
      console.warn('No Hacker News stories found. No message sent.')
      return
    }

    await sendSlackMessage(env.SLACK_WEBHOOK_URL, buildSlackMessage(stories))
    console.log(`Sent ${stories.length} stories to Slack.`)
  },
}
