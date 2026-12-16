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

test('builds a heading block and two blocks for each story', () => {
  const message = buildSlackMessage([linkStory, textStory])

  // The exact words of the heading can change. Do not compare the full text.
  assert.match(message.text, /Hacker News/)
  assert.match(message.blocks[0].text.text, /Hacker News/)
  assert.equal(message.blocks.length, 5)
  assert.equal(message.attachments, undefined)
})

test('links the title to the article and the comment count to the discussion', () => {
  const [, title, details] = buildSlackMessage([linkStory]).blocks

  assert.deepEqual(title, {
    type: 'section',
    text: {
      type: 'mrkdwn',
      text: '*<https://example.com/parser?a=1%7C2|Show HN: A &lt;fast&gt; parser &amp; more>*',
    },
  })
  assert.deepEqual(details, {
    type: 'context',
    elements: [
      {
        type: 'mrkdwn',
        text: '512 points by alice · <https://news.ycombinator.com/item?id=101|120 comments>',
      },
    ],
  })
})

test('links the title of a text post to its Hacker News discussion', () => {
  const [, , , title, details] = buildSlackMessage([linkStory, textStory]).blocks

  assert.equal(
    title.text.text,
    '*<https://news.ycombinator.com/item?id=102|Ask HN: What are you working on?>*',
  )
  assert.equal(
    details.elements[0].text,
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
