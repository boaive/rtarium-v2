/**
 * Insulated Curtain Walls (the Wall Panels page): the one page's copy and figures. The copy is the client's "Changes to
 * the WALL PANELS page" (20 Dec 2026) and the insulated panel's figures their "Insulated Wall Panel - Curtain Wall -
 * Data Sheet" of the same day; the panels' build-up, joints and fixings are their wall-panel brief of 2 Nov 2026 and
 * the 100 mm panel's section, plan and tie-plate sketches of 28 Oct 2026, with the owner's answers. The panel's size,
 * thicknesses and weight are the brochure's ("RTARIUM brochure", detailed and lean, FINAL, Dec 2026: 5.8 × 1.2 m, 50, 75
 * or 100 mm, 66–67 kg/m²), the owner's choice of 21 Dec 2026 where it and the data sheet differ. Where a figure is still
 * to be confirmed, or is left out until it is, `REVIEW` says so beside it under `?review`.
 */

export const WALLS = {
  path: '/wall-panels',
  /** the page's name: its heading and its title */
  title: 'Insulated Curtain Walls',
  /** (the same text is in scripts/seo-pages.mjs, for the pre-rendered page) */
  description: 'RTARIUM insulated curtain walls: a decorative exterior, an insulated core and a blind-mountable concrete interior in one panel. Made to size up to 5.8 m high.',
  /** the opening's two lines: the client's one, its first words set large */
  kind: 'Exterior finish, insulation and interior wall in a single factory-made element, up to 5.8 m high.',
  mega: 'One panel.',
} as const

/** the solid panel, as the client gives it (m and mm as published) */
export const SOLID = {
  name: 'Solid wall panels',
  thick: 30,
  /** kg/m² */
  weight: 70,
  construction: ['15 mm RTARIUM mesh', '7.5 mm concrete cover, both sides', 'Ferrule inserts at set intervals, for fixing', 'Tie holes, 20 mm, through: to lift by', 'Male / female joint, all four sides'],
  dimensions: [
    ['Thickness', '30', 'mm'],
    ['Width', '600', 'mm'],
    ['Length', 'Up to 5.8', 'm'],
  ],
  dynamics: [
    ['Dry density', '2,350', 'kg/m³'],
    ['Panel weight', '70', 'kg/m²'],
    ['Ferrule', 'M8 / 10 mm', 'insert'],
    ['Load snapping limit', '125', 'kg per point'],
  ],
} as const

/** the insulated panel: its core is stay-in-place, the form the two leaves are cast against, left in as the insulation */
export const PAIRED = {
  name: 'Insulated curtain wall',
  /** the panel drawn and figured on the page (the brochure's thickest; its data-sheet figures are this one's) */
  thick: 100,
  /** the brochure's three: the same two 15 mm leaves, the core 20, 45 or 70 mm */
  thicks: [50, 75, 100] as const,
  /** its size, as the brochure gives it (m): up to 5.8 m long, 1.2 m wide */
  length: 5.8,
  width: 1.2,
  /** kg/m², for the case studies' tonnages: the brochure's 66–67, taken at its top */
  weight: 67,
  /** kg/m², as the brochure states it */
  weightText: '66–67',
  /** the client's layout, outside in */
  layers: [
    ['Concrete cover', 7],
    ['RTARIUM', 6],
    ['Concrete cover', 2],
    ['EPS/SPS core', 70],
    ['Concrete cover', 2],
    ['RTARIUM', 6],
    ['Concrete cover', 7],
  ] as [string, number][],
  construction: [
    '15 mm concrete leaf, both sides',
    '70 mm EPS/SPS core in the centre, stay-in-place',
    '7 + 6 RTARIUM + 2 | 70 EPS/SPS | 2 + 6 RTARIUM + 7',
    'GI tie-clips join two meshes with concrete',
    '3 mm GRP rods: along, 100 mm in, through the clips; across at each clip',
    '20 mm male / female recess in the core',
  ],
  dimensions: [
    ['Thickness', '50, 75 or 100', 'mm'],
    ['Width', '1.2', 'm'],
    ['Length', 'Up to 5.8', 'm'],
  ],
  dynamics: [
    ['Dry density', '2,350', 'kg/m³'],
    ['Panel weight', '66–67', 'kg/m²'],
    ['Ferrule', 'M8 / 10 mm', 'insert'],
    ['Anchor pull-out, mean ultimate', '6.28', 'kN'],
    ['Anchor pull-out, safe working load', '1.98', 'kN'],
  ],
} as const

