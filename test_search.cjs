// Exercise the production index and filters without a browser or dependencies.
const fs = require('node:fs')
const vm = require('node:vm')
const assert = require('node:assert/strict')
const read = (name) => fs.readFileSync('site/' + name, 'utf8')
const rows = JSON.parse(read('posts.json'))
const context = vm.createContext({ rows })
vm.runInContext(
  read('geo.js') +
    ';\n' +
    read('app.js').split('let data =')[0] +
    ';const data=rows.map(indexRow);indexTowns(data);Object.assign(this,{data,queryMatches,matchesLocation,total})',
  context,
)
const { data, queryMatches, matchesLocation, total } = context
const ids = (a) => a.map((p) => p.id).join(',')
const pairs = new Map()
for (const p of data) for (const [r, s] of p.locations) pairs.set(r + ' ' + s, [r, s])
let checks = 0
for (const [r, s] of pairs.values()) {
  const province = r.split('/')[0]
  const regionRows = data.filter((p) => p.locations.some(([a]) => a === r))
  assert.equal(total(data, 'region', r), regionRows.length)
  for (const kind of ['노지', '캠핑장', '여행지']) {
    const expected = data.filter(
      (p) => p.type === kind && p.locations.some(([a, b]) => a === r && b === s),
    )
    const actual = data.filter((p) => p.type === kind && matchesLocation(p, r, s))
    assert.equal(ids(actual), ids(expected))
    const q = province + ' / ' + s + ' ' + kind
    assert.equal(ids(data.filter(queryMatches(q))), ids(expected), q)
    checks++
  }
}
const sample = data.filter((p) => p.type === '노지' && matchesLocation(p, '경기', '포천'))
for (const q of [
  '포천 노지',
  '경기도/포천 ‘노지’',
  '경기도 포천시 노지',
  '경기도포천시노지',
  '포천 노지캠핑',
  '포천 노지'.normalize('NFD'),
]) {
  assert.equal(ids(data.filter(queryMatches(q))), ids(sample), q)
}
for (const p of data) if (p.type === '노지' && /포천/.test(p.title)) assert.ok(sample.includes(p), p.id)
assert.ok(
  !matchesLocation(
    {
      locations: [
        ['경기', '포천'],
        ['충북', '충주'],
      ],
    },
    '경기',
    '충주',
  ),
)
console.log(checks, 'filter combinations;', sample.length, 'Pocheon wild camping reviews')
