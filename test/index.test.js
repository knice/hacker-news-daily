import assert from 'node:assert/strict'
import { test } from 'node:test'

import worker from '../src/index.js'
import { hits, jsonResponse } from './fixtures.js'

const WEBHOOK_URL = 'https://hooks.slack.test/services/T000/B000/XXXX'
const controller = { cron: '0 14 * * MON-FRI', scheduledTime: Date.UTC(2026, 11, 8, 14, 0, 0) }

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
  assert.equal(payload.blocks.length, hits.length * 2 + 1)
  assert.match(payload.blocks[3].text.text, /news\.ycombinator\.com\/item\?id=102\|Ask HN/)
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

  await assert.rejects(worker.scheduled(controller, { SLACK_WEBHOOK_URL: WEBHOOK_URL }), /status 500/)
  assert.equal(fetchMock.mock.callCount(), 1)
})