/**
 * A smarter approach to wall systems: the client's paragraph, told in the scene's three steps (outside, the fixing,
 * through the wall to the inside), a name and its own sentences each.
 */
export interface Answer {
  id: 'outside' | 'behind' | 'inside'
  /** the name as it is set, in two lines (each short enough for the words' column) */
  head: [string, string]
  /** its cell in the bar */
  bar: string
  line: string
}
export const ANSWERS: Answer[] = [
  {
    id: 'outside',
    head: ['One wall,', 'many jobs.'],
    bar: 'Outside',
    line: 'A wall is expected to do many jobs: look good outside, keep the building comfortable, and carry what is mounted on it.',
  },
  {
    id: 'behind',
    head: ['Fixed from', 'behind.'],
    bar: 'Fixed from behind',
    line: 'Insulated curtain walls do all three in one panel. They are fixed from behind, so the façade stays clean.',
  },
  {
    id: 'inside',
    head: ['Concrete', 'inside.'],
    bar: 'Through to the inside',
    line: 'Inside, the building gets a durable concrete surface with thermal, acoustic and fire protection built in.',
  },
]
/** what the inner face gives, over the interior, each with its icon */
export type Comfort = 'load' | 'thermal' | 'sound' | 'fire'
export const COMFORTS: { id: Comfort; name: string }[] = [
  { id: 'load', name: 'Load resting on the wall' },
  { id: 'thermal', name: 'Thermal comfort' },
  { id: 'sound', name: 'Sound comfort' },
  { id: 'fire', name: 'Fire safety' },
]

/**
 * The four told one at a time, as the Façade page tells what RTARIUM replaces (Lineage): what the wall does, in the
 * client's words (their section 3 and the brief's), what does it, and the data sheet's figure for the 100 mm panel.
 */
export interface ComfortStory {
  id: Comfort
  name: string
  full: string
  /** what does it, at the foot of the first box */
  by: string
  /** the one large line */
  line: string
  figure: { value: string; unit: string; name: string }
  marks: [string, string, string]
}
export const COMFORT_WORDS = { title: 'What the wall does for the building', rows: 'What the wall does', by: 'What does it', line: 'What you get', figure: 'Data sheet, 100 mm panel' }
export const COMFORT_STORIES: ComfortStory[] = [
  {
    id: 'thermal',
    name: 'Thermal comfort',
    full: 'Heat stops in the wall',
    by: 'An insulated core between two concrete skins.',
    line: 'Keeps heat out and cool in.',
    figure: { value: '0.44', unit: 'W/m²·K', name: 'U-value, whole assembly' },
    marks: ['Hot air outside', 'Insulated core', 'Cool inside'],
  },
  {
    id: 'sound',
    name: 'Sound comfort',
    full: 'Noise turned back',
    by: 'Two concrete skins with a core between them.',
    line: 'Acoustic protection, built into the wall.',
    figure: { value: '44', unit: 'dB', name: 'Sound transmission, STC / Rw' },
    marks: ['Noise outside', 'Skin, core, skin', 'Quiet inside'],
  },
  {
    id: 'fire',
    name: 'Fire safety',
    full: 'Fire held on one side',
    by: 'Concrete on both faces, reinforced with basalt.',
    line: 'Fire protection, built into the wall.',
    figure: { value: '60', unit: 'minutes', name: 'Fire rating, EN 13501' },
    marks: ['Fire side', 'Concrete skin', 'Room side'],
  },
  {
    id: 'load',
    name: 'Load on the wall',
    full: 'A concrete face, ready to mount on',
    by: 'Ferrules cast into the panel. No sub-frame.',
    line: 'Shelves, fixtures and services mount to the inner face.',
    figure: { value: '1.98', unit: 'kN', name: 'Anchor pull-out, safe working load' },
    marks: ['Straight onto the wall', 'Cast-in ferrule', 'Concrete inside'],
  },
]

