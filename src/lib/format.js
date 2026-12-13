// "Today 4:05 PM", "Yesterday 7:12 PM", "Dec 3 4:05 PM", "Dec 3, 2025".
export function when(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  const now = new Date()
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const diff = Math.round((day(now) - day(d)) / 86400000)
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  if (diff === 0) return `Today ${time}`
  if (diff === 1) return `Yesterday ${time}`
  if (d.getFullYear() !== now.getFullYear()) return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
  return `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })} ${time}`
}

export const ACTION_TEXT = {
  out: 'Checked out to',
  in: 'Checked in from',
  assigned: 'Assigned to',
  unassigned: 'Unassigned from',
}
