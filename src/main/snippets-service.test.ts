import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ConfigStore } from './config-store'
import { workspaceLayout } from './paths'
import { SnippetsService } from './snippets-service'

describe('SnippetsService', () => {
  let root: string
  let config: ConfigStore
  let copied: string[]
  let service: SnippetsService

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'flashcast-snippets-'))
    config = new ConfigStore(workspaceLayout(root), 'darwin')
    await config.init()
    copied = []
    service = new SnippetsService(config, {
      copyText: vi.fn(async (text: string) => {
        copied.push(text)
      })
    })
    await service.init()
  })

  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  it('creates, updates, persists, and deletes snippets', async () => {
    const created = await service.save({
      name: 'browser debugger',
      keyword: 'bdbg',
      content: 'setTimeout(() => { debugger }, 1000)'
    })
    expect(created.item.name).toBe('browser debugger')
    expect(created.item.keyword).toBe('bdbg')
    expect(created.items).toHaveLength(1)

    const updated = await service.save({
      id: created.item.id,
      name: 'browser debugger 2s',
      keyword: 'bdbg2',
      content: 'setTimeout(() => { debugger }, 2000)'
    })
    expect(updated.item.id).toBe(created.item.id)
    expect(updated.item.content).toBe('setTimeout(() => { debugger }, 2000)')

    // Reloading from disk preserves saved snippets.
    const second = new SnippetsService(config, { copyText: vi.fn(async () => {}) })
    await second.init()
    expect(second.getItems()).toHaveLength(1)
    expect(second.getItems()[0].name).toBe('browser debugger 2s')

    const removed = await service.delete(created.item.id)
    expect(removed.ok).toBe(true)
    expect(removed.items).toHaveLength(0)
  })

  it('copies snippet content and tracks usage on activate', async () => {
    const created = await service.save({
      name: 'browser debugger',
      content: 'setTimeout(() => { debugger }, 1000)'
    })
    const result = await service.activate(created.item.id)
    expect(result.ok).toBe(true)
    expect(copied).toEqual(['setTimeout(() => { debugger }, 1000)'])
    expect(service.getItems()[0].useCount).toBe(1)
    expect(service.getItems()[0].lastUsedAt).toBeTypeOf('number')
  })

  it('rejects empty name or content', async () => {
    await expect(service.save({ name: '   ', content: 'abc' })).rejects.toThrow('片段名称不能为空')
    await expect(service.save({ name: 'test', content: '   ' })).rejects.toThrow('片段内容不能为空')
  })
})
