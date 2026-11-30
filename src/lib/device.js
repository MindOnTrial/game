import { useEffect, useState } from 'react'

// Remembers if this person uses a phone or a laptop, and sets the page layout.
const KEY = 'mot_device'
const EVENT = 'mot-device-change'

export const guessDevice = () =>
  window.matchMedia('(max-width: 760px), (pointer: coarse) and (max-width: 1024px)').matches ? 'phone' : 'laptop'

export function getDevice() {
  const d = localStorage.getItem(KEY)
  return d === 'phone' || d === 'laptop' ? d : null
}

export function setDevice(d) {
  localStorage.setItem(KEY, d)
  window.dispatchEvent(new Event(EVENT))
}

export function useDevice() {
  const [device, setState] = useState(getDevice)
  useEffect(() => {
    const on = () => setState(getDevice())
    window.addEventListener(EVENT, on)
    window.addEventListener('storage', on)
    return () => { window.removeEventListener(EVENT, on); window.removeEventListener('storage', on) }
  }, [])
  useEffect(() => {
    document.body.dataset.device = device || guessDevice()
  }, [device])
  return device
}
