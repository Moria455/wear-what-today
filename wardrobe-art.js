// Original wardrobe illustrations. The coordinates are shared by the two
// halves of a garment so seams, folds and fasteners stay aligned at any size.
let sequence = 0
const path = (d, fill = 'none', attrs = '') => `<path d="${d}" fill="${fill}" ${attrs}/>`
const mirror = art => `${art}<g transform="translate(160 0) scale(-1 1)">${art}</g>`
const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('')
const wash = (d, color = '#382c49', opacity = .13) =>
  path(d, color, `stroke="none" opacity="${opacity}"`)
const light = d => wash(d, 'white', .42)
const seam = (d, color = 'currentColor', width = .9, opacity = .72) =>
  path(d, 'none', `stroke="${color}" stroke-width="${width}" opacity="${opacity}"`)
const stitch = (d, color = 'currentColor') =>
  path(d, 'none', `stroke="${color}" stroke-dasharray="1.6 1.8" stroke-width=".75" opacity=".78"`)
const button = (x, y, r = 1.8, fill = '#fffdf2') =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke-width=".9"/>`
const rib = (x, y, n, h = 9) =>
  repeat(n, i => seam(`M${x + 2 * i} ${y}v${h}`, 'currentColor', .7, .55))

// Ink, main cloth, highlights and deeper folds.
const palettes = {
  tee:    ['#4b5261', '#fffef9', '#ffffff', '#ece9e4'],
  shirt:  ['#48657a', '#c5dfef', '#e3f1f9', '#9fbfd9'],
  jacket: ['#5c5375', '#c3b4e0', '#e2d9f4', '#a494cc'],
  puffer: ['#25364b', '#526b89', '#91abc5', '#354963'],
  warmPants: ['#32343c', '#555864', '#80838d', '#393d46'],
  coat:   ['#76523e', '#cd9462', '#ebbc88', '#b77b50'],
  pants:  ['#253c53', '#496c91', '#698daf', '#355777'],
  shorts: ['#736451', '#dec59c', '#f0dcba', '#c5a881'],
  sweater:['#83694f', '#f4dfb7', '#fff1d6', '#e4c79a'],
  scarf:  ['#7e3b36', '#ce6d50', '#e79a73', '#b34d3d'],
  shoes:  ['#4a514b', '#fffcf0', '#fffef8', '#e1ddcc'],
  dress:  ['#475e53', '#8da890', '#b7cdb5', '#78957e'],
  other:  ['#674535', '#bf7047', '#e19b6c', '#a55736'],
}

function tee({ cloth, pale }) {
  const outline = 'M61 23Q80 29 99 23L125 33Q133 34 138 47L155 76L129 89L121 76L123 150Q82 156 37 150L39 76L31 89L5 76L22 45Q27 35 35 33Z'
  return path(outline, cloth)
    + mirror(
      seam('M10 67L26 75M15 58L29 65M20 49L31 55M26 40L32 44', '#29486b', 2.6, 1)
      + seam('M31 35Q29 56 39 76M8 72L33 84')
      + wash('M31 37Q34 57 42 65L45 134L57 141L43 139L44 151L37 150L39 78Q28 55 31 37'))
    + seam('M36 39H124M36 49H124M37 59H123M39 69H121', '#29486b', 2.6, 1)
    + repeat(8, i => seam(`M40 ${79 + 10 * i}H120`, '#29486b', 2.6, 1))
    + path('M55 25L61 23Q80 28 99 23L105 25C103 56 57 56 55 25Z', pale)
    + path('M61 23Q80 29 99 23C98 44 62 44 61 23Z', '#d8d8d2')
    + path('M74 26H86V32H74Z', '#fffdf2', 'stroke-width=".6"')
    + stitch('M40 146Q80 151 120 146')
    + wash('M40 77L58 103L42 91ZM121 83L104 119L120 98Z')
}

function shirt({ cloth, pale, deep }) {
  return mirror(
    path('M47 33Q31 34 29 50L11 134L13 140L12 150L31 154L33 144L36 138L50 75Z', cloth)
    + wash('M41 50L45 95L36 138L31 154L26 153L29 133L21 120L31 126Z')
    + seam('M13 139L33 144M19 136L23 119M23 137L26 128')
    + button(27, 148, 1.3))
    + path('M63 24L40 34Q36 53 42 74L39 140Q48 157 80 160Q112 157 121 140L118 74Q124 53 120 34L97 24Z', cloth)
    + mirror(
      wash('M42 74L55 95L46 88L48 127L58 145L42 137Z')
      + light('M47 36L53 35L52 77L46 63Z'))
    + stitch('M41 137Q52 154 80 156T119 137')
    + path('M76 39H84V159H76Z', pale, 'stroke-width=".65"')
    + repeat(7, i => button(80, 48 + i * 16, 1.45))
    + path('M62 20Q80 16 98 20L80 46Z', deep)
    + mirror(path('M62 20L55 30L64 51L79 40Q68 31 62 20Z', pale))
    + path('M92 60H112L111 77L102 81L93 77Z', cloth, 'stroke-width="1"')
    + seam('M93 63H111') + stitch('M94 75L102 79L110 75')
}

function jacket({ cloth, pale, deep, ink }) {
  return path('M52 37Q41 24 57 13Q80 4 103 13Q119 24 108 37Z', cloth)
    + path('M53 30Q60 15 80 16T107 30L80 51Z', '#8275a4')
    + seam('M80 16V33')
    + mirror(
      path('M51 36L28 46Q22 49 19 69L7 118L10 125L8 132L11 139L10 148L28 151L30 143L34 138L33 130L46 93Z', cloth)
      + path('M11 139L30 143L28 151L10 148Z', deep)
      + path('M15 141L28 144L27 147L14 145Z', ink, 'stroke="none"')
      + wash('M39 56L46 93L33 130L34 138L30 143L24 141L24 131L13 125L26 127L16 113L29 119L26 106Z')
      + light('M27 52L32 49L18 107L12 119Z')
      + seam('M13 88L28 94M11 122L17 124M20 134L29 140'))
    + path('M52 32L46 37L29 46Q37 63 38 92L34 143L37 150L36 157Q80 163 124 157L123 150L126 143L122 92Q123 63 131 46L114 37L108 32Z', cloth)
    + mirror(
      path('M46 37L29 46Q34 57 36 70L64 65L75 51Z', deep, 'stroke-width=".9"')
      + seam('M38 72L64 67L74 55', '#fff', .8)
      + wash('M38 83L50 96L44 98L43 126L56 146L40 141L47 157L36 157L37 150L34 143Z')
      + light('M50 77L64 73L52 92L46 92Z')
      + seam('M60 103L48 133', ink, 3, 1)
      + seam('M60 103L48 133', pale, .8)
      + seam('M60 103L61 110', ink, 2)
      + stitch('M36 150L76 153'))
    + path('M49 26Q68 27 80 37Q92 27 111 26L110 43L81 55L50 43Z', pale)
    + mirror(
      seam('M53 30Q69 32 78 40')
      + button(58, 38, 1.55, ink)
      + seam('M58 39Q54 48 58 59', ink, 1.45, 1)
      + path('M56 56H60V62H56Z', ink))
    + path('M78 37H82V159H78Z', ink)
    + stitch('M80 39V158', pale)
    + path('M78 44H82L83 55H77Z', '#fffdf2')
    + path('M99 80L105 73L109 77L112 74L117 80Z', '#fffdf2', 'stroke="none"')
}

function puffer({cloth,pale,deep,ink}) {
  return path('M48 36Q46 9 80 9Q114 9 112 36L100 53H60Z',cloth)
    + path('M58 33Q62 17 80 17Q98 17 102 33L80 48Z',deep)
    + mirror(
      path('M46 38Q23 41 22 59L8 134Q7 142 14 143L30 146L49 78Z',cloth)
      + path('M12 143L29 146L27 152L10 149Z',deep)
      + repeat(5,i=>seam(`M${21-3*i} ${64+16*i}q10 5 22 4`,ink))
      + path('M80 44L51 34L35 45Q44 75 32 153Q33 162 80 161Z',cloth)
      + repeat(6,i=>seam(`M${38-i} ${54+17*i}q17 6 ${42+i} 4`,ink))
      + repeat(5,i=>seam(`M45 ${63+17*i}q13 3 26 2`,pale,2,.6))
      + path('M47 28Q66 29 80 41V55Q58 51 46 42Z',cloth)
      + seam('M56 108L45 132',ink,3)
      + seam('M55 108L44 132',pale))
    + path('M78 40h4v121h-4Z',deep)
    + path('M78 52h4v9h-4Z',pale)
}

function coat({ cloth, pale, deep, ink }) {
  return mirror(
    path('M48 23L30 29Q24 32 21 55L8 126L30 131L46 80Z', cloth)
    + wash('M41 41L45 75L30 131L22 129L27 105L19 99L30 102Z')
    + path('M11 110L34 115L32 122L10 117Z', pale)
    + button(25, 117, 1.7, ink))
    + path('M60 17L33 28Q41 52 42 77L28 160Q80 170 132 160L118 77Q119 52 127 28L100 17Z', cloth)
    + mirror(
      wash('M41 68L55 83L43 143L48 162L28 160L42 77Z')
      + light('M49 154L63 88L59 153Z')
      + path('M43 105L61 92L65 98L46 112Z', deep)
      + seam('M40 116L56 104'))
    + seam('M91 64L94 164')
    + path('M59 16Q80 10 101 16L80 65Z', deep)
    + path('M62 13L46 31L58 32L48 40L91 80Z', pale)
    + path('M98 13L114 31L102 32L112 40L74 76Z', pale)
    + seam('M58 32L71 43M102 32L89 43')
    + mirror(repeat(3, i => button(68, 68 + i * 21, 2.6, ink)))
    + stitch('M30 156Q80 166 130 156')
}

function pants({ cloth, deep, ink }) {
  const thread = '#ecc799'
  return path('M48 11Q80 15 112 11Q121 33 120 56L122 166L88 168L80 64L72 168L38 166L40 56Q39 33 48 11Z', cloth)
    + mirror(
      wash('M45 29L47 21L49 51L51 138L59 152L43 155L40 87L40 56Z', ink, .3)
      + light('M56 68L61 54L55 130Z')
      + path('M46 20Q45 33 42 40Q62 39 63 22Z', deep)
      + stitch('M42 42Q63 42 66 23M46 45L44 155M79 63L70 155', thread)
      + button(46, 35, 1.4, thread)
      + seam('M49 45L67 50M45 48L56 51M62 55L73 56', ink)
      + path('M37 155L73 157L72 168L37 166Z', deep)
      + stitch('M39 163L70 165', thread))
    + path('M48 11Q80 15 112 11L115 21Q80 25 45 21Z', cloth)
    + seam('M81 14V61', ink)
    + stitch('M87 23V49Q87 58 81 59M48 19Q80 23 112 19', thread)
    + button(78, 18, 2.3, thread)
    + mirror(path('M60 11H65L64 25H59Z', deep))
}

function warmPants({cloth,deep,ink,pale}) {
  return path('M44 16Q80 20 116 16L123 51L121 158Q104 165 87 159L80 68L73 159Q56 165 39 158L37 51Z',cloth)
    + path('M44 10Q80 15 116 10L117 23Q80 27 43 23Z',deep)
    + mirror(
      path('M42 158Q57 162 71 159L70 168L43 167Z',deep)
      + seam('M64 29L45 51',ink,2.2)
      + seam('M42 55L44 149',pale)
      + seam('M48 92Q58 95 72 94M48 117Q58 121 71 119',ink)
      + path('M54 63H73L72 84L53 83Z',cloth)
      + path('M53 62H74L73 69L53 68Z',deep)
      + seam('M79 21L74 42',pale,1.5))
}

function shorts({ cloth, pale, deep, ink }) {
  return path('M35 38Q80 44 125 38L141 131L85 138L80 93L75 138L19 131Z', cloth)
    + mirror(
      seam('M36 50Q38 67 27 82M41 50Q44 68 29 85')
      + wash('M35 52L39 57L33 112L49 121L21 120Z')
      + light('M53 56L60 55L50 107Z')
      + path('M20 118L76 125L75 138L17 131Z', pale)
      + stitch('M21 128L73 134'))
    + path('M35 38Q80 44 125 38L127 49Q80 55 33 49Z', deep)
    + mirror(path('M49 39L55 40L54 54L48 53Z', pale))
    + button(79, 46, 2.5, ink)
    + seam('M82 42V92M88 53V74Q88 82 83 83')
}

function sweater({ cloth, pale, deep }) {
  return mirror(
    path('M46 32L29 41Q18 49 17 77L8 119Q6 132 13 139L11 150L30 153L33 142Q39 140 40 125L48 78Z', cloth)
    + wash('M38 60L43 92L40 125Q39 140 33 142L29 153L26 153L26 137L16 132L29 133L20 121L31 128Z')
    + path('M13 139L33 142L30 153L11 150Z', deep)
    + `<g transform="translate(15 140) rotate(10)">${rib(0, 0, 9)}</g>`
    + seam('M24 59L17 102M29 58L21 119'))
    + path('M62 23L29 41Q38 65 35 114Q30 137 40 147V159Q80 162 120 159V147Q130 137 125 114Q122 65 131 41L98 23Z', cloth)
    + mirror(
      wash('M34 56L43 72L45 132L59 145L40 147Q32 139 35 114Z')
      + seam('M45 34L69 57M40 37L66 62'))
    + repeat(7, i => {
      const x = 50 + 10 * i
      return seam(`M${x} 62V136`, '#b19876', .8)
        + repeat(7, j => seam(`M${x - 3} ${64 + j * 10}l3 5 3 -5`, '#fff8dc', 1.9, .95))
    })
    + path('M40 146Q80 150 120 146V159Q80 162 40 159Z', pale)
    + rib(42, 149, 39)
    + path('M56 25L62 21Q80 24 98 21L104 25Q101 46 80 46Q59 46 56 25Z', pale)
    + path('M62 21Q80 24 98 21Q95 37 80 37Q65 37 62 21Z', deep)
    + seam('M61 29L58 31M66 35L62 39M72 38L70 43M80 39V45M88 38L90 43M94 35L98 39M99 29L102 31')
}

function scarf({ cloth, pale, deep }) {
  const fringe = repeat(13, i => seam(`M${2 + 3 * i} 0l${i % 3 - 1} 12`, deep, 2.2, 1))
  return path('M37 41Q43 13 80 13T122 42L109 66H52Z', deep)
    + path('M52 33Q79 24 108 33L100 45H59Z', '#9b473d')
    + `<g transform="translate(88 64) rotate(-10)">`
    + path('M0 0H40V75H0Z', cloth)
    + `<g transform="translate(0 75)">${fringe}</g></g>`
    + path('M52 55L105 65Q85 112 75 148L29 141Q37 90 52 55Z', cloth)
    + `<g transform="translate(32 142) rotate(9)">${fringe}</g>`
    + seam('M33 127L78 134M100 120L137 113', pale, 5, 1)
    + seam('M34 120L81 127M98 113L136 106', pale, 1.6, 1)
    + wash('M64 74L102 68L86 110L68 136L82 87L43 82Z')
    + path('M37 32Q82 35 125 63L104 88Q66 76 38 57Q30 47 37 32Z', cloth)
    + path('M119 26Q88 54 35 54Q35 77 53 86Q101 78 127 52Z', cloth)
    + seam('M42 64Q90 58 122 36M49 78Q100 67 122 48', pale, 1.7)
}

function shoes({ cloth, pale, deep, ink }) {
  const shoe = path('M9 23Q7 5 22 5Q31 17 48 5L57 3L76 29Q91 42 128 46Q144 49 144 62Q104 75 8 67Z', cloth)
    + path('M9 19L26 23L35 51L10 52Z', '#758874')
    + path('M36 38L59 38L75 53L59 53Z', '#758874')
    + path('M74 29Q92 39 118 44L107 56L91 53Z', deep)
    + path('M7 54Q49 52 86 57Q128 61 144 55L145 64Q124 79 79 73L7 69Z', pale)
    + seam('M10 62Q49 62 79 66Q120 70 141 62')
    + stitch('M14 50H46M107 52L114 45')
    + repeat(5, i => button(50 + 6 * i, 16 + 5 * i, 2, ink)
      + seam(`M${50 + 6 * i} ${16 + 5 * i}l9 -9`, '#bca68c', 3.5, 1)
      + seam(`M${50 + 6 * i} ${16 + 5 * i}l9 -9`, '#fffef6', 1.7, 1))
  return `<g transform="translate(21 13) rotate(5) scale(.91)">${shoe}</g>
    <g transform="translate(0 91) rotate(-4)">${shoe}</g>`
}

function dress({ cloth, pale, deep }) {
  return path('M62 15L49 20Q31 21 26 50L45 57L50 48L57 73Q48 88 25 154Q34 166 52 161Q68 169 80 164Q91 170 106 163Q124 168 135 154Q112 88 103 73L110 48L115 57L134 50Q129 21 111 20L98 15L80 45Z', cloth)
    + mirror(
      path('M62 15L55 18L56 35L63 34L80 47Z', pale)
      + seam('M48 24L49 44M30 46L46 52M59 54L63 71')
      + wash('M56 80L68 78L52 161L44 162ZM74 81L80 164L71 165Z')
      + light('M68 92L63 153L57 155Z'))
    + path('M56 71Q80 74 104 71L105 78Q80 81 55 78Z', deep)
    + seam('M80 45V164')
    + repeat(8, i => button(80, 52 + 13 * i, 1.5))
    + stitch('M28 151Q39 161 52 156Q68 163 80 159Q91 165 106 158Q124 163 132 151')
}

function bag({ cloth, pale, deep, ink }) {
  return path('M52 80Q54 21 80 21T108 80L100 83Q98 30 80 30T60 83Z', deep)
    + path('M30 66Q80 61 130 66L144 146Q80 164 16 146Z', cloth)
    + mirror(
      path('M30 66L16 146L30 148L37 66Z', deep)
      + path('M53 60H61V86L57 90L53 86Z', deep)
      + button(57, 81, 1.8, pale)
      + stitch('M40 72L33 141L62 146', pale))
    + path('M64 100H96V111H64Z', deep)
    + seam('M70 105H90', pale, 1.4)
    + seam('M34 68Q80 63 126 68', ink)
}

const drawings = { tee, shirt, jacket, coat, puffer, warmPants, pants, shorts, sweater, scarf, shoes, dress, other: bag }

export function garment(kind) {
  const key = typeof kind === 'string' && Object.hasOwn(drawings, kind) ? kind : 'other'
  const [ink, base, pale, deep] = palettes[key]
  const id = `garment-fabric-${++sequence}`
  const art = drawings[key]({ cloth: `url(#${id})`, pale, deep, ink })
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 160 180" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="${id}" x1="0%" y1="0%" x2="100%" y2="20%">
        <stop stop-color="${deep}"/>
        <stop offset=".28" stop-color="${base}"/>
        <stop offset=".46" stop-color="${pale}"/>
        <stop offset=".74" stop-color="${base}"/>
        <stop offset="1" stop-color="${deep}"/>
      </linearGradient>
    </defs>
    <g stroke="${ink}" color="${ink}" stroke-width="1.45" stroke-linejoin="round" stroke-linecap="round">${art}</g>
  </svg>`
}
