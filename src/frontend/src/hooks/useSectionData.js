import { useCallback, useEffect, useState } from 'react'

// Group 020: one independent request per Home section (021-FR-006, FR-007).
// status: 'loading' | 'ready' | 'error'. `retry` runs the request again.
// `key` identifies the request (for example the chart period); a new key starts a new load.
export default function useSectionData(load, key = '') {
  const [attempt, setAttempt] = useState(0)
  const requestKey = `${key}#${attempt}`
  const [result, setResult] = useState({ requestKey: null, status: 'loading', data: null, error: null })

  useEffect(() => {
    const controller = new AbortController()
    Promise.resolve()
      .then(() => load({ signal: controller.signal }))
      .then((data) => { if (!controller.signal.aborted) setResult({ requestKey, status: 'ready', data, error: null }) })
      .catch((error) => {
        if (controller.signal.aborted || error?.name === 'AbortError') return
        setResult({ requestKey, status: 'error', data: null, error: error?.message || 'Không tải được dữ liệu.' })
      })
    return () => controller.abort()
    // `load` is read when the key changes; callers pass a new key for new parameters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey])

  const retry = useCallback(() => setAttempt((value) => value + 1), [])
  const current = result.requestKey === requestKey ? result : { status: 'loading', data: null, error: null }
  return { status: current.status, data: current.data, error: current.error, retry }
}