/** The concrete muscle: the three impact tests, and what each proves */
export interface Test {
  id: 'bag' | 'ball' | 'weight'
  name: string
  proves: string
  /** what strikes the panel, small under the name; how the test is made; and what its scene points at */
  full: string
  how: string
  marks: [string, string]
  /** what the laboratory found: shown once there is a report to take it from (REVIEW.tests) */
  result?: string
}
export const MUSCLE = {
  title: 'The concrete muscle.',
  rows: 'The three impact tests',
  proves: 'What it proves',
  how: 'How it is made',
  line: 'Thin does not mean fragile. Every panel is built to take real-world abuse.',
  tests: [
    {
      id: 'bag',
      name: 'Soft-body bag impact',
      proves: 'Safe against the impact of a person or a heavy, soft object',
      full: 'A heavy, soft bag',
      how: 'Drawn back on its cable and let go, it swings into the middle of the panel.',
      marks: ['Soft bag on its cable', 'Insulated panel'],
    },
    {
      id: 'ball',
      name: 'Hard-body impact',
      proves: 'Resists thrown or dropped hard objects',
      full: 'A steel ball',
      how: 'Small and hard, it swings in and strikes at a single point.',
      marks: ['Steel ball', 'Point of impact'],
    },
    {
      id: 'weight',
      name: 'Drop weight test',
      proves: 'Absorbs high energy without breaking up',
      full: 'A guided weight',
      how: 'Released down its guide rails, it falls square onto the panel lying flat.',
      marks: ['Guided weight', 'Panel on two bearers'],
    },
  ] as Test[],
}

/** 3-in-1: the panel's three layers, outside in */
export const THREE_IN_ONE = {
  kicker: '3-in-1',
  text: 'One panel. Three layers. Zero compromise.',
}

/** Plain or decorative: the brochure's two finishes ("Wall panels" and "Calm in front, clever behind"), as its panels show them */
export const FINISHES = {
  title: 'Plain or decorative.',
  answer: 'One panel.',
  choose: 'Outer finish',
  parts: { mesh: 'RTARIUM mesh', core: 'Insulated core', inner: 'Concrete inside' },
  line: 'Slim insulated walls, made to custom sizes. Two concrete skins around an insulation core. Choose a plain or a decorative finish.',
  finishes: [
    { id: 'plain', short: 'Plain', name: 'Plain finish', line: 'Smooth concrete, as it leaves the mould.' },
    { id: 'decorative', short: 'Decorative', name: 'Decorative finish', line: 'Relief and grain cast into the concrete, not printed on top.' },
  ],
}

/** Slim insulated walls: the brochure's three thicknesses, and the panel's size beside a person ("Slim insulated walls. 50, 75 or 100 mm.") */
export const SIZES = {
  title: ['Slim insulated walls.', '50, 75 or 100 mm.'] as [string, string],
  line: 'The same two concrete skins each time; the insulation core between them is what changes.',
  thicks: PAIRED.thicks,
  size: { name: 'Length × width', line: `${PAIRED.length} m × ${PAIRED.width} m, next to a 1.8 m person.` },
}

/** Fixed from behind: the brochure's three steps ("Fixed from behind. Your finish stays clean.") */
export const FIXING = {
  title: ['Fixed from behind.', 'Your finish stays clean.'] as [string, string],
  steps: [
    { id: 'cast', name: 'Cast in', line: 'M6, M8 or M10 ferrules sit between the mesh layers before the panel is cast, so the reinforcement surrounds every fixing.' },
    { id: 'lift', name: 'Lift', line: 'The panel is lifted using its ferrule inserts and guided into place on the frame.' },
    { id: 'bolt', name: 'Bolt from behind', line: 'A bracket joins the ferrule to the frame. No welding, and no drilling through the face.' },
  ],
}

