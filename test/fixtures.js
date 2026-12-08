/** Sample hits in the shape that the Algolia Hacker News search API returns. */
export const hits = [
  {
    objectID: '101',
    title: 'Show HN: A <fast> parser & more',
    url: 'https://example.com/parser?a=1|2',
    points: 512,
    author: 'alice',
    num_comments: 120,
  },
  {
    // Text posts have no url attribute.
    objectID: '102',
    title: 'Ask HN: What are you working on?',
    points: 1,
    author: 'bob',
    num_comments: 1,
  },
]

export function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}
