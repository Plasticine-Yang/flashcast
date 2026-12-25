import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/geist/index.css'
import '@fontsource-variable/inter/index.css'
import '@fontsource-variable/jetbrains-mono/index.css'
import './styles/tailwind.css'
import './styles/design-tokens.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/launcher.css'
import './styles/plugin.css'
import './styles/settings.css'
import { App } from './App'
import { isMock } from './bridge'

if (isMock) document.documentElement.dataset.preview = 'true'
document.documentElement.style.colorScheme = 'light'

const params = new URLSearchParams(window.location.search)
const platform = params.get('platform') ?? null
if (platform) document.documentElement.dataset.forcedPlatform = platform

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
