import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react'
import { InstallerError } from '../core/types'
import type { DeviceSession, InstallerErrorCode, InstallMode } from '../core/types'
import type { InstallerClient, LoadedApk } from './installer-client'
import { canRemoveExtraUsers, canStartInstall, createInitialState, wizardReducer } from './state'
import type { Failure, PhoneBrand, PrepareStepId, WizardState } from './state'

export interface WizardActions {
  start(): void
  goBack(): void
  selectBrand(brand: PhoneBrand): void
  togglePrepareStep(stepId: PrepareStepId): void
  completePrepare(): void
  /** Connects (or reuses the open connection), reads the phone, downloads the APK and runs the checks. */
  connect(): void
  /** Drops the current phone and goes back to the connect screen. */
  releaseDevice(): void
  setOwnershipConfirmed(confirmed: boolean): void
  selectMode(mode: InstallMode): void
  /** Starts the install, or retries it after a failure. */
  install(): void
  /**
   * Removes the extra users the phone has (deleting what is inside them), then checks the phone again, or retries
   * the install when that is where it stopped. Only bound to a button that says what will be deleted.
   */
  removeExtraUsers(): void
  restart(): void
}

export interface Wizard {
  readonly state: WizardState
  readonly actions: WizardActions
}

/** Errors that mean the download failed while the connection to the phone is still fine. */
const APK_ERROR_CODES: readonly InstallerErrorCode[] = ['apk_download_failed', 'apk_checksum_mismatch']

function toFailure(error: unknown): Failure {
  if (error instanceof InstallerError) return { code: error.code, detail: error.detail, reason: error.reason }
  if (error instanceof Error) return { code: 'unknown', detail: error.message }
  return { code: 'unknown', detail: String(error) }
}

