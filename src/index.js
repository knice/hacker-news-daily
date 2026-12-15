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

    const stories = await step('Hacker News search', () =>
      fetchTopStories({ limit: STORY_COUNT, now: controller.scheduledTime }),
    )

    if (stories.length === 0) {
      console.warn('No Hacker News stories found. No message sent.')
      return
    }

    await step('Slack post', () =>
      sendSlackMessage(env.SLACK_WEBHOOK_URL, buildSlackMessage(stories)),
    )
    console.log(`Sent ${stories.length} stories to Slack.`)
  },
}

/**
 * Run one step of the handler. If it fails, log which step it was, because
 * a timeout error alone does not show which request was slow.
 *
 * @template T
 * @param {string} name
 * @param {() => Promise<T>} run
 * @returns {Promise<T>}
 */
async function step(name, run) {
  const start = Date.now()

  try {
    return await run()
  } catch (error) {
    console.error(`${name} failed after ${Date.now() - start} ms: ${error.name}: ${error.message}`)
    throw error
  }
}
