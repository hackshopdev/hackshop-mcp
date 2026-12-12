import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
const $ = (k) => document.getElementById(k)
const book = JSON.parse($('book').textContent)
$('book').remove()
const arm = book.number === '02'
// Packed binary files are gzip streams, not HTTP content-encoded payloads.
function read(url) {
  const data=fetch(url).then(response=>{
    if(!response.ok || !response.body) throw new Error('Could not load '+url)
    return new Response(response.body.pipeThrough(new DecompressionStream('gzip')))
  })
  return {arrayBuffer:async()=>(await data).arrayBuffer(),json:async()=>(await data).json(),text:async()=>(await data).text(),blob:async()=>(await data).blob()}
}
const links={}
const file=name=>book.aliases[name]||name
function download(n, label = n) {
  return '<a class="download" href="' + file(n) + '" download="' + n + '">' + label + ' ↓</a>'
}
const url = (u, label) =>
  '<a class="u" href="' + u + '" target="_blank" rel="noopener">' + label + ' ↗</a>'
const pdf = book.slug + '.pdf'
$('pdf').href = 'guide.pdf'
$('pdf').download = pdf
$('serial').textContent = 'Field guide   /   ' + book.number
$('poster').src = 'poster.jpg'
const modal = $('modal')
let index = -1,
  mode = 'model',
  mag = 1,
  split = false,
  loaded = false
