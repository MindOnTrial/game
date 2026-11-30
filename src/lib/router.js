import { useEffect, useState } from 'react'

// Simple page addresses after the # sign, like #/host/ABCDE.
// This works on GitHub Pages without any server setup.
export function useRoute() {
  const get = () => window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean)
  const [parts, setParts] = useState(get)
  useEffect(() => {
    const on = () => setParts(get())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return parts
}

export const go = (path) => { window.location.hash = '#/' + path }

export const joinLink = (code) =>
  window.location.origin + window.location.pathname + '#/join/' + code
