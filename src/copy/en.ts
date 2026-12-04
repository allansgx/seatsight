/**
 * All interface copy, in English. Every language (see pt.ts) fills this same shape; components
 * read the current one with useCopy() from './index'.
 */
export const copy = {
  /** The page's <title> and description, set when the language changes. */
  meta: {
    title: 'Seatsight · Preview your cinema seat in 3D',
    description: 'Pick a cinema seat and preview the real view from it, in 3D.',
  },
  lang: {
    label: 'Language',
    names: { en: 'English', pt: 'Português' },
  },
  brand: 'Seatsight',
  tagline: 'Know your seat before the lights go down.',
  demoNotice: 'Demo · fictional session, room and occupancy data',
  sessionLabel: 'Now showing · Room 4 · 21:30',
  /** On the cinema screen, after the countdown: follows the seat you pick. */
  screenTitle: (id: string) => `Seat ${id}, enjoy the show`,

  ticket: {
    admit: 'Admit one',
    session: 'Room 4 · 21:30',
    meta: (row: string, n: number, aisle: boolean) => `Row ${row} · Seat ${n}${aisle ? ' · Aisle' : ''}`,
    score: 'View',
    outOf: '/100',
    label: (id: string, score: number, verdict: string) =>
      `Your ticket: seat ${id}, view score ${score} out of 100, ${verdict.toLowerCase()}`,
    share: 'Share',
    shareLabel: (id: string) => `Share a link to seat ${id}`,
    copied: 'Copied',
    copyFailed: 'Copy failed',
    /** Sent along with the link by the phone's share sheet. */
    shareText: (id: string, score: number) => `Seat ${id} scores ${score}/100 for the view. See it in 3D:`,
  },

  panel: {
    label: 'Seat details',
    tabsLabel: 'Seat details sections',
    tabs: { pick: 'Pick', view: 'View', exit: 'Exit', sound: 'Sound' },
    open: 'Show seat details',
    close: 'Hide seat details',
  },

  help: { open: 'Tips', close: 'Close tips', title: 'Tips' },

  modes: {
    seat: 'From seat',
    me: 'See me',
    room: 'Whole room',
  },
  modeGroupLabel: 'Camera view',

  motion: {
    button: 'Motion',
    label: 'Motion: look around by moving your phone',
    hint: 'Move your phone to look around',
    denied: 'Motion access was refused. Drag to look around instead.',
    unavailable: 'No motion sensor found. Drag to look around instead.',
  },

  fullscreen: {
    enter: 'Full screen',
    /** Tooltip on a desktop, where F11 does the same. */
    enterKey: 'Full screen (F11)',
    exit: 'Exit full screen (Esc)',
    rotate: 'Turn your phone sideways for a wider view.',
    hideBars: 'Safari bars in the way? Tap ≡ next to the address, then Hide Toolbar.',
    install: 'Or tap Share, then Add to Home Screen, for an app with no bars.',
  },

  overlay: {
    seat: (id: string) => `You're in seat ${id}`,
    seatHint: 'Drag to look around · scroll to zoom',
    seatHintTouch: 'Drag to look around · pinch to zoom',
    me: (id: string) => `That's you in ${id}`,
    meHint: 'Drag to orbit · scroll to zoom',
    room: 'Whole room',
    roomHint: 'Drag to rotate · click a free seat',
    noSeat: 'Pick a seat',
  },

  map: {
    screen: 'Screen',
    tooClose: 'above: very close to the screen',
    freeCount: (free: number, total: number) => `${free} seats free of ${total}`,
    legendFree: 'Free',
    legendTaken: 'Taken',
    legendPwd: 'Accessible',
    legendYou: 'Your seat',
    seatLabel: (id: string, state: string, details: string) => `Seat ${id}, ${state}${details ? `, ${details}` : ''}`,
    stateFree: 'free',
    stateTaken: 'taken',
    statePwd: 'free, wheelchair accessible',
    stateSelected: 'your seat',
    viewDetail: (score: number, label: string) => `view score ${score}, ${label.toLowerCase()}`,
    aisle: 'aisle seat',
    rowHeader: (row: string) => `Row ${row}`,
    gridLabel: 'Seat map',
    help: 'Arrow keys move between seats. Home and End jump to the ends of a row, Page Up and Page Down to the front and back rows. Enter or Space picks the seat.',
    keys: 'Arrows move · Enter picks · Home / End: row ends',
  },

  group: {
    title: 'How many of you?',
    sizeLabel: 'Party size',
    size: (n: number) => (n === 1 ? 'Just me' : String(n)),
    sizeName: (n: number) => (n === 1 ? 'Just me' : `${n} people`),
    bestFor: (n: number) => `Best seats together for ${n}`,
    range: (from: string, to: string) => `${from}–${to}`,
    view: (score: number) => `View ${Math.round(score)}`,
    worst: (score: number) => `worst seat ${Math.round(score)}`,
    standUp: (n: number) => (n === 0 ? 'nobody stands up' : `${n} ${n === 1 ? 'person stands' : 'people stand'} up`),
    subtitles: (share: number) =>
      share < 0.02 ? 'subtitles clear' : `${Math.round(share * 100)}% of subtitles at risk`,
    yours: 'Your group',
    planLabel: (rank: number, seats: string, details: string, yours: boolean) =>
      `Suggestion ${rank}: ${seats}, ${details}${yours ? ', your group' : ''}`,
    none: (n: number) => `There are no ${n} free seats together right now. Try fewer people or an emptier session.`,
    miss: (seat: string, n: number) => `Not enough free seats next to ${seat} for ${n} of you.`,
    you: 'You’re in',
    youHint: 'Pick a seat of your group to see the view from there.',
    hint: 'Or click any free seat: the group sits down around it.',
    stateGroup: 'your group',
    legend: 'Your group',
  },

  heat: {
    groupLabel: 'Colour seats by',
    layers: { status: 'Status', view: 'View', tall: 'Tall person', sound: 'Sound' },
    explain: {
      view: 'The view score of every seat, from your eye height.',
      tall: (cm: number) => `How much of the subtitles someone ${cm} cm tall in front would hide.`,
      sound: 'How evenly the speakers reach each seat, and whether the surround sound wraps around you.',
    },
    worse: 'Worse',
    better: 'Better',
    ends: {
      view: ['40', '100'],
      tall: ['25%+', '0%'],
      sound: ['uneven', 'even'],
    },
    taken: 'Taken',
    /** Appended to each seat's label and tooltip while a layer is on. */
    detail: {
      view: (v: number) => `view score ${Math.round(v)}`,
      tall: (v: number) => `${Math.round(v * 100)}% of the subtitles hidden by a tall person`,
      sound: (v: number) => `sound score ${Math.round(v * 100)}`,
    },
  },

  info: {
    row: 'Row',
    seat: 'Seat',
    distance: 'Distance to screen',
    fov: 'Screen in your field of view',
    meters: (m: number) => `${m.toFixed(1)} m`,
    degrees: (d: number) => `${Math.round(d)}°`,
    clearance: 'Clearance over the row ahead',
    /** What the clearance means, by verdict (see clearanceVerdict). */
    clearanceHelp: {
      front: 'Nobody sits in front of you.',
      clear: 'Heads in front stay below the picture, subtitles included.',
      touching: 'The head in front can touch the bottom of the picture, where subtitles sit.',
      covering: 'The head in front covers part of the subtitles.',
    },
    clearanceFront: 'Front row',
    cm: (m: number) => `${Math.round(m * 100)} cm`,
  },

  quality: {
    title: 'View score',
    outOf: '/100',
    labels: { great: 'The sweet spot', good: 'Solid pick', offCenter: 'Side angle', tooClose: 'Neck workout' },
    parts: { size: 'Screen size', centring: 'Centring', neck: 'Neck comfort' },
    partsHelp: {
      size: (fov: number) => `${Math.round(fov)}° wide · ideal 45–60°`,
      centring: (off: number) => `${Math.round(Math.abs(off))}° off the centre line`,
      neck: (pitch: number) => (pitch >= 0 ? `Looking up ${Math.round(pitch)}°` : `Looking down ${Math.round(-pitch)}°`),
    },
    why: {
      tooClose: (fov: number, pitch: number) =>
        `The screen spans ${Math.round(fov)}° and you look up ${Math.round(pitch)}° to its centre: immersive, but tiring over a whole film.`,
      alsoSide: (off: number) => ` Being ${Math.round(Math.abs(off))}° to the side doesn't help either.`,
      offCenter: (off: number) =>
        `You watch from ${Math.round(Math.abs(off))}° to the side, so the picture looks slightly skewed and you sit turned towards it.`,
      great: (fov: number) =>
        `Centred and easy on the neck, with the screen filling ${Math.round(fov)}° of your view. One of the best seats in the room.`,
      good: {
        size: (fov: number) =>
          fov < 44
            ? `Comfortable, but the screen feels smaller from here (${Math.round(fov)}° wide).`
            : `Comfortable, though the screen is big from here (${Math.round(fov)}° wide).`,
        centring: (off: number) => `A good seat, just ${Math.round(Math.abs(off))}° off the centre line.`,
        neck: (pitch: number) => `A good seat; you'll look up a little (${Math.round(pitch)}°).`,
      },
    },
  },

  tall: {
    cardTitle: 'Height check',
    you: 'Your height',
    eyes: (m: number) => `Sitting down, your eyes are ${m.toFixed(2)} m above the floor.`,
    nowFront: (cm: number, pct: string) =>
      pct === '0%'
        ? `The person in front of you now (about ${cm} cm) doesn't hide anything.`
        : `The person in front of you now (about ${cm} cm) hides ${pct} of the screen.`,
    frontEmpty: 'The seat in front of you is empty right now.',
    title: 'Tall person in front?',
    toggle: 'Seat someone tall in front of me',
    height: 'Their height',
    cm: (v: number) => `${v} cm`,
    blocks: 'of the screen hidden',
    subtitles: (pct: number) => `${pct}% of the subtitle area (bottom of the screen)`,
    average: (pct: number) => `An average 175 cm adult in that seat: ${pct}%`,
    flat: (pct: number) => `Same person in a room without stadium rake: ${pct}%`,
    nothing: 'Their head stays below your line of sight. The stadium rake does its job.',
    noFront: 'Nobody can sit in front of you here: first row or behind an aisle.',
    pct: (v: number) => `${v < 1 && v > 0 ? '<1' : Math.round(v)}%`,
  },

  logistics: {
    title: 'Getting in and out',
    aisleSeat: 'Aisle seat',
    midRow: 'Mid-row',
    standUp: 'stand up for you',
    standUpNone: 'nobody stands up',
    toExit: 'to the exit',
    walk: (s: number, steps: number) =>
      `~${s} s walk · ${steps === 0 ? 'no steps' : steps === 1 ? '1 step' : `${steps} steps`}`,
    toRestroom: 'to the restrooms',
    metres: (m: number) => `${Math.round(m)} m`,
    aisleNames: { left: 'left side aisle', centre: 'centre aisle', right: 'right side aisle' },
    exitName: (front: boolean, left: boolean) => `${front ? 'front' : 'back'}-${left ? 'left' : 'right'}`,
    route: (aisle: string, exit: string, standUp: number, empty: number) => {
      const lead =
        standUp === 0
          ? empty === 0
            ? `Step straight into the ${aisle}`
            : `Slip past ${empty} empty seat${empty === 1 ? '' : 's'} to the ${aisle}`
          : `Squeeze past ${standUp} ${standUp === 1 ? 'person' : 'people'} to the ${aisle}`;
      return `${lead}, then out through the ${exit} door.`;
    },
    showPath: 'Light my way out',
    showPathHint: 'Floor lights from your seat to the door',
  },

  crowd: {
    title: 'How full is the session?',
    label: 'Room occupancy',
    taken: (n: number, total: number) => `${n} of ${total} seats taken`,
    ticks: ['Empty', 'Half full', 'Sold out'],
    hint: 'Drag to watch people arrive. Your seat stays yours.',
  },

  signs: { exit: 'EXIT', exitWc: 'EXIT · WC', wc: 'WC' },

  sound: {
    title: 'Sound from this seat',
    headphones: 'Best with headphones',
    listen: 'Listen from here',
    stop: 'Stop sound',
    check: 'Speaker check',
    checkStop: 'Stop check',
    speakerNames: { L: 'Left', C: 'Centre', R: 'Right', SL: 'Left surround', SR: 'Right surround' } as Record<string, string>,
    nowPlaying: (name: string) => `Now playing from the ${name.toLowerCase()} speaker`,
    balanceLabel: 'Left–right balance',
    balanceL: 'L',
    balanceR: 'R',
    balance: {
      balanced: 'Left and right speakers reach you evenly.',
      left: 'The left speakers are closer, so the mix leans left.',
      right: 'The right speakers are closer, so the mix leans right.',
    },
    envelopment: {
      front: 'Most of the sound comes from the screen; the surrounds are far behind you.',
      immersive: 'You sit inside the surround field, so the sound wraps around you.',
      back: 'The surround speakers are close, so effects behind you will stand out.',
    },
    headTracking: 'In "From seat" view the sound turns with your head as you look around.',
    planLabel: (id: string) => `Room plan: the five speakers around seat ${id}`,
    unsupported: 'Your browser does not support Web Audio, so sound is unavailable.',
  },

  skipToMap: 'Skip to the seat map',

  tips: [
    'Drag to look around (or use the arrow keys).',
    'Mouse wheel: zoom into the screen while seated.',
    'F11: the cinema in full screen (Esc to leave).',
    'Pick a seat on the map or click one in the room.',
    'Keyboard: Tab into the seat map, then arrows and Enter.',
    'On a phone, tap Motion in "From seat" and move it to look around.',
  ],

  loading: 'Setting up the room…',
  webglError: 'Your browser could not start 3D graphics. The seat map still works.',
} as const;