/**
 * Performance at a glance: the data sheet's figures for the insulated panel. (`review` ships with the page, so it only
 * says what to confirm. Why: U 0.44 for the whole assembly is an R of about 2.27, so R >= 2.43 can only be the core's
 * alone ("Total / Core Only"); the page said fire-rated for 4 hours, 74 kg/m² and 72 kg per point until 20 Dec 2026, and
 * two 15 mm leaves at 2,350 kg/m³ come to 70 kg/m² before the core; the copy says "110 mm standard", the data sheet and
 * the drawings 100. 21 Dec 2026, the owner: the brochure's figures throughout, so 50, 75 or 100 mm and 66–67 kg/m² (the
 * data sheet's 60); the thermal, sound, fire and anchor figures are the data sheet's, for the 100 mm panel.)
 */
export const PERFORMANCE: { name: string; values: [string, string, string?][]; review?: string }[] = [
  {
    name: 'Thermal performance',
    values: [
      ['0.44', 'W/m²·K', 'U-value'],
      ['≥ 2.43', 'm²·K/W', 'R-value'],
    ],
    review: 'Confirm the R-value: the whole assembly’s, or the core’s alone.',
  },
  { name: 'Sound transmission', values: [['44', 'dB', 'STC / Rw']], review: 'Confirm: STC or Rw.' },
  { name: 'Fire rating', values: [['60', 'minutes', 'EN 13501']], review: 'Confirm the class (EI, REI).' },
  {
    name: 'Anchor pull-out strength',
    values: [
      ['1.98', 'kN', 'safe working load'],
      ['6.28', 'kN', 'mean ultimate'],
    ],
    review: 'Confirm for this panel.',
  },
  { name: 'Panel thickness', values: [['50, 75 or 100', 'mm']], review: 'The figures above are for the 100 mm panel.' },
  { name: 'Weight', values: [['66–67', 'kg/m²', 'approximate, finished panel']] },
]

/** Factory precision */
export const PRECISION = {
  title: 'Factory precision.',
  line: 'Made to size, made to order, made under controlled conditions.',
  size: 'Up to 5.8 m long',
  sizeLine: 'and 1.2 m wide, in 50, 75 or 100 mm.',
  points: ['Consistent dimensions and finish, panel after panel', 'Fewer site trades: no masonry, plaster, separate insulation or sub-frame', 'Faster installation and a cleaner site'],
}

/** Solid wall panels, for internal partitions */
export const PARTITIONS = {
  title: 'Solid wall panels for interiors.',
  lines: ['The same RTARIUM strength in a slim, single-layer panel.', 'Ideal for internal partitions, service shafts and separating walls, where fire, sound and durability matter more than insulation.'],
  figures: [
    ['Thickness', '30', 'mm'],
    ['Max height', '5.8', 'm'],
  ] as [string, string, string][],
  uses: ['Plant rooms', 'Stair cores', 'Warehouses', 'Labour accommodation', 'Institutional buildings'],
}

