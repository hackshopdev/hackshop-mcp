// These two original simulators are self-contained, offline HTML applications.
// Translate their rendered text, not their executables, input strings, physical
// models or file payloads. A missing translation leaves the original text intact.
const runResults = {
  'Phone struck the shelf': 'スマホが棚に接触しました',
  'Drove under the shelf': '棚の下を通過しました',
  'Crossed the strip': '段差を通過しました',
  'Travel target missed': '目標距離に届きませんでした',
  'Phone exceeded a retention limit': 'スマホの傾きか位置ずれが許容値を超えました',
}

function reading(s) {
  let m
  if ((m = /^(?:(\d+) mm )?(Low shelf|Door strip|Hard stop|Left turn|Flat support) test →$/.exec(s))) {
    const title = { 'Low shelf': '低い棚', 'Door strip': '段差', 'Hard stop': '急停止', 'Left turn': '左折', 'Flat support': '平らな台' }
    return (m[1] ? m[1] + ' mmの' : '') + title[m[2]] + 'を試す →'
  }
  if (s === 'MuJoCo • 4 s replay') return 'MuJoCo · 4秒間の再生'
  if (s === 'MuJoCo • Custom run') return 'MuJoCo · 指定条件の試験'
  if ((m = /^Step (\d+) \/ 06$/.exec(s))) return '工程 ' + m[1] + ' / 06'
  if ((m = /^(\d) \/ 2 placed$/.exec(s))) return '配置 ' + m[1] + ' / 2'
  if ((m = /^([\d.]+) mm lift$/.exec(s))) return '上昇 ' + m[1] + ' mm'
  if ((m = /^([\d.]+) mm peak · ([\d.]+) mm off$/.exec(s))) return '最高 ' + m[1] + ' mm · ずれ ' + m[2] + ' mm'
  if ((m = /^MuJoCo · ([\d.]+) g cubes$/.exec(s))) return 'MuJoCo · 1個 ' + m[1] + ' g'
  if ((m = /^(Left|Right) arm in motion\. You can select the other arm while this one moves\.$/.exec(s)))
    return (m[1] === 'Left' ? '左' : '右') + 'アームが動いています。動作中でも反対側を選べます。'
  if ((m = /^2 × SO-101 followers · (\d+) g each cube · (standard|slippery) pads\. The build files use the original 24 g test\.$/.exec(s)))
    return 'SO-101フォロワー2台 · 1個 ' + m[1] + ' g · ' + (m[2] === 'slippery' ? '滑る' : '標準の') + 'パッド。製作ファイルは元の24 gの試験用です。'
  if ((m = /^([\d.]+) mm (shelf opening|strip) at ([\d.]+) mm\/s\. ([A-Za-z ]+)\. Forward travel was ([-−\d.]+) mm\.$/.exec(s)) && Object.hasOwn(runResults, m[4]))
    return (m[2] === 'strip' ? '段差 ' : '棚の高さ ') + m[1] + ' mm、速度 ' + m[3] + ' mm/s。' + runResults[m[4]] + '。前進距離は' + m[5] + ' mmです。'
  if ((m = /^This run ended at X ([-−\d.]+) mm, Y ([-−\d.]+) mm and ([-−\d.]+)° yaw\.(?: First obstacle contact at ([\d.]+) s\.)?$/.exec(s)))
    return '終了位置は X ' + m[1] + ' mm、Y ' + m[2] + ' mm、ヨー角 ' + m[3] + '°です。' + (m[4] ? '最初の接触は' + m[4] + '秒です。' : '')
}

export function labText(original, labels) {
  const value = original.trim()
  if (!/[a-zA-Z]{2}/.test(value)) return original
  const s = value.replace(/\s+/g, ' ')
  const key = Object.hasOwn(labels, s) ? s : s.replace(/ [↗●○→]$/, '')
  const text = Object.hasOwn(labels, key) ? labels[key] + s.slice(key.length) : reading(s)
  return text ? original.replace(value, () => text) : original
}

