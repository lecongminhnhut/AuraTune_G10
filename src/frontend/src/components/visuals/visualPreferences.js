import { createContext, useCallback, useContext, useEffect, useState } from 'react'

const STORAGE_KEY = 'auratune:visual-effects'
export const visualOptions = { auto: 'Tự động', off: 'Tắt', low: 'Thấp', high: 'Cao' }

export const VisualContext = createContext({
  preference: 'auto', quality: 'off', reducedMotion: false, setPreference: () => {},
})
export const useVisualPreferences = () => useContext(VisualContext)

function storedPreference() {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    return Object.hasOwn(visualOptions, value) ? value : 'auto'
  } catch {
    return 'auto'
  }
}

function readDevice() {
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  const compact = window.matchMedia?.('(pointer: coarse), (max-width: 767px)').matches ?? false
  const limitedBrandMotion = navigator.connection?.saveData === true || navigator.deviceMemory <= 2 || navigator.hardwareConcurrency <= 2
  const limited = compact || limitedBrandMotion || navigator.deviceMemory <= 4 || navigator.hardwareConcurrency <= 4
  return { reducedMotion, compact, limitedBrandMotion, autoQuality: limited ? 'low' : 'high' }
}

export function useVisualPreferenceState() {
  const [preference, setCurrentPreference] = useState(storedPreference)
  const [device, setDevice] = useState(readDevice)

  const setPreference = useCallback((next) => {
    try { window.localStorage.setItem(STORAGE_KEY, next) } catch { /* Cài đặt vẫn có hiệu lực trong phiên hiện tại. */ }
    setCurrentPreference(next)
  }, [])

  useEffect(() => {
    const queries = ['(prefers-reduced-motion: reduce)', '(pointer: coarse), (max-width: 767px)']
      .map(query => window.matchMedia?.(query))
    const connection = navigator.connection
    const update = () => setDevice(readDevice())
    for (const query of queries) query?.addEventListener?.('change', update)
    connection?.addEventListener?.('change', update)
    return () => {
      for (const query of queries) query?.removeEventListener?.('change', update)
      connection?.removeEventListener?.('change', update)
    }
  }, [])

  const quality = preference === 'off' ? 'off'
    : device.reducedMotion ? 'static'
      : preference === 'auto' ? device.autoQuality : preference
  return { ...device, preference, quality, setPreference }
}
