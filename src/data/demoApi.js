// Demo mode: a made-up team saved in this browser only. Same interface as supabaseApi.js,
// and it copies the database trigger's history rules (supabase/schema.sql, singlet_track).

import { label } from '../domain/singlets.js'

const KEY = 'singlet-tracker-demo'
const ME = { id: 'demo-coach', email: 'coach@demo.team' }

const FIRST = ['Jake', 'Owen', 'Liam', 'Mason', 'Eli', 'Noah', 'Caleb', 'Ava', 'Gavin', 'Isaac', 'Ty', 'Brody', 'Kaden', 'Luis', 'Mia', 'Drew', 'Cole', 'Wyatt', 'Sam', 'Reese', 'Hunter', 'Nate', 'Aiden', 'Grace', 'Logan', 'Carter', 'Jonah', 'Zoe', 'Miles', 'Rory', 'Ben', 'Dom', 'Abby', 'Trey', 'Max', 'Lane']
const LAST = ['Smith', 'Van Dyke', 'Nguyen', 'Miller', 'Ortiz', 'Brown', 'Kowalski', 'Davis', 'Hughes', 'Patel', 'Reyes', 'Larson', 'Fischer', 'Morales', 'Kim', 'Novak', 'Anderson', 'Bauer', 'Price', 'Olsen', 'Jensen', 'Ward', 'Schmidt', 'Lopez', 'Becker', 'Hayes', 'Diaz', 'Young', 'Carlson', 'Murphy', 'Ross', 'Foster', 'Wagner', 'Ellis', 'Grant', 'Stone']
const WEIGHTS = ['106', '113', '120', '126', '132', '138', '144', '150', '157', '165', '175', '190', '215', 'HWT']
const SIZES_BY_WEIGHT = { 106: 'XS', 113: 'XS', 120: 'S', 126: 'S', 132: 'S', 138: 'M', 144: 'M', 150: 'M', 157: 'L', 165: 'L', 175: 'L', 190: 'XL', 215: '2XL', HWT: '3XL' }

const DEMO_SIZES = ['XS', 'S', 'S', 'M', 'M', 'M', 'L', 'L', 'L', 'XL', '2XL', '3XL', 'S', 'M', 'L']

const uid = () => crypto.randomUUID()
const now = () => new Date().toISOString()

function sample() {
  const wrestlers = FIRST.map((f, i) => ({
    id: uid(),
    first_name: f,
    last_name: LAST[i],
    name: `${f} ${LAST[i]}`,
    size: SIZES_BY_WEIGHT[WEIGHTS[i % WEIGHTS.length]],
    notes: null,
    created_at: now(),
  }))
  const singlets = []
  for (const color of ['R', 'B', 'W']) {
    for (let n = 1; n <= 32; n++) {
      singlets.push({ id: uid(), color, number: n, size: DEMO_SIZES[n % DEMO_SIZES.length], wrestler_id: null, is_out: false, out_at: null, notes: null, created_at: now() })
    }
  }
  // Most wrestlers have a red and a black; a few have only one; a few have none.
  const pool = (color) => singlets.filter((s) => s.color === color && !s.wrestler_id)
  wrestlers.forEach((w, i) => {
    if (i % 9 === 8) return
    const size = w.size
    for (const color of i % 5 === 4 ? ['R'] : i % 4 === 0 ? ['R', 'B', 'W'] : ['R', 'B']) {
      const s = pool(color).find((x) => x.size === size) ?? pool(color)[0]
      if (!s) continue
      s.wrestler_id = w.id
      if (i % 3 === 0 && color === 'R') {
        s.is_out = true
        s.out_at = now()
      }
    }
  })
  return { coaches: [{ email: ME.email, added_at: now() }, { email: 'assistant@demo.team', added_at: now() }], wrestlers, singlets, log: [], nextLog: 1 }
}