// The rover's local parser accepts English instructions only. A preset fills
// the same editable field as the original example. Only the user can run it.
function addRoverExamples(doc, field, ja) {
  if (!doc.getElementById('restore') || doc.getElementById('roverExamples')) return
  const row = doc.createElement('div')
  row.id = 'roverExamples'
  row.setAttribute('role', 'group')
  row.setAttribute('aria-label', ja ? '試験条件の例' : 'Example tests')
  for (const [name, value] of [
    [ja ? '高さ19 cmの棚' : '19 cm shelf', 'Drive a camera rover under a 19 cm shelf.'],
    [ja ? '5 mmの段差' : '5 mm strip', 'Drive a camera rover over a 5 mm strip.'],
  ]) {
    const button = doc.createElement('button')
    button.type = 'button'
    button.textContent = name
    button.onclick = () => {
      field.value = value
      doc.getElementById('answer').textContent = ''
      field.focus()
    }
    row.append(button)
  }
  field.before(row)
}

export function localizeLab(doc, labels, armKit) {
  if (!doc?.body) return
  const ja = !!labels
  if (ja) {
    doc.documentElement.lang = 'ja'
    doc.title = labText(doc.title, labels)
  }
  const css = doc.createElement('style')
  css.textContent = [
    'body:lang(ja){line-break:strict;overflow-wrap:anywhere}',
    'body:lang(ja) :is(button,label,.mono,.sml,.tag,.sub,.caption,.kicker){letter-spacing:normal;text-transform:none}',
    'nav button,#play{white-space:nowrap}',
    'body:lang(ja) #play{flex:0 0 72px;text-align:left}',
    'body:lang(ja) #seek{min-width:0}',
    '#roverExamples{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}',
    '#roverExamples button{border:1px solid #d4d9d8;border-radius:8px;font-size:14px;padding:8px;min-height:44px}',
    '@media(max-width:700px){',
    'header .brand{display:none} header :is(.links,.actions){gap:6px;width:100%;justify-content:space-between}',
    'header :is(.links,.actions) #help{display:inline-flex;align-items:center}',
    'header :is(.links,.actions) :is(a,button){font-size:13px;min-height:44px;display:inline-flex;align-items:center}',
    'nav button{min-height:40px} header{padding:0 10px}',
    '}',
    '@media(max-width:380px){header :is(.links,.actions) :is(a,button){font-size:12px}}',
    'body:lang(ja) :is(p,li,details){line-height:1.65}',
    'body:lang(ja) textarea{font-size:16px}',
  ].join('\n')
  doc.head.append(css)

  function translate(node) {
    if (node.nodeType === 3) {
      if (!ja && !armKit) return
      const el = node.parentElement
      if (!el || el.matches('script,style,textarea,#ideaText,[contenteditable]')) return
      // The frozen prototype has a dated inventory snapshot. The current
      // guide supplies the same public note in both parts panels.
      if (armKit && node.data.startsWith('SKU E26102702. ')) {
        node.data = armKit
        return
      }
      if (!ja) return
      const text = labText(node.data, labels)
      if (text !== node.data) node.data = text
      return
    }
    if (node.nodeType !== 1 || node.matches('script,style,#ideaText,[contenteditable]')) return
    if (node.id === 'brief' && node.tagName === 'TEXTAREA') addRoverExamples(doc, node, ja)
    if (node.matches('a[href^="https://"]')) {
      node.setAttribute('target', '_blank')
      node.setAttribute('rel', 'noopener noreferrer')
    }
    if (ja) for (const key of ['aria-label', 'title', 'alt']) {
      const value = node.getAttribute(key)
      if (value) node.setAttribute(key, labText(value, labels))
    }
    for (const child of node.childNodes) translate(child)
  }

  translate(doc.body)
  // The labs redraw controls, readings and entire panels. Watch new nodes
  // only. Updating a text node's data never replaces a handler or loops here.
  const observer = new MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) translate(node)
  })
  observer.observe(doc.body, { childList: true, subtree: true })
  return () => observer.disconnect()
}
