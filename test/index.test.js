import assert from 'node:assert/strict'
import { test } from 'node:test'

import worker from '../src/index.js'
import { hits, jsonResponse } from './fixtures.js'

const WEBHOOK_URL = 'https://hooks.slack.test/services/T000/B000/XXXX'
const controller = { cron: '42 13 * * MON-FRI', scheduledTime: Date.UTC(2026, 11, 8, 13, 42, 0) }

/** Replace fetch with a fake Hacker News API and a fake Slack webhook. */
function mockNetwork(t, searchHits) {
  return t.mock.method(globalThis, 'fetch', async (url) =>
    String(url).startsWith('https://hn.algolia.com/')
      ? jsonResponse({ hits: searchHits })
      : new Response('ok'),
  )
}

test('fetches eight stories and posts them to the Slack webhook', async (t) => {
  const fetchMock = mockNetwork(t, hits)
  t.mock.method(console, 'log', () => {})

  await worker.scheduled(controller, { SLACK_WEBHOOK_URL: WEBHOOK_URL })

  assert.equal(fetchMock.mock.callCount(), 2)
  const [search, slack] = fetchMock.mock.calls.map((call) => call.arguments)

  const searchUrl = new URL(search[0])
  assert.equal(searchUrl.searchParams.get('hitsPerPage'), '8')
  assert.equal(
    searchUrl.searchParams.get('numericFilters'),
    `created_at_i>${controller.scheduledTime / 1000 - 86_400}`,
  )

  assert.equal(slack[0], WEBHOOK_URL)
  const payload = JSON.parse(slack[1].body)
  assert.equal(payload.attachments.length, hits.length)
  assert.equal(payload.attachments[1].title_link, 'https://news.ycombinator.com/item?id=102')
})

test('throws before any request when the webhook URL is not set', async (t) => {
  const fetchMock = mockNetwork(t, hits)

  await assert.rejects(worker.scheduled(controller, {}), /SLACK_WEBHOOK_URL is not set/)
  assert.equal(fetchMock.mock.callCount(), 0)
})

test('sends no message when there are no stories', async (t) => {
  const fetchMock = mockNetwork(t, [])
  const warn = t.mock.method(console, 'warn', () => {})

  await worker.scheduled(controller, { SLACK_WEBHOOK_URL: WEBHOOK_URL })

  assert.equal(fetchMock.mock.callCount(), 1)
  assert.equal(warn.mock.callCount(), 1)
})

test('does not post to Slack when the Hacker News request fails', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => jsonResponse({}, 500))
  t.mock.method(console, 'error', () => {})

  await assert.rejects(worker.scheduled(controller, { SLACK_WEBHOOK_URL: WEBHOOK_URL }), /status 500/)
  assert.equal(fetchMock.mock.callCount(), 1)
})

test('logs the step that failed when a request times out', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (String(url).startsWith('https://hn.algolia.com/')) return jsonResponse({ hits })
    throw new DOMException('The operation was aborted due to timeout', 'TimeoutError')
  })
  const error = t.mock.method(console, 'error', () => {})

  await assert.rejects(worker.scheduled(controller, { SLACK_WEBHOOK_URL: WEBHOOK_URL }), {
    name: 'TimeoutError',
  })
  assert.equal(error.mock.callCount(), 1)
  assert.match(error.mock.calls[0].arguments[0], /^Slack post failed after \d+ ms: TimeoutError/)
})
