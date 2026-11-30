import { useEffect, useRef } from 'react'
import { guessDevice, setDevice } from '../lib/device.js'
import { Asterisk } from './Bits.jsx'

// The popup that asks: are you on a phone or a laptop?
export default function DevicePicker() {
  const guess = guessDevice()
  const firstRef = useRef(null)
  useEffect(() => { firstRef.current?.focus() }, [])

  const phone = (
    <button key="phone" ref={guess === 'phone' ? firstRef : null} className="btn device-btn" onClick={() => setDevice('phone')}>
      <span className="device-icon" aria-hidden="true">📱</span> Phone
    </button>
  )
  const laptop = (
    <button key="laptop" ref={guess === 'laptop' ? firstRef : null} className="btn device-btn" onClick={() => setDevice('laptop')}>
      <span className="device-icon" aria-hidden="true">💻</span> Laptop or computer
    </button>
  )

  return (
    <div className="overlay">
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="device-q">
        <h2 id="device-q"><Asterisk /> Are you on a phone or a laptop?</h2>
        <p className="muted">We will make the game fit your screen. You can change this later.</p>
        <div className="stack">{guess === 'phone' ? [phone, laptop] : [laptop, phone]}</div>
      </div>
    </div>
  )
}

export function DeviceSwitch({ device }) {
  const other = device === 'phone' ? 'laptop' : 'phone'
  return (
    <button className="link device-switch" onClick={() => setDevice(other)}>
      {device === 'phone' ? 'Phone view' : 'Laptop view'}: switch to {other} view
    </button>
  )
}
