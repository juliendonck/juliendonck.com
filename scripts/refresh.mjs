import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import sharp from 'sharp'

const key = process.env.TUMBLR_API_KEY
if (!key) throw Error('Set TUMBLR_API_KEY to refresh the gallery')
const blog = 'pauses-for-effect.tumblr.com'
const endpoint = new URL('https://api.tumblr.com/v2/blog/' + blog + '/posts/photo')
endpoint.search = new URLSearchParams({ api_key: key, limit: 20, npf: true })

async function request(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20000), redirect: 'error' })
  if (!response.ok) throw Error('HTTP ' + response.status)
  return response
}

const { response } = await (await request(endpoint)).json()
await mkdir('images', { recursive: true })
const gallery = []
const seen = new Set()

for (const post of response.posts) {
  const blocks = (post.trail ?? []).flatMap(entry => entry.content)
  const media = blocks.find(block => block.type === 'image')?.media
  if (!media?.length || !/^\d+$/.test(post.id_string)) continue
  const source = media.filter(m => /^https:\/\/(\d+\.)?media\.tumblr\.com\//.test(m.url))
    .sort((a, b) => a.width - b.width)
  const file = source.find(m => m.width >= 1280) ?? source.at(-1)
  if (!file || seen.has(file.url)) continue
  try {
    const bytes = await (await request(file.url)).arrayBuffer()
    const input = sharp(Buffer.from(bytes), { animated: true })
    const versions = []
    for (const width of [640, 1280]) {
      const { data, info } = await input.clone()
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: 81 }).toBuffer({ resolveWithObject: true })
      const hash = createHash('sha256').update(data).digest('hex').slice(0, 16)
      const src = 'images/' + hash + '.webp'
      await writeFile(src, data)
      versions.push({ src, width: info.width, height: info.pageHeight || info.height })
      if (info.width >= file.width) break
    }
    const [small, large = small] = versions
    if (seen.has(small.src)) continue
    seen.add(file.url)
    seen.add(small.src)
    gallery.push({ ...small, large: large.src, href: 'https://' + blog + '/post/' + post.id_string })
  } catch (error) {
    console.warn('Skipped post', post.id_string, error.message)
  }
}

if (gallery.length < 2) throw Error('Too few images to refresh the gallery')
const first = gallery[0]
const html = await readFile('index.html', 'utf8')
const cover = `<a id="photo" href="${first.href}" aria-label="View on Tumblr" target="_blank" rel="noopener">
    <img alt="" fetchpriority="high" src="${first.src}" srcset="${first.large} 2x" width="${first.width}" height="${first.height}">
  </a>`
await writeFile('index.html', html
  .replace(/<a id="photo"[\s\S]*?<\/a>/, cover)
  .replace('application/json">[]', 'application/json">' + JSON.stringify(gallery)))
console.log('Prepared', gallery.length, 'images')