export function createDemoApi() {
  let db
  try {
    db = JSON.parse(localStorage.getItem(KEY)) ?? sample()
  } catch {
    db = sample()
  }
  const save = () => localStorage.setItem(KEY, JSON.stringify(db))
  save()

  const nameOf = (id) => db.wrestlers.find((w) => w.id === id)?.name ?? null
  const log = (s, wrestler_id, action) =>
    db.log.unshift({ id: db.nextLog++, at: now(), singlet_id: s.id, singlet_label: label(s), wrestler_id, wrestler_name: nameOf(wrestler_id), action, by_email: ME.email })

  // Mirrors singlet_track in schema.sql.
  function applyPatch(s, patch) {
    const next = { ...s, ...patch }
    if (!next.wrestler_id || s.wrestler_id !== next.wrestler_id) next.is_out = false
    if (s.wrestler_id !== next.wrestler_id && s.wrestler_id) {
      if (s.is_out) log(s, s.wrestler_id, 'in')
      log(s, s.wrestler_id, 'unassigned')
    }
    if (next.wrestler_id && s.wrestler_id !== next.wrestler_id) log(next, next.wrestler_id, 'assigned')
    if (next.is_out !== s.is_out && (next.is_out || s.wrestler_id === next.wrestler_id)) log(next, next.wrestler_id, next.is_out ? 'out' : 'in')
    if (next.is_out !== s.is_out) next.out_at = next.is_out ? now() : null
    Object.assign(s, next)
  }

  const copy = (x) => JSON.parse(JSON.stringify(x))
  const fail = (msg) => {
    throw new Error(msg)
  }

  return {
    mode: 'demo',

    async load() {
      return { me: ME, isCoach: true, ...copy({ coaches: db.coaches, wrestlers: db.wrestlers, singlets: db.singlets, log: db.log.slice(0, 500) }) }
    },

    async addWrestlers(rows) {
      const added = rows.map((r) => ({ id: uid(), first_name: '', last_name: '', size: null, notes: null, created_at: now(), ...r }))
      db.wrestlers.push(...added)
      save()
      return copy(added)
    },
    async updateWrestler(id, patch) {
      Object.assign(db.wrestlers.find((w) => w.id === id) ?? {}, patch)
      save()
    },
    async deleteWrestler(id) {
      for (const s of db.singlets) if (s.wrestler_id === id) applyPatch(s, { wrestler_id: null })
      db.wrestlers = db.wrestlers.filter((w) => w.id !== id)
      save()
    },

    async addSinglets(rows) {
      for (const r of rows) {
        if (db.singlets.some((s) => s.color === r.color && s.number === r.number)) fail(`${label(r)} already exists.`)
      }
      for (const r of rows) {
        const s = { id: uid(), size: null, wrestler_id: null, is_out: false, out_at: null, notes: null, created_at: now(), color: r.color, number: r.number }
        db.singlets.push(s)
        applyPatch(s, r)
      }
      save()
    },
    async updateSinglets(ids, patch) {
      if ('color' in patch || 'number' in patch) {
        const s = db.singlets.find((x) => x.id === ids[0])
        const color = patch.color ?? s.color
        const number = patch.number ?? s.number
        if (db.singlets.some((x) => x.id !== s.id && x.color === color && x.number === number)) fail(`${label({ color, number })} already exists.`)
      }
      for (const s of db.singlets) if (ids.includes(s.id)) applyPatch(s, patch)
      save()
    },
    async deleteSinglets(ids) {
      const before = db.singlets.length
      db.singlets = db.singlets.filter((s) => !ids.includes(s.id))
      save()
      return before - db.singlets.length
    },

    async addCoach(email) {
      const e = email.trim().toLowerCase()
      if (db.coaches.some((c) => c.email === e)) fail('That email is already a coach.')
      db.coaches.push({ email: e, added_at: now() })
      save()
    },
    async removeCoach(email) {
      db.coaches = db.coaches.filter((c) => c.email !== email)
      save()
    },

    reset() {
      db = sample()
      save()
    },
  }
}
