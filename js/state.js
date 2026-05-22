import { TileMapEngine } from './map.js';

export const GameState = {
  playerId: null,
  socketId: null,
  otherPlayers: {},  // { [playerId]: { id, name, class, level, x, y, direction, chatBubble, moralColor } }
  myChatBubble: null,  // { text, expireAt }
  playerName: '',
  heroName: '',
  heroClass: 'Guerrero',
  level: 1,
  hp: 120,
  maxHp: 120,
  mp: 20,
  maxMp: 20,
  xp: 0,
  maxXp: 100,
  gold: 150,
  stats: { ATK: 15, DEF: 12, MAG: 5, SPD: 8, LCK: 6 },
  gear: { weapon: 'Espada de Hielo', armor: 'Pechera de Malla', accessory: 'Anillo de Viento' },
  inventory: [
    { name: 'Poción de HP', count: 3, effect: 'HealHP', value: 50, desc: 'Restaura 50 HP.' },
    { name: 'Éter de MP', count: 2, effect: 'HealMP', value: 20, desc: 'Restaura 20 MP.' },
    { name: 'Pluma de Fénix', count: 1, effect: 'Revive', value: 1, desc: 'Revive con 25% HP.' }
  ],
  moral: { light: 0, balance: 0, shadow: 0 },
  activeRegionIndex: 0,
  completedRegions: [],
  activeQuest: 'Habla con el anciano de los Picos de Kaldrim.',
  subclassSelected: '',
  skillsUnlocked: [],
  mastery: {},
  activeCombatId: null,
  combatTurnOwner: null,

  // Guardado Automático en LocalStorage
  saveGame() {
    // No-op en MMORPG
  },

  loadGame() {
    return false; // Desactivar carga local
  },

  reset() {
    this.level = 1;
    this.xp = 0;
    this.maxXp = 100;
    this.gold = 150;
    this.completedRegions = [];
    this.activeRegionIndex = 0;
    this.subclassSelected = '';
    this.moral = { light: 0, balance: 0, shadow: 0 };
    this.inventory = [
      { name: 'Poción de HP', count: 3, effect: 'HealHP', value: 50, desc: 'Restaura 50 HP.' },
      { name: 'Éter de MP', count: 2, effect: 'HealMP', value: 20, desc: 'Restaura 20 MP.' },
      { name: 'Pluma de Fénix', count: 1, effect: 'Revive', value: 1, desc: 'Revive con 25% HP.' }
    ];
    this.mastery = {};
    this.activeCombatId = null;
    this.combatTurnOwner = null;
    
    // Reset mapa
    TileMapEngine.playerX = 2;
    TileMapEngine.playerY = 2;
    TileMapEngine.playerDir = 'down';
    TileMapEngine.chestsOpened = {};
    TileMapEngine.bossDefeated = {};
    TileMapEngine.npcsSpoken = {};
    this.otherPlayers = {};
    this.myChatBubble = null;
  },

  // Sync from server player object
  syncFromServer(p) {
    this.heroName = p.name;
    this.heroClass = p.class;
    this.level = p.level;
    this.hp = p.hp;
    this.maxHp = p.max_hp;
    this.mp = p.mp;
    this.maxMp = p.max_mp;
    this.xp = p.exp || 0;
    this.maxXp = Math.round(100 * Math.pow(1.5, p.level - 1));
    this.gold = p.gold || 0;
    this.activeRegionIndex = p.region_index || 0;
    this.stats = { ATK: p.atk, DEF: p.def, MAG: p.mag, SPD: p.spd, LCK: p.lck };
    this.subclassSelected = p.subclass_selected || '';
    this.skillsUnlocked = p.skills_unlocked || [];
    this.completedRegions = p.completed_regions || [];
    this.moral = {
      light: p.alignment_light || 0,
      balance: p.alignment_balance || 0,
      shadow: p.alignment_shadow || 0
    };
    if (p.gear) this.gear = { ...p.gear };
    if (p.inventory) this.inventory = [...p.inventory];
    // Map positions
    TileMapEngine.playerX = p.x || 2;
    TileMapEngine.playerY = p.y || 2;
    TileMapEngine.playerDir = p.direction || 'down';
    if (p.chestsOpened) TileMapEngine.chestsOpened = { ...p.chestsOpened };
    if (p.bossDefeated) TileMapEngine.bossDefeated = { ...p.bossDefeated };
    if (p.npcsSpoken) TileMapEngine.npcsSpoken = { ...p.npcsSpoken };
  }
};
