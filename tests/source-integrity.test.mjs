import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, statSync } from 'node:fs'

// Runs without a Vite build or external dependencies. These hashes are
// calculated from the approved V24.6 handover, not from V24.7 output.
const base = new URL('../', import.meta.url)
const read = name => readFileSync(new URL(name, base))
const hash = name => createHash('sha256').update(read(name)).digest('hex')
const catalogue = JSON.parse(read('src/portfolio/albums.json'))
const albums = Object.values(catalogue)
const photos = albums.flat()
const audio = JSON.parse(read('AUDIO_ASSET_MANIFEST.json'))

test('The exact seven approved albums and 19 full-size photos survive', () => {
  assert.equal(albums.length, 7)
  assert.equal(photos.length, 19)
  assert.equal(new Set(photos.map(p => p.full)).size, 19)
  for (const photo of photos) {
    for (const file of [photo.full, photo.thumb]) {
      assert.match(file, /^albums\/[a-z0-9-]+\/[0-9-]+(?:thumb)?\.webp$/)
      const data = read('public/'+file)
      assert.equal(data.toString('ascii', 0, 4), 'RIFF', file)
      assert.equal(data.toString('ascii', 8, 12), 'WEBP', file)
      assert.equal(data.readUInt32LE(4)+8, data.length, file)
    }
  }
})

test('All five worlds retain their high-resolution scene and fallback images', () => {
  for (let i=0;i<5;i++) {
    for (const file of [`images/world-${i+1}.webp`, `images/slot-${i}.webp`, `images/slot-${i}.png`]) {
      assert.ok(statSync(new URL('public/'+file, base)).size>1_000, file)
    }
  }
})

test('All 111 credited audio assets survive byte-for-byte', () => {
  assert.equal(audio.length, 111)
  for (const track of audio) {
    assert.match(track.license, /^CC0 1\.0/)
    assert.equal(read('public/'+track.output).length, track.bytes, track.id)
    assert.equal(hash('public/'+track.output), track.sha256, track.id)
  }
})

test('V24.7 declares matching metadata and local editing remains in source', () => {
  assert.equal(JSON.parse(read('package.json')).version, '24.7.0')
  assert.equal(JSON.parse(read('package-lock.json')).version, '24.7.0')
  assert.match(read('index.html').toString(), /name="version" content="24\.7"/)
  assert.match(read('src/components/Access.tsx').toString(), /access|owner|login/i)
  assert.match(read('src/App.tsx').toString(), /lang|language/)
  assert.match(read('src/engine/director.ts').toString(), /audio\.lockEngage/)
  assert.match(read('src/engine/director.ts').toString(), /b\.setTie/)
})
