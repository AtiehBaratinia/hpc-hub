// The bugs page shows the community leaderboard (/community/static/leaderboard.js does that). The bug board opens
// only for its key: typed anywhere on the page (not in a box) and Enter. The page asks /report/board once with what
// was typed; a right key opens the board in place of the leaderboard and is kept in this browser, anything else does
// nothing at all. What was typed lives only in memory: cleared on Enter and after 5 seconds without a key. Fewer
// than 8 characters is never sent: the server locks an address out after 2 wrong keys, and a stray key and Enter
// must not count as one.
// Everything people sent is untrusted text: it is only ever put in with textContent, never as HTML.
'use strict'

;(() => {
  const $ = (id) => document.getElementById(id)
  const KEY = 'hpchub-board-key'
  const MAX = 200 // characters kept while typing
  const MIN = 8 // characters before Enter asks the server
  const IDLE = 5000 // ms without a key before what was typed is dropped
  let show = 'open'
  let data = null
  let key = '' // the board's key while it is open

  const saved = () => { try { return localStorage.getItem(KEY) || '' } catch { return '' } }
  const keep = (k) => { try { localStorage.setItem(KEY, k) } catch { /* only for this visit */ } }
  const forget = () => { try { localStorage.removeItem(KEY) } catch { /* nothing kept */ } }

  async function api (path, body) {
    const res = await fetch(path, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: `Bearer ${key}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    })
    if (res.status === 401) throw Object.assign(new Error('The key no longer works.'), { locked: true })
    const out = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(out.error || `The server said ${res.status}`)
    return out
  }

  function el (tag, cls, text) {
    const e = document.createElement(tag)
    if (cls) e.className = cls
    if (text !== undefined) e.textContent = text
    return e
  }

  const when = (t) => t ? new Date(t * 1000).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : ''
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

  function chips (box, pairs, prefix) {
    box.replaceChildren()
    for (const [value, n] of pairs) {
      const c = el('span', 'chip')
      c.append(`${prefix}${value} `, el('b', '', `×${n}`))
      box.append(c)
    }
  }

  function item (r, labeling) {
    const box = el('div', 'item')
    const head = el('div', 'dim', [r.id, when(r.received), r.os || r.platform, r.app && `HPC Hub ${r.app}`, r.page]
      .filter(Boolean).join(' · '))
    box.append(head, el('p', 'said', r.said || '(nothing said)'))
    const tools = el('div', 'tools')
    if (r.shot) {
      const b = el('button', '', 'Screenshot')
      b.type = 'button'
      b.onclick = async () => {
        b.disabled = true
        try {
          const res = await fetch(`reports/${encodeURIComponent(r.id)}/screenshot`,
            { headers: { Authorization: `Bearer ${key}` } })
          if (!res.ok) throw new Error('No screenshot')
          const img = el('img')
          img.alt = `Screenshot sent with ${r.id}`
          img.src = URL.createObjectURL(await res.blob())
          box.append(img)
          b.remove()
        } catch (e) { b.textContent = e.message }
      }
      tools.append(b)
    }
    if (labeling) tools.append(labeler(r))
    box.append(tools)
    return box
  }

  function labeler (r) {
    const pick = el('select')
    pick.setAttribute('aria-label', `Bug for report ${r.id}`)
    pick.append(new Option(r.label ? 'Also under another bug…' : 'Put under a bug…', ''))
    if (r.label) pick.append(new Option('Take it out of this bug', '-'))
    for (const b of data.bugs) if (!(r.bugs || []).includes(b.id)) pick.append(new Option(`${b.title} (${b.id})`, b.id))
    pick.append(new Option('New bug…', '+'))
    pick.onchange = async () => {
      let bug = pick.value
      if (!bug) return
      try {
        if (bug === '-') {
          await api('label', { report: r.id, bug: r.label, remove: true })
          await load()
          return
        }
        if (bug === '+') {
          const title = prompt('What is the bug, in a few words?')
          if (!title) { pick.value = ''; return }
          const id = prompt('Its label (a-z, 0-9 and -):',
            title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60))
          if (!id) { pick.value = ''; return }
          await api('bugs', { id, title })
          bug = id
        }
        await api('label', { report: r.id, bug, add: true })
        await load()
      } catch (e) { fail(e) }
    }
    return pick
  }

  function render () {
    const { bugs, unlabeled } = data
    const open = bugs.filter((b) => b.status === 'open')
    $('summary').textContent = `${plural(data.reports, 'report', 'reports')}, ${plural(bugs.length, 'bug', 'bugs')}.`
    const stats = $('stats')
    stats.replaceChildren()
    for (const [n, what] of [[open.length, 'open bugs'], [bugs.length - open.length, 'fixed or closed'],
      [unlabeled.length, 'not labeled yet'], [data.reports, 'reports in all']]) {
      const s = el('div', 'stat')
      s.append(el('b', '', String(n)), el('span', 'dim', what))
      stats.append(s)
    }
    for (const b of document.querySelectorAll('[data-show]')) b.classList.toggle('on', b.dataset.show === show)

    const list = $('bugs')
    list.replaceChildren()
    const shown = bugs.filter((b) => show === 'all' || (show === 'open' ? b.status === 'open' : b.status !== 'open'))
    if (!shown.length) list.append(el('p', 'dim', show === 'open' ? 'No open bugs.' : 'Nothing here.'))
    for (const b of shown) {
      const card = $('bug').content.firstElementChild.cloneNode(true)
      const st = card.querySelector('.status')
      st.textContent = b.status === 'wontfix' ? "won't fix" : b.status
      st.classList.add(b.status)
      card.querySelector('.title').textContent = b.title
      card.querySelector('.label').textContent = b.id
      card.querySelector('.counts').textContent =
        `${plural(b.reports, 'report', 'reports')} from about ${plural(b.people, 'person', 'people')}`
      chips(card.querySelector('.systems'), b.systems, '')
      chips(card.querySelector('.versions'), b.versions, 'HPC Hub ')
      card.querySelector('.meta').textContent = [
        b.first && `First ${when(b.first)}`, b.last && b.last !== b.first && `last ${when(b.last)}`,
        b.fixed_in && `fixed in ${b.fixed_in}`, b.test && `test: ${b.test}`, b.note,
      ].filter(Boolean).join(' · ')
      const items = card.querySelector('.items')
      for (const r of b.items) items.append(item({ ...r, label: b.id }, true))
      list.append(card)
    }

    $('loose').hidden = !unlabeled.length
    const loose = $('loose-list')
    loose.replaceChildren()
    for (const r of unlabeled) {
      const card = el('div', 'report')
      card.append(item(r, true))
      loose.append(card)
    }
  }

  function fail (e) {
    if (e.locked) return close()
    $('error').hidden = false
    $('error').textContent = e.message
  }

  async function load () {
    $('error').hidden = true
    data = await api('board')
    render()
  }

  // ---- the board in place of the leaderboard, and back ----
  function opened (k, board) {
    key = k
    data = board
    keep(k)
    if (!$('panel')) {
      $('main').after($('panel-page').content.firstElementChild.cloneNode(true))
      $('close').onclick = close
      for (const b of document.querySelectorAll('[data-show]')) b.onclick = () => { show = b.dataset.show; render() }
    }
    $('main').hidden = true
    render()
  }

  function close () {
    key = ''
    data = null
    forget()
    $('panel')?.remove()
    $('main').hidden = false
  }

  // One request with the key; the board when it is right. Anything else (a wrong key, no network) shows nothing.
  let asking = false
  async function tryKey (k) {
    if (asking) return false
    asking = true
    try {
      const res = await fetch('board', { headers: { Authorization: `Bearer ${k}` }, cache: 'no-store' })
      if (!res.ok) return res.status === 401 ? null : false
      opened(k, await res.json())
      return true
    } catch {
      return false
    } finally {
      asking = false
    }
  }

  // ---- typing the key anywhere on the page ----
  let typed = ''
  let idle = 0
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || $('panel')) return
    if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable]')) return
    clearTimeout(idle)
    if (e.key === 'Enter') {
      const k = typed
      typed = ''
      if (k.length >= MIN) tryKey(k)
      return
    }
    idle = setTimeout(() => { typed = '' }, IDLE)
    if (e.key === 'Backspace') typed = typed.slice(0, -1)
    else if (e.key.length === 1) {
      if (e.key === ' ' && typed) e.preventDefault() // a space inside the key: no scroll, no button press
      typed = (typed + e.key).slice(-MAX)
    }
  })

  // a key kept from an earlier visit opens the board directly; one that stopped working is dropped quietly
  const k = saved()
  if (k) {
    $('main').hidden = true
    tryKey(k).then((ok) => {
      if (ok === null) forget()
      if (!ok) $('main').hidden = false
    })
  }
})()
