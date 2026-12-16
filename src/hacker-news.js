const SEARCH_URL = 'https://hn.algolia.com/api/v1/search'
const ITEM_URL = 'https://news.ycombinator.com/item'
const DAY_IN_SECONDS = 86_400
const TIMEOUT_MS = 5_000
const ATTEMPTS = 3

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
 * The request is tried again if it times out or the network fails.
 *
 * @param {object} [options]
 * @param {number} [options.limit] Number of stories to return
 * @param {number} [options.now] Current time in milliseconds
 * @returns {Promise<Story[]>}
 */
export async function fetchTopStories({ limit = 5, now = Date.now() } = {}) {
  const since = Math.floor(now / 1000) - DAY_IN_SECONDS
  const params = new URLSearchParams({
    tags: 'story',
    numericFilters: `created_at_i>${since}`,
    hitsPerPage: String(limit),
    attributesToRetrieve: 'title,url,points,author,num_comments',
    attributesToHighlight: 'none',
  })

  const url = `${SEARCH_URL}?${params}`
  let lastError

  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      return await search(url)
    } catch (error) {
      if (error instanceof StatusError) throw error
      lastError = error
      console.warn(`Hacker News search attempt ${attempt} of ${ATTEMPTS} failed: ${error.name}`)
    }
  }

  throw lastError
}

// An error status is an answer from the API, so it is not tried again.
class StatusError extends Error {}

async function search(url) {
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })

  if (!response.ok) {
    throw new StatusError(`Hacker News search failed with status ${response.status}`)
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
