import { writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'

/** Dibuja el ícono (una caja de 3×3) y lo escribe como PNG sin dependencias. */
const FILL = ['#2f7fe0', '#e9edf5', '#2b2c38', '#2b2c38', '#ffbe2e', '#e9edf5', '#e9edf5', '#2b2c38', '#2f7fe0']
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
const chunk = (type: string, data: Buffer) => {
  const body = Buffer.concat([Buffer.from(type), data])
  const out = Buffer.alloc(body.length + 8)
  out.writeUInt32BE(data.length, 0)
  body.copy(out, 4)
  out.writeUInt32BE(crc32(body), body.length + 4)
  return out
}
function icon(n: number) {
  const at = (x: number, y: number) => {
    const m = 0.2, gap = 0.03, s = (1 - 2 * m - 2 * gap) / 3, r = 0.03
    const cx = Math.floor((x - m) / (s + gap)), cy = Math.floor((y - m) / (s + gap))
    if (cx < 0 || cy < 0 || cx > 2 || cy > 2) return rgb('#141418')
    const half = s / 2
    const dx = Math.max(Math.abs(x - m - cx * (s + gap) - half) - half + r, 0)
    const dy = Math.max(Math.abs(y - m - cy * (s + gap) - half) - half + r, 0)
    return rgb(Math.hypot(dx, dy) <= r ? FILL[cy * 3 + cx] : '#141418')
  }
  const raw = Buffer.alloc(n * (n * 3 + 1))
  const K = 3
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const sum = [0, 0, 0]
    for (let k = 0; k < K * K; k++) at((x + ((k % K) + 0.5) / K) / n, (y + (Math.floor(k / K) + 0.5) / K) / n).forEach((v, c) => (sum[c] += v))
    sum.forEach((v, c) => (raw[y * (n * 3 + 1) + 1 + x * 3 + c] = Math.round(v / (K * K))))
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(n, 0)
  head.writeUInt32BE(n, 4)
  head.set([8, 2, 0, 0, 0], 8)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}
writeFileSync('public/icon-192.png', icon(192))
writeFileSync('public/icon-512.png', icon(512))
writeFileSync('public/apple-touch-icon.png', icon(180))
