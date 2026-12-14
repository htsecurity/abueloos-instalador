import { useEffect, useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
import { useI18n } from './i18n/context'
import { DemoBanner } from './ui/components/DemoBanner'
import { Footer } from './ui/components/Footer'
import { SCREEN_HEADING_ID } from './ui/components/ScreenHeading'
import { SidePanel } from './ui/components/SidePanel'
import { selectClient } from './ui/installer-client'
import { CheckScreen } from './ui/screens/CheckScreen'
import { ConnectScreen } from './ui/screens/ConnectScreen'
import { DoneScreen } from './ui/screens/DoneScreen'
import { InstallScreen } from './ui/screens/InstallScreen'
import { PrepareScreen } from './ui/screens/PrepareScreen'
import { StartScreen } from './ui/screens/StartScreen'
import { useLeaveWarning } from './ui/use-leave-warning'
import { useWizard } from './ui/use-wizard'
import type { Wizard } from './ui/use-wizard'

const MAIN_ID = 'main'

interface ScreenContext {
  readonly wizard: Wizard
  readonly browserSupported: boolean
  /** Demo or emulator: there is no phone on a cable to report about. */
  readonly isDemo: boolean
  /** Demo only: nothing is installed anywhere. */
  readonly simulated: boolean
}

function renderScreen({ wizard, browserSupported, isDemo, simulated }: ScreenContext): ReactNode {
  const { state, actions } = wizard
  switch (state.screen) {
    case 'start':
      return <StartScreen browserSupported={browserSupported} onStart={actions.start} />
    case 'prepare':
      return (
        <PrepareScreen
          state={state}
          onSelectBrand={actions.selectBrand}
          onToggleStep={actions.togglePrepareStep}
          onContinue={actions.completePrepare}
          onBack={actions.goBack}
        />
      )
    case 'connect':
      return (
        <ConnectScreen
          state={state}
          browserSupported={browserSupported}
          onConnect={actions.connect}
          onBack={actions.goBack}
        />
      )
    case 'check':
      if (state.device === null) return null
      return (
        <CheckScreen
          state={state}
          device={state.device}
          onConfirmChange={actions.setOwnershipConfirmed}
          onModeChange={actions.selectMode}
          onInstall={actions.install}
          onRecheck={actions.connect}
          onOtherPhone={actions.releaseDevice}
          onRemoveExtraUsers={actions.removeExtraUsers}
        />
      )
    case 'install':
      return (
        <InstallScreen
          state={state}
          onRetry={actions.install}
          onReconnect={actions.releaseDevice}
          onRemoveExtraUsers={actions.removeExtraUsers}
        />
      )
    case 'done':
      if (state.report === null) return null
      return (
        <DoneScreen
          state={state}
          report={state.report}
          isDemo={isDemo}
          simulated={simulated}
          onRepeat={actions.releaseDevice}
          onAnother={actions.restart}
        />
      )
  }
}

export default function App() {
  const { t } = useI18n()
  const { client, isDemo, isEmulator } = useMemo(() => selectClient(window.location.search), [])
  const browserSupported = useMemo(() => client.isSupported(), [client])
  const wizard = useWizard(client)
  const { screen, installPhase, connectPhase } = wizard.state

  useLeaveWarning(installPhase === 'running')

  // A retry can replace all controls without changing the route. Keep focus on the new content.
  const previous = useRef({ screen, installPhase, connectPhase })
  useEffect(() => {
    const last = previous.current
    previous.current = { screen, installPhase, connectPhase }
    const connectError = screen === 'connect' && connectPhase === 'error' && last.connectPhase !== connectPhase
    const rechecked = screen === 'check' && connectPhase === 'idle' && last.connectPhase !== 'idle'
    const installChanged = screen === 'install' && installPhase !== last.installPhase
    if (last.screen === screen && !connectError && !rechecked && !installChanged) return
    const heading = document.getElementById(SCREEN_HEADING_ID)
    window.scrollTo({ top: 0 })
    heading?.focus({ preventScroll: true })
    if (heading && heading.getBoundingClientRect().bottom > window.innerHeight) {
      heading.scrollIntoView({ block: 'center' })
    }
  }, [screen, connectPhase, installPhase])

  return (
    <div className="min-h-dvh wide:grid wide:grid-cols-[21rem_minmax(0,1fr)]">
      <a
        href={`#${MAIN_ID}`}
        className="sr-only focus-visible:not-sr-only focus-visible:absolute focus-visible:top-3 focus-visible:left-3 focus-visible:z-10 focus-visible:rounded-lg focus-visible:bg-white focus-visible:px-4 focus-visible:py-2 focus-visible:font-bold"
      >
        {t.common.skipToContent}
      </a>

      <SidePanel screen={screen} />

      <div className="flex min-w-0 flex-col wide:min-h-dvh">
        {isDemo && <DemoBanner />}
        {isEmulator && <DemoBanner kind="emulator" />}
        <main id={MAIN_ID} className="flex-1 px-5 py-9 compact:px-2 sm:px-10 sm:py-12 wide:px-16 wide:py-16">
          <div className="max-w-[46rem]">{renderScreen({ wizard, browserSupported, isDemo: isDemo || isEmulator, simulated: isDemo })}</div>
        </main>
        <Footer />
      </div>
    </div>
  )
}
