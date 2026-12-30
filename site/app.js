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
const provinces = {
  경기도: '경기',
  강원도: '강원',
  강원특별자치도: '강원',
  서울시: '서울',
  서울특별시: '서울',
  인천시: '인천',
  인천광역시: '인천',
  충청북도: '충북',
  충청남도: '충남',
  전라북도: '전북',
  전북특별자치도: '전북',
  전라남도: '전남',
  경상북도: '경북',
  경상남도: '경남',
  제주특별자치도: '제주',
  제주도: '제주',
}
const norm = (s) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]/gu, '')
const total = (rows, k, v) =>
  rows.filter((p) => (k === 'region' ? p.locations.some(([r]) => r === v) : p[k] === v)).length
function matchesLocation(p, region, sub) {
  return !region || p.locations.some(([r, s]) => r === region && (!sub || s === sub))
}
function locationLabel(p) {
  const loc =
    p.locations.find(([r, s]) => r === state.region && (!state.sub || s === state.sub)) ||
    p.locations.find(([, s]) => norm($('query').value).includes(s)) ||
    p.locations[0]
  return loc.join(' · ') + (p.locations.length > 1 ? ' 외 ' + (p.locations.length - 1) + '곳' : '')
}
function indexRow(p) {
  const locations = p.locations || [[p.region, p.sub]]
  const fields = [p.title, p.type, ...p.tags, p.snippet, ...(p.places || []), ...(p.keywords || [])]
  for (const [r, s] of locations) {
    fields.push(r.split('/')[0] + s, s)
    for (const [long, short] of Object.entries(provinces))
      if (short === r.split('/')[0]) fields.push(long + s)
  }
  return { ...p, locations, year: p.date.slice(0, 4), search: fields.map(norm).join(' ') }
}
function queryMatches(input) {
  const tokens = input
    .normalize('NFKC')
    .replace(/[’‘“”'"#]/g, '')
    .split(/[\s/,·|>+]+/)
    .filter(Boolean)
  const checks = tokens.flatMap((token) => {
    const parts = []
    let term = norm(token)
    if (!term) return []
    const long = Object.keys(provinces).find((k) => term.startsWith(k))
    if (long) term = provinces[long] + term.slice(long.length)
    term = term.replace(/노지캠핑장?$/, '노지')
    const type = types.find(
      (t) =>
        term === t ||
        (term.endsWith(t) &&
          (townIndex.has(term.slice(0, -t.length)) || regions.includes(term.slice(0, -t.length)))),
    )
    if (type) {
      parts.push((p) => p.type === type)
      term = term.slice(0, -type.length)
    }
    if (!term) return parts
    const region = regions.find((r) => term === r.split('/')[0])
    if (region) parts.push((p) => matchesLocation(p, region))
    else {
      const pairs = townIndex.get(term)
      if (pairs) parts.push((p) => pairs.some(([r, s]) => matchesLocation(p, r, s)))
      else parts.push((p) => p.search.includes(term))
    }
    return parts
  })
  return (p) => checks.every((check) => check(p))
}
const townIndex = new Map()
function indexTowns(rows) {
  townIndex.clear()
  for (const p of rows)
    for (const [r, s] of p.locations) {
      const names = new Set([s, s.length > 2 ? s.replace(/[군구]$/, '') : s])
      if (!/[군구시]$/.test(s)) {
        if (
          /^(연천|가평|양평|홍천|횡성|영월|평창|정선|철원|화천|양구|인제|고성|양양|보은|옥천|영동|증평|진천|괴산|음성|단양|금산|부여|서천|청양|홍성|예산|태안|완주|진안|무주|장수|임실|순창|고창|부안|담양|곡성|구례|고흥|보성|화순|장흥|강진|해남|영암|무안|함평|영광|장성|완도|진도|신안|의성|청송|영양|영덕|청도|고령|성주|칠곡|예천|봉화|울진|울릉|군위|의령|함안|창녕|남해|하동|산청|함양|거창|합천)$/.test(
            s,
          )
        )
          names.add(s + '군')
        else names.add(s + '시')
      }
      for (const name of names)
        for (const key of [norm(name), norm(r.split('/')[0] + name)]) {
          if (key.length < 2) continue
          if (!townIndex.has(key)) townIndex.set(key, [])
          const pairs = townIndex.get(key)
          if (!pairs.some(([a, b]) => a === r && b === s)) pairs.push([r, s])
        }
    }
}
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
      ? [
          '',
          ...unique(
            data.flatMap((p) => p.locations.filter(([r]) => r === state.region).map(([, s]) => s)),
          ),
        ]
      : [],
  )
  buttons('season', ['', ...seasons])
  buttons('tags', tags)
  const matches = queryMatches($('query').value)
  const pass = data.filter(
    (p) =>
      (!state.type || (state.type === '즐겨찾기' ? stars.has(p.id) : p.type === state.type)) &&
      (!state.season || p.season === state.season) &&
      (!$('year').value || p.year === $('year').value) &&
      state.tags.every((t) => p.tags.includes(t)) &&
      matches(p),
  )
  map(pass)
  hits = pass.filter((p) => matchesLocation(p, state.region, state.sub))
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
    esc(locationLabel(p)) +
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
      ['region', '지역별 후기 (여러 지역은 각각 집계)', regions],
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
let checkedAt = 0
let checking = false
let previousJson = ''
async function refreshReviews() {
  if (checking) return
  checking = true
  try {
    let rows = window.embeddedRows
    if (!rows) {
      const response = await fetch('posts.json', { cache: 'no-cache' })
      if (!response.ok) throw Error('HTTP ' + response.status)
      const json = await response.text()
      if (json === previousJson) {
        checkedAt = Date.now()
        return
      }
      rows = JSON.parse(json)
      if (!Array.isArray(rows) || !rows.length) throw Error('Missing reviews')
      previousJson = json
    }
    checkedAt = Date.now()
    const selectedYear = $('year').value
    $('year').length = 1
    data = rows.map(indexRow)
    indexTowns(data)
    years = unique(data.map((p) => p.year)).reverse()
    years.forEach((y) => $('year').add(new Option(y + '년', y)))
    if (years.includes(selectedYear)) $('year').value = selectedYear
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
    if (state) render()
    else reset()
  } catch (e) {
    if (!data.length) $('numbers').textContent = '후기를 불러오지 못했습니다. 새로고침해 주세요.'
    console.error(e)
  } finally {
    checking = false
  }
}
refreshReviews()
if (!window.embeddedRows) {
  const checkIfDue = () => {
    if (!document.hidden && Date.now() - checkedAt >= 15 * 60 * 1000) refreshReviews()
  }
  document.addEventListener('visibilitychange', checkIfDue)
  addEventListener('pageshow', checkIfDue)
  setInterval(checkIfDue, 15 * 60 * 1000)
}
addEventListener('scroll', () => $('top').classList.toggle('visible', scrollY > 420))
