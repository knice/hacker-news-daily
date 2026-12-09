const TIMEOUT_MS = 10_000
const HEADING = 'Popular Hacker News posts from the last day'

/**
 * Build a Slack message payload with one attachment for each story.
 *
 * @param {import('./hacker-news.js').Story[]} stories
 * @returns {object} Slack incoming-webhook payload
 */
export function buildSlackMessage(stories) {
  return {
    text: `${HEADING}:`,
    username: 'Hacker News',
    icon_emoji: ':rolled_up_newspaper:',
    unfurl_links: false,
    unfurl_media: false,
    attachments: stories.map(toAttachment),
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

// Attachments are a legacy Slack format. They stay in use here because the
// footer shows as small text close to the title, which Block Kit cannot do.
function toAttachment(story) {
  const points = plural(story.points, 'point')
  const comments = link(story.commentsUrl, plural(story.commentCount, 'comment'))

  return {
    fallback: story.title,
    title: escapeText(story.title),
    title_link: story.url,
    footer: `${points} by ${escapeText(story.author)} · ${comments}`,
  }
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
