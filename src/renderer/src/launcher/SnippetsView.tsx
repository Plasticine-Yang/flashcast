import { Braces, Check, Copy, Pencil, Plus, SearchX, Trash2 } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PlatformId, SnippetInput, SnippetItem } from '@shared/types'
import { relativeTime } from '@shared/time'
import { GlassButton } from '../components/liquid-glass'
import { GlassInput } from '../components/liquid-glass/glass-input'
import { Highlight, Keycap, scrollRowIntoView, useFlipAnimation } from '../components/ui'
import type { SnippetRowModel } from './helpers'
import { LauncherGlassSelection } from './LauncherGlassSelection'

export type SnippetEditorMode =
  | { kind: 'closed' }
  | { kind: 'create' }
  | { kind: 'edit'; item: SnippetItem }

export function SnippetsView({
  rows,
  totalCount,
  query,
  platform,
  selectedIndex,
  scrollNonce,
  deletingId,
  editor,
  onEditorChange,
  onHover,
  onActivate,
  onCopyOnly,
  onSave,
  onDelete,
  onRequestFocusSearch
}: {
  rows: SnippetRowModel[]
  totalCount: number
  query: string
  platform: PlatformId
  selectedIndex: number
  scrollNonce: number
  deletingId: string | null
  editor: SnippetEditorMode
  onEditorChange: (next: SnippetEditorMode) => void
  onHover: (index: number) => void
  onActivate: (index: number) => void
  onCopyOnly: (item: SnippetItem) => void
  onSave: (input: SnippetInput) => Promise<boolean>
  onDelete: (item: SnippetItem) => void
  onRequestFocusSearch: () => void
}): React.JSX.Element {
  const { containerRef: scrollRef } = useFlipAnimation(rows)
  const previewContentRef = useRef<HTMLDivElement>(null)
  const nameInputRef = useRef<HTMLInputElement>(null)
  const selectedIndexRef = useRef(selectedIndex)
  selectedIndexRef.current = selectedIndex

  const [name, setName] = useState('')
  const [keyword, setKeyword] = useState('')
  const [content, setContent] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const previewItem: SnippetItem | null = rows[selectedIndex]?.item ?? null
  const isEditing = editor.kind !== 'closed'

  useEffect(() => {
    if (scrollNonce === 0) return
    scrollRowIntoView(scrollRef.current, selectedIndexRef.current)
  }, [scrollNonce, scrollRef])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [query, scrollRef])

  useLayoutEffect(() => {
    if (previewContentRef.current) previewContentRef.current.scrollTop = 0
  }, [previewItem?.id])

  useEffect(() => {
    if (editor.kind === 'create') {
      setName(query.trim())
      setKeyword('')
      setContent('')
      setFormError(null)
      window.setTimeout(() => nameInputRef.current?.focus(), 20)
    } else if (editor.kind === 'edit') {
      setName(editor.item.name)
      setKeyword(editor.item.keyword ?? '')
      setContent(editor.item.content)
      setFormError(null)
      window.setTimeout(() => nameInputRef.current?.focus(), 20)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor])

  const closeEditor = (): void => {
    if (saving) return
    onEditorChange({ kind: 'closed' })
    setFormError(null)
    window.setTimeout(() => onRequestFocusSearch(), 10)
  }

  const submitEditor = async (): Promise<void> => {
    if (saving) return
    const trimmedName = name.trim()
    if (!trimmedName) {
      setFormError('请输入片段名称（如 browser debugger）')
      nameInputRef.current?.focus()
      return
    }
    if (!content.trim()) {
      setFormError('请输入要快速输入的片段内容')
      return
    }
    setSaving(true)
    setFormError(null)
    try {
      const ok = await onSave({
        id: editor.kind === 'edit' ? editor.item.id : undefined,
        name: trimmedName,
        keyword: keyword.trim() || undefined,
        content
      })
      if (ok) {
        onEditorChange({ kind: 'closed' })
        window.setTimeout(() => onRequestFocusSearch(), 10)
      }
    } finally {
      setSaving(false)
    }
  }

  // Capture Escape and Cmd/Ctrl+Enter while the inline editor is open so
  // Launcher.tsx does not close the whole window on Esc.
  const editorKeyRef = useRef<(event: KeyboardEvent) => void>(() => {})
  editorKeyRef.current = (event: KeyboardEvent): void => {
    if (!isEditing || event.isComposing) return
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      closeEditor()
      return
    }
    const primary = platform === 'darwin' ? event.metaKey : event.ctrlKey
    if (primary && event.key === 'Enter') {
      event.preventDefault()
      event.stopPropagation()
      void submitEditor()
    }
  }

  useEffect(() => {
    if (!isEditing) return
    const listener = (event: KeyboardEvent): void => editorKeyRef.current(event)
    window.addEventListener('keydown', listener, true)
    return () => window.removeEventListener('keydown', listener, true)
  }, [isEditing])

  return (
    <div className="fc-plugin">
      <div className="fc-plugin-head">
        <h1 className="fc-plugin-title">快速片段</h1>
        <span className="fc-plugin-head-meta tnum">{totalCount} 条</span>
        <div className="fc-plugin-head-actions">
          <GlassButton
            material="tinted"
            size="sm"
            className="fc-glass-btn-primary"
            icon={<Plus size={13} strokeWidth={2} aria-hidden="true" />}
            iconPosition="start"
            onClick={() => onEditorChange({ kind: 'create' })}
          >
            新建片段
          </GlassButton>
        </div>
      </div>

      {isEditing ? (
        <div className="fc-snippet-editor">
          <div className="fc-snippet-editor-head">
            <span>{editor.kind === 'edit' ? '编辑快速片段' : '新建快速片段'}</span>
            <span className="fc-snippet-editor-hint">
              启动台输入名称或缩写，回车即可自动输入
            </span>
          </div>
          <div className="fc-snippet-form-grid">
            <div className="fc-snippet-field">
              <label className="fc-field-label" htmlFor="fc-snippet-name">
                名称
              </label>
              <GlassInput
                ref={nameInputRef}
                id="fc-snippet-name"
                size="sm"
                className="w-full"
                clearLabel="清空名称"
                placeholder="例如：browser debugger"
                value={name}
                onChange={(event) => setName(event.target.value)}
                disabled={saving}
              />
            </div>
            <div className="fc-snippet-field">
              <label className="fc-field-label" htmlFor="fc-snippet-keyword">
                缩写关键词（可选）
              </label>
              <GlassInput
                id="fc-snippet-keyword"
                size="sm"
                className="w-full"
                clearLabel="清空缩写"
                placeholder="例如：bdbg"
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
                disabled={saving}
              />
            </div>
          </div>
          <div className="fc-snippet-field fc-snippet-field--grow">
            <label className="fc-field-label" htmlFor="fc-snippet-content">
              片段内容
            </label>
            <textarea
              id="fc-snippet-content"
              className="fc-snippet-textarea mono"
              placeholder="例如：setTimeout(() => { debugger }, 1000)"
              value={content}
              onChange={(event) => setContent(event.target.value)}
              disabled={saving}
              spellCheck={false}
            />
          </div>
          {formError ? (
            <div className="fc-inline-error" role="alert">
              {formError}
            </div>
          ) : null}
          <div className="fc-snippet-editor-actions">
            <GlassButton material="clear" size="sm" onClick={closeEditor} disabled={saving}>
              取消
            </GlassButton>
            <GlassButton
              material="tinted"
              size="sm"
              className="fc-glass-btn-primary"
              icon={
                saving ? (
                  <span className="fc-spinner" aria-hidden="true" />
                ) : (
                  <Check size={13} strokeWidth={2} aria-hidden="true" />
                )
              }
              iconPosition="start"
              onClick={() => void submitEditor()}
              disabled={saving}
            >
              保存片段
            </GlassButton>
          </div>
        </div>
      ) : (
        <div className="fc-plugin-body fc-clipboard-body">
          <div className={`fc-clipboard-list-wrap${previewItem ? ' is-preview-open' : ''}`}>
            {rows.length === 0 ? (
              <SnippetsEmpty
                query={query}
                totalCount={totalCount}
                onCreate={() => onEditorChange({ kind: 'create' })}
              />
            ) : (
              <div
                className="fc-clipboard-scroll fc-scroll"
                ref={scrollRef}
                role="listbox"
                id="fc-results"
                aria-label="快速片段列表"
              >
                <LauncherGlassSelection
                  containerRef={scrollRef}
                  selectedIndex={rows.length > 0 ? selectedIndex : -1}
                  itemCount={rows.length}
                />
                {rows.map((row, index) => {
                  const selected = index === selectedIndex
                  const item = row.item
                  return (
                    <div
                      key={item.id}
                      id={`fc-result-${index}`}
                      role="option"
                      aria-selected={selected}
                      className={`fc-row fc-clipboard-row${deletingId === item.id ? ' is-deleting' : ''}`}
                      data-index={index}
                      data-flip-id={item.id}
                      onMouseEnter={() => onHover(index)}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => onActivate(index)}
                    >
                      <span className="fc-clip-block fc-clip-block--accent">
                        <Braces size={16} strokeWidth={1.5} aria-hidden="true" />
                      </span>
                      <span className="fc-clip-main">
                        <span className="fc-clip-title fc-clip-title--single">
                          <Highlight text={item.name} indices={row.titleIndices} />
                        </span>
                        <span className="fc-clip-subtitle mono">
                          <Highlight text={row.subtitle} indices={row.subtitleIndices} />
                        </span>
                      </span>
                      <span className="fc-clip-meta">
                        <span>{row.meta}</span>
                        <Keycap>↵</Keycap>
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
          {previewItem ? (
            <aside className="fc-preview" aria-label="片段预览">
              <div className="fc-preview-head">
                <span className="fc-snippet-preview-title">{previewItem.name}</span>
                {previewItem.keyword ? (
                  <span className="fc-snippet-keyword-pill mono">{previewItem.keyword}</span>
                ) : null}
              </div>
              <div className="fc-preview-divider" />
              <div className="fc-preview-content" ref={previewContentRef} key={previewItem.id}>
                <pre className="fc-preview-text mono">{previewItem.content}</pre>
              </div>
              <div className="fc-snippet-preview-foot">
                <span className="fc-snippet-preview-meta tnum">
                  {previewItem.useCount ? `已使用 ${previewItem.useCount} 次 · ` : ''}
                  更新于 {relativeTime(previewItem.updatedAt)}
                </span>
                <div className="fc-snippet-preview-actions">
                  <GlassButton
                    material="clear"
                    size="sm"
                    icon={<Copy size={12} strokeWidth={1.75} aria-hidden="true" />}
                    iconPosition="start"
                    onClick={() => onCopyOnly(previewItem)}
                  >
                    复制
                  </GlassButton>
                  <GlassButton
                    material="clear"
                    size="sm"
                    icon={<Pencil size={12} strokeWidth={1.75} aria-hidden="true" />}
                    iconPosition="start"
                    onClick={() => onEditorChange({ kind: 'edit', item: previewItem })}
                  >
                    编辑
                  </GlassButton>
                  <GlassButton
                    material="clear"
                    size="sm"
                    className="fc-glass-btn-danger-ghost"
                    icon={<Trash2 size={12} strokeWidth={1.75} aria-hidden="true" />}
                    iconPosition="start"
                    onClick={() => onDelete(previewItem)}
                  >
                    删除
                  </GlassButton>
                </div>
              </div>
            </aside>
          ) : null}
        </div>
      )}
      <div className="sr-only" aria-live="polite">
        {rows.length} 条快速片段
      </div>
    </div>
  )
}

function SnippetsEmpty({
  query,
  totalCount,
  onCreate
}: {
  query: string
  totalCount: number
  onCreate: () => void
}): React.JSX.Element {
  return (
    <div className="fc-empty">
      <div className="fc-empty-icon">
        {totalCount > 0 ? (
          <SearchX size={24} strokeWidth={1.5} aria-hidden="true" />
        ) : (
          <Braces size={24} strokeWidth={1.5} aria-hidden="true" />
        )}
      </div>
      <div className="fc-empty-title">
        {totalCount > 0 ? `没有匹配「${query}」的片段` : '还没有快速片段'}
      </div>
      <div className="fc-empty-description">
        {totalCount > 0
          ? '换个关键词试试，或直接新建一条片段。'
          : '记录常用代码或短语后，在启动台直接搜索名称并回车即可输入。'}
      </div>
      <GlassButton
        material="tinted"
        size="sm"
        className="fc-glass-btn-primary"
        icon={<Plus size={13} strokeWidth={2} aria-hidden="true" />}
        iconPosition="start"
        onClick={onCreate}
      >
        新建片段
      </GlassButton>
    </div>
  )
}
