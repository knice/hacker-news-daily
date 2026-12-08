import assert from 'node:assert/strict'
import { test } from 'node:test'

import { buildSlackMessage, sendSlackMessage } from '../src/slack.js'

const WEBHOOK_URL = 'https://hooks.slack.test/services/T000/B000/XXXX'

const linkStory = {
  id: '101',
  title: 'Show HN: A <fast> parser & more',
  url: 'https://example.com/parser?a=1|2',
  commentsUrl: 'https://news.ycombinator.com/item?id=101',
  points: 512,
  author: 'alice',
  commentCount: 120,
}

const textStory = {
  id: '102',
  title: 'Ask HN: What are you working on?',
  url: 'https://news.ycombinator.com/item?id=102',
  commentsUrl: 'https://news.ycombinator.com/item?id=102',
  points: 1,
  author: 'bob',
  commentCount: 1,
}

test('builds a header block and one section for each story', () => {
  const message = buildSlackMessage([linkStory, textStory])

  assert.equal(message.text, 'Top Hacker News stories of the last day:')
  assert.equal(message.blocks.length, 3)
  assert.equal(message.blocks[0].type, 'header')
  assert.deepEqual(
    message.blocks.slice(1).map((block) => block.type),
    ['section', 'section'],
  )
})

test('links the title to the article and the comment count to the discussion', () => {
  const { blocks } = buildSlackMessage([linkStory])

  assert.equal(
    blocks[1].text.text,
    '*1. <https://example.com/parser?a=1%7C2|Show HN: A &lt;fast&gt; parser &amp; more>*\n' +
      '512 points by alice · <https://news.ycombinator.com/item?id=101|120 comments>',
  )
})

test('links the title of a text post to its Hacker News discussion', () => {
  const { blocks } = buildSlackMessage([linkStory, textStory])

  assert.equal(
    blocks[2].text.text,
    '*2. <https://news.ycombinator.com/item?id=102|Ask HN: What are you working on?>*\n' +
      '1 point by bob · <https://news.ycombinator.com/item?id=102|1 comment>',
  )
})

test('posts the message to the webhook as JSON', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => new Response('ok'))
  const message = buildSlackMessage([linkStory])

  await sendSlackMessage(WEBHOOK_URL, message)

  assert.equal(fetchMock.mock.callCount(), 1)
  const [url, init] = fetchMock.mock.calls[0].arguments
  assert.equal(url, WEBHOOK_URL)
  assert.equal(init.method, 'POST')
  assert.equal(init.headers['Content-Type'], 'application/json')
  assert.deepEqual(JSON.parse(init.body), message)
})

test('throws with the Slack error text when the webhook rejects the message', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('invalid_payload', { status: 400 }))

  await assert.rejects(sendSlackMessage(WEBHOOK_URL, {}), /status 400: invalid_payload/)
})
