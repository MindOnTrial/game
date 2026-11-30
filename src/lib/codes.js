// Letters that are easy to read aloud and type. No I or O, so no mix up with 1 and 0.
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const PASSPORT = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function pick(chars, n) {
  const bytes = new Uint32Array(n)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => chars[b % chars.length]).join('')
}

export const newRoomCode = () => pick(LETTERS, 5)
export const newPassportCode = () => pick(PASSPORT, 8)
export const newSecret = () => pick(PASSPORT, 24)
export const newId = () => crypto.randomUUID()

// Show a passport code in two groups of four, with a space, for easy reading.
export const showPassport = (code) => (code ? code.slice(0, 4) + ' ' + code.slice(4) : '')
