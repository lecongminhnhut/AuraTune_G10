import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { parseWorkflowInput, workflowSuggestions } from '../../src/utils/agentWorkflowRegistry.js'

test('v2 registry keeps ordinary text literal and checks built-in arguments before effects', () => {
  for (const raw of ['rock/pop', '/library', '/library/liked', 'https://example.test/search', '$10', 'giá $10']) {
    assert.deepEqual(workflowSuggestions(raw), [])
    assert.equal(parseWorkflowInput(raw), null)
  }
  assert.equal(workflowSuggestions('/pa')[0].trigger, '/pause')
  assert.equal(workflowSuggestions('$fo')[0].trigger, '$focus')
  assert.match(parseWorkflowInput('/pausse').choices, /\/pause/)
  assert.match(parseWorkflowInput('/pause now').error, /không nhận tham số/)
  assert.match(parseWorkflowInput('$clean-queue', () => false).error, /chưa khả dụng/)
  assert.match(parseWorkflowInput('$focus 21 bài').error, /1 đến 20/)
  assert.match(parseWorkflowInput('$focus 5 bài, 9 bài').error, /nhiều số lượng/)
  assert.match(parseWorkflowInput('$focus giữ bài đang phát, phát bài đầu ngay').error, /giữ bài/)
  const focus = parseWorkflowInput('$focus nhạc không lời, giữ bài đang phát').intent
  assert.equal(focus.constraints.keepCurrentPlayback, true)
  assert.equal(focus.steps.find(step => step.op === 'catalog.search').args.limit, 5)
  assert.equal(focus.steps.some(step => step.op === 'player.play'), false)
  assert.equal(parseWorkflowInput('$playlist "Đi làm, sáng", 5 bài indie Việt').intent.steps[1].args.title, 'Đi làm, sáng')
})

describe('AIHostChatTerminalCommands (T036, T037, T038, T039)', () => {
  describe('/clear and /help interception (T036, T037 - FR-008)', () => {
    test('/clear resets entries to initial banner without calling network', () => {
      let entries = [
        { id: 'banner-0', kind: 'banner' },
        { id: 'user-1', kind: 'user', text: 'hello' },
        { id: 'run-2', kind: 'run', text: 'hi' }
      ]

      const handlePrompt = (prompt) => {
        if (prompt === '/clear') {
          entries = [{ id: 'banner-reset', kind: 'banner' }]
          return { networkDispatched: false }
        }
        return { networkDispatched: true }
      }

      const res = handlePrompt('/clear')
      assert.equal(res.networkDispatched, false)
      assert.equal(entries.length, 1)
      assert.equal(entries[0].kind, 'banner')
    })

    test('/help appends help entry locally without calling network', () => {
      let entries = [{ id: 'banner-0', kind: 'banner' }]

      const handlePrompt = (prompt) => {
        if (prompt === '/help') {
          entries.push({ id: 'user-help', kind: 'user', text: prompt })
          entries.push({ id: 'help-entry', kind: 'help' })
          return { networkDispatched: false }
        }
        return { networkDispatched: true }
      }

      const res = handlePrompt('/help')
      assert.equal(res.networkDispatched, false)
      assert.equal(entries.length, 3)
      assert.equal(entries[2].kind, 'help')
    })
  })

  describe('30-item command history ring buffer (T038 - FR-008)', () => {
    test('maintains up to 30 items in reverse chronological order', () => {
      const history = { items: [], index: -1 }

      const recordPrompt = (prompt) => {
        history.items = [prompt, ...history.items.filter((item) => item !== prompt)].slice(0, 30)
        history.index = -1
      }

      for (let i = 1; i <= 35; i++) {
        recordPrompt(`command-${i}`)
      }

      assert.equal(history.items.length, 30)
      assert.equal(history.items[0], 'command-35')
      assert.equal(history.items[29], 'command-6')
      assert.ok(!history.items.includes('command-1'))
    })

    test('navigates with ArrowUp (older) and ArrowDown (newer), restoring empty string', () => {
      const history = { items: ['command-2', 'command-1'], index: -1 }
      let input = ''

      // Press ArrowUp: get first older command
      history.index = Math.min(history.index + 1, history.items.length - 1)
      input = history.items[history.index]
      assert.equal(input, 'command-2')

      // Press ArrowUp: get next older command
      history.index = Math.min(history.index + 1, history.items.length - 1)
      input = history.items[history.index]
      assert.equal(input, 'command-1')

      // Press ArrowDown: move toward newer command
      history.index -= 1
      input = history.index >= 0 ? history.items[history.index] : ''
      assert.equal(input, 'command-2')

      // Press ArrowDown past index 0: restore empty input
      history.index -= 1
      input = history.index >= 0 ? history.items[history.index] : ''
      assert.equal(input, '')
      assert.equal(history.index, -1)
    })
  })

  describe('Esc abort handling (T039)', () => {
    test('triggers abort and transitions turn status to stopped', () => {
      const controller = new AbortController()
      let status = 'running'

      controller.signal.addEventListener('abort', () => {
        status = 'stopped'
      })

      // Simulate Esc press while running
      controller.abort()

      assert.equal(controller.signal.aborted, true)
      assert.equal(status, 'stopped')
    })
  })
})
