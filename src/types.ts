import * as THREE from 'three';

export type ArenaType = 'caatinga' | 'mossoro';
export type TimeOfDay = 'manha' | 'meiodia' | 'entardecer' | 'noite' | 'tempestade';
export type SquadOrder = 'SEGUIR' | 'SEGURAR' | 'AVANCAR' | 'CESSAR_FOGO';

export interface WeaponDef {
  id: string;
  slot: number;
  name: string;
  shortName: string;
  type: 'rifle_lever' | 'rifle_bolt' | 'revolver' | 'melee';
  caliber: string;
  damage: number;
  headshotMultiplier: number;
  magSize: number;
  fireRateMs: number;
  reloadTimeMs: number;
  reloadPerShell: boolean;
  spreadHip: number;
  spreadAds: number;
  recoilPitch: number;
  recoilYaw: number;
  range: number;
  adsFov: number;
  description: string;
}

export interface CharacterAppearance {
  hatColor: string;
  hatTrim: string;
  coatColor: string;
  scarfColor: string;
  pantsColor: string;
  skinColor: string;
  hasGlasses?: boolean;
  hatStars?: boolean;
  style?: 'cangaceiro' | 'militia' | 'volante' | 'officer';
}

export interface BandMemberDef {
  id: string;
  name: string;
  role: string;
  weaponId: string;
  maxHp: number;
  accuracy: number;
  isPlayer: boolean;
  portrait: string;
  appearance: CharacterAppearance;
  bio: string;
}

export interface BandMemberState extends BandMemberDef {
  hp: number;
  alive: boolean;
}

export interface EnemyArchetypeDef {
  id: string;
  name: string;
  faction: 'resistencia' | 'volante';
  weaponId: string;
  maxHp: number;
  accuracy: number;
  speed: number;
  aggression: number;
  appearance: CharacterAppearance;
}

export interface MapNodeDef {
  id: string;
  name: string;
  x: number;
  y: number;
  arena: ArenaType;
  type: 'coito' | 'suprimento' | 'estrada' | 'marco_historico' | 'patrulha' | 'climax' | 'retirada';
  waterAvailable: boolean;
  coiteiro: boolean;
  danger: number;
  neighbors: string[];
  description: string;
}

export interface EventChoiceDef {
  label: string;
  effects: {
    water?: number;
    ammo?: number;
    morale?: number;
    alert?: number;
    flag?: string;
    flag2?: string;
    startBattle?: ArenaType;
  };
  log: string;
}

export interface StoryEventDef {
  id: string;
  date: string;
  title: string;
  speaker: string;
  portrait: string;
  body: string;
  quote?: string;
  choices: EventChoiceDef[];
}

export interface ColliderBox {
  min: THREE.Vector3;
  max: THREE.Vector3;
  blocksBullets: boolean;
  label?: string;
}

export interface CoverPoint {
  position: THREE.Vector3;
  coverNormal: THREE.Vector3;
  factionHint: 'any' | 'ally' | 'enemy';
  elevated?: boolean;
  occupiedBy?: string | null;
}

export interface InteractiveProp {
  id: string;
  kind: 'ammo' | 'medkit' | 'objective';
  label: string;
  position: THREE.Vector3;
  radius: number;
  mesh: THREE.Object3D;
  used: boolean;
  objectiveId?: string;
}

export interface FpsObjectiveDef {
  id: string;
  title: string;
  description: string;
  type: 'eliminate_tag' | 'interact' | 'reach_zone';
  markerPos: THREE.Vector3;
  targetTag?: string;
  interactPropId?: string;
  zoneRadius?: number;
  completed?: boolean;
}

export interface ArenaEnemySpawn {
  pos: THREE.Vector3;
  archetype: string;
  elevated?: boolean;
  sectorTag?: string;
}

export interface ArenaBuildResult {
  group: THREE.Group;
  colliders: ColliderBox[];
  coverPoints: CoverPoint[];
  playerSpawn: THREE.Vector3;
  playerLookAt: THREE.Vector3;
  allySpawns: THREE.Vector3[];
  enemySpawns: ArenaEnemySpawn[];
  interactives?: InteractiveProp[];
  objectives?: FpsObjectiveDef[];
  getTerrainHeight: (x: number, z: number) => number;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  arenaName: string;
}

export interface BattleConfig {
  arena: ArenaType;
  timeOfDay: TimeOfDay;
  inspectOnly?: boolean;
  title: string;
  objective: string;
  waterLevel: number;
  ammoPool: number;
  ambushAdvantage: boolean;
  enemyCount: number;
  isMossoroClimax?: boolean;
  allies: BandMemberState[];
}

export interface BattleResult {
  outcome: 'victory' | 'retreat' | 'defeat' | 'inspect_exit';
  enemiesDefeated: number;
  totalEnemies: number;
  ammoUsed: number;
  ammoLooted: number;
  playerHpRemaining: number;
  allyHpMap: Record<string, { hp: number; alive: boolean }>;
  isMossoroClimax?: boolean;
}

export interface CampaignState {
  turn: number;
  dayNumber: number;
  timeIndex: number; // 0: Manhã, 1: Tarde, 2: Noite
  currentNodeId: string;
  selectedNodeId: string;
  visitedNodes: string[];
  volanteNodeIds: string[];
  water: number; // 0-100
  ammo: number;
  morale: number; // 0-100
  alert: number; // 0-100
  flags: Record<string, boolean>;
  ambushPrepared: boolean;
  band: BandMemberState[];
  logs: string[];
}