let ready
const key = 'hackshop-guide-01-' + book.slug
try {
  ready = new Set(JSON.parse(localStorage.getItem(key) || '[]'))
} catch {
  ready = new Set()
}
const kit = Object.entries(book.parts).filter(([id]) => id !== 'T1')
const tools = Object.entries(book.tools)
const opt = (k) => ['B2', 'saw', 'driver', 'drill', 'ppe'].includes(k) && arm
function progress() {
  const missing = [...tools, ...kit].filter(([k]) => !opt(k) && !ready.has(k))
  $('count').textContent = ready.size + ' / ' + (tools.length + kit.length) + ' checked'
  if ($('preflight'))
    $('preflight').textContent = missing.length ? missing.length + ' to check' : 'Essentials checked'
}
function inventory(id) {
  const row = (k, qty, txt, body, source) =>
    '<div class="item" id="row-' +
    k +
    '"><label><input type="checkbox" value="' +
    k +
    '" ' +
    (ready.has(k) ? 'checked' : '') +
    '><span><b>' +
    (opt(k) ? 'Optional · ' : '') +
    qty +
    '</b><h3>' +
    txt +
    '</h3><p>' +
    body +
    '</p></span></label>' +
    (source ? url(source, 'Reference') : '') +
    '</div>'
  $('list').innerHTML =
    '<p>Check items as you verify them.' +
    (arm ? ' Optional bench tools can be skipped on an existing table.' : '') +
    '</p>' +
    '<div class="attach">' +
    download(book.slug + '-checklist.csv', 'Checklist CSV') +
    download(book.slug + '-template.pdf', 'Scale template') +
    '</div><h2>Tools to gather</h2>' +
    tools.map(([k, [txt, info]]) => row(k, 'Tool', txt, info)).join('') +
    '<h2>Parts to confirm</h2>' +
    kit.map(([k, p]) => row(k, k + ' · ' + p[0], ...p.slice(1))).join('') +
    '<h2>Sources</h2>' +
    book.sources.map(([t, u]) => '<p class="mini">' + url(u, t) + '</p>').join('')
  $('list').onchange = (e) => {
    const t = e.target
    if (t.checked) ready.add(t.value)
    else ready.delete(t.value)
    try {
      localStorage.setItem(key, JSON.stringify([...ready]))
    } catch {}
    progress()
  }
  progress()
  modal.showModal()
  modal.scrollTop = 0
  if (id && $('row-' + id)) modal.scrollTop = Math.max(0, $('row-' + id).offsetTop - 98)
}
$('close').onclick = () => modal.close()
$('parts').onclick = () => inventory()
function article(n) {
  index = n
  const s = book.steps[n]
  const main = $('page')
  if (!s) {
    main.innerHTML =
      '<b class="kicker">Build ' +
      book.number +
      '  /  ' +
      (arm ? 'Robotics' : 'Mobile camera') +
      '</b><h1>' +
      book.title +
      '</h1><p class="lead">' +
      book.intro +
      '</p><div class="overview">' +
      [
        ['10', 'steps'],
        ['5', 'drawings'],
        [arm ? '2 arms' : '1 cradle', 'to mount'],
      ]
        .map(([x, t]) => '<div><strong>' + x + '</strong><span>' + t + '</span></div>')
        .join('') +
      '</div><div class="check"><b>Before you start</b><p>' +
      book.note +
      '</p></div><div class="line"><button class="u" id="inventory">Tools &amp; parts →</button><b id="preflight">Check inventory</b></div><div class="details"><h3>' +
      (arm ? 'Which kit to buy' : 'Which base fits') +
      '</h3><p>' +
      book.parts[arm ? 'K1' : 'R1'][2] +
      '</p>' +
      url(book.sources[0][1], book.sources[0][0]) +
      '</div>'
    progress()
    $('inventory').onclick = () => inventory()
    $('actions').innerHTML = '<button class="action" id="start">Start assembly &nbsp; →</button>'
    $('start').onclick = () => article(0)
  } else {
    const ref = s.link ? '<p class="mini">' + url(s.link[1], s.link[0]) + '</p>' : ''
    main.innerHTML =
      '<div class="line"><b class="kicker">Step ' +
      String(n + 1).padStart(2, '0') +
      '  /  10</b><button class="u" id="replay">Replay ↻</button></div><h2 id="stitle">' +
      s.title +
      '</h2><ol id="instructions">' +
      s.actions.map((t) => '<li>' + t + '</li>').join('') +
      '</ol><div class="check"><b>Verify</b><p>' +
      s.check +
      '</p></div>' +
      ref +
      '<h3>Tools for this step</h3><p class="mini">' +
      s.tools
        .map((k) => '<button class="u" data-item="' + k + '">' + book.tools[k][0] + '</button>')
        .join(' · ') +
      '</p><div class="details"><h3>What to have ready</h3>' +
      s.parts
        .filter((k) => k !== 'T1')
        .map(
          (k) =>
            '<button class="partlink" data-item="' +
            k +
            '"><b>' +
            k +
            '</b>' +
            book.parts[k][1] +
            '</button>',
        )
        .join('') +
      '<div class="attach">' +
      s.files.map((n) => download(n)).join('') +
      '</div></div>'
    for (const el of main.querySelectorAll('[data-item]')) el.onclick = () => inventory(el.dataset.item)
    $('replay').onclick = () => change('model')
    $('actions').innerHTML =
      '<button class="secondary" id="prev">← Back</button><button class="action" id="next">' +
      (n === 9 ? 'Open simulation' : 'Next step') +
      ' &nbsp; →</button>'
    $('prev').onclick = () => article(n - 1)
    $('next').onclick = () => (n === 9 ? lab() : article(n + 1))
  }
  main.insertAdjacentHTML(
    'beforeend',
    '<div class="details"><h3>Full CAD assembly</h3><p class="drawing-note">' +
      book.scope +
      '</p><button id="layoutLink" class="u">View assembly →</button><div class="attach"><button class="download" id="saveStep">Download STEP ↓</button>' +
      download(book.slug + '-cad.json', 'CAD report') +
      '</div></div><div class="details"><h3>CAD verification</h3><p class="drawing-note">' +
      book.match +
      '</p><button id="inspect" class="u">Inspect fitted parts →</button><div class="attach">' +
      download(book.fitFile) +
      download(book.slug + '-template.pdf', '1:1 template') +
      download('geometry.json', 'Measurements') +
      '</div></div><div class="details"><h3>Simulation results</h3>' +
      book.results
        .map(([t, r, n]) => '<p class="mini"><strong>' + t + ' · ' + r + '</strong><br>' + n + '</p>')
        .join('') +
      '<p class="mini">' +
      book.limits +
      '</p></div>',
  )
  $('inspect').onclick = () => change('fit')
  $('layoutLink').onclick = () => change('layout')
  $('saveStep').onclick = async (e) => {
    const btn = e.currentTarget
    btn.disabled = true
    btn.textContent = 'Preparing file…'
    try {
      const name = book.slug + '.step'
      if (!links[name]) links[name] = URL.createObjectURL(await read(book.reference).blob())
      const a = document.createElement('a')
      a.href = links[name]
      a.download = name
      a.click()
      btn.textContent = 'Download STEP ↓'
    } catch {
      btn.textContent = 'Could not load STEP. Retry'
    } finally {
      btn.disabled = false
    }
  }
  $('steps').hidden = !s
  $('steps').innerHTML = book.steps
    .map(
      (s, i) =>
        '<button data-step="' +
        i +
        '" aria-label="' +
        s.title +
        '" title="' +
        s.title +
        '" aria-current="' +
        (n === i) +
        '">' +
        (i + 1) +
        '</button>',
    )
    .join('')
  document.querySelectorAll('[data-step]').forEach((e) => (e.onclick = () => article(+e.dataset.step)))
  main.scrollTop = 0
  window.scrollTo(0, 0)
  change('model')
}
$('cover').onclick = () => {
  exitLab()
  article(-1)
}
let labURL
async function lab() {
  $('back').hidden = false
  $('links').hidden = true
  document.querySelector('main').hidden = true
  $('lab').hidden = false
  window.scrollTo(0, 0)
  if (!labURL) {
    $('wait').hidden = false
    let html
    try { html = await read(book.lab).text() }
    catch { $('wait').textContent = 'Simulation failed to load. Go back and retry.';return }
    $('wait').hidden = true
    labURL = URL.createObjectURL(new Blob([html], { type: 'text/html' }))
  }
  if (!$('lab').hidden) {
    $('lab').src = labURL + (arm ? '' : '#sim')
  }
}
function exitLab() {
  $('wait').hidden = true
  $('lab').hidden = true
  $('lab').removeAttribute('src')
  $('back').hidden = true
  $('links').hidden = false
  document.querySelector('main').hidden = false
}
$('back').onclick = exitLab
$('sim').onclick = lab
const V = (x, y, z) => new T.Vector3(x, z, -y)
const canvas = $('model3d'),
  stage = $('stage')
