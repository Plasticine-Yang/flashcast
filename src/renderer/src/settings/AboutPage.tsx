import { ExternalLink, Power, ScrollText } from 'lucide-react'
import { useState } from 'react'
import type { BootstrapData, UpdateState } from '@shared/types'
import { api } from '../bridge'
import { Button } from '../components/ui'
import { Modal, PageHeader, PlatformName, Section, Logo } from './components'
import { UpdateCard } from './UpdateCard'

const LICENSES = [
  { name: 'Electron', license: 'MIT', note: '跨平台桌面运行时' },
  { name: 'React', license: 'MIT', note: '界面渲染' },
  { name: 'Lucide', license: 'ISC', note: '线性图标' },
  { name: 'Geist', license: 'OFL-1.1', note: '主界面字体' },
  { name: 'Inter', license: 'OFL-1.1', note: '后备界面字体' },
  { name: 'JetBrains Mono', license: 'OFL-1.1', note: '等宽字体' },
  { name: 'electron-vite / Vite', license: 'MIT', note: '构建工具链' }
]

export function AboutPage({
  data,
  update,
  onToast
}: {
  data: BootstrapData
  update: UpdateState | null
  onToast: (message: string, tone?: 'default' | 'success' | 'warning' | 'danger') => void
}): React.JSX.Element {
  const [licensesOpen, setLicensesOpen] = useState(false)
  const [quitBusy, setQuitBusy] = useState(false)

  return (
    <>
      <PageHeader title="关于" description="版本信息、更新检查与开源许可。" />
      <div className="settings-stack">
        <div className="settings-about-hero">
          <div className="settings-about-mark">
            <Logo size={48} />
          </div>
          <div className="settings-about-copy">
            <div className="settings-about-name">
              Flashcast
              <span className="settings-about-version mono">v{data.version}</span>
            </div>
            <p className="settings-about-tagline">
              键盘优先、插件驱动的跨平台桌面启动器，数据与配置全部本地优先。
            </p>
          </div>
        </div>

        <Section title="更新" description="检查新版本，下载后一键重启安装。">
          <UpdateCard data={data} update={update} onToast={onToast} />
        </Section>

        <Section title="应用信息">
          <div className="settings-group">
            <div className="settings-kv settings-kv--grouped">
              <span>版本</span>
              <code>v{data.version}</code>
            </div>
            <div className="settings-kv settings-kv--grouped">
              <span>运行平台</span>
              <span>{PlatformName({ platform: data.platform })}</span>
            </div>
            <div className="settings-kv settings-kv--grouped">
              <span>数据目录</span>
              <code>{data.dataDir}</code>
            </div>
            <div className="settings-kv settings-kv--grouped">
              <span>构建类型</span>
              <span>{data.isDev ? '开发构建' : '稳定构建'}</span>
            </div>
          </div>
        </Section>

        <Section title="开源许可">
          <div className="settings-update-row">
            <div>
              <div className="settings-row-label">第三方组件</div>
              <div className="settings-row-description">
                Flashcast 使用了 Electron、React、Lucide 与开源字体。
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              icon={<ScrollText size={13} strokeWidth={1.75} aria-hidden="true" />}
              onClick={() => setLicensesOpen(true)}
            >
              查看许可
            </Button>
          </div>
        </Section>

        <div className="settings-about-footer">
          <Button
            variant="danger"
            size="sm"
            icon={<Power size={13} strokeWidth={1.75} aria-hidden="true" />}
            disabled={quitBusy}
            onClick={() => {
              setQuitBusy(true)
              api.quit()
            }}
          >
            退出 Flashcast
          </Button>
          <span className="settings-hint">
            退出后将停止监听全局快捷键与剪贴板。可以随时重新启动。
          </span>
        </div>
      </div>

      <Modal
        open={licensesOpen}
        title="开源许可"
        description="以下组件遵循各自的开源许可证。"
        onClose={() => setLicensesOpen(false)}
        width={540}
        footer={
          <Button variant="secondary" size="sm" onClick={() => setLicensesOpen(false)}>
            关闭
          </Button>
        }
      >
        <div className="settings-license-list">
          {LICENSES.map((license) => (
            <div className="settings-license-row" key={license.name}>
              <div>
                <div className="settings-license-name">{license.name}</div>
                <div className="settings-hint">{license.note}</div>
              </div>
              <span className="settings-chip">{license.license}</span>
            </div>
          ))}
        </div>
        <p className="settings-hint">
          完整许可证文本随应用分发，可在项目仓库的 node_modules 许可证文件中查看。
        </p>
        <button type="button" className="settings-link-button" onClick={() => setLicensesOpen(false)}>
          <ExternalLink size={12} strokeWidth={1.5} aria-hidden="true" />
          返回设置
        </button>
      </Modal>
    </>
  )
}
