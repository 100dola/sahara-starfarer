window.SF = window.SF || {};

SF.CONFIG = {
  WORLD_W: 2600,
  WORLD_H: 1700,
  VIEW_W: 1280,
  VIEW_H: 716,
  SHIP_COLORS: {
    hull: '#d9a45b',
    trim: '#2fd4c4',
    glass: '#bfefff'
  },
  PLANETS: [
    {
      id: 'merah',
      name: 'Merah Prime',
      sub: 'rust desert world',
      x: 430,
      y: 420,
      r: 92,
      kind: 'desert',
      sky: '#2a1408',
      ground: '#b45a28',
      groundDark: '#7e3c1a',
      glow: '#ff9a4d'
    },
    {
      id: 'zafir',
      name: 'Zafir',
      sub: 'teal ocean world',
      x: 1080,
      y: 290,
      r: 78,
      kind: 'ocean',
      sky: '#062a33',
      ground: '#12707e',
      groundDark: '#0a4a56',
      glow: '#3fe0d0'
    },
    {
      id: 'thalj',
      name: 'Thalj',
      sub: 'ice world',
      x: 2050,
      y: 520,
      r: 84,
      kind: 'ice',
      sky: '#0d1c33',
      ground: '#cfe6f5',
      groundDark: '#8fb4d6',
      glow: '#a8d8ff'
    },
    {
      id: 'amber',
      name: 'Amber Ring',
      sub: 'ringed giant — land on its moon',
      x: 700,
      y: 1250,
      r: 120,
      kind: 'giant',
      sky: '#241505',
      ground: '#c98f3d',
      groundDark: '#8a5c1e',
      glow: '#ffc44d'
    },
    {
      id: 'nur',
      name: 'Nur',
      sub: 'the crystal world',
      x: 2150,
      y: 1330,
      r: 88,
      kind: 'crystal',
      sky: '#1c0b2e',
      ground: '#5b2a86',
      groundDark: '#3a1a5c',
      glow: '#c07dff'
    },
    {
      id: 'caravan',
      name: 'The Caravan',
      sub: 'derelict refuel station',
      x: 1450,
      y: 950,
      r: 34,
      kind: 'station',
      sky: '#10131c',
      ground: '#3c4356',
      groundDark: '#262b38',
      glow: '#9fb6dd'
    }
  ],
  DISCOVERIES: {
    merah: [
      {name: 'Sun-Etched Obelisk', kind: 'artifact', credits: 60, ore: 0, fuel: 0, text: 'Glyphs of a caravan that crossed the stars on foot.'},
      {name: 'Singing Crystal', kind: 'crystal', credits: 0, ore: 3, fuel: 0, text: 'It hums in D whenever the wind crosses the dunes.'},
      {name: 'Fossil Dune Whale', kind: 'life', credits: 45, ore: 0, fuel: 0, text: 'A sky-whale, buried in sand for ten thousand years.'}
    ],
    zafir: [
      {name: 'Brinepearl Shell', kind: 'life', credits: 50, ore: 0, fuel: 0, text: 'Still warm. Something inside is dreaming of the tide.'},
      {name: 'Tide-Locked Coffer', kind: 'artifact', credits: 80, ore: 0, fuel: 0, text: 'It only opens at low tide. It was low tide.'},
      {name: 'Lumen Kelp Sample', kind: 'life', credits: 35, ore: 0, fuel: 0, text: 'Glowing kelp that photosynthesises starlight.'}
    ],
    thalj: [
      {name: 'Aurora Shard', kind: 'crystal', credits: 0, ore: 4, fuel: 0, text: 'Frozen lightning, still faintly crackling.'},
      {name: 'Star-Chart Fragment', kind: 'fragment', credits: 25, ore: 0, fuel: 0, text: 'Half a map. The other half is a place: Nur.'},
      {name: 'Icebound Beacon', kind: 'artifact', credits: 70, ore: 0, fuel: 0, text: 'It has been broadcasting one word for a century: "further".'}
    ],
    amber: [
      {name: 'Ringfall Opal', kind: 'crystal', credits: 0, ore: 5, fuel: 0, text: 'A ring fragment that fell to the moon, still shining.'},
      {name: 'Amber Fuel Cache', kind: 'cache', credits: 0, ore: 0, fuel: 35, text: 'Sealed drums of giant-skimmed fuel. Still good.'},
      {name: 'Voidwood Relic', kind: 'artifact', credits: 90, ore: 0, fuel: 0, text: 'Wood that grew in vacuum. It should not exist.'}
    ],
    nur: [
      {name: 'Heart of Nur', kind: 'crystal', credits: 150, ore: 8, fuel: 0, text: 'A crystal the size of a rover, beating like a drum.'},
      {name: 'Choir Stones', kind: 'artifact', credits: 110, ore: 0, fuel: 0, text: 'Stones that sing the map back to you, in harmony.'}
    ],
    caravan: []
  },
  KIND_COLORS: {
    artifact: '#e8c97a',
    crystal: '#2fd4c4',
    life: '#8fe388',
    cache: '#ffb04d',
    fragment: '#c07dff'
  },
  FUEL_PRICE: 2
};