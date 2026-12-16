const TIMEOUT_MS = 10_000
const HEADING = 'Hacker News stories from the last 24 hours'

/**
 * Build a Slack message payload with Block Kit blocks: a heading, then a
 * title block and a details block for each story.
 *
 * @param {import('./hacker-news.js').Story[]} stories
 * @returns {object} Slack incoming-webhook payload
 */
export function buildSlackMessage(stories) {
  return {
    // Slack shows the blocks. The text is for notifications and screen readers.
    text: HEADING,
    username: 'Hacker News',
    icon_emoji: ':rolled_up_newspaper:',
    unfurl_links: false,
    unfurl_media: false,
    blocks: [mrkdwnBlock('section', HEADING), ...stories.flatMap(toBlocks)],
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

// The context block shows the details as small text below the title, and
// the comments link in it is clickable.
function toBlocks(story) {
  const points = plural(story.points, 'point')
  const comments = link(story.commentsUrl, plural(story.commentCount, 'comment'))

  return [
    mrkdwnBlock('section', `*${link(story.url, story.title)}*`),
    mrkdwnBlock('context', `${points} by ${escapeText(story.author)} · ${comments}`),
  ]
}

// A section block has one text object. A context block has a list of them.
function mrkdwnBlock(type, text) {
  const mrkdwn = { type: 'mrkdwn', text }
  return type === 'context' ? { type, elements: [mrkdwn] } : { type, text: mrkdwn }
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
