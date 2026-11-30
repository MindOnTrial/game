// Picks a role for a new player. The same rule is used in supabase/schema.sql.
// Roles are filled in turns, in Case File order: first one judge, one prosecution,
// one defense, one juror; then a second of each (where allowed), and so on.
// A role with max 0 has no limit.
export function pickRole(roles, counts) {
  if (!roles.length) return 'player'
  for (let round = 1; round < 10000; round++) {
    for (const r of roles) {
      const have = counts[r.id] || 0
      if (have < round && (r.max === 0 || have < r.max)) return r.id
    }
  }
  return roles[roles.length - 1].id
}