/** the case studies: each one's building, drawn as the panels go onto it; its card shows a still of that build, finished (owner: our own renders, no stock photographs) */
export type StreamId = 'industrial' | 'frame'
export interface Stream {
  id: StreamId
  name: string
  /** its own page (a phone opens it from the carousel; Streams: SystemPage) */
  path: string
  /** the name as it is set, in two lines, so they start on one line */
  head: [string, string]
  line: string
  /** its page's meta description (≤ 160 characters; the same text is in scripts/seo-pages.mjs for the pre-rendered page) */
  description: string
  still: { src: string; alt: string }
}
export const STREAMS_TITLE = 'Built with insulated curtain walls.'
export const STREAMS: Stream[] = [
  {
    id: 'industrial',
    name: 'Industrial building',
    path: '/wall-panels/industrial-building',
    head: ['Industrial', 'building'],
    line: 'A logistics hub: insulated curtain walls in one piece to 5.8 m, three loading bays.',
    description: 'RTARIUM insulated curtain walls for industrial buildings: a logistics hub clad in 100 mm panels, in one piece to 5.8 m, fixed from behind, with three loading bays.',
    still: { src: '/img/walls/streams/hub.webp', alt: 'The logistics hub built in 3D: ribbed insulated curtain walls in one piece from the ground to the roof, three loading bays and an access door in its front, a shutter in its side' },
  },
  {
    id: 'frame',
    name: 'Frame structure',
    path: '/wall-panels/frame-structure',
    head: ['Frame', 'structure'],
    line: 'An RC frame infilled, or a steel portal clad.',
    description: 'RTARIUM insulated curtain walls for frame structures: infill an RC frame storey by storey, or clad a steel portal, in 100 mm insulated concrete panels.',
    still: { src: '/img/walls/streams/frame.webp', alt: 'A G+3 RC frame built in 3D, its bays infilled with RTARIUM panels, a window in each' },
  },
]

/**
 * open questions shown beside a figure when the page is opened with `?review`. (They ship with the page: what to confirm,
 * no more. The impact results are held, owner, 20 Dec 2026: the data sheet's tables are "Expected 16 mm Grade 18P
 * Result", cracks bridged by AR glass fibres, its dents "e.g."; with them went "and it is tested for it" and the closing
 * line, "Reinforced with RTARIUM, the panel stays intact and keeps its protective role after impact." They go in,
 * `Test.result`, once there is a laboratory report on the RTARIUM panel.)
 */
export const REVIEW = {
  core: 'The client\'s brief says "70mm XPS core"; the section sketch says "70mm THK EPS/SPS". Published as EPS/SPS (owner, 2 Nov 2026).',
  caseStudy: 'Illustrative case study, drafted from the brief\'s figures (owner, 2 Nov 2026); its quantities are computed from the 3D building and the panels\' own figures. No programme, cost or result is given by the client, so none is claimed. Review before publishing.',
  tests: 'Results to come, with the laboratory’s report.',
  partitions: 'Fire rating and sound transmission to come. Confirm the thickness and height.',
}

/**
 * The case studies, one for each build, as illustrative case studies (owner, 2 Nov 2026): the brief, the challenge,
 * the RTARIUM wall, the quantities (computed from the 3D building and the panels' own figures), how it goes up, a
 * drawing, a still of the build, what it needs, its advantages and its limits. No programme, cost or result is
 * claimed: none is given by the client; see REVIEW.caseStudy.
 */
