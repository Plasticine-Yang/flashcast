import { randomUUID } from 'node:crypto'
import { EventEmitter } from 'node:events'
import type { SnippetInput, SnippetItem } from '@shared/types'
import { SNIPPETS_DEFAULTS, SNIPPETS_MANIFEST } from './builtins/manifests'
import type { ClipboardService } from './clipboard-service'
import type { ConfigStore } from './config-store'
import { log } from './logger'

function isValidSnippet(value: unknown): value is SnippetItem {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<SnippetItem>
  return (
    typeof item.id === 'string' &&
    item.id.length > 0 &&
    typeof item.name === 'string' &&
    item.name.trim().length > 0 &&
    typeof item.content === 'string' &&
    item.content.length > 0 &&
    typeof item.createdAt === 'number' &&
    typeof item.updatedAt === 'number'
  )
}

function sortSnippets(items: SnippetItem[]): SnippetItem[] {
  return [...items].sort((a, b) => {
    const timeA = Math.max(a.lastUsedAt ?? 0, a.updatedAt)
    const timeB = Math.max(b.lastUsedAt ?? 0, b.updatedAt)
    if (timeB !== timeA) return timeB - timeA
    return a.name.localeCompare(b.name, 'zh-CN')
  })
}

export class SnippetsService extends EventEmitter {
  private items: SnippetItem[] = []
  private persistQueue: Promise<void> = Promise.resolve()
  private deferredEmitTimer: NodeJS.Timeout | null = null

  constructor(
    private readonly config: ConfigStore,
    private readonly clipboard: Pick<ClipboardService, 'copyText'>
  ) {
    super()
  }

  async init(): Promise<void> {
    await this.load()
  }

  async reload(): Promise<void> {
    await this.load()
    this.emitChanged()
  }

  getItems(): SnippetItem[] {
    return this.items.map((item) => ({ ...item }))
  }

  async save(input: SnippetInput): Promise<{ item: SnippetItem; items: SnippetItem[] }> {
    const name = input.name.trim()
    if (!name) throw new Error('片段名称不能为空')
    if (!input.content || !input.content.trim()) throw new Error('片段内容不能为空')
    const keyword = input.keyword?.trim() || undefined
    const now = Date.now()

    const existing = input.id ? this.items.find((entry) => entry.id === input.id) : undefined
    const saved: SnippetItem = existing
      ? {
          ...existing,
          name,
          keyword,
          content: input.content,
          updatedAt: now
        }
      : {
          id: randomUUID(),
          name,
          keyword,
          content: input.content,
          createdAt: now,
          updatedAt: now,
          useCount: 0
        }

    const next = existing
      ? this.items.map((entry) => (entry.id === existing.id ? saved : entry))
      : [saved, ...this.items]

    this.items = sortSnippets(next)
    await this.enqueuePersist(true)
    this.emitChanged()
    return { item: { ...saved }, items: this.getItems() }
  }

  async delete(id: string): Promise<{ ok: boolean; items: SnippetItem[] }> {
    const before = this.items.length
    this.items = this.items.filter((entry) => entry.id !== id)
    if (this.items.length === before) {
      return { ok: false, items: this.getItems() }
    }
    await this.enqueuePersist(true)
    this.emitChanged()
    return { ok: true, items: this.getItems() }
  }

  async activate(id: string, paste = false): Promise<{ ok: boolean; error?: string }> {
    const item = this.items.find((entry) => entry.id === id)
    if (!item) return { ok: false, error: '快速片段不存在' }
    await this.clipboard.copyText(item.content)
    const now = Date.now()
    this.items = sortSnippets(
      this.items.map((entry) =>
        entry.id === id
          ? { ...entry, lastUsedAt: now, useCount: (entry.useCount ?? 0) + 1 }
          : entry
      )
    )
    // 写完剪贴板即可返回；使用次数落盘与列表广播放到后台，避免阻塞退场与粘贴。
    void this.enqueuePersist(false)
    if (paste) {
      this.scheduleEmitChanged(260)
    } else {
      this.emitChanged()
    }
    return { ok: true }
  }

  private enqueuePersist(rethrow: boolean): Promise<void> {
    const run = this.persistQueue.then(async () => {
      try {
        await this.persist()
      } catch (error) {
        if (rethrow) throw error
        log.warn('snippets background persist failed:', (error as Error).message)
      }
    })
    this.persistQueue = run.catch(() => {})
    return run
  }

  private scheduleEmitChanged(delayMs: number): void {
    if (this.deferredEmitTimer) clearTimeout(this.deferredEmitTimer)
    this.deferredEmitTimer = setTimeout(() => {
      this.deferredEmitTimer = null
      this.emitChanged()
    }, delayMs)
    this.deferredEmitTimer.unref?.()
  }

  private async load(): Promise<void> {
    const stored = await this.config.getPluginConfig(SNIPPETS_MANIFEST.id, SNIPPETS_DEFAULTS)
    this.items = Array.isArray(stored.items)
      ? sortSnippets(stored.items.filter(isValidSnippet))
      : []
  }

  private async persist(): Promise<void> {
    await this.config.savePluginConfig(
      SNIPPETS_MANIFEST.id,
      { items: this.items },
      SNIPPETS_DEFAULTS
    )
  }

  private emitChanged(): void {
    this.emit('changed', this.getItems())
  }
}
