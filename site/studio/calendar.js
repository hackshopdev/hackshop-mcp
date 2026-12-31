import {ja, tr} from './locale.mjs'

// The offline day from Hackshop's Kitchen Calendar sample (cd35f52).
// The workshop owns the move/reset control. The texture only shows the display.
export function calendarDay(moved = false) {
  return {
    date: 'Wednesday, May 14',
    clock: '3:42 PM',
    events: [
      { title: 'Soccer practice', time: moved ? '5:00 PM' : '4:30 PM' },
      { title: 'Piano lesson', time: '6:15 PM' },
      { title: 'Family dinner', time: '7:30 PM' }
    ]
  }
}

// Keep the recorded day and modelBounds() stable. Localize only the display
// and the sample test rows, without parsing the strings as real local dates.
const eventNames = {
  'Soccer practice': 'サッカーの練習',
  'Piano lesson': 'ピアノのレッスン',
  'Family dinner': '家族で夕食',
  'Busy': '予定あり'
}
const eventName = title => ja ? eventNames[title] ?? title : title
const displayTime = value => ja
  ? value.replace(/(\d{1,2}):(\d\d) (AM|PM)/, (_, h, m, period) =>
      String(Number(h) % 12 + (period === 'PM' ? 12 : 0)).padStart(2, '0') + ':' + m)
  : value

export function calendarTestRow({minute, dom}) {
  const [time, title] = dom.events[0]
  const status = ja ? displayTime(dom.status)
    .replace('Family calendar · synced ', '家族の予定表 · 同期時刻 ')
    .replace('Offline · last synced ', 'オフライン · 最終同期 ') : dom.status
  return [minute + tr(' min', ' 分'), eventName(title), displayTime(time), status]
}

const family = tr('-apple-system, BlinkMacSystemFont, "Adwaita Sans", "Helvetica Neue", Arial, sans-serif',
  '-apple-system, BlinkMacSystemFont, "Hiragino Sans", "Yu Gothic", Meiryo, "Noto Sans CJK JP", sans-serif')
const cream = '#f9f5e9'
const ink = '#192a25'

function circle(ctx, x, y, radius, color) {
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
}

// The paths use the same 300 × 300 coordinate space as the original sample SVG.
function soccerBall(ctx) {
  ctx.save()
  ctx.translate(657, 119)
  ctx.scale(.936, .936)
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#ef7036'
  ctx.lineWidth = 10
  ctx.stroke(new Path2D('M55 66l17 14M109 36l5 19M190 255l12 19M236 223l29 15M251 185l21 1'))
  ctx.fillStyle = '#d78843'
  ctx.beginPath()
  ctx.ellipse(147, 256, 101, 11, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.translate(148, 147)
  ctx.rotate(-Math.PI / 10)
  ctx.strokeStyle = '#18322d'
  ctx.lineJoin = 'round'
  ctx.lineCap = 'butt'
  ctx.lineWidth = 5
  circle(ctx, 0, 0, 104, '#fff7e4')
  ctx.stroke()
  ctx.fillStyle = '#18322d'
  const patches = new Path2D(
    'M0 -45L43 -12L27 35H-27L-43 -12Z' +
    'M-32 -99L0 -76L32 -99Q0 -109 -32 -99M85 -60L73 -19L103 -1Q103 -34 85 -60' +
    'M-85 -60L-73 -19L-103 -1Q-103 -34 -85 -60M89 54L50 64L37 97Q69 84 89 54' +
    'M-89 54L-50 64L-37 97Q-69 84 -89 54'
  )
  ctx.fill(patches)
  ctx.stroke(patches)
  ctx.stroke(new Path2D('M0 -45V-76M43 -12L73 -19M-43 -12L-73 -19M27 35L50 64M-27 35L-50 64'))
  ctx.restore()
}

/** Paint the full 4:3 iPad screen in one pass, without external fonts or images. */
export function drawCalendar(canvas, moved = false) {
  if (canvas.width !== 2048) canvas.width = 2048
  if (canvas.height !== 1536) canvas.height = 1536
  const ctx = canvas.getContext('2d')
  const { date, clock, events } = calendarDay(moved)
  const [practice, ...later] = events
  ctx.save()
  // 10 units here correspond to 1vw in the sample page.
  ctx.setTransform(2.048, 0, 0, 2.048, 0, 0)
  ctx.textBaseline = 'alphabetic'

  function text(value, x, y, size, weight, color, spacing, align = 'left') {
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.font = `${weight} ${size}px ${family}`
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing * size}px`
    ctx.fillText(value, x, y)
  }

  ctx.fillStyle = '#142624'
  ctx.fillRect(0, 0, 1000, 750)
  circle(ctx, 55.4, 60, 8.4, '#d3eb98')
  text(tr(date, '5月14日（水）'), 84, 73, 36.5, 600, cream, -.034)
  text(displayTime(clock), 953, 73, 36.5, 480, '#e5e2cd', -.04, 'right')

  ctx.fillStyle = '#fbc173'
  ctx.beginPath()
  ctx.roundRect(47, 112, 906, 290, 36)
  ctx.fill()
  text(tr('UP NEXT', '次の予定'), 81, 169, 21, 690, ink, .096)
  const [time, suffix] = displayTime(practice.time).split(' ')
  text(time, 79, 272, 106, 690, ink, -.062)
  if (suffix) {
    const suffixX = 79 + ctx.measureText(time).width + 13
    text(suffix, suffixX, 272, 61.5, 590, ink, -.05)
  }
  text(eventName(practice.title), 81, 347, 56.5, 560, ink, -.043)
  soccerBall(ctx)

  later.forEach(({ time, title }, i) => {
    const center = 472 + 106 * i
    circle(ctx, 57, center, 10, i ? '#c9c3ff' : '#cde498')
    text(displayTime(time), 93, center + 16, 45, 510, cream, -.035)
    text(eventName(title), 953, center + 16, 45, 510, '#f4eddc', -.035, 'right')
    ctx.fillStyle = '#516356'
    ctx.fillRect(47, center + 52, 906, 1)
  })
  text(tr('Family calendar  ·  Sample day', '家族の予定表  ·  サンプル'), 47, 687, 21, 510, '#b5c0b7', .015)
  ctx.restore()
  return canvas
}
