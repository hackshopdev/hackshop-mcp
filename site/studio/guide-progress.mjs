// A project uses the same public part, tool and step IDs in both languages.
// Keep old standalone checklists untouched. Honor both sets of previous checks
// until a reader explicitly changes supplies in the shared list.
export const shelfKey = 'hackshop-workshop-projects-1'
export const guideKey = slug => 'hackshop-guide-01-' + slug.charAt(0).toUpperCase() + slug.slice(1)

export function supplyKeys(parts, tools) {
  return [
    ...Object.keys(parts).filter(id => id !== 'T1').map(id => 'part/' + id),
    ...Object.keys(tools).map(id => 'tool/' + id),
  ]
}

function shelf() {
  const value = JSON.parse(localStorage.getItem(shelfKey) ?? '{}')
  if (!value || Array.isArray(value) || typeof value !== 'object') throw Error('Invalid workshop data')
  return value
}

export function readProgress(slug, keys, count = 10) {
  let row
  try { row = shelf()[slug] } catch {}
  const packed = new Set(Array.isArray(row?.packed) ? row.packed : [])
  if (keys.length && !row?.sharedSupplies) {
    try {
      const ids = JSON.parse(localStorage.getItem(guideKey(slug)) ?? '[]')
      if (Array.isArray(ids)) for (const key of keys) {
        const [kind, id] = key.split('/')
        const old = kind === 'tool' && keys.includes('part/' + id) ? 'tool-' + id : id
        if (ids.includes(old)) packed.add(key)
      }
    } catch {}
  }
  const checked = Array.isArray(row?.checkedSteps) ? row.checkedSteps : []
  return {
    packed: keys.filter(key => packed.has(key)),
    checkedSteps: Array.from({ length: count }, (_, i) => i + 1).filter(n => checked.includes(n)),
    last: Number.isInteger(row?.last) && row.last >= 0 && row.last < count ? row.last : 0,
  }
}

// Re-read before writing and change only the fields the visitor just edited.
// In particular, opening a step cannot replace a parts list from another tab.
export function saveProgress(slug, fields) {
  const { packed, checkedSteps, last } = fields
  try {
    const projects = shelf()
    const row = { ...projects[slug] }
    if (Array.isArray(packed)) {
      row.packed = packed
      row.sharedSupplies = true
    }
    if (Array.isArray(checkedSteps)) row.checkedSteps = checkedSteps
    if (Number.isInteger(last)) row.last = last
    projects[slug] = row
    localStorage.setItem(shelfKey, JSON.stringify(projects))
    return true
  } catch { return false }
}

export function nextStep(checked, count) {
  for (let n = 1; n <= count; n++) if (!checked.includes(n)) return n
  return null
}