export function useWizard(client: InstallerClient): Wizard {
  const [state, dispatch] = useReducer(wizardReducer, undefined, createInitialState)

  const stateRef = useRef(state)
  const sessionRef = useRef<DeviceSession | null>(null)
  const apkRef = useRef<LoadedApk | null>(null)
  /** Bumped whenever a new async run starts or the wizard resets; results of older runs are ignored. */
  const runIdRef = useRef(0)

  useEffect(() => {
    stateRef.current = state
  }, [state])

  const closeSession = useCallback((): void => {
    const session = sessionRef.current
    sessionRef.current = null
    if (session === null) return
    // Closing is best-effort: the phone may already be unplugged.
    session.close().catch(() => undefined)
  }, [])

  useEffect(() => closeSession, [closeSession])

  const ensureApk = useCallback(
    async (isCurrent: () => boolean): Promise<LoadedApk> => {
      if (apkRef.current !== null) return apkRef.current
      const emit = (status: 'running' | 'ok' | 'failed', progress?: number, logLine?: string): void => {
        if (isCurrent()) dispatch({ type: 'step_event', event: { stepId: 'download_apk', status, progress, logLine } })
      }
      emit('running', 0)
      try {
        const apk = await client.loadApk((loaded, total) => emit('running', total > 0 ? loaded / total : 0))
        apkRef.current = apk
        emit('ok', 1, `apk downloaded: ${apk.manifest.package}, ${apk.manifest.size} bytes, sha256 ${apk.manifest.sha256}`)
        return apk
      } catch (error) {
        emit('failed')
        throw error
      }
    },
    [client],
  )

  const connect = useCallback((): void => {
    const current = stateRef.current
    if (current.screen !== 'connect' && current.screen !== 'check') return
    runIdRef.current += 1
    const runId = runIdRef.current
    const isCurrent = (): boolean => runIdRef.current === runId

    const run = async (): Promise<void> => {
      dispatch({ type: 'connect_started' })
      try {
        let session = sessionRef.current
        if (session === null) {
          session = await client.connect(() => {
            if (isCurrent()) dispatch({ type: 'authorization_requested' })
          })
          if (!isCurrent()) {
            session.close().catch(() => undefined)
            return
          }
          sessionRef.current = session
        }
        dispatch({ type: 'device_reading' })
        const device = await client.inspect(session)
        const apk = await ensureApk(isCurrent)
        const issues = client.preflight(device, apk.manifest)
        if (isCurrent()) dispatch({ type: 'device_ready', device, issues: [...issues] })
      } catch (error) {
        if (!isCurrent()) return
        const failure = toFailure(error)
        // A failed download keeps the phone connected, so retrying only repeats the download.
        if (!APK_ERROR_CODES.includes(failure.code)) closeSession()
        dispatch({ type: 'connect_failed', failure })
      }
    }
    void run()
  }, [client, closeSession, ensureApk])

  const install = useCallback((): void => {
    if (!canStartInstall(stateRef.current)) return
    const mode = stateRef.current.mode
    const session = sessionRef.current
    runIdRef.current += 1
    const runId = runIdRef.current
    const isCurrent = (): boolean => runIdRef.current === runId

    if (session === null) {
      dispatch({ type: 'connect_failed', failure: { code: 'connection_lost', detail: 'no open session' } })
      return
    }

    const run = async (): Promise<void> => {
      dispatch({ type: 'install_started' })
      try {
        const apk = await ensureApk(isCurrent)
        const report = await client.runInstall(session, apk.bytes, apk.manifest, (event) => {
          if (isCurrent()) dispatch({ type: 'step_event', event })
        }, { mode })
        if (isCurrent()) dispatch({ type: 'install_finished', report })
      } catch (error) {
        if (isCurrent()) dispatch({ type: 'install_failed', failure: toFailure(error) })
      }
    }
    void run()
  }, [client, ensureApk])

  const removeExtraUsers = useCallback((): void => {
    const current = stateRef.current
    if (!canRemoveExtraUsers(current)) return
    const session = sessionRef.current
    if (session === null) {
      dispatch({ type: 'connect_failed', failure: { code: 'connection_lost', detail: 'no open session' } })
      return
    }
    const fromCheck = current.screen === 'check'
    runIdRef.current += 1
    const runId = runIdRef.current
    const isCurrent = (): boolean => runIdRef.current === runId

    const run = async (): Promise<void> => {
      dispatch({ type: 'cleanup_started' })
      try {
        const result = await client.removeExtraUsers(session)
        if (!isCurrent()) return
        dispatch({ type: 'cleanup_finished', result })
        // The screen still shows the old findings: look at the phone again, or go on with the install.
        if (fromCheck) connect()
        else if (result.removed.length > 0) install()
      } catch (error) {
        if (!isCurrent()) return
        closeSession()
        dispatch({ type: 'connect_failed', failure: toFailure(error) })
      }
    }
    void run()
  }, [client, closeSession, connect, install])

  const releaseDevice = useCallback((): void => {
    runIdRef.current += 1
    closeSession()
    dispatch({ type: 'device_released' })
  }, [closeSession])

  const restart = useCallback((): void => {
    runIdRef.current += 1
    closeSession()
    dispatch({ type: 'restarted' })
  }, [closeSession])

  const actions = useMemo<WizardActions>(
    () => ({
      start: () => dispatch({ type: 'started' }),
      goBack: () => dispatch({ type: 'went_back' }),
      selectBrand: (brand) => dispatch({ type: 'brand_selected', brand }),
      togglePrepareStep: (stepId) => dispatch({ type: 'prepare_step_toggled', stepId }),
      completePrepare: () => dispatch({ type: 'prepare_completed' }),
      connect,
      releaseDevice,
      setOwnershipConfirmed: (confirmed) => dispatch({ type: 'ownership_confirmation_changed', confirmed }),
      selectMode: (mode) => dispatch({ type: 'mode_selected', mode }),
      install,
      removeExtraUsers,
      restart,
    }),
    [connect, install, releaseDevice, removeExtraUsers, restart],
  )

  return { state, actions }
}
