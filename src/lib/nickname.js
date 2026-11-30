// Checks a nickname before joining. Returns a message if something is wrong.
export function checkNickname(name) {
  const n = name.trim()
  if (n.length < 2) return 'Please type a nickname with at least 2 letters.'
  if (n.length > 20) return 'Please use 20 letters or fewer.'
  if (n.includes('@')) return 'Please do not use an email address. Use a fun nickname.'
  if (/\d{6,}/.test(n)) return 'Please do not use phone numbers. Use a fun nickname.'
  return null
}
