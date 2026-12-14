// Real data in Supabase. Same interface as demoApi.js: keep the two in step.
// Row Level Security does the gatekeeping: anyone not on singlet_coaches gets nothing back.

function unwrap({ data, error }) {
  if (error) throw error
  return data
}

export function createSupabaseApi(client) {
  return {
    mode: 'supabase',

    async load() {
      const { data: auth, error } = await client.auth.getUser()
      if (error || !auth?.user) throw new Error('Your sign-in has expired or you are offline. Reload and sign in again.')
      const email = auth.user.email.toLowerCase()
      const coaches = unwrap(await client.from('singlet_coaches').select('*').order('email'))
      const me = { id: auth.user.id, email }
      if (!coaches.some((c) => c.email === email)) return { me, isCoach: false, coaches: [], wrestlers: [], singlets: [], log: [] }

      const [wrestlers, singlets, log] = await Promise.all([
        client.from('singlet_wrestlers').select('*'),
        client.from('singlet_singlets').select('*'),
        client.from('singlet_log').select('*').order('at', { ascending: false }).order('id', { ascending: false }).limit(500),
      ])
      return { me, isCoach: true, coaches, wrestlers: unwrap(wrestlers), singlets: unwrap(singlets), log: unwrap(log) }
    },

    async addWrestlers(rows) {
      return unwrap(await client.from('singlet_wrestlers').insert(rows).select())
    },
    async updateWrestler(id, patch) {
      unwrap(await client.from('singlet_wrestlers').update(patch).eq('id', id))
    },
    async deleteWrestler(id) {
      unwrap(await client.from('singlet_wrestlers').delete().eq('id', id))
    },

    async addSinglets(rows) {
      unwrap(await client.from('singlet_singlets').insert(rows))
    },
    async updateSinglets(ids, patch) {
      if (ids.length) unwrap(await client.from('singlet_singlets').update(patch).in('id', ids))
    },
    // Returns how many were actually deleted. Batched so the request URL stays short.
    async deleteSinglets(ids) {
      let n = 0
      for (let i = 0; i < ids.length; i += 100) {
        n += unwrap(await client.from('singlet_singlets').delete().in('id', ids.slice(i, i + 100)).select('id')).length
      }
      return n
    },

    async addCoach(email) {
      unwrap(await client.from('singlet_coaches').insert({ email: email.trim().toLowerCase() }))
    },
    async removeCoach(email) {
      unwrap(await client.from('singlet_coaches').delete().eq('email', email))
    },

    // Re-load when another coach changes something.
    subscribe(onChange) {
      const channel = client.channel('singlet-live')
      for (const table of ['singlet_singlets', 'singlet_wrestlers', 'singlet_coaches']) {
        channel.on('postgres_changes', { event: '*', schema: 'public', table }, onChange)
      }
      channel.subscribe()
      return () => client.removeChannel(channel)
    },
  }
}