let renderer,
  camera,
  scene,
  controls,
  model,
  fit,
  bench,
  layout,
  layoutTask,
  span = 1000,
  focus,
  viewer,
  groups,
  epoch
function change(m) {
  mode = m
  split = false
  mag = 1
  for (const id of ['drawing', 'layout', 'fit', 'render', 'model'])
    $(id).setAttribute('aria-pressed', String(id === m))
  const step = book.steps[index]
  const image = step?.view
  $('photo').src = image ? book.stills[image] : $('poster').src
  $('photo').hidden = m !== 'render'
  $('paper').hidden = m !== 'drawing'
  if (m === 'drawing') {
    $('paper').innerHTML = book.sheets[step?.plate || (arm ? 'layout' : 'grid')]
    $('paper').scrollTo(0, 0)
  }
  canvas.hidden = m === 'drawing' || m === 'render'
  document.querySelector('.toolbar').hidden = m === 'render'
  $('tag').textContent =
    m === 'layout'
      ? 'Reference CAD · static'
      : m === 'fit'
        ? 'CAD fit  ·  nominal'
        : m === 'drawing'
          ? 'Dimensions in mm'
          : m === 'render'
            ? 'Blender render'
            : '3D concept  ·  unbuilt'
  $('explode').hidden = canvas.hidden
  $('explode').textContent = 'Separate'
  if (loaded && !canvas.hidden) configure()
}
for (const m of ['model', 'layout', 'fit', 'drawing', 'render']) $(m).onclick = () => change(m)
function zoom(n) {
  if (mode === 'drawing') {
    mag = T.MathUtils.clamp(n ? mag * n : 1, 1, 5)
    const svg = $('paper').querySelector('svg')
    svg.style.width = svg.style.height = mag * 100 + '%'
  } else if (loaded) {
    if (!n) {
      configure()
      return
    }
    camera.zoom = T.MathUtils.clamp(camera.zoom * n, 0.5, 7)
    resize()
  }
}
$('home').onclick = () => zoom(0)
$('plus').onclick = () => zoom(1.28)
$('minus').onclick = () => zoom(0.78)
$('explode').onclick = () => {
  split = !split
  $('explode').textContent = split ? 'Assemble' : 'Separate'
  configure(true)
}
function resize() {
  if (!loaded || !stage.clientWidth || canvas.hidden) return
  const w = stage.clientWidth,
    h = stage.clientHeight,
    ar = w / h
  renderer.setSize(w, h, false)
  const width = Math.max(span, span * ar * 0.72)
  camera.left = -width / 2
  camera.right = -camera.left
  camera.top = width / ar / 2
  camera.bottom = -camera.top
  camera.updateProjectionMatrix()
  paint()
}
function paint() {
  if (loaded && !canvas.hidden) renderer.render(scene, camera)
}
function cad(data) {
  const g = new T.Group()
  for (const d of data) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(d.verts, 3))
    geo.setIndex(d.faces)
    geo.rotateX(-Math.PI / 2)
    geo.computeVertexNormals()
    const color =
      d.color ??
      {
        fixed: 0xee5021,
        moving: 0x1469e2,
        cube: 0xd7d7c6,
        OEM_plate: 0xbac6c9,
        Cradle: 0xf35a23,
        Phone_envelope: 0x6bbdb1,
      }[d.label] ??
      (d.label === 'COMPOUND'
        ? d.center[2] < -120
          ? 0x29333b
          : d.center[2] < -24
            ? 0x94755c
            : 0xe0c392
        : 0x344556)
    const o = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({
        color,
        roughness: 0.47,
        flatShading: d.color !== undefined,
        side: T.DoubleSide,
      }),
    )
    o.name = d.label
    o.userData.center = d.center
    g.add(o)
  }
  return g
}
function configure(toggle = false) {
  const v = book.steps[index]?.view || 'cover'
  const native = mode === 'layout'
  if (native && !layout) {
    $('tag').textContent = 'Reading assembly…'
    $('explode').disabled = true
    layoutTask ??= read(book.layout)
      .json()
      .then((data) => {
        layout = cad(data)
        layout.visible = false
        scene.add(layout)
        if (mode === 'layout') {
          $('tag').textContent = 'Reference CAD · static'
          configure()
        }
      })
      .catch(() => {
        layoutTask = null
        if (mode === 'layout') {
          change('render')
          $('tag').textContent = 'Use the STEP download'
        }
      })
    return
  }
  $('explode').disabled = false
  const fitView = mode === 'fit'
  const wood = !fitView && arm && v === 'bench'
  viewer = native ? layout : fitView ? fit : wood ? bench : model
  for (const obj of [model, fit, bench, layout]) if (obj) obj.visible = obj === viewer
  let look = arm ? [0, 0, 73] : [0, 0, 75],
    dir = arm ? [0.24, -1, 0.59] : [0.83, -1, 0.66]
  span = arm ? 977 : 471
  if (native) {
    look = arm ? [0, 0, 65] : [0, 0, -7]
    dir = arm ? [0.22, -1, 0.47] : [1, -0.55, 0.6]
    span = arm ? 988 : 460
  } else if (fitView) {
    look = arm ? [0, 0, 29] : [49, 0, 36]
    dir = arm ? [0.3, -1, 0.15] : [1, -0.53, 0.74]
    span = arm ? 224 : 425
  } else if (wood) {
    look = [0, 0, -54]
    span = 920
    if (index === 2) dir = [0.26, -1, -0.52]
  } else if (v === 'clamp') {
    look = [-290, 0, 28]
    dir = [-0.8, -1, 0.48]
    span = 465
  } else if (v === 'jaw' || v === 'pads') {
    look = [-112, -65, 89]
    dir = [0.27, -1, 0.12]
    span = 231
  } else if (v === 'stations') {
    look = [0, 0, 0]
    dir = [0, -0.3, 1]
    span = 892
  } else if (v === 'foot' || v === 'grid' || v === 'loops') {
    look = v === 'loops' ? [-24, 47, 91] : [-48, 0, 100]
    dir = v === 'loops' ? [1, 0.43, 1.27] : [1, -0.18, 1.1]
    span = v === 'loops' ? 135 : 270
  } else if (v === 'dummy') {
    look = [-48, 0, 126]
    dir = [1, -0.25, 0.44]
    span = 253
  } else if (v === 'plate' || v === 'refit') {
    look = [0, 0, 105]
    span = 540
  }
  if (split) span *= 1.22
  groups = []
  for (const [i, o] of viewer.children.entries()) {
    const k = o.name
    o.userData.origin ??= o.position.clone()
    let d = V(0, 0, 0),
      visible = true,
      rest = V(0, 0, 0)
    if (native) {
      if (arm) {
        if (k.startsWith('Follower')) d = V(k.endsWith('_A') ? -44 : 44, 0, 97)
        if (k.startsWith('Block')) d = V(0, -54, 55)
        if (k === 'Bench') d = V(0, 0, -55)
      } else d = V(0, 0, { Create_3: -38, Cradle: 30, Phone_envelope: 95 }[k])
    } else if (fitView) {
      if (arm) {
        const a = [-46, -22, 46, 22, 0]
        d = V(a[i], 0, i === 4 ? -40 : 0)
      } else d = V(0, 0, [0, 47, 112][i])
    } else if (wood) {
      const [x, y, z] = o.userData.center
      d = z < -24 ? V(x * 0.09, y * 0.09, z < -120 ? -78 : -36) : V(0, 0, 24)
    } else if (arm) {
      const side = k.startsWith('A') ? -1 : 1
      if (v === 'stations') visible = /Bench|zone|block/.test(k)
      if (['clamp', 'jaw', 'pads'].includes(v))
        visible = (k === 'Bench' || k.startsWith('A')) && !/zone|block/.test(k)
      if (v === 'clamp' && /Pad/.test(k)) visible = false
      if (/Pad/.test(k)) d = V(k.includes('moving') ? -side * 24 : side * 24, -33, 0)
      else if (k.includes('clamps')) d = V(side * 77, 0, 0)
      else if (k.includes('block')) d = V(0, 0, 70)
      else if (!/Bench|zone/.test(k) && !['jaw', 'pads'].includes(v)) d = V(0, 0, 90)
      if (v === 'jaw' && /Pad/.test(k)) rest = d.clone().multiplyScalar(0.43)
    } else {
      const dummy = ['trial', 'dummy'].includes(v)
      if (k === 'Control') visible = false
      if (k === 'Phone' && dummy) visible = false
      if (k === 'Dummy' && !dummy) visible = false
      if (v === 'plate') visible = ['Deck', 'Drive'].includes(k)
      if (v === 'foot') visible = k === 'Cradle'
      if (v === 'dummy') visible = ['Cradle', 'Dummy'].includes(k)
      if (v === 'grid') visible = ['Cradle', 'Deck'].includes(k)
      if (v === 'loops') visible = ['Cradle', 'Deck', 'Ties'].includes(k)
      if (v === 'refit') visible = !['Dummy', 'Phone', 'Control'].includes(k)
      if (v === 'plate' && k === 'Deck') rest = V(0, 0, 75)
      if (k === 'Drive' && ['plate', 'refit'].includes(v)) d = V(0, 0, -32)
      else if (k === 'Deck') d = V(0, 0, 44)
      else if (k === 'Ties') d = V(0, 0, v === 'loops' ? 26 : 95)
      else if (k === 'Cradle') d = V(0, 0, ['foot', 'dummy', 'loops'].includes(v) ? 0 : 64)
      else if (k === 'Phone' || k === 'Dummy') d = V(0, 0, v === 'dummy' ? 35 : 135)
      if (v === 'loops' && k !== 'Ties') d = V(0, 0, 0)
      if (v === 'refit' && k !== 'Drive') d = V(0, 0, 68)
    }
    o.visible = visible
    const origin = o.userData.origin
    const target = origin
      .clone()
      .add(rest)
      .addScaledVector(d, split ? 1 : 0)
    const start = toggle
      ? o.position.clone()
      : target.clone().addScaledVector(d, index === -1 || fitView || native ? 0 : 0.62)
    groups.push({ o, start, target })
  }
  if (!toggle) {
    focus = V(...look)
    camera.position.copy(focus).add(
      V(...dir)
        .normalize()
        .multiplyScalar(1700),
    )
    camera.zoom = 1
    controls.target.copy(focus)
    controls.update()
  }
  resize()
  const time = (epoch = performance.now())
  function frame(t) {
    if (time !== epoch || canvas.hidden) return
    const u = T.MathUtils.smoothstep(
      t - time,
      0,
      matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 770,
    )
    for (const g of groups) g.o.position.lerpVectors(g.start, g.target, u)
    paint()
    if (u < 1) requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
async function init() {
  const target = location.hash.slice(1)
  const step = /^step-(10|[1-9])$/.test(target) ? Number(target.slice(5))-1 : -1
  article(step)
  if (target==='checklist') inventory()
  if (target==='simulate' && window.parent !== window) {
    // The article dialog already provides the return control for a direct simulation.
    document.querySelector('header').hidden = true
    $('lab').style.height = '100dvh'
    return lab()
  }
  if (target==='simulate') {
    // A direct simulation visit only needs the lab, until the user returns.
    lab()
    await new Promise(resolve => {
      $('back').addEventListener('click',resolve,{once:true})
      $('cover').addEventListener('click',resolve,{once:true})
    })
  }
  const [g, parts, feet] = await Promise.all([
    read(book.model).arrayBuffer(),
    read(book.cad).json(),
    book.bench ? read(book.bench).json() : null,
  ])
  const glb = await new GLTFLoader().parseAsync(g, '')
  scene = new T.Scene()
  scene.background = new T.Color(0xedf0f0)
  model = arm ? glb.scene.getObjectByName('Assembly') : glb.scene
  model.scale.setScalar(1)
  if (!arm) {
    const dummy = new T.Mesh(
      new T.BoxGeometry(8.2, 70.1, 151.3),
      new T.MeshStandardMaterial({ color: 0xb8c1c4 }),
    )
    dummy.name = 'Dummy'
    dummy.position.copy(model.getObjectByName('Phone').position)
    model.add(dummy)
  }
  fit = cad(parts)
  bench = feet ? cad(feet) : null
  scene.add(model, fit)
  if (bench) scene.add(bench)
  scene.traverse((o) => {
    if (!o.isMesh) return
    o.castShadow = o.receiveShadow = true
    if (o.parent.name.endsWith('moving_jaw_so101_v1') || o.parent.name.endsWith('Pad')) {
      o.material = o.material.clone()
      o.material.color.set(o.parent.name.endsWith('Pad') ? 0xef5712 : 0x29343c)
    }
  })
  renderer = new T.WebGLRenderer({ canvas, antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = 0.89
  camera = new T.OrthographicCamera(-500, 500, 360, -360, 1, 7000)
  controls = new OrbitControls(camera, canvas)
  controls.enablePan = true
  controls.minZoom = 0.5
  controls.maxZoom = 7
  controls.addEventListener('change', paint)
  const pm = new T.PMREMGenerator(renderer),
    room = new RoomEnvironment()
  scene.environment = pm.fromScene(room, 0.024).texture
  scene.environmentIntensity = 0.5
  room.dispose()
  pm.dispose()
  const sun = new T.DirectionalLight(0xfff9ee, 1.67)
  sun.position.set(-380, 920, 490)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, {
    left: -555,
    right: 555,
    top: 540,
    bottom: -540,
    near: 10,
    far: 2600,
  })
  sun.shadow.normalBias = 0.36
  sun.shadow.bias = -0.00017
  sun.shadow.radius = 4
  scene.add(sun, new T.HemisphereLight(0xffffff, 0xefecea, 0.42))
  loaded = true
  if (target==='fit'||target==='layout') change(target)
  else configure()
  new ResizeObserver(resize).observe(stage)
  $('poster').hidden = true
  document.body.dataset.ready = 'yes'
}
init().catch((e) => {
  console.error(e)
  $('poster').hidden = true
  change('render')
  $('tag').textContent = 'Static render · WebGL unavailable'
})
