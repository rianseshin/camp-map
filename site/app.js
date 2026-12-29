const $ = (id) => document.getElementById(id),
  regions = Object.keys(geo)
const types = ['캠핑장', '노지', '여행지'],
  seasons = ['봄', '여름', '가을', '겨울']
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const unique = (a) => [...new Set(a)].sort((a, b) => a.localeCompare(b, 'ko'))
const total = (rows, k, v) => rows.filter((p) => p[k] === v).length
const norm = (s) => s.toLowerCase().replace(/\s/g, '')
let data = [],
  hits = [],
  limit = 40,
  chosen,
  years,
  tags,
  state,
  stars = new Set()
try {
  stars = new Set(JSON.parse(localStorage.getItem('rianse-stars') || '[]'))
} catch {}
function reset() {
  state = { type: '', region: '', sub: '', season: '', tags: [] }
  $('query').value = $('year').value = ''
  $('sort').selectedIndex = 0
  render()
}
function pick(k, v) {
  if (k === 'tags')
    state.tags = state.tags.includes(v) ? state.tags.filter((t) => t !== v) : [...state.tags, v]
  else {
    if (k === 'region') state.sub = ''
    state[k] = state[k] === v ? '' : v
  }
  render()
}
function buttons(k, values) {
  $(k).innerHTML = values
    .map((v) => {
      const active = k === 'tags' ? state.tags.includes(v) : state[k] === v
      return (
        '<button data-key="' +
        k +
        '" data-value="' +
        esc(v) +
        '" class="' +
        (active ? 'on' : '') +
        '" aria-pressed="' +
        active +
        '">' +
        esc(v || '전체') +
        '</button>'
      )
    })
    .join('')
}
function map(rows) {
  const points = [
    [95, 85],
    [43, 91],
    [114, 39],
    [186, 52],
    [146, 127],
    [79, 146],
    [111, 194],
    [87, 254],
    [208, 143],
    [184, 221],
    [73, 335],
  ]
  $('map').innerHTML =
    regions
      .map((r, i) => {
        let [x, y] = points[i],
          n = total(rows, 'region', r)
        return (
          '<g role="button" tabindex="0" aria-label="' +
          r +
          ' ' +
          n +
          '건" class="' +
          (r === state.region ? 'active' : '') +
          '" data-key="region" data-value="' +
          r +
          '"><path d="' +
          geo[r] +
          '"/></g>'
        )
      })
      .join('') +
    regions
      .map((r, i) => {
        const [x, y] = points[i]
        return (
          '<g aria-hidden="true" data-key="region" data-value="' +
          r +
          '" class="' +
          (r === state.region ? 'active' : '') +
          '" transform="translate(' +
          x +
          ' ' +
          y +
          ')"><circle r="21"/><text y="-3">' +
          r.split('/')[0] +
          '</text><text y="11">' +
          total(rows, 'region', r) +
          '</text></g>'
        )
      })
      .join('')
}
function render() {
  limit = 40
  buttons('type', ['', ...types, '즐겨찾기'])
  buttons('region', ['', ...regions])
  buttons(
    'sub',
    state.region
      ? ['', ...unique(data.filter((p) => p.region === state.region).map((p) => p.sub))]
      : [],
  )
  buttons('season', ['', ...seasons])
  buttons('tags', tags)
  const terms = $('query').value.trim().toLowerCase().split(/\s+/)
  const pass = data.filter(
    (p) =>
      (!state.type || (state.type === '즐겨찾기' ? stars.has(p.id) : p.type === state.type)) &&
      (!state.season || p.season === state.season) &&
      (!$('year').value || p.year === $('year').value) &&
      state.tags.every((t) => p.tags.includes(t)) &&
      terms.every((t) => p.search.includes(t)),
  )
  map(pass)
  hits = pass.filter(
    (p) => (!state.region || p.region === state.region) && (!state.sub || p.sub === state.sub),
  )
  hits.sort(
    [
      (a, b) => b.date.localeCompare(a.date),
      (a, b) => a.date.localeCompare(b.date),
      (a, b) => a.title.localeCompare(b.title, 'ko'),
    ][$('sort').selectedIndex],
  )
  $('count').textContent = hits.length
  $('random').disabled = $('stats').disabled = !hits.length
  show()
}
function star(i) {
  const yes = stars.has(i)
  return (
    '<button class="star ' +
    (yes ? 'saved' : '') +
    '" aria-label="즐겨찾기 ' +
    (yes ? '해제' : '추가') +
    '" aria-pressed="' +
    yes +
    '" data-id="' +
    i +
    '">' +
    (yes ? '★' : '☆') +
    '</button>'
  )
}
function card(p) {
  return (
    '<article><a target="_blank" rel="noopener" href="' +
    esc(p.url) +
    '"><img loading="lazy" alt="" src="' +
    (window.photos?.[p.id] || esc(p.thumb)) +
    '"><b class="badge ' +
    p.type +
    '">' +
    p.type +
    '</b><div class="body"><div class="meta">' +
    esc(p.region + ' · ' + p.sub) +
    '<time>' +
    p.date.replaceAll('-', '.') +
    '</time></div><h3 title="' +
    esc(p.title) +
    '">' +
    esc(p.title) +
    '</h3><p>' +
    esc(p.snippet) +
    '</p><div class="chips">' +
    p.tags.map((t) => '#' + esc(t)).join('　') +
    '</div></div></a>' +
    star(p.id) +
    '</article>'
  )
}
function show() {
  $('list').innerHTML =
    hits.slice(0, limit).map(card).join('') ||
    '<p class="empty">' +
      (state.type === '즐겨찾기' && !stars.size
        ? '카드의 ☆을 눌러 후기를 저장하세요.'
        : '조건에 맞는 후기가 없습니다. 필터를 초기화해 보세요.') +
      '</p>'
  $('more').hidden = limit >= hits.length
}
const modal = document.querySelector('dialog')
function openModal(title, content) {
  $('heading').textContent = title
  $('content').innerHTML = content
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
}
function draw() {
  const pool = hits.length > 1 ? hits.filter((p) => p !== chosen) : hits
  if (!pool.length) return modal.close()
  chosen = pool[Math.floor(Math.random() * pool.length)]
  openModal(
    '오늘 어디 갈까?',
    card(chosen) +
      '<div class="actions"><button id="again">다시 뽑기</button><a class="primary" target="_blank" rel="noopener" href="' +
      chosen.url +
      '">블로그 후기 ↗</a></div>',
  )
  $('again').onclick = draw
}
function stats() {
  openModal(
    '방문 통계 · 후기 ' + hits.length + '건',
    [
      ['year', '발행 연도', years],
      ['region', '지역', regions],
      ['season', '계절', seasons],
      ['type', '구분', types],
    ]
      .map(([k, name, values]) => {
        const counts = values.map((v) => total(hits, k, v))
        return (
          '<h3>' +
          name +
          '</h3>' +
          values
            .map(
              (v, i) =>
                '<div class="bar">' +
                v +
                '<i style="width:' +
                (counts[i] * 100) / Math.max(1, ...counts) +
                '%"></i>' +
                counts[i] +
                '</div>',
            )
            .join('')
        )
      })
      .join(''),
  )
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-key],[data-id]')
  if (!el) return
  const { id, key, value } = el.dataset
  if (key) {
    pick(key, value)
    $(key).querySelector('.on')?.focus({ preventScroll: true })
    return
  }
  stars.has(id) ? stars.delete(id) : stars.add(id)
  try {
    localStorage.setItem('rianse-stars', JSON.stringify([...stars]))
  } catch {
    alert('이 브라우저에서는 즐겨찾기가 현재 화면에만 유지됩니다.')
  }
  document.querySelectorAll('[data-id="' + id + '"]').forEach((b) => (b.outerHTML = star(id)))
  if (state.type === '즐겨찾기') {
    const prev = limit
    render()
    limit = prev
    show()
    if (!hits.length) modal.close()
  }
})
$('map').onkeydown = (e) => {
  if (['Enter', ' '].includes(e.key)) {
    e.preventDefault()
    pick('region', e.target.dataset.value)
  }
}
$('close').onclick = () => modal.close()
$('top').onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' })
document.addEventListener(
  'error',
  (e) => {
    if (e.target.tagName === 'IMG' && !e.target.src.endsWith('hero.webp')) e.target.src = 'hero.webp'
  },
  true,
)
if (matchMedia('(max-width:950px)').matches) document.querySelector('details').open = false
;(window.embeddedRows
  ? Promise.resolve(window.embeddedRows)
  : fetch('posts.json', { cache: 'no-cache' }).then((r) => r.json())
)
  .then((rows) => {
    data = rows.map((p) => ({
      ...p,
      year: p.date.slice(0, 4),
      search: norm([p.title, p.region, p.sub, p.type, ...p.tags, p.snippet].join(' ')),
    }))
    years = unique(data.map((p) => p.year)).reverse()
    years.forEach((y) => $('year').add(new Option(y + '년', y)))
    tags = unique(data.flatMap((p) => p.tags)).sort(
      (a, b) =>
        data.filter((p) => p.tags.includes(b)).length - data.filter((p) => p.tags.includes(a)).length,
    )
    $('numbers').innerHTML = ['전체 후기', ...types]
      .map((v, i) => '<div>' + v + ' <b>' + (i ? total(data, 'type', v) : data.length) + '</b></div>')
      .join('')
    $('query').oninput = $('year').onchange = $('sort').onchange = render
    $('more').onclick = () => {
      limit += 40
      show()
    }
    $('stats').onclick = stats
    $('random').onclick = draw
    $('reset').onclick = reset
    reset()
  })
  .catch((e) => {
    $('numbers').textContent = '후기를 불러오지 못했습니다. 새로고침해 주세요.'
    console.error(e)
  })
addEventListener('scroll', () => $('top').classList.toggle('visible', scrollY > 420))
