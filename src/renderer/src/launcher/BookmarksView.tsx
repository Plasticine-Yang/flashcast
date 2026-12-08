import { Bookmark, Globe, RefreshCw, SearchX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { ChromeBookmarksPluginPage } from '@shared/types'
import { api } from '../bridge'
import { GlassButton } from '../components/liquid-glass'
import { Highlight, Keycap, SkeletonRows, ErrorCard, VirtualList, scrollRowIntoView } from '../components/ui'
import type { BookmarkRowModel } from './helpers'
import { LauncherGlassSelection } from './LauncherGlassSelection'

export function BookmarksView({
  page,
  rows,
  query,
  selectedIndex,
  loading,
  onHover,
  onActivate,
  onSettings,
  onRetry
}: {
  page: ChromeBookmarksPluginPage | null
  rows: BookmarkRowModel[]
  query: string
  selectedIndex: number
  loading: boolean
  onHover: (index: number) => void
  onActivate: (index: number) => void
  onSettings: () => void
  onRetry: () => void
}): React.JSX.Element {
  const [favicons, setFavicons] = useState<Record<string, string>>({})
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!page) return
    const domains = [...new Set(page.bookmarks.map((bookmark) => bookmark.domain).filter(Boolean))].slice(0, 80)
    if (domains.length === 0) return
    let cancelled = false
    void api
      .getFavicons(domains)
      .then((result) => {
        if (!cancelled) setFavicons(result)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [page])

  useEffect(() => {
    scrollRowIntoView(scrollRef.current, selectedIndex)
  }, [selectedIndex, rows.length])

  const errorCode = page?.errorCode ?? null
  const missingProfile = errorCode === 'no-profile'
  const permissionDenied = errorCode === 'permission-denied'

  const showVirtual = rows.length > 60
  const profile = page?.profiles.find((item) => item.dir === page.selectedProfile)

  return (
    <div className="fc-plugin">
      <div className="fc-plugin-head">
        <h1 className="fc-plugin-title">Chrome 书签</h1>
        <span className="fc-plugin-head-meta">
          {page && !page.errorCode ? `${page.bookmarks.length} 个书签` : null}
          {page?.bookmarkSource === 'account' ? ' · 账户书签' : ''}
          {profile ? ` · ${profile.name}` : ''}
        </span>
      </div>
      <div className="fc-plugin-body">
        {loading ? (
          <SkeletonRows count={4} />
        ) : page?.error ? (
          <ErrorCard
            title={
              missingProfile
                ? '未找到 Chrome Profile'
                : permissionDenied
                  ? '无法读取 Chrome 数据目录'
                  : page.error
            }
            description={
              missingProfile
                ? '请先安装 Google Chrome 并至少打开一次，或在插件设置中选择已存在的 Profile。'
                : permissionDenied
                  ? 'macOS 没有允许 Flashcast 读取 Chrome 的 Profile 目录。请在「系统设置 → 隐私与安全性 → 完全磁盘访问权限」里勾选 Flashcast；如果开关已经开着，先移除旧条目再重新添加，然后重启 Flashcast。'
                  : '可能是书签文件被占用或格式异常，请稍后重试。'
            }
          >
            {permissionDenied ? (
              <GlassButton
                material="tinted"
                size="sm"
                className="fc-glass-btn-primary"
                onClick={() => void api.openSystemSettings('full-disk-access')}
              >
                打开完全磁盘访问权限
              </GlassButton>
            ) : null}
            {missingProfile ? (
              <GlassButton
                material="tinted"
                size="sm"
                className="fc-glass-btn-primary"
                onClick={onSettings}
              >
                选择 Profile
              </GlassButton>
            ) : null}
            <GlassButton
              material="clear"
              size="sm"
              icon={<RefreshCw size={13} strokeWidth={1.75} aria-hidden="true" />}
              iconPosition="start"
              onClick={onRetry}
            >
              重试
            </GlassButton>
          </ErrorCard>
        ) : rows.length === 0 ? (
          query ? (
            <div className="fc-no-results">
              <div className="fc-no-results-icon">
                <SearchX size={26} strokeWidth={1.5} aria-hidden="true" />
              </div>
              <div className="fc-no-results-title">没有匹配的书签</div>
              <div className="fc-no-results-hint">试试标题、网址或文件夹名，例如「github」「工作」「docs」</div>
            </div>
          ) : (
            <div className="fc-empty">
              <div className="fc-empty-icon">
                <Bookmark size={26} strokeWidth={1.5} aria-hidden="true" />
              </div>
              <div className="fc-empty-title">这个 Profile 还没有书签</div>
              <div className="fc-empty-description">在 Chrome 中添加书签后，会按书签栏顺序出现在这里。</div>
              <GlassButton material="clear" size="sm" onClick={onRetry} className="mt-2">
                重新加载
              </GlassButton>
            </div>
          )
        ) : showVirtual ? (
          <VirtualList
            items={rows}
            rowHeight={48}
            activeIndex={selectedIndex}
            className="fc-plugin-scroll"
            renderRow={(row, index) => (
              <BookmarkRow
                key={row.bookmark.id}
                row={row}
                index={index}
                selected={index === selectedIndex}
                favicon={favicons[row.bookmark.domain]}
                onHover={onHover}
                onActivate={onActivate}
              />
            )}
          />
        ) : (
          <div
            className="fc-plugin-scroll fc-scroll"
            ref={scrollRef}
            role="listbox"
            id="fc-results"
            aria-label="Chrome 书签"
          >
            <LauncherGlassSelection
              containerRef={scrollRef}
              selectedIndex={rows.length > 0 ? selectedIndex : -1}
              itemCount={rows.length}
            />
            {rows.map((row, index) => (
              <BookmarkRow
                key={row.bookmark.id}
                row={row}
                index={index}
                selected={index === selectedIndex}
                favicon={favicons[row.bookmark.domain]}
                onHover={onHover}
                onActivate={onActivate}
              />
            ))}
          </div>
        )}
      </div>
      <div className="sr-only" aria-live="polite">
        {rows.length} 个书签结果
      </div>
    </div>
  )
}

function BookmarkRow({
  row,
  index,
  selected,
  favicon,
  onHover,
  onActivate
}: {
  row: BookmarkRowModel
  index: number
  selected: boolean
  favicon?: string
  onHover: (index: number) => void
  onActivate: (index: number) => void
}): React.JSX.Element {
  const folder = row.bookmark.folder.join(' / ')
  return (
    <div
      id={`fc-result-${index}`}
      role="option"
      aria-selected={selected}
      className="fc-row fc-bookmark-row"
      data-index={index}
      data-flip-id={row.bookmark.id}
      onMouseEnter={() => onHover(index)}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => onActivate(index)}
    >
      <span className="fc-bookmark-favicon">
        {favicon ? (
          <img src={favicon} alt="" draggable={false} />
        ) : (
          <Globe size={16} strokeWidth={1.5} aria-hidden="true" />
        )}
      </span>
      <span className="fc-row-body">
        <span className="fc-row-title">
          <Highlight text={row.bookmark.title} indices={row.titleIndices} />
        </span>
        <span className="fc-bookmark-url">
          <Highlight text={row.displayUrl} indices={row.urlIndices} />
        </span>
      </span>
      {folder ? (
        <span className="fc-chip fc-bookmark-folder">
          <Highlight text={folder} indices={row.folderIndices} />
        </span>
      ) : null}
      <span className="fc-row-tail fc-bookmark-enter">
        <Keycap>↵</Keycap>
      </span>
    </div>
  )
}
