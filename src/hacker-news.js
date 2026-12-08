const SEARCH_URL = 'https://hn.algolia.com/api/v1/search'
const ITEM_URL = 'https://news.ycombinator.com/item'
const DAY_IN_SECONDS = 86_400
const TIMEOUT_MS = 10_000

/**
 * @typedef {object} Story
 * @property {string} id
 * @property {string} title
 * @property {string} url Link to the article, or to the discussion for text posts
 * @property {string} commentsUrl Link to the Hacker News discussion
 * @property {number} points
 * @property {string} author
 * @property {number} commentCount
 */

/**
 * Fetch the most popular Hacker News stories posted in the last 24 hours.
 * The Algolia search API ranks an empty query by points, so one request is enough.
 *
 * @param {object} [options]
 * @param {number} [options.limit] Number of stories to return
 * @param {number} [options.now] Current time in milliseconds
 * @returns {Promise<Story[]>}
 */
export async function fetchTopStories({ limit = 8, now = Date.now() } = {}) {
  const since = Math.floor(now / 1000) - DAY_IN_SECONDS
  const params = new URLSearchParams({
    tags: 'story',
    numericFilters: `created_at_i>${since}`,
    hitsPerPage: String(limit),
    attributesToRetrieve: 'title,url,points,author,num_comments',
    attributesToHighlight: 'none',
  })

  const response = await fetch(`${SEARCH_URL}?${params}`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })

  if (!response.ok) {
    throw new Error(`Hacker News search failed with status ${response.status}`)
  }

  const { hits = [] } = await response.json()
  return hits.map(toStory)
}

function toStory(hit) {
  const commentsUrl = `${ITEM_URL}?id=${hit.objectID}`

  return {
    id: hit.objectID,
    title: hit.title,
    // Ask HN, Tell HN and other text posts have no external URL.
    url: hit.url || commentsUrl,
    commentsUrl,
    points: hit.points ?? 0,
    author: hit.author,
    commentCount: hit.num_comments ?? 0,
  }
}
