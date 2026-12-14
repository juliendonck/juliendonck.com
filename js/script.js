const photo = document.querySelector('#photo')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let paused = reduced.matches
let hovering = false
const gallery = JSON.parse(document.querySelector('#gallery').textContent)
let queue = []
let timer
let next
let position = [Math.random(), Math.random()]

function place() {
  const { width, height } = photo.getBoundingClientRect()
  if (!width || !height) return
  const w = innerWidth
  const h = innerHeight
  const minimum = 0.751 // Allow for subpixel rounding at the edges.
  const horizontalBleed = width * (1 - minimum)
  const x = position[0] * (w - width + 2 * horizontalBleed) - horizontalBleed
  // Horizontal visibility determines how much vertical cropping is safe.
  const visible = (Math.min(w, x + width) - Math.max(0, x)) / width
  const bleed = Math.max(0, height * (1 - minimum / visible))
  photo.style.left = x + 'px'
  photo.style.top = (position[1] * (h - height + 2 * bleed) - bleed) + 'px'
}

function shuffle(items) {
  queue = [...items]
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[queue[i], queue[j]] = [queue[j], queue[i]]
  }
  if (queue.at(-1).href === photo.href) queue.unshift(queue.pop())
}

function pick() {
  if (!queue.length) shuffle(gallery)
  return queue.pop()
}

async function prepare() {
  for (let tries = 0; tries < gallery.length; tries++) {
    const item = pick()
    if (item.href === photo.href) continue
    const img = new Image()
    img.alt = ''
    img.srcset = item.large + ' 2x'
    img.src = item.src
    try {
      await img.decode()
      return { img, item }
    } catch { /* Skip unavailable images. */ }
  }
}

function stopped() {
  return paused || hovering || document.hidden || photo.matches(':focus-visible')
}

function schedule() {
  clearTimeout(timer)
  if (stopped() || gallery.length < 2) return
  next ??= prepare()
  timer = setTimeout(() => advance(false), 5000)
}

async function advance(manual) {
  if (gallery.length < 2) return
  clearTimeout(timer)
  const pending = next ??= prepare()
  const ready = await pending
  if (next !== pending || (!manual && stopped())) return
  next = undefined
  if (ready) {
    const previous = position
    do {
      position = [Math.random(), Math.random()]
    } while (Math.hypot(position[0] - previous[0], position[1] - previous[1]) < 0.3)
    photo.href = ready.item.href
    photo.replaceChildren(ready.img)
    place()
  }
  schedule()
}

photo.addEventListener('pointermove', event => {
  if (event.pointerType === 'mouse' && !hovering) {
    hovering = true
    schedule()
  }
})
photo.addEventListener('pointerleave', () => { hovering = false; schedule() })
photo.addEventListener('focus', () => requestAnimationFrame(schedule))
photo.addEventListener('blur', schedule)
document.addEventListener('visibilitychange', schedule)
document.addEventListener('click', event => {
  if (!event.target.closest('a')) advance(true)
})
document.addEventListener('keydown', event => {
  if (event.code !== 'Space' || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return
  event.preventDefault()
  paused = !paused
  schedule()
})
reduced.addEventListener('change', () => { paused = reduced.matches; schedule() })
window.addEventListener('resize', place)
new ResizeObserver(place).observe(photo)
place()

if (gallery.length > 1) {
  shuffle(gallery.filter(item => item.href !== photo.href))
  const cover = photo.firstElementChild
  cover.decode().then(schedule, () => {
    if (photo.firstElementChild === cover) advance(true)
  })
}
