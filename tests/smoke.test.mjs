import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { serve } from '../serve.mjs'

const client = new URL('../dist/client/', import.meta.url)
const read = path => readFileSync(new URL(path, client))
const json = path => JSON.parse(readFileSync(new URL('../'+path, import.meta.url), 'utf8'))
const photos = Object.values(json('src/portfolio/albums.json')).flat()
const files = readdirSync(new URL('assets/', client))

test('Five worlds, fallback images, typefaces and worker are in the build', () => {
  assert.ok(files.some(f => /^hero\.worker-.*\.js$/.test(f)))
  for (let i = 0; i < 5; i++) {
    for (const name of [`slot-${i}.webp`,`slot-${i}.png`,`world-${i+1}.webp`])
      assert.ok(read('images/' + name).length > 0)
  }
  for (const suffix of ['', '-italic'])
    assert.equal(read('fonts/eb-garamond'+suffix+'.woff2').toString('ascii',0,4),'wOF2')
})

test('Every MP3 matches its credited source manifest', () => {
  const manifest = json('AUDIO_ASSET_MANIFEST.json')
  assert.equal(manifest.length, 111)
  assert.equal(new Set(manifest.map(x => x.output)).size, manifest.length)
  for (const item of manifest) {
    assert.match(item.license, /^CC0 1\.0/)
    const data = read(item.output)
    assert.equal(data.length, item.bytes, item.id)
    assert.equal(createHash('sha256').update(data).digest('hex'), item.sha256, item.id)
  }
})

test('Gallery pack preserves original thumbnail bytes and full images', () => {
  assert.equal(photos.length, 19)
  const pack = Buffer.concat(photos.map(pic => read(pic.thumb)))
  const digest = createHash('sha256').update(pack).digest('hex').slice(0,16)
  assert.deepEqual(read('assets/gallery-'+digest+'.bin'), pack)
  for (const photo of photos) {
    const bytes = read(photo.full)
    assert.equal(bytes.toString('ascii',8,12),'WEBP')
    assert.equal(bytes.readUInt32LE(4)+8,bytes.length)
  }
})

test('Local adapter serves anonymous shelf, main page and static resources', async () => {
  const server = await serve(0, mkdtempSync(join(tmpdir(),'treasures-test-')), '')
  const base = 'http://127.0.0.1:' + server.address().port + '/'
  try {
    const response = await fetch(base)
    assert.equal(response.status,200)
    assert.match(await response.text(),/name="version" content="24.7"/)
    const data = await (await fetch(base+'api/shelf')).json()
    assert.equal(data.books.length,5)
    assert.ok(!data.identity.owner)
    for (const name of [ ...files.map(f=>'assets/'+f), ...photos.flatMap(p=>[p.full,p.thumb]) ]) {
      const r = await fetch(base+name)
      assert.equal(r.status,200,name)
      assert.ok(Buffer.from(await r.arrayBuffer()).equals(read(name)),name)
    }
    for (const name of ['.local/Owner.txt','.git/config','.env'])
      assert.equal((await fetch(base+name)).status,404)
  } finally {
    server.close()
    server.closeAllConnections()
  }
})
