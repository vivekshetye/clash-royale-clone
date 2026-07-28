/**
 * Canvas-side palette. Kept separate from the CSS tokens because the canvas
 * cannot read CSS custom properties cheaply inside the draw loop.
 */
export const THEME = {
  grassLight: '#4b9b4a',
  grassDark: '#3d8540',
  grassStripe: 'rgba(255,255,255,0.035)',
  arenaEdge: '#2a5c34',

  water: '#2f7fbf',
  waterDeep: '#215f92',
  waterFoam: 'rgba(255,255,255,0.5)',

  bridgePlank: '#a5763f',
  bridgePlankDark: '#825b2e',
  bridgeRail: '#6d4a24',

  playerPrimary: '#3b82f6',
  playerLight: '#7dabff',
  playerDark: '#1e4fa8',

  enemyPrimary: '#ef4444',
  enemyLight: '#ff8a8a',
  enemyDark: '#a51f1f',

  towerStone: '#d9d3c4',
  towerStoneDark: '#a8a091',
  towerRoofPlayer: '#2f6fdc',
  towerRoofEnemy: '#d63b3b',

  shadow: 'rgba(0,0,0,0.22)',
  hpBack: 'rgba(0,0,0,0.55)',
  hpGood: '#4ade80',
  hpMid: '#facc15',
  hpLow: '#f87171',

  deployOk: 'rgba(80, 220, 120, 0.16)',
  deployOkLine: 'rgba(120, 255, 160, 0.55)',
  deployBad: 'rgba(240, 70, 70, 0.18)',
  deployBadLine: 'rgba(255, 120, 120, 0.6)',
} as const;

export const teamColors = (team: 'player' | 'enemy') =>
  team === 'player'
    ? { primary: THEME.playerPrimary, light: THEME.playerLight, dark: THEME.playerDark }
    : { primary: THEME.enemyPrimary, light: THEME.enemyLight, dark: THEME.enemyDark };
