// Checks that no dash characters appear in text players or the host will see.
// Run with: npm run check:text
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const ALL_DASHES = /[-‐‑‒–—―−﹘﹣－]/
const LONG_DASHES = /[‐‑‒–—―−﹘﹣－]/
let problems = 0

function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })
}

// Case Files: every character is shown to people, so no dash of any kind.
for (const file of walk('public/cases').filter((f) => f.endsWith('.csv'))) {
  readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
    // Web addresses may contain hyphens, so they are skipped:
    // the last column (sources) and the web address column of source rows.
    const cells = line.split(',')
    let textPart = cells.slice(0, -1).join(',')
    if (line.startsWith('source,')) textPart = textPart.replace(/https?:\/\/\S+/g, '')
    if (ALL_DASHES.test(textPart)) { problems++; console.log(`${file} line ${i + 1}: has a dash`) }
  })
}
// Code: hyphens are normal in code, but long dashes should never appear.
for (const file of walk('src')) {
  readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
    if (LONG_DASHES.test(line)) { problems++; console.log(`${file} line ${i + 1}: has a long dash`) }
  })
}
if (problems) { console.log(`\n${problems} problem(s) found.`); process.exit(1) }
console.log('No dashes found. Good!')
