import assert from 'node:assert/strict'
import { test } from 'node:test'

import { fetchTopStories } from '../src/hacker-news.js'
import { hits, jsonResponse } from './fixtures.js'

const NOW = Date.UTC(2026, 11, 8, 14, 0, 0)

test('requests the top stories of the last 24 hours in one call', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => jsonResponse({ hits }))

  await fetchTopStories({ now: NOW })

  assert.equal(fetchMock.mock.callCount(), 1)
  const url = new URL(fetchMock.mock.calls[0].arguments[0])
  assert.equal(url.origin + url.pathname, 'https://hn.algolia.com/api/v1/search')
  assert.equal(url.searchParams.get('tags'), 'story')
  assert.equal(url.searchParams.get('hitsPerPage'), '5')
  assert.equal(url.searchParams.get('numericFilters'), `created_at_i>${NOW / 1000 - 86_400}`)
})

test('uses the limit option as the number of stories', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => jsonResponse({ hits }))

  await fetchTopStories({ limit: 3, now: NOW })

  const url = new URL(fetchMock.mock.calls[0].arguments[0])
  assert.equal(url.searchParams.get('hitsPerPage'), '3')
})

test('maps a link story to its article and discussion URLs', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => jsonResponse({ hits }))

  const [story] = await fetchTopStories({ now: NOW })

  assert.deepEqual(story, {
    id: '101',
    title: 'Show HN: A <fast> parser & more',
    url: 'https://example.com/parser?a=1|2',
    commentsUrl: 'https://news.ycombinator.com/item?id=101',
    points: 512,
    author: 'alice',
    commentCount: 120,
  })
})

test('links a text post to its Hacker News discussion', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => jsonResponse({ hits }))

  const [, story] = await fetchTopStories({ now: NOW })

  assert.equal(story.url, 'https://news.ycombinator.com/item?id=102')
  assert.equal(story.commentsUrl, story.url)
})

test('returns an empty list when the API has no hits', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => jsonResponse({ hits: [] }))

  assert.deepEqual(await fetchTopStories({ now: NOW }), [])
})

test('throws when the API responds with an error status', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => jsonResponse({}, 503))

  await assert.rejects(fetchTopStories({ now: NOW }), /status 503/)
})

function timeoutError() {
  return new DOMException('The operation was aborted due to timeout', 'TimeoutError')
}

test('tries the request again after a timeout', async (t) => {
  let calls = 0
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => {
    calls += 1
    if (calls === 1) throw timeoutError()
    return jsonResponse({ hits })
  })
  const warn = t.mock.method(console, 'warn', () => {})

  const stories = await fetchTopStories({ now: NOW })

  assert.equal(stories.length, hits.length)
  assert.equal(fetchMock.mock.callCount(), 2)
  assert.equal(warn.mock.callCount(), 1)
})

test('throws the timeout error after three failed attempts', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => {
    throw timeoutError()
  })
  t.mock.method(console, 'warn', () => {})

  await assert.rejects(fetchTopStories({ now: NOW }), { name: 'TimeoutError' })
  assert.equal(fetchMock.mock.callCount(), 3)
})