export interface CaseStudy {
  title: string
  brief: string
  challenge: string
  wall: string[]
  sequence: string[]
  needs: string[]
  pros: string[]
  limits: string[]
}
export const CASES: Record<'hub' | 'rc' | 'peb', CaseStudy> = {
  hub: {
    title: 'A logistics hub',
    brief: 'A 34.8 × 24 m logistics hub on a steel frame: six 5.8 m bays, 5.8 m walls, three loading bays and an access door on its front, a shutter in its side.',
    challenge: 'A comfortable building behind a clean façade, its walls strong enough to mount on, put up fast without masonry, plaster or a sub-frame.',
    wall: [
      '100 mm insulated curtain walls, vertical, 1.2 m wide, each in one piece from the slab to 5.8 m, slid into a 100 mm U-track at the foot',
      'Fixed from behind to the frame’s own steel beams, at mid-height and at the eaves: nothing shows on the outer face',
      'Over the loading bays (2.4 m), the access door (2.1 m) and the shutter (3.1 m): a steel lintel and panels laid horizontal',
      'The roof inside the walls, on the steel frame',
    ],
    sequence: ['The steel frame: columns, beams, rafters, gable posts', 'One bay: the U-track, the panels, each fixed from behind', 'The loading face and the side wall: each opening under its lintel', 'The back and the other side; the doors, the shutter, the dock shelters'],
    needs: ['Columns or posts at up to 5.8 m centres, a beam at mid-height and at the eaves', 'A levelled base for the U-track', 'A crane or telehandler, lifting by the tie holes', 'M8 bolts and brackets, and a lintel for each opening'],
    pros: ['Outside finish, insulation and inside wall in one lift', 'Fixed from behind: a clean façade', 'A concrete inner face, ready to mount on', 'Weld-free, bolted assembly', 'Rust-proof, fire-rated, non-magnetic'],
    limits: ['Walls over 5.8 m need a second panel', 'The panels clad the frame; the frame carries the building', 'Openings are planned before casting', 'Joints are sealed on site'],
  },
  rc: {
    title: 'An RC frame, infilled',
    brief: 'A G+3 reinforced-concrete frame, four 5.8 m bays by two (23.2 × 11.6 m), 3.45 m storeys: its walls are RTARIUM insulated panels, set within the frame.',
    challenge: 'Infill walls that are thin, light and dry, set storey by storey once the frame is up, with a window in every bay.',
    wall: ['100 mm insulated panels, vertical, from the slab to the beam’s soffit in a U-track, column face to column face', 'Their outer face on the columns’ face; a window in every bay (1.8 × 1.5 m): a steel lintel over it carries the horizontal panel above, short vertical panels under it', 'Bolted to plates cast in the columns', 'A sealed movement joint under every beam'],
    sequence: ['The RC frame: columns, beams, slabs and the stair core', 'One infill: its U-track, the vertical panels slab to beam, the window’s steel lintel and the panel on it', 'The front, floor by floor from the ground', 'The other faces; then the windows set'],
    needs: ['Up to 5.8 m between column faces', 'Slab edges and beam soffits true to line', 'Plates cast in the columns for the bolts', 'Lifting by the panels’ tie holes'],
    pros: [`Thin, light infill: ${PAIRED.weightText} kg/m²`, 'More floor inside the same frame', 'Dry, bolted, made to the millimetre', 'Rust-proof, fire-rated, non-magnetic'],
    limits: ['Infill only: the frame carries the floors', 'Openings are planned before casting', 'Fire, thermal and acoustic ratings to be confirmed for each project', 'Joints are sealed on site'],
  },
  peb: {
    title: 'A steel portal, clad',
    brief: 'A pre-engineered steel portal on the same footprint as the RC frame: four 5.8 m bays by an 11.6 m span, 5.4 m to the eaves; tapered columns and rafters, purlins and bracing.',
    challenge: 'A steel building walled in insulated concrete outside its frame, without a weld on the steel.',
    wall: ['Insulated curtain walls outside the frame, vertical, each in one piece from the U-track to the eaves', 'Fixed from behind to the frame’s beams, at mid-height and at the eaves', 'A steel lintel and a horizontal panel over the shutter (3.1 m) and the access door (2.1 m)', 'The gables’ panels each cut to the roof’s pitch'],
    sequence: ['The steel portal: tapered columns and rafters, purlins, bracing', 'One bay of the side wall, outside the frame', 'The side wall, bay by bay: its shutter and access door', 'The back and the gables, cut to the pitch; the roof sheeted'],
    needs: ['Portals at up to 5.8 m centres, a beam at mid-height and at the eaves', 'A crane, lifting by the tie holes', 'M8 bolts, brackets and cleats'],
    pros: ['A concrete wall on a steel frame, bolted, no welding', 'Panels outside the frame: the steel stays inside, dry', 'Insulated from the ground to the eaves', 'Rust-proof, fire-rated, non-magnetic'],
    limits: [`The portal is designed for the panels’ weight (${PAIRED.weightText} kg/m²)`, 'Bays over 5.8 m need intermediate posts', 'Openings are planned before casting', 'Joints are sealed on site'],
  },
}
