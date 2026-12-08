'use strict'

const getTopHackerNewsStories = require('./source/get-top-hackernews-stories')
const sendSlackMessage = require('./source/send-slack-message')

function scheduledSlackMessage(event, callback, context) {
  getTopHackerNewsStories()
    .then(stories => sendSlackMessage(stories))

    .catch(callback)
}

exports.handler = scheduledSlackMessage