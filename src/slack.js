const TIMEOUT_MS = 10_000
const HEADING = 'Popular Hacker News posts from the last day'

/**
 * Build a Slack Block Kit payload from a list of stories.
 *
 * @param {import('./hacker-news.js').Story[]} stories
 * @returns {object} Slack incoming-webhook payload
 */
export function buildSlackMessage(stories) {
  return {
    // Shown in notifications and by clients that cannot render blocks.
    text: `${HEADING}:`,
    username: 'Hacker News',
    icon_emoji: ':rolled_up_newspaper:',
    unfurl_links: false,
    unfurl_media: false,
    blocks: [
      { type: 'header', text: { type: 'plain_text', text: HEADING } },
      ...stories.flatMap(storyBlocks),
    ],
  }
}

/**
 * Post a payload to a Slack incoming webhook.
 *
 * @param {string} webhookUrl
 * @param {object} message
 */
export async function sendSlackMessage(webhookUrl, message) {
  const response = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(message),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })

  if (!response.ok) {
    const detail = await response.text()
    throw new Error(`Slack webhook failed with status ${response.status}: ${detail}`)
  }
}

// A context block renders smaller and lighter than a section block.
function storyBlocks(story) {
  const title = link(story.url, story.title)
  const points = plural(story.points, 'point')
  const comments = link(story.commentsUrl, plural(story.commentCount, 'comment'))

  return [
    { type: 'section', text: { type: 'mrkdwn', text: `*${title}*` } },
    {
      type: 'context',
      elements: [
        { type: 'mrkdwn', text: `${points} by ${escapeText(story.author)} · ${comments}` },
      ],
    },
  ]
}

function link(url, label) {
  return `<${escapeUrl(url)}|${escapeText(label)}>`
}

function plural(count, noun) {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}

// Slack reads &, < and > as control characters in message text.
function escapeText(text) {
  return String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

// A raw | or > in a URL would end the link early.
function escapeUrl(url) {
  return String(url).replaceAll('|', '%7C').replaceAll('<', '%3C').replaceAll('>', '%3E')
}
