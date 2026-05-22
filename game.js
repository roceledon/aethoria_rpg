/* ==========================================================================
   CRÓNICAS DE AETHORIA - MOTOR DE JUEGO (JAVASCRIPT)
   ========================================================================== */

const socket = io();

// MÓDULO SINTETIZADOR DE AUDIO RETRO CHIPTUNE (Web Audio API)
const AudioSynth = {
  ctx: null,
  bgmNode: null,
  bgmInterval: null,
  currentBgmType: '',

  init() {
    // Inicializar el contexto de audio en la primera interacción del usuario
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
  },

  playTone(freq, type, duration, volume = 0.1, delay = 0) {
    this.init();
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime + delay);

    gainNode.gain.setValueAtTime(volume, this.ctx.currentTime + delay);
    gainNode.gain.exponentialRampToValueAtTime(0.00001, this.ctx.currentTime + delay + duration);

    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    osc.start(this.ctx.currentTime + delay);
    osc.stop(this.ctx.currentTime + delay + duration);
  },

  playSFX(name) {
    try {
      this.init();
      switch (name) {
        case 'menu_select':
          this.playTone(880, 'sine', 0.1, 0.08);
          this.playTone(1760, 'sine', 0.15, 0.05, 0.05);
          break;
        case 'menu_click':
          this.playTone(440, 'triangle', 0.08, 0.1);
          break;
        case 'attack_hit':
          this.playTone(150, 'sawtooth', 0.15, 0.15);
          this.playTone(80, 'triangle', 0.2, 0.2);
          break;
        case 'magic_cast':
          for (let i = 0; i < 5; i++) {
            this.playTone(600 + i * 200, 'sine', 0.2, 0.03, i * 0.04);
          }
          break;
        case 'heal':
          for (let i = 0; i < 6; i++) {
            this.playTone(400 + i * 150, 'sine', 0.3, 0.04, i * 0.05);
            this.playTone(800 + i * 150, 'triangle', 0.3, 0.02, i * 0.05);
          }
          break;
        case 'defend':
          this.playTone(120, 'square', 0.25, 0.1);
          break;
        case 'run':
          this.playTone(300, 'sine', 0.1, 0.1);
          this.playTone(200, 'sine', 0.1, 0.1, 0.05);
          this.playTone(100, 'sine', 0.1, 0.1, 0.1);
          break;
        case 'level_up':
          const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50];
          notes.forEach((note, i) => {
            this.playTone(note, 'square', 0.25, 0.08, i * 0.1);
          });
          break;
        case 'victory':
          const victoryNotes = [523.25, 523.25, 523.25, 523.25, 698.46, 587.33, 698.46, 783.99];
          const victoryDurations = [0.15, 0.15, 0.15, 0.3, 0.3, 0.15, 0.15, 0.6];
          let currentDelay = 0;
          victoryNotes.forEach((note, i) => {
            this.playTone(note, 'square', victoryDurations[i], 0.08, currentDelay);
            currentDelay += victoryDurations[i];
          });
          break;
        case 'game_over':
          const goNotes = [392.00, 349.23, 311.13, 293.66, 261.63, 246.94, 220.00, 196.00];
          goNotes.forEach((note, i) => {
            this.playTone(note, 'sawtooth', 0.4, 0.08, i * 0.25);
          });
          break;
      }
    } catch (e) {
      console.warn("Audio Context not allowed yet", e);
    }
  },

  playBGM(type) {
    if (this.currentBgmType === type) return;
    this.stopBGM();
    this.currentBgmType = type;
    this.init();

    let step = 0;
    let tempo = 130; // BPM
    let notes = [];

    if (type === 'exploration') {
      tempo = 100;
      // Arpegio pacífico
      notes = [
        329.63, 392.00, 523.25, 587.33, 523.25, 392.00,
        349.23, 440.00, 523.25, 587.33, 523.25, 440.00,
        293.66, 392.00, 493.88, 587.33, 493.88, 392.00,
        329.63, 392.00, 523.25, 587.33, 523.25, 392.00
      ];
    } else if (type === 'battle') {
      tempo = 140;
      // Ritmo rápido y tenso
      notes = [
        110.00, 220.00, 110.00, 220.00, 123.47, 246.94, 123.47, 246.94,
        130.81, 261.63, 130.81, 261.63, 146.83, 293.66, 130.81, 261.63
      ];
    } else if (type === 'boss') {
      tempo = 150;
      // Ritmo de urgencia y poder
      notes = [
        146.83, 174.61, 220.00, 174.61, 146.83, 174.61, 220.00, 174.61,
        130.81, 164.81, 196.00, 164.81, 130.81, 164.81, 196.00, 164.81
      ];
    }

    const noteLength = 60 / tempo;

    this.bgmInterval = setInterval(() => {
      try {
        const note = notes[step % notes.length];
        const synthType = type === 'exploration' ? 'sine' : (type === 'battle' ? 'triangle' : 'square');
        const vol = type === 'exploration' ? 0.03 : 0.04;
        this.playTone(note, synthType, noteLength * 0.8, vol);
        step++;
      } catch (e) {
        clearInterval(this.bgmInterval);
      }
    }, noteLength * 1000);
  },

  stopBGM() {
    if (this.bgmInterval) {
      clearInterval(this.bgmInterval);
      this.bgmInterval = null;
    }
    this.currentBgmType = '';
  }
};

// Variable global para guardar la referencia del temporizador del alert JRPG
let jrpgAlertTimer = null;

// Función global para mostrar alertas con estética JRPG y temporizador de cierre
function showJRPGAlert(message, title = 'AVISO', callback = null) {
  const modal = document.getElementById('jrpg-alert-modal');
  const titleEl = document.getElementById('jrpg-alert-title');
  const messageEl = document.getElementById('jrpg-alert-message');
  const btnOk = document.getElementById('btn-jrpg-alert-ok');

  if (!modal || !titleEl || !messageEl || !btnOk) {
    // Fallback al alert del navegador en caso de que falte el DOM
    alert(message);
    if (callback) callback();
    return;
  }

  // Limpiar cualquier temporizador previo
  if (jrpgAlertTimer) {
    clearInterval(jrpgAlertTimer);
    jrpgAlertTimer = null;
  }

  titleEl.innerText = title;
  messageEl.innerText = message;
  
  let countdown = 5;
  const updateButtonText = () => {
    btnOk.innerHTML = `<span>ACEPTAR (${countdown})</span>`;
  };
  
  updateButtonText();
  modal.style.display = 'flex';
  AudioSynth.playSFX('menu_click');

  const prevFocus = document.activeElement;
  btnOk.focus();

  // Función de cierre único
  let isClosed = false;
  const closeModal = () => {
    if (isClosed) return;
    isClosed = true;
    
    if (jrpgAlertTimer) {
      clearInterval(jrpgAlertTimer);
      jrpgAlertTimer = null;
    }

    AudioSynth.playSFX('menu_select');
    modal.style.display = 'none';
    window.removeEventListener('keydown', handleKeydown, { capture: true });
    
    if (prevFocus && typeof prevFocus.focus === 'function') {
      prevFocus.focus();
    }
    
    if (callback) {
      callback();
    }
  };

  // Temporizador de 5 segundos
  jrpgAlertTimer = setInterval(() => {
    countdown--;
    if (countdown <= 0) {
      closeModal();
    } else {
      updateButtonText();
    }
  }, 1000);

  // Manejar teclado (Enter, Escape, Espacio)
  const handleKeydown = (e) => {
    if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      closeModal();
    }
  };

  window.addEventListener('keydown', handleKeydown, { capture: true });
  
  btnOk.onclick = (e) => {
    e.stopPropagation();
    closeModal();
  };
}

// BASE DE DATOS DE CLASES, HABILIDADES Y EQUIPO
const ClassesData = {
  Guerrero: {
    icon: '⚔️',
    role: 'Tanque Ofensivo',
    stats: { ATK: 15, DEF: 12, MAG: 5, SPD: 8, LCK: 6 },
    hp: 120,
    mp: 20,
    activeSkills: [
      { name: 'Golpe Brutal', cost: 5, mult: 1.5, desc: 'Golpe pesado con la espada. Daño físico aumentado.' },
      { name: 'Escudo de Hierro', cost: 8, type: 'buff', duration: 3, value: 10, desc: 'Aumenta la defensa por 3 turnos.' },
      { name: 'Furia Berserker', cost: 12, type: 'buff', duration: 2, value: 15, desc: 'Aumenta ataque, pero reduce defensa.' }
    ],
    passiveSkills: [
      { name: 'Piel de Acero', desc: 'Recibe un 10% menos de daño físico.' },
      { name: 'Coraje Combativo', desc: 'Aumenta el ATK en un 5% cada vez que su HP baja del 30%.' }
    ],
    gear: { weapon: 'Espada de Hierro', armor: 'Armadura de Placas', accessory: 'Anillo de Fuerza' },
    subclasses: {
      Paladín: {
        skills: [{ name: 'Luz Sagrada', cost: 15, mult: 1.8, heal: true, desc: 'Daño sagrado al enemigo y cura al héroe.' }],
        passive: 'Guardia Divina: 20% probabilidad de anular daño.'
      },
      Bárbaro: {
        skills: [{ name: 'Golpe Terremoto', cost: 18, mult: 2.2, desc: 'Ataque salvaje que sacude la tierra.' }],
        passive: 'Frenesí Brutal: +25% daño cuando el HP está bajo.'
      }
    }
  },
  Mago: {
    icon: '🔮',
    role: 'Control Mágico',
    stats: { ATK: 5, DEF: 6, MAG: 16, SPD: 10, LCK: 8 },
    hp: 80,
    mp: 50,
    activeSkills: [
      { name: 'Bola de Fuego', cost: 8, mult: 1.6, magical: true, desc: 'Dispara una bola de fuego abrasador.' },
      { name: 'Tormenta Arcana', cost: 15, mult: 2.2, magical: true, desc: 'Invoca relámpagos arcanos destructivos.' },
      { name: 'Barrera Mágica', cost: 10, type: 'buff', duration: 3, value: 15, desc: 'Escudo mágico que absorbe daño.' }
    ],
    passiveSkills: [
      { name: 'Mente Clara', desc: 'Recupera 3 MP al inicio de cada turno.' },
      { name: 'Amplificación Arcana', desc: 'Aumenta el daño mágico en 10%.' }
    ],
    gear: { weapon: 'Bastón de Fresno', armor: 'Toga Arcana', accessory: 'Amuleto de Maná' },
    subclasses: {
      Archimago: {
        skills: [{ name: 'Destello Astral', cost: 25, mult: 2.6, magical: true, desc: 'Fórmula de daño cósmico masivo.' }],
        passive: 'Concentración: +15% Poder Mágico.'
      },
      Hechicero: {
        skills: [{ name: 'Caos Elemental', cost: 20, mult: 2.0, status: 'Quemadura', desc: 'Hechizo caótico de fuego y veneno.' }],
        passive: 'Flujo Inestable: Probabilidad de duplicar hechizos.'
      }
    }
  },
  Cazador: {
    icon: '🏹',
    role: 'Daño a Distancia',
    stats: { ATK: 12, DEF: 8, MAG: 6, SPD: 14, LCK: 10 },
    hp: 95,
    mp: 25,
    activeSkills: [
      { name: 'Flecha Doble', cost: 6, mult: 1.4, desc: 'Dispara dos flechas veloces seguidas.' },
      { name: 'Trampa de Hielo', cost: 10, mult: 1.2, status: 'Congelado', desc: 'Ralentiza al enemigo reduciendo su SPD.' },
      { name: 'Ojo del Halcón', cost: 8, type: 'buff', duration: 3, value: 20, desc: 'Aumenta la probabilidad de crítico.' }
    ],
    passiveSkills: [
      { name: 'Paso Ligero', desc: '15% probabilidad de esquivar ataques físicos.' },
      { name: 'Tiro de Gracia', desc: 'El daño infligido a enemigos con menos del 25% de HP aumenta un 20%.' }
    ],
    gear: { weapon: 'Arco de Cazador', armor: 'Jubón de Cuero', accessory: 'Garra de Águila' },
    subclasses: {
      Francotirador: {
        skills: [{ name: 'Disparo Letal', cost: 18, mult: 2.4, desc: 'Impacto directo enfocado que ignora 30% de DEF.' }],
        passive: 'Precisión Extrema: Los golpes críticos infligen 2.0x daño.'
      },
      Druida: {
        skills: [{ name: 'Calamidad Natural', cost: 16, mult: 1.8, status: 'Veneno', desc: 'Invoca raíces y veneno del bosque.' }],
        passive: 'Espíritu Verde: Sana 5% de HP al final de cada turno.'
      }
    }
  },
  Curandero: {
    icon: '✨',
    role: 'Soporte y Cura',
    stats: { ATK: 7, DEF: 9, MAG: 12, SPD: 9, LCK: 9 },
    hp: 90,
    mp: 40,
    activeSkills: [
      { name: 'Sanación Divina', cost: 8, mult: 1.5, heal: true, desc: 'Restaura una gran cantidad de HP.' },
      { name: 'Resurrección', cost: 20, type: 'revive', desc: 'Revive al héroe si cae en combate.' },
      { name: 'Bendición', cost: 10, type: 'buff', duration: 4, value: 8, desc: 'Aumenta ATK y DEF de forma moderada.' }
    ],
    passiveSkills: [
      { name: 'Aura Sanadora', desc: 'Aumenta la curación realizada en un 20%.' },
      { name: 'Gracia Divina', desc: 'Al revivir, comienza con un escudo del 25% del HP máximo.' }
    ],
    gear: { weapon: 'Cetro de Luz', armor: 'Hábito de Clérigo', accessory: 'Rosario Sagrado' },
    subclasses: {
      Obispo: {
        skills: [{ name: 'Plegaria Celestial', cost: 22, mult: 2.2, heal: true, desc: 'Cura completa de HP y elimina estados.' }],
        passive: 'Milagro: Sobrevive a un golpe letal con 1 HP por batalla.'
      },
      Vidente: {
        skills: [{ name: 'Juicio Estelar', cost: 18, mult: 1.9, magical: true, desc: 'Lanza castigo sagrado al enemigo.' }],
        passive: 'Premonición: +15% de velocidad y evasión.'
      }
    }
  },
  Pícaro: {
    icon: '🗡️',
    role: 'Críticos y Veneno',
    stats: { ATK: 13, DEF: 7, MAG: 4, SPD: 15, LCK: 14 },
    hp: 85,
    mp: 20,
    activeSkills: [
      { name: 'Apuñalada', cost: 5, mult: 1.3, desc: 'Ataque rápido por la espalda con alta probabilidad de crítico.' },
      { name: 'Sombra Fugaz', cost: 8, type: 'buff', duration: 2, value: 30, desc: 'Aumenta enormemente la evasión.' },
      { name: 'Veneno Letal', cost: 10, mult: 1.1, status: 'Veneno', desc: 'Infunde las dagas con veneno que daña por turno.' }
    ],
    passiveSkills: [
      { name: 'Reflejos Felinos', desc: '10% de probabilidad de contraatacar tras evadir.' },
      { name: 'Oportunismo', desc: 'Los ataques a enemigos con estados alterados infligen +25% de daño.' }
    ],
    gear: { weapon: 'Dagas Gemelas', armor: 'Capa Tenebrosa', accessory: 'Colmillo Envenenado' },
    subclasses: {
      Asesino: {
        skills: [{ name: 'Ejecución Súbita', cost: 16, mult: 2.5, desc: 'Daño masivo. Si el enemigo tiene veneno, hace 3.5x.' }],
        passive: 'Letalidad: +15% de probabilidad de golpe crítico.'
      },
      Ladrón: {
        skills: [{ name: 'Saqueo Veloz', cost: 8, mult: 1.2, steal: true, desc: 'Roba un ítem valioso mientras ataca.' }],
        passive: 'Fortuna del Ladrón: Encuentra 50% más de oro e ítems tras los combates.'
      }
    }
  },
  Invocador: {
    icon: '🌀',
    role: 'Invoca Criaturas',
    stats: { ATK: 6, DEF: 8, MAG: 14, SPD: 11, LCK: 10 },
    hp: 90,
    mp: 45,
    activeSkills: [
      { name: 'Invocar Bestia', cost: 10, mult: 1.5, magical: true, summon: 'Bestia', desc: 'Invoca a la Bestia Ifrit para embestir con fuego.' },
      { name: 'Pacto Elemental', cost: 12, type: 'buff', duration: 3, value: 12, desc: 'Aumenta el stat de MAG del invocador.' },
      { name: 'Furia Invocada', cost: 18, mult: 2.1, magical: true, desc: 'Ataque mágico devastador desatado por los espíritus.' }
    ],
    passiveSkills: [
      { name: 'Vínculo Astral', desc: 'Reduce el costo de MP de todas las habilidades en un 15%.' },
      { name: 'Sangre de Cristal', desc: 'Aumenta la resistencia elemental del Invocador.' }
    ],
    gear: { weapon: 'Grimorio de Almas', armor: 'Manto del Pacto', accessory: 'Cristal Opaco' },
    subclasses: {
      Heraldo: {
        skills: [{ name: 'Invocación Suprema', cost: 28, mult: 2.8, magical: true, desc: 'Invoca a Bahamut para desatar el Megafulgor.' }],
        passive: 'Eco Espiritual: Al invocar, recupera 8% de HP.'
      },
      Líder: {
        skills: [{ name: 'Llamada del Rey', cost: 15, mult: 1.7, heal: true, desc: 'Invoca a Carbuncle para curar y bendecir.' }],
        passive: 'Protección Astral: Los espíritus absorben 15% del daño recibido.'
      }
    }
  }
};

// ESTADO GLOBAL DEL JUEGO
const GameState = {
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

// GENERADOR PROCEDURAL DE SPRITES PIXEL ART (Canvas en memoria)
const SpriteGenerator = {
  cache: {
    tiles: {},
    heroes: {},
    enemies: {}
  },

  init() {
    this.generateTiles();
    this.generateHeroes();
    this.generateEnemies();
  },

  createCanvas(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return { canvas, ctx };
  },

  // Retornar Sprites de caché
  getGroundTile(region, isPath) {
    return this.cache.tiles[`ground_${region}_${isPath}`];
  },

  getObstacleTile(region) {
    return this.cache.tiles[`obstacle_${region}`];
  },

  getWaterTile(region, frame) {
    return this.cache.tiles[`water_${region}_${frame}`];
  },

  getChestTile(isOpen) {
    return this.cache.tiles[`chest_${isOpen}`];
  },

  getNPCTile() {
    return this.cache.tiles[`npc`];
  },

  getEntranceTile(region) {
    return this.cache.tiles[`entrance_${region}`];
  },

  getPortalTile(isActive, frame) {
    return this.cache.tiles[`portal_${isActive}_${frame}`];
  },

  getHeroSprite(className, direction, frame) {
    const key = `${className}_${direction}_${frame}`;
    return this.cache.heroes[key] || this.cache.heroes[`Guerrero_down_0`];
  },

  getEnemySprite(enemyName, frame) {
    const key = `${enemyName}_${frame}`;
    return this.cache.enemies[key];
  },

  // DIBUJADO DETALLADO PROCEDURAL DE TEXTURAS (16x16 px)
  generateTiles() {
    // 1. Terrenos y Caminos por Región (0 a 3)
    const groundThemes = [
      { name: 'Kaldrim', wild: '#f1f5f9', path: '#cbd5e1', wildSpot: '#cbd5e1', pathSpot: '#94a3b8' }, // Nieve e Hielo
      { name: 'Elaryon', wild: '#1b5e20', path: '#8d6e63', wildSpot: '#2e7d32', pathSpot: '#5d4037' }, // Césped y Tierra
      { name: 'Sha\'Arak', wild: '#eab308', path: '#d97706', wildSpot: '#ca8a04', pathSpot: '#b45309' }, // Arena y Sendero
      { name: 'Mireth', wild: '#1e293b', path: '#475569', wildSpot: '#0f172a', pathSpot: '#334155' }   // Circuito y Chapa
    ];

    groundThemes.forEach((theme, index) => {
      // Wilderness tile
      let wildCanvas = this.createCanvas(16, 16);
      wildCanvas.ctx.fillStyle = theme.wild;
      wildCanvas.ctx.fillRect(0, 0, 16, 16);
      wildCanvas.ctx.fillStyle = theme.wildSpot;
      // Añadir pequeños detalles de textura
      if (index === 0) { // Nieve: copos
        wildCanvas.ctx.fillRect(3, 4, 1, 1);
        wildCanvas.ctx.fillRect(11, 2, 1, 1);
        wildCanvas.ctx.fillRect(8, 12, 1, 1);
      } else if (index === 1) { // Hierba: briznas
        wildCanvas.ctx.fillRect(4, 5, 1, 2); wildCanvas.ctx.fillRect(5, 6, 1, 1);
        wildCanvas.ctx.fillRect(11, 10, 1, 2); wildCanvas.ctx.fillRect(10, 11, 1, 1);
      } else if (index === 2) { // Arena: dunas
        wildCanvas.ctx.fillRect(2, 6, 3, 1); wildCanvas.ctx.fillRect(10, 12, 3, 1);
      } else if (index === 3) { // Circuitos: líneas electrónicas neon cyan
        wildCanvas.ctx.fillStyle = '#22d3ee';
        wildCanvas.ctx.fillRect(0, 7, 16, 1);
        wildCanvas.ctx.fillRect(7, 0, 1, 16);
        wildCanvas.ctx.fillStyle = '#0891b2';
        wildCanvas.ctx.fillRect(3, 3, 2, 2);
        wildCanvas.ctx.fillRect(11, 11, 2, 2);
      }
      this.cache.tiles[`ground_${index}_false`] = wildCanvas.canvas;

      // Path tile
      let pathCanvas = this.createCanvas(16, 16);
      pathCanvas.ctx.fillStyle = theme.path;
      pathCanvas.ctx.fillRect(0, 0, 16, 16);
      pathCanvas.ctx.fillStyle = theme.pathSpot;
      if (index === 0) { // Grietas hielo
        pathCanvas.ctx.fillRect(2, 2, 4, 1); pathCanvas.ctx.fillRect(5, 3, 1, 3);
      } else if (index === 1 || index === 2) { // Piedras o sendero suave
        pathCanvas.ctx.fillRect(4, 4, 2, 2);
        pathCanvas.ctx.fillRect(11, 9, 2, 1);
      } else if (index === 3) { // Bordes de placas metal
        pathCanvas.ctx.fillStyle = '#334155';
        pathCanvas.ctx.strokeRect(0, 0, 16, 16);
      }
      this.cache.tiles[`ground_${index}_true`] = pathCanvas.canvas;
    });

    // 2. Obstáculos Físicos por Región
    groundThemes.forEach((theme, index) => {
      let obsCanvas = this.createCanvas(16, 16);
      // Dibujar suelo de fondo primero
      obsCanvas.ctx.fillStyle = theme.wild;
      obsCanvas.ctx.fillRect(0, 0, 16, 16);

      if (index === 0) { // Kaldrim: Pino nevado
        obsCanvas.ctx.fillStyle = '#5c4033'; // Tronco
        obsCanvas.ctx.fillRect(7, 10, 2, 6);
        obsCanvas.ctx.fillStyle = '#065f46'; // Hojas
        obsCanvas.ctx.beginPath();
        obsCanvas.ctx.moveTo(8, 1); obsCanvas.ctx.lineTo(2, 11); obsCanvas.ctx.lineTo(14, 11);
        obsCanvas.ctx.fill();
        obsCanvas.ctx.fillStyle = '#ffffff'; // Nieve encima
        obsCanvas.ctx.fillRect(6, 2, 4, 2);
        obsCanvas.ctx.fillRect(5, 5, 6, 2);
      } else if (index === 1) { // Elaryon: Árbol frondoso
        obsCanvas.ctx.fillStyle = '#5c4033';
        obsCanvas.ctx.fillRect(7, 11, 2, 5);
        obsCanvas.ctx.fillStyle = '#15803d';
        obsCanvas.ctx.beginPath();
        obsCanvas.ctx.arc(8, 6, 5, 0, Math.PI * 2);
        obsCanvas.ctx.fill();
        obsCanvas.ctx.fillStyle = '#166534';
        obsCanvas.ctx.fillRect(6, 4, 3, 3);
      } else if (index === 2) { // Sha'Arak: Cactus
        obsCanvas.ctx.fillStyle = '#166534';
        obsCanvas.ctx.fillRect(7, 2, 2, 14); // Centro
        obsCanvas.ctx.fillRect(4, 6, 4, 2);  // Brazo izquierdo
        obsCanvas.ctx.fillRect(4, 4, 2, 3);
        obsCanvas.ctx.fillRect(8, 9, 4, 2);  // Brazo derecho
        obsCanvas.ctx.fillRect(10, 7, 2, 3);
      } else if (index === 3) { // Mireth: Consola tecnomágica / Pilar
        obsCanvas.ctx.fillStyle = '#334155';
        obsCanvas.ctx.fillRect(3, 1, 10, 15);
        obsCanvas.ctx.fillStyle = '#0284c7';
        obsCanvas.ctx.fillRect(5, 3, 6, 4); // Pantalla
        obsCanvas.ctx.fillStyle = '#38bdf8';
        obsCanvas.ctx.fillRect(6, 4, 2, 2); // Brillo
        obsCanvas.ctx.fillStyle = '#f43f5e';
        obsCanvas.ctx.fillRect(5, 10, 2, 2); // Botones
        obsCanvas.ctx.fillStyle = '#eab308';
        obsCanvas.ctx.fillRect(9, 10, 2, 2);
      }
      this.cache.tiles[`obstacle_${index}`] = obsCanvas.canvas;
    });

    // 3. Agua Animada (4 frames)
    for (let r = 0; r < 4; r++) {
      let baseWaterColor = '#1d4ed8'; // Azul
      let rippleColor = '#3b82f6';
      if (r === 0) { baseWaterColor = '#93c5fd'; rippleColor = '#ffffff'; } // Agua congelada / Hielo blando
      if (r === 2) { baseWaterColor = '#0f766e'; rippleColor = '#14b8a6'; } // Oasis verdoso
      if (r === 3) { baseWaterColor = '#581c87'; rippleColor = '#ec4899'; } // Lava/Fluido místico violeta

      for (let f = 0; f < 4; f++) {
        let waterCanvas = this.createCanvas(16, 16);
        waterCanvas.ctx.fillStyle = baseWaterColor;
        waterCanvas.ctx.fillRect(0, 0, 16, 16);
        waterCanvas.ctx.fillStyle = rippleColor;
        // Ondas que se desplazan horizontalmente según el frame
        let shift = f * 4;
        waterCanvas.ctx.fillRect((2 + shift) % 16, 4, 4, 1);
        waterCanvas.ctx.fillRect((9 + shift) % 16, 11, 4, 1);
        this.cache.tiles[`water_${r}_${f}`] = waterCanvas.canvas;
      }
    }

    // 4. Cofres del tesoro (Abierto / Cerrado)
    // Cerrado
    let cClosed = this.createCanvas(16, 16);
    cClosed.ctx.fillStyle = '#78350f'; // Madera
    cClosed.ctx.fillRect(2, 3, 12, 11);
    cClosed.ctx.fillStyle = '#eab308'; // Bordes oro
    cClosed.ctx.strokeRect(2, 3, 12, 11);
    cClosed.ctx.fillStyle = '#000000'; // Cerradura
    cClosed.ctx.fillRect(7, 8, 2, 2);
    this.cache.tiles[`chest_false`] = cClosed.canvas;

    // Abierto
    let cOpen = this.createCanvas(16, 16);
    cOpen.ctx.fillStyle = '#78350f';
    cOpen.ctx.fillRect(2, 7, 12, 7); // Base
    cOpen.ctx.fillStyle = '#ffe600'; // Monedas brillantes
    cOpen.ctx.fillRect(3, 4, 10, 3);
    cOpen.ctx.fillStyle = '#78350f';
    cOpen.ctx.fillRect(2, 1, 12, 3); // Tapa hacia atrás
    cOpen.ctx.fillStyle = '#eab308';
    cOpen.ctx.strokeRect(2, 7, 12, 7);
    this.cache.tiles[`chest_true`] = cOpen.canvas;

    // 5. NPC Común (Aldeano)
    let npcCanvas = this.createCanvas(16, 16);
    // Cabeza
    npcCanvas.ctx.fillStyle = '#fcd34d';
    npcCanvas.ctx.fillRect(4, 2, 8, 6);
    // Pelo castaño
    npcCanvas.ctx.fillStyle = '#78350f';
    npcCanvas.ctx.fillRect(4, 1, 8, 2);
    npcCanvas.ctx.fillRect(3, 2, 2, 3);
    // Ojos
    npcCanvas.ctx.fillStyle = '#000';
    npcCanvas.ctx.fillRect(6, 4, 1, 1);
    npcCanvas.ctx.fillRect(9, 4, 1, 1);
    // Ropa (Túnica azul)
    npcCanvas.ctx.fillStyle = '#2563eb';
    npcCanvas.ctx.fillRect(3, 8, 10, 6);
    // Zapatos
    npcCanvas.ctx.fillStyle = '#1e293b';
    npcCanvas.ctx.fillRect(4, 14, 3, 2);
    npcCanvas.ctx.fillRect(9, 14, 3, 2);
    this.cache.tiles[`npc`] = npcCanvas.canvas;

    // 6. Entradas de Templo por Región
    for (let r = 0; r < 4; r++) {
      let entranceCanvas = this.createCanvas(16, 16);
      // Suelo oscuro de fondo
      entranceCanvas.ctx.fillStyle = '#111827';
      entranceCanvas.ctx.fillRect(0, 0, 16, 16);
      // Pilares de piedra
      entranceCanvas.ctx.fillStyle = '#4b5563';
      entranceCanvas.ctx.fillRect(1, 2, 3, 14);
      entranceCanvas.ctx.fillRect(12, 2, 3, 14);
      // Dintel superior
      entranceCanvas.ctx.fillRect(1, 0, 14, 3);
      // Runas elementales brillantes
      const runeColors = ['#60a5fa', '#34d399', '#fbbf24', '#c084fc'];
      entranceCanvas.ctx.fillStyle = runeColors[r];
      entranceCanvas.ctx.fillRect(3, 1, 2, 1);
      entranceCanvas.ctx.fillRect(11, 1, 2, 1);
      entranceCanvas.ctx.fillRect(7, 1, 2, 1);
      this.cache.tiles[`entrance_${r}`] = entranceCanvas.canvas;
    }

    // 7. Portales de Región (8 frames de rotación)
    for (let active = 0; active <= 1; active++) {
      for (let f = 0; f < 8; f++) {
        let portalCanvas = this.createCanvas(16, 16);
        if (active === 0) {
          // Portal inactivo: Pedestal de piedra apagado
          portalCanvas.ctx.fillStyle = '#1f2937';
          portalCanvas.ctx.fillRect(0, 0, 16, 16);
          portalCanvas.ctx.fillStyle = '#4b5563';
          portalCanvas.ctx.fillRect(4, 12, 8, 4);
          portalCanvas.ctx.fillRect(6, 4, 4, 8);
        } else {
          // Portal activo: Torbellino místico rotando
          portalCanvas.ctx.fillStyle = '#0f172a';
          portalCanvas.ctx.fillRect(0, 0, 16, 16);
          // Vortex circular
          portalCanvas.ctx.fillStyle = '#a855f7'; // Violeta principal
          portalCanvas.ctx.beginPath();
          portalCanvas.ctx.arc(8, 8, 7, 0, Math.PI * 2);
          portalCanvas.ctx.fill();
          // Rayos internos rotantes
          portalCanvas.ctx.strokeStyle = '#22d3ee'; // Cyan
          portalCanvas.ctx.lineWidth = 2;
          portalCanvas.ctx.beginPath();
          let angle = (f / 8) * Math.PI * 2;
          portalCanvas.ctx.moveTo(8 - Math.cos(angle) * 6, 8 - Math.sin(angle) * 6);
          portalCanvas.ctx.lineTo(8 + Math.cos(angle) * 6, 8 + Math.sin(angle) * 6);
          portalCanvas.ctx.stroke();
          // Centro negro
          portalCanvas.ctx.fillStyle = '#000000';
          portalCanvas.ctx.beginPath();
          portalCanvas.ctx.arc(8, 8, 3, 0, Math.PI * 2);
          portalCanvas.ctx.fill();
        }
        this.cache.tiles[`portal_${active === 1}_${f}`] = portalCanvas.canvas;
      }
    }
  },

  // GENERAR SPRITES DE TODOS LOS HÉROES (16x16 px, 4 dirs, 8 frames walk)
  generateHeroes() {
    const classes = Object.keys(ClassesData);
    const directions = ['down', 'left', 'right', 'up'];

    classes.forEach(cls => {
      directions.forEach(dir => {
        for (let f = 0; f < 8; f++) {
          let { canvas, ctx } = this.createCanvas(16, 16);

          // Obtener paleta según clase
          let bodyColor = '#475569';
          let hairColor = '#ef4444';
          let weaponColor = '#cbd5e1';
          let accentColor = '#fbbf24';

          if (cls === 'Guerrero') {
            bodyColor = '#475569'; hairColor = '#b91c1c'; weaponColor = '#e2e8f0'; accentColor = '#f59e0b';
          } else if (cls === 'Mago') {
            bodyColor = '#5b21b6'; hairColor = '#d97706'; weaponColor = '#78350f'; accentColor = '#3b82f6';
          } else if (cls === 'Cazador') {
            bodyColor = '#15803d'; hairColor = '#ca8a04'; weaponColor = '#a16207'; accentColor = '#dc2626';
          } else if (cls === 'Curandero') {
            bodyColor = '#f8fafc'; hairColor = '#f59e0b'; weaponColor = '#fbbf24'; accentColor = '#fb7185';
          } else if (cls === 'Pícaro') {
            bodyColor = '#1e293b'; hairColor = '#64748b'; weaponColor = '#94a3b8'; accentColor = '#818cf8';
          } else if (cls === 'Invocador') {
            bodyColor = '#0369a1'; hairColor = '#ec4899'; weaponColor = '#c084fc'; accentColor = '#a855f7';
          }

          // Simular bobbing (rebote al caminar) en frames impares
          let bob = (f === 1 || f === 3 || f === 5 || f === 7) ? 1 : 0;

          // Piernas animadas
          let leftLegLen = 4;
          let rightLegLen = 4;
          if (f === 1 || f === 2 || f === 3) {
            leftLegLen = 3; // Pierna izquierda flexionada
          } else if (f === 5 || f === 6 || f === 7) {
            rightLegLen = 3; // Pierna derecha flexionada
          }

          // 1. Dibujar cabeza (Skin tone base #fcd34d)
          ctx.fillStyle = '#fcd34d';
          if (dir === 'left') {
            ctx.fillRect(4, 2 + bob, 7, 6);
          } else if (dir === 'right') {
            ctx.fillRect(5, 2 + bob, 7, 6);
          } else {
            ctx.fillRect(4, 2 + bob, 8, 6);
          }

          // Pelo / Yelmo
          ctx.fillStyle = hairColor;
          if (dir === 'up') {
            ctx.fillRect(4, 1 + bob, 8, 3); // Todo cubierto por detrás
            ctx.fillRect(3, 3 + bob, 2, 4);
            ctx.fillRect(11, 3 + bob, 2, 4);
          } else if (dir === 'down') {
            ctx.fillRect(4, 1 + bob, 8, 2); // Flequillo
            ctx.fillRect(3, 2 + bob, 2, 3);
            ctx.fillRect(11, 2 + bob, 2, 3);
            // Ojos negros
            ctx.fillStyle = '#000';
            ctx.fillRect(5, 5 + bob, 1, 1);
            ctx.fillRect(10, 5 + bob, 1, 1);
          } else if (dir === 'left') {
            ctx.fillRect(4, 1 + bob, 6, 2);
            ctx.fillRect(3, 2 + bob, 2, 3);
            ctx.fillStyle = '#000';
            ctx.fillRect(5, 5 + bob, 1, 1);
          } else if (dir === 'right') {
            ctx.fillRect(6, 1 + bob, 6, 2);
            ctx.fillRect(11, 2 + bob, 2, 3);
            ctx.fillStyle = '#000';
            ctx.fillRect(10, 5 + bob, 1, 1);
          }

          // 2. Dibujar cuerpo / armadura / túnica
          ctx.fillStyle = bodyColor;
          ctx.fillRect(4, 8 + bob, 8, 4);

          // Detalles de clase
          ctx.fillStyle = accentColor;
          if (dir === 'down') {
            ctx.fillRect(4, 8 + bob, 8, 1); // Cuello/Capa
            ctx.fillRect(7, 10 + bob, 2, 1); // Hebilla
          } else if (dir === 'left') {
            ctx.fillRect(4, 8 + bob, 2, 4);
          } else if (dir === 'right') {
            ctx.fillRect(10, 8 + bob, 2, 4);
          }

          // 3. Piernas y botas
          ctx.fillStyle = '#27272a'; // Botas oscuras
          ctx.fillRect(5, 12 + bob, 2, leftLegLen);
          ctx.fillRect(9, 12 + bob, 2, rightLegLen);

          // 4. Manos y Armas / Herramientas
          ctx.fillStyle = '#fcd34d'; // Mano
          if (dir === 'down') {
            ctx.fillRect(2, 9 + bob, 2, 2);
            ctx.fillRect(12, 9 + bob, 2, 2);

            // Dibujar Arma
            ctx.fillStyle = weaponColor;
            if (cls === 'Guerrero') {
              ctx.fillRect(13, 6 + bob, 1, 5); // Hoja espada
              ctx.fillStyle = '#78350f';
              ctx.fillRect(13, 11 + bob, 1, 1); // Empuñadura
            } else if (cls === 'Mago' || cls === 'Curandero') {
              ctx.fillStyle = '#78350f';
              ctx.fillRect(13, 5 + bob, 1, 7); // Bastón madera
              ctx.fillStyle = accentColor;
              ctx.fillRect(13, 4 + bob, 1, 1); // Gema luminosa
            } else if (cls === 'Pícaro') {
              ctx.fillRect(13, 9 + bob, 1, 2); // Daga
            }
          } else if (dir === 'left') {
            ctx.fillRect(3, 9 + bob, 2, 2); // Mano hacia delante
            ctx.fillStyle = weaponColor;
            if (cls === 'Guerrero') {
              ctx.fillRect(1, 8 + bob, 3, 1); // Espada de frente
            } else if (cls === 'Cazador') {
              ctx.fillRect(2, 7 + bob, 1, 5); // Arco
            }
          } else if (dir === 'right') {
            ctx.fillRect(11, 9 + bob, 2, 2);
            ctx.fillStyle = weaponColor;
            if (cls === 'Guerrero') {
              ctx.fillRect(12, 8 + bob, 3, 1);
            } else if (cls === 'Cazador') {
              ctx.fillRect(13, 7 + bob, 1, 5);
            }
          } else if (dir === 'up') {
            // Brazos en la espalda
            ctx.fillStyle = bodyColor;
            ctx.fillRect(2, 8 + bob, 2, 3);
            ctx.fillRect(12, 8 + bob, 2, 3);
          }

          this.cache.heroes[`${cls}_${dir}_${f}`] = canvas;
        }
      });
    });
  },

  // GENERAR ENEMIGOS EN COMBATE (32x32 px)
  generateEnemies() {
    const list = [
      'Dragón de Escarcha', 'Vryndak el Dracolich',
      'Treant Corrupto', 'La Madre Corrompida',
      'Serpiente del Sol', 'El Sultán de Sombras',
      'Golem Tecnológico', 'Lord Varek el Eterno'
    ];

    list.forEach(name => {
      for (let f = 0; f < 8; f++) {
        let { canvas, ctx } = this.createCanvas(32, 32);
        let bob = Math.sin((f / 8) * Math.PI * 2) * 1.2; // Efecto de flotado o respiración suave

        if (name === 'Dragón de Escarcha' || name === 'Vryndak el Dracolich') {
          let isBoss = name.includes('Vryndak');
          ctx.fillStyle = isBoss ? '#14532d' : '#93c5fd'; // Dragón verde oscuro vs dragón helado celeste
          // Cola
          ctx.fillRect(3, 18 + bob, 8, 4);
          ctx.fillRect(1, 15 + bob, 3, 4);
          // Cuerpo
          ctx.fillRect(9, 12 + bob, 14, 10);
          // Cuello y cabeza
          ctx.fillRect(18, 7 + bob, 4, 6);
          ctx.fillRect(16, 3 + bob, 8, 5);
          // Cuernos
          ctx.fillStyle = isBoss ? '#ffffff' : '#cbd5e1';
          ctx.fillRect(16, 1 + bob, 1, 2);
          ctx.fillRect(23, 1 + bob, 1, 2);
          // Alas animadas por frame
          ctx.fillStyle = isBoss ? '#052e16' : '#60a5fa';
          let wSpan = 6 + Math.abs(f - 4);
          ctx.fillRect(11 - wSpan, 9 + bob, wSpan, 6);
          ctx.fillRect(21, 9 + bob, wSpan, 6);
          // Ojos
          ctx.fillStyle = isBoss ? '#f43f5e' : '#22d3ee';
          ctx.fillRect(21, 5 + bob, 1, 1);

        } else if (name === 'Treant Corrupto' || name === 'La Madre Corrompida') {
          let isBoss = name.includes('Madre');
          if (isBoss) {
            // Flor corrupta gigante
            ctx.fillStyle = '#4c1d95'; // Tallo
            ctx.fillRect(14, 16, 4, 16);
            ctx.fillStyle = '#86198f'; // Raíces
            ctx.fillRect(10, 29, 12, 3);
            // Pétalos exteriores
            ctx.fillStyle = '#db2777';
            ctx.beginPath();
            ctx.arc(16, 10 + bob, 9, 0, Math.PI * 2);
            ctx.fill();
            // Núcleo
            ctx.fillStyle = '#4a044e';
            ctx.beginPath();
            ctx.arc(16, 10 + bob, 4, 0, Math.PI * 2);
            ctx.fill();
            // Ojos de núcleo
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(14, 9 + bob, 1, 1); ctx.fillRect(17, 9 + bob, 1, 1);
          } else {
            // Monstruo árbol
            ctx.fillStyle = '#78350f'; // Tronco
            ctx.fillRect(11, 12, 10, 20);
            ctx.fillRect(8, 28, 16, 4); // Raíces pies
            ctx.fillStyle = '#22c55e'; // Hojas corruptas
            ctx.beginPath();
            ctx.arc(16, 8 + bob, 8, 0, Math.PI * 2);
            ctx.fill();
            // Ojos rojos en la corteza
            ctx.fillStyle = '#dc2626';
            ctx.fillRect(13, 16, 1, 1); ctx.fillRect(18, 16, 1, 1);
            // Brazos rama
            ctx.fillStyle = '#78350f';
            ctx.fillRect(5, 14 + bob, 6, 2); ctx.fillRect(5, 11 + bob, 2, 4);
            ctx.fillRect(21, 14 + bob, 6, 2); ctx.fillRect(25, 11 + bob, 2, 4);
          }

        } else if (name === 'Serpiente del Sol' || name === 'El Sultán de Sombras') {
          let isBoss = name.includes('Sultán');
          if (isBoss) {
            // Capa y sombra fantasmagórica
            ctx.fillStyle = '#090d16'; // Negro abisal
            ctx.fillRect(8, 6 + bob, 16, 26);
            ctx.fillStyle = '#1e1b4b'; // Borde violeta
            ctx.strokeRect(8, 6 + bob, 16, 26);
            // Capucha y rostro oscuro
            ctx.fillStyle = '#020617';
            ctx.fillRect(10, 4 + bob, 12, 8);
            // Ojos rubí
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(13, 7 + bob, 1, 1); ctx.fillRect(18, 7 + bob, 1, 1);
            // Manos oscuras flotando flotando
            ctx.fillStyle = '#1e1b4b';
            ctx.fillRect(4, 16 + Math.sin(f * 0.8) * 2, 3, 3);
            ctx.fillRect(25, 16 + Math.cos(f * 0.8) * 2, 3, 3);
          } else {
            // Cobra del desierto
            ctx.fillStyle = '#b45309'; // Piel de tierra
            // Cola enroscada
            ctx.fillRect(10, 20 + bob, 12, 10);
            // Cuerpo y capucha erguida
            ctx.fillRect(12, 8 + bob, 8, 14);
            ctx.fillRect(8, 10 + bob, 16, 5); // Capucha
            // Ojos negros reptil
            ctx.fillStyle = '#000';
            ctx.fillRect(13, 9 + bob, 1, 1); ctx.fillRect(18, 9 + bob, 1, 1);
          }

        } else if (name === 'Golem Tecnológico' || name === 'Lord Varek el Eterno') {
          let isBoss = name.includes('Varek');
          if (isBoss) {
            // Lord Varek el Eterno
            ctx.fillStyle = '#0f172a'; // Armadura obsidiana
            ctx.fillRect(9, 8 + bob, 14, 20); // Tronco
            ctx.fillStyle = '#991b1b'; // Capa escarlata
            ctx.fillRect(6, 10 + bob, 3, 22);
            ctx.fillRect(23, 10 + bob, 3, 22);
            // Yelmo rúnico
            ctx.fillStyle = '#374151';
            ctx.fillRect(10, 3 + bob, 12, 6);
            ctx.fillStyle = '#a855f7'; // Runas casco
            ctx.fillRect(15, 4 + bob, 2, 2);
            ctx.fillStyle = '#d8b4fe'; // Ojos magenta
            ctx.fillRect(12, 6 + bob, 1, 1); ctx.fillRect(19, 6 + bob, 1, 1);
            // Bastón del Abismo en mano
            ctx.fillStyle = '#7c2d12'; // Mango madera oscura
            ctx.fillRect(4, 4 + bob, 1, 24);
            ctx.fillStyle = '#e9d5ff'; // Gema superior
            ctx.fillRect(3, 2 + bob, 3, 3);
            ctx.fillStyle = '#a855f7'; // Fuego orbital
            ctx.fillRect(2 + (f % 5), 1 + (f % 3), 1, 1);
          } else {
            // Golem de circuitos
            ctx.fillStyle = '#475569'; // Metal templado
            ctx.fillRect(8, 10 + bob, 16, 18); // Cuerpo
            ctx.fillRect(12, 5 + bob, 8, 6); // Cabeza
            // Ojo de energía
            ctx.fillStyle = '#06b6d4'; // Cyan
            ctx.fillRect(14, 7 + bob, 4, 1);
            // Núcleo de reactor
            ctx.fillRect(14, 14 + bob, 4, 4);
            // Brazos pesados
            ctx.fillStyle = '#334155';
            ctx.fillRect(4, 12 + bob, 4, 12);
            ctx.fillRect(24, 12 + bob, 4, 12);
          }
        }
        this.cache.enemies[`${name}_${f}`] = canvas;
      }
    });
  }
};

// MOTOR DE LA HISTORIA Y EVENTOS NARRATIVOS (StoryTeller)
const StoryTeller = {
  currentStage: 0,

  regions: [
    {
      name: "Picos de Kaldrim",
      cristal: "Cristal del Viento",
      enemyName: "Dragón de Escarcha",
      bossName: "Vryndak el Dracolich",
      level: 1,
      theme: "hielo"
    },
    {
      name: "Bosque de Elaryon",
      cristal: "Cristal de la Tierra",
      enemyName: "Treant Corrupto",
      bossName: "La Madre Corrompida",
      level: 8,
      theme: "selva"
    },
    {
      name: "Desierto de Sha'Arak",
      cristal: "Cristal del Fuego",
      enemyName: "Serpiente del Sol",
      bossName: "El Sultán de Sombras",
      level: 15,
      theme: "desierto"
    },
    {
      name: "Archipiélago de Mireth",
      cristal: "Cristal del Agua",
      enemyName: "Golem Tecnológico",
      bossName: "Lord Varek el Eterno",
      level: 22,
      theme: "tecnomágico"
    }
  ],

  init() {
    this.renderRegionSelection();
    this.triggerIntroduction();
  },

  triggerIntroduction() {
    const region = this.regions[GameState.activeRegionIndex];
    document.getElementById('region-title').innerText = region.name;
    
    const container = document.getElementById('adventure-narrative-text');
    container.innerHTML = `
      <p style="color: var(--text-gold); font-family: 'Press Start 2P', monospace; font-size: 11px; margin-bottom: 12px;">═══ NARRACIÓN ═══</p>
      <p>Bienvenido, héroe <strong>${GameState.heroName} el ${GameState.heroClass}</strong>. Tu aventura empieza en la región de <strong>${region.name}</strong>.</p>
      <p>Lord Varek busca los 4 Cristales elementales. ¡Debes detenerlo!</p>
      <br>
      <p><em>Usa <strong>WASD / Teclas de Dirección</strong> para explorar la cuadrícula 2D. Presiona <strong>ESPACIO o haz click en 'OK'</strong> cerca de cofres (📦) o aldeanos (👤) para interactuar.</em></p>
    `;
    document.getElementById('adventure-decision-options').innerHTML = '';
  },

  startMainMission() {
    // Al tocar la puerta del templo, la historia avanza
    AudioSynth.playSFX('menu_select');
    const region = this.regions[GameState.activeRegionIndex];
    
    const container = document.getElementById('adventure-narrative-text');
    container.innerHTML = `
      <p style="color: var(--text-gold); font-family: 'Press Start 2P', monospace; font-size: 11px; margin-bottom: 12px;">═══ TEMPLO ELEMENTAL ═══</p>
      <p>El templo se levanta imponente ante ti. ¡El altar está bloqueado por el gran Jefe regional: <strong>${region.bossName}</strong>!</p>
      <p>¡Prepárate para combatir por el Cristal!</p>
    `;

    const options = document.getElementById('adventure-decision-options');
    options.innerHTML = `
      <button class="btn-decision" onclick="StoryTeller.enterCombat(true)">[Entrar al Combate] ¡Enfrentar a ${region.bossName}!</button>
      <button class="btn-decision" onclick="TileMapEngine.closeDialogue()">[Volver al Mapa]</button>
    `;
  },

  startSideQuest() {
    AudioSynth.playSFX('menu_select');
    const regionIndex = GameState.activeRegionIndex;
    const container = document.getElementById('adventure-narrative-text');
    
    if (regionIndex === 0) {
      container.innerHTML = `
        <p style="color: var(--text-gold); font-family: 'Press Start 2P', monospace; font-size: 11px; margin-bottom: 12px;">═══ MISIÓN SECUNDARIA: EL GOLEM DE HIELO ═══</p>
        <p>Los aldeanos de Kaldrim informan que un constructo helado ronda las minas de plata del norte.
        Puedes elegir cómo proceder:</p>
      `;
      const options = document.getElementById('adventure-decision-options');
      options.innerHTML = `
        <button class="btn-decision" onclick="StoryTeller.resolveSideQuest('light')">[Camino de la Luz] Destruirlo para entregar la plata a los necesitados (Luz +10, Oro +100)</button>
        <button class="btn-decision" onclick="StoryTeller.resolveSideQuest('balance')">[Camino del Equilibrio] Sintonizarlo como guardián protector (Equilibrio +10, +Anillo de Plata)</button>
        <button class="btn-decision" onclick="StoryTeller.resolveSideQuest('shadow')">[Camino de las Sombras] Dominar al Golem y cobrarle impuestos a la aldea (Sombras +10, Oro +300)</button>
      `;
    } else if (regionIndex === 1) {
      container.innerHTML = `
        <p style="color: var(--text-gold); font-family: 'Press Start 2P', monospace; font-size: 11px; margin-bottom: 12px;">═══ MISIÓN SECUNDARIA: EL BOTO DEL ESPÍRITU ═══</p>
        <p>Un Espíritu silvestre está llorando por la corrupción de su arboleda sagrada. Elige tu sendero:</p>
      `;
      const options = document.getElementById('adventure-decision-options');
      options.innerHTML = `
        <button class="btn-decision" onclick="StoryTeller.resolveSideQuest('light')">[Camino de la Luz] Limpiar la arboleda usando tu propia energía vital (Luz +10, MaxHP +15)</button>
        <button class="btn-decision" onclick="StoryTeller.resolveSideQuest('balance')">[Camino del Equilibrio] Podar metódicamente las ramas corruptas (Equilibrio +10, +Manto Verde)</button>
        <button class="btn-decision" onclick="StoryTeller.resolveSideQuest('shadow')">[Camino de las Sombras] Cosechar la savia contaminada para ganar poder (Sombras +10, ATK +5)</button>
      `;
    } else if (regionIndex === 2) {
      container.innerHTML = `
        <p style="color: var(--text-gold); font-family: 'Press Start 2P', monospace; font-size: 11px; margin-bottom: 12px;">═══ MISIÓN SECUNDARIA: EL MERCADER ENGULLIDO ═══</p>
        <p>Un Mercader nómada fue acorralado por serpientes y abandonó su caravana. Puedes resolverlo:</p>
      `;
      const options = document.getElementById('adventure-decision-options');
      options.innerHTML = `
        <button class="btn-decision" onclick="StoryTeller.resolveSideQuest('light')">[Camino de la Luz] Rescatarlo arriesgando tu vida (Luz +10, Oro +150)</button>
        <button class="btn-decision" onclick="StoryTeller.resolveSideQuest('balance')">[Camino del Equilibrio] Cobrarle un precio justo por devolver la mercancía (Equilibrio +10, +Botas del Viento)</button>
        <button class="btn-decision" onclick="StoryTeller.resolveSideQuest('shadow')">[Camino de las Sombras] Robar su mercancía y dejarlo a su suerte (Sombras +10, Oro +400)</button>
      `;
    } else {
      container.innerHTML = `
        <p style="color: var(--text-gold); font-family: 'Press Start 2P', monospace; font-size: 11px; margin-bottom: 12px;">═══ MISIÓN SECUNDARIA: CONEXIÓN FINAL ═══</p>
        <p>Un terminal tecnomágico pide una calibración para purgar la red de Lord Varek. Elige:</p>
      `;
      const options = document.getElementById('adventure-decision-options');
      options.innerHTML = `
        <button class="btn-decision" onclick="StoryTeller.resolveSideQuest('light')">[Camino de la Luz] Absorber el shock del terminal (Luz +10, MaxMP +10)</button>
        <button class="btn-decision" onclick="StoryTeller.resolveSideQuest('balance')">[Camino del Equilibrio] Equilibrar las frecuencias de red (Equilibrio +10, +Cristal Rúnico)</button>
        <button class="btn-decision" onclick="StoryTeller.resolveSideQuest('shadow')">[Camino de las Sombras] Sobrecargar el terminal y dañar la red local (Sombras +10, MAG +8)</button>
      `;
    }
  },

  resolveSideQuest(moralChoice) {
    AudioSynth.playSFX('menu_click');
    socket.emit('resolve_side_quest', { choice: moralChoice });
  },

  enterCombat(isBoss = false) {
    const region = this.regions[GameState.activeRegionIndex];
    const enemyData = {
      name: isBoss ? region.bossName : region.enemyName,
      hp: isBoss ? (region.level * 200 + 150) : (region.level * 60 + 40),
      maxHp: isBoss ? (region.level * 200 + 150) : (region.level * 60 + 40),
      mp: isBoss ? 100 : 30,
      maxMp: isBoss ? 100 : 30,
      atk: isBoss ? (region.level * 5 + 10) : (region.level * 3 + 4),
      def: isBoss ? (region.level * 4 + 8) : (region.level * 2 + 2),
      isBoss: isBoss,
      level: isBoss ? region.level + 3 : region.level
    };

    // Iniciar pantalla combate
    document.getElementById('adventure-screen').classList.remove('active');
    document.getElementById('combat-screen').classList.add('active');
    
    AudioSynth.playBGM(isBoss ? 'boss' : 'battle');
    CombatEngine.startCombat(enemyData);
  },

  postCombatVictory() {
    AudioSynth.stopBGM();
    AudioSynth.playSFX('victory');
    
    document.getElementById('combat-screen').classList.remove('active');
    document.getElementById('adventure-screen').classList.add('active');
    AudioSynth.playBGM('exploration');

    const region = this.regions[GameState.activeRegionIndex];
    const isBossDefeated = CombatEngine.enemy.isBoss;

    const container = document.getElementById('adventure-narrative-text');
    const options = document.getElementById('adventure-decision-options');

    const xpGained = isBossDefeated ? 250 : 50;
    const goldGained = isBossDefeated ? 100 : 25;
    
    GameState.gold += goldGained;
    addExperience(xpGained);

    if (isBossDefeated) {
      // Marcar jefe como derrotado en el mapa
      TileMapEngine.bossDefeated[GameState.activeRegionIndex] = true;
      
      container.innerHTML = `
        <p style="color: var(--text-gold); font-family: 'Press Start 2P', monospace; font-size: 11px; margin-bottom: 12px;">═══ ¡JEFE DERROTADO! ═══</p>
        <p>Has derrotado a <strong>${region.bossName}</strong>. El Cristal Elemental brilla con paz.</p>
        <p>El portal dimensional detrás de la puerta del Templo se ha activado. Pásale por encima para avanzar a la siguiente región.</p>
      `;
      options.innerHTML = `
        <button class="btn-decision" onclick="TileMapEngine.closeDialogue()">[Continuar Explorando]</button>
      `;
    } else {
      container.innerHTML = `
        <p style="color: var(--text-gold); font-family: 'Press Start 2P', monospace; font-size: 11px; margin-bottom: 12px;">═══ VICTORIA ═══</p>
        <p>Derrotaste a un <strong>${region.enemyName}</strong>. Ganaste +${xpGained} EXP y +${goldGained} Oro.</p>
      `;
      options.innerHTML = `
        <button class="btn-decision" onclick="TileMapEngine.closeDialogue()">[Continuar]</button>
      `;
    }

    updateAdventureUI();
    GameState.saveGame();
  },

  triggerRegionalMoralDecision() {
    const region = this.regions[GameState.activeRegionIndex];
    const container = document.getElementById('adventure-narrative-text');
    const options = document.getElementById('adventure-decision-options');

    container.innerHTML = `
      <p style="color: var(--text-gold); font-family: 'Press Start 2P', monospace; font-size: 11px; margin-bottom: 12px;">═══ ELECCIÓN REGIONAL: EL CRISTAL ═══</p>
      <p>Canalizas la energía pura de los templos de <strong>${region.name}</strong>. Elige qué hacer:</p>
    `;

    if (GameState.activeRegionIndex === 0) { // Kaldrim
      options.innerHTML = `
        <button class="btn-decision" onclick="StoryTeller.resolveRegionalDecision('light')">[Camino de la Luz] Purificar el alma del dragón (Luz +25, +Amuleto Celestial)</button>
        <button class="btn-decision" onclick="StoryTeller.resolveRegionalDecision('balance')">[Camino del Equilibrio] Sellar el Cristal en armonía (Equilibrio +25, +Anillo Rúnico)</button>
        <button class="btn-decision" onclick="StoryTeller.resolveRegionalDecision('shadow')">[Camino de las Sombras] Absorber el alma helada del dragón (Sombras +25, +Daga del Abismo)</button>
      `;
    } else if (GameState.activeRegionIndex === 1) { // Elaryon
      options.innerHTML = `
        <button class="btn-decision" onclick="StoryTeller.resolveRegionalDecision('light')">[Camino de la Luz] Dar tu propia vida para regenerar el bosque (Luz +25, HP Máx +20)</button>
        <button class="btn-decision" onclick="StoryTeller.resolveRegionalDecision('balance')">[Camino del Equilibrio] Mantener la magia silvestre en equilibrio (Equilibrio +25, MP Máx +15)</button>
        <button class="btn-decision" onclick="StoryTeller.resolveRegionalDecision('shadow')">[Camino de las Sombras] Drenar el poder místico de las plantas (Sombras +25, MAG +10)</button>
      `;
    } else if (GameState.activeRegionIndex === 2) { // Sha'Arak
      options.innerHTML = `
        <button class="btn-decision" onclick="StoryTeller.resolveRegionalDecision('light')">[Camino de la Luz] Deshacer el velo de esclavitud antigua (Luz +25, SPD +8)</button>
        <button class="btn-decision" onclick="StoryTeller.resolveRegionalDecision('balance')">[Camino del Equilibrio] Dejar que las dunas devoren el secreto (Equilibrio +25, DEF +8)</button>
        <button class="btn-decision" onclick="StoryTeller.resolveRegionalDecision('shadow')">[Camino de las Sombras] Reclamar el ejército de ruinas oscuras (Sombras +25, ATK +10)</button>
      `;
    } else { // Mireth - Batalla Final
      this.triggerEnding();
    }
  },

  resolveRegionalDecision(moralChoice) {
    AudioSynth.playSFX('menu_click');
    socket.emit('resolve_portal_decision', { choice: moralChoice });
  },

  renderRegionSelection() {
    const cards = document.querySelectorAll('.map-region-card');
    cards.forEach((card, idx) => {
      card.className = 'map-region-card';
      
      if (idx === GameState.activeRegionIndex) {
        card.classList.add('active-region');
        card.querySelector('.map-region-status').innerText = 'ACTIVA';
      } else if (idx < GameState.activeRegionIndex) {
        card.querySelector('.map-region-status').innerText = 'COMPLETO';
      } else {
        card.classList.add('locked');
        card.querySelector('.map-region-status').innerText = 'BLOQUEADO';
      }
    });
  },

  triggerEnding() {
    AudioSynth.stopBGM();
    document.getElementById('adventure-screen').classList.remove('active');
    const endScreen = document.getElementById('ending-screen');
    endScreen.classList.add('active');

    const title = document.getElementById('ending-title');
    const text = document.getElementById('ending-text');

    const { light, balance, shadow } = GameState.moral;

    if (light >= balance && light >= shadow) {
      AudioSynth.playSFX('victory');
      title.innerText = "FINAL DE LA LUZ: LA PURIFICACIÓN ETERNA";
      text.innerHTML = `
        Tras una encarnizada batalla en el Archipiélago de Mireth, derrotas a Lord Varek el Eterno.
        En lugar de destruirlo con ira, canalizas la energía de los 4 Cristales elementales para purificar el Abismo.
        Tu sacrificio sella la grieta dimensional para siempre.
        Aethoria recuerda a <strong>${GameState.heroName} el Salvador</strong> por los siglos de los siglos.
        <br><br>
        <strong>Alineamiento Final: Camino de la Luz (Redención total)</strong>.
      `;
    } else if (shadow >= light && shadow >= balance) {
      AudioSynth.playSFX('game_over');
      title.innerText = "FINAL DE LAS SOMBRAS: EL NUEVO ETERNO";
      text.innerHTML = `
        Lord Varek cae de rodillas ante ti. Sonriendo con ambición, absorbes el poder de los 4 Cristales Elementales y ocupas el trono en el Abismo.
        Aethoria ya no teme a Varek... ahora tiembla bajo el yugo de <strong>${GameState.heroName} el Oscuro</strong>.
        Las dimensiones se desmoronan a tus pies.
        <br><br>
        <strong>Alineamiento Final: Camino de las Sombras (Poder absoluto)</strong>.
      `;
    } else {
      AudioSynth.playSFX('victory');
      title.innerText = "FINAL DEL EQUILIBRIO: LA CORONA GRIS";
      text.innerHTML = `
        Lord Varek es sellado de nuevo en las profundidades del Abismo. Los Cristales Elementales son devueltos a sus templos regionales.
        Ni la Luz absoluta ni la Sombra se imponen en el continente. <strong>${GameState.heroName}</strong> vigila desde las fronteras,
        asegurando que el velo místico se mantenga firme, balanceando las fuerzas de la creación.
        <br><br>
        <strong>Alineamiento Final: Camino del Equilibrio (Gris absoluto)</strong>.
      `;
    }
  }
};

// MOTOR DE EXPLORACIÓN DE MAPA 2D (TileMapEngine)
const TileMapEngine = {
  activeMap: [],
  playerX: 2,
  playerY: 2,
  playerDir: 'down',
  chestsOpened: {},
  npcsSpoken: {},
  bossDefeated: {},
  nextMoveTime: 0,
  stepsSinceLastBattle: 0,
  inDialogue: false,
  floatingTexts: [],
  addFloatingText(gridX, gridY, text, color) {
    this.floatingTexts.push({
      x: gridX * 16 + 8,
      y: gridY * 16 + 4,
      text: text,
      color: color,
      opacity: 1.0,
      life: 60
    });
  },

  // El diseño topológico de 35x35 (coincide con server.js)
  layoutStr: `
###################################
#_N________________################
#________.......###################
#____C___.......###################
##########_.....###################
##########_.....###################
##########_.....###################
##........_..................######
##..######_...#############..######
##..######_...#...........#..######
##..#....#_...#...#####...#..######
##..#.N..#_...#...#...#...#..######
##..######_...#...#.E.#...#..######
##..######_...#...#.P.#...#..######
##..######_...#...#####...#..######
##..######_...#...........#..######
##########_...#############..######
#........_..................#######
#..~~~~~~_..~~~~~~~~~~~~~~~~.######
#..~~~~~~_..~~~~~~~~~~~~~~~~.######
#........_..................#######
##########_...#############..######
##########_...#...........#..######
##........_...#...........#..######
##..######_...#...#####...#..######
##..#....#_...#...#...#...#..######
##..#.C..#_...#...#...#...#..######
##..######_...#...#...#...#..######
##........_...#...#...#...#..######
##########_...#...#...#...#########
##........_..................######
##..~~~~~~~~~~~~~~~~~~~~~~~~~~..###
##..~~~~~~~~~~~~~~~~~~~~~~~~~~..###
##..............................###
###################################
`.trim(),

  init(preserveCoordinates = false) {
    this.maps = [];
    const lines = this.layoutStr.split('\n');
    const formatted = [];
    for (let y = 0; y < 35; y++) {
      let l = lines[y] || "";
      l = l.padEnd(35, "#").substring(0, 35);
      formatted.push(l);
    }
    
    // Asignar los mapas de las 4 regiones
    for (let r = 0; r < 4; r++) {
      this.maps.push([...formatted]);
    }
    
    this.loadRegionMap(GameState.activeRegionIndex, preserveCoordinates);
  },

  loadRegionMap(regionIndex, preserveCoordinates = false) {
    this.activeMap = this.maps[regionIndex];
    if (!preserveCoordinates) {
      this.playerX = 2;
      this.playerY = 2;
      this.playerDir = 'down';
    }
    this.inDialogue = false;
    this.stepsSinceLastBattle = 0;
  },

  closeDialogue() {
    this.inDialogue = false;
    document.getElementById('adventure-decision-options').innerHTML = '';
    
    const region = StoryTeller.regions[GameState.activeRegionIndex];
    const container = document.getElementById('adventure-narrative-text');
    container.innerHTML = `
      <p style="color: var(--text-gold); font-family: 'Press Start 2P', monospace; font-size: 8px;">ZONA ACTIVA: ${region.name.toUpperCase()}</p>
      <p>Continúa explorando. Sigue el sendero pavimentado hacia el sur para llegar al Templo. ¡Cuidado con el césped/peligro!</p>
    `;
  },

  movePlayer(dx, dy) {
    if (this.inDialogue) return;
    
    const now = Date.now();
    if (now < this.nextMoveTime) return;
    this.nextMoveTime = now + 150; // Límite de movimiento (~6 fps)

    // Actualizar dirección primero
    if (dx > 0) this.playerDir = 'right';
    else if (dx < 0) this.playerDir = 'left';
    else if (dy > 0) this.playerDir = 'down';
    else if (dy < 0) this.playerDir = 'up';

    let targetX = this.playerX + dx;
    let targetY = this.playerY + dy;

    // Límites de mapa
    if (targetX < 0 || targetX >= 35 || targetY < 0 || targetY >= 35) return;

    // Verificar colisión física local (feedback inmediato)
    const nextTile = this.activeMap[targetY][targetX];
    if (nextTile === '#' || nextTile === '~') {
      // Intentó chocar con pared/agua profunda, reproducir sonido amortiguado
      AudioSynth.playTone(80, 'triangle', 0.05, 0.05);
      return;
    }

    // Si colisiona con un NPC o Cofre, activar interacción en lugar de pararse en él
    if (nextTile === 'N' || nextTile === 'C') {
      this.interact();
      return;
    }

    // Mover localmente para respuesta inmediata
    this.playerX = targetX;
    this.playerY = targetY;

    // Reproducir paso ligero
    AudioSynth.playTone(180, 'sine', 0.04, 0.02);

    // Enviar movimiento al servidor para validación y broadcast
    socket.emit('move', { dx, dy });
  },

  interact() {
    if (this.inDialogue) return;
    AudioSynth.playSFX('menu_select');
    socket.emit('interact');
  },

  // Arco de ataque visual: { x, y, dir, life, maxLife }
  attackArcs: [],
  addAttackArc(x, y, dir) {
    this.attackArcs.push({ x, y, dir, life: 12, maxLife: 12 });
  },

  drawMap() {
    const canvas = document.getElementById('map-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const region = GameState.activeRegionIndex;
    // Sin scroll de cámara - renderizado plano 40x40 (640x640 px, 16px/tile)
    const TILE = 16;

    // Animación cíclica global
    const waterFrame = Math.floor(gameTicks / 30) % 4;
    const portalFrame = Math.floor(gameTicks / 10) % 8;

    for (let y = 0; y < 35; y++) {
      for (let x = 0; x < 35; x++) {
        const char = this.activeMap[y][x];
        let tileSprite = null;

        if (char === '.' || char === '_') {
          tileSprite = SpriteGenerator.getGroundTile(region, char === '_');
        } else if (char === '#') {
          tileSprite = SpriteGenerator.getObstacleTile(region);
        } else if (char === '~') {
          tileSprite = SpriteGenerator.getWaterTile(region, waterFrame);
        } else {
          // Dibujar suelo debajo de interactuables
          tileSprite = SpriteGenerator.getGroundTile(region, char === 'N' || char === 'C');
        }

        if (tileSprite) {
          ctx.drawImage(tileSprite, x * TILE, y * TILE);
        }

        // Dibujar overlays
        if (char === 'C') {
          const isOpen = this.chestsOpened[`${region}_${x}_${y}`] || false;
          ctx.drawImage(SpriteGenerator.getChestTile(isOpen), x * TILE, y * TILE);
        } else if (char === 'N') {
          ctx.drawImage(SpriteGenerator.getNPCTile(), x * TILE, y * TILE);
        } else if (char === 'E') {
          ctx.drawImage(SpriteGenerator.getEntranceTile(region), x * TILE, y * TILE);
        } else if (char === 'P') {
          const isAct = this.bossDefeated[region] || false;
          ctx.drawImage(SpriteGenerator.getPortalTile(isAct, portalFrame), x * TILE, y * TILE);
        }
      }
    }

    // Dibujar arcos de ataque
    if (this.attackArcs) {
      this.attackArcs.forEach(arc => {
        const progress = 1 - (arc.life / arc.maxLife);
        const alpha = arc.life / arc.maxLife;
        const ax = arc.x * TILE + 8;
        const ay = arc.y * TILE + 8;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = '#feca57';
        ctx.lineWidth = 2;
        // Determinar offset según dirección
        let ex = ax, ey = ay;
        if (arc.dir === 'right') ex = ax + TILE;
        else if (arc.dir === 'left') ex = ax - TILE;
        else if (arc.dir === 'down') ey = ay + TILE;
        else if (arc.dir === 'up') ey = ay - TILE;
        // Arco de espada (curva)
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        const cx1 = ax + (ex - ax) * 0.3 + (arc.dir === 'up' || arc.dir === 'down' ? TILE * 0.6 : 0);
        const cy1 = ay + (ey - ay) * 0.3 + (arc.dir === 'left' || arc.dir === 'right' ? TILE * 0.6 : 0);
        ctx.quadraticCurveTo(cx1, cy1, ex, ey);
        ctx.stroke();
        // Destello en punta
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex, ey, 3 * alpha, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        arc.life--;
      });
      this.attackArcs = this.attackArcs.filter(a => a.life > 0);
    }

    // Dibujar otros jugadores en la misma región
    const now = Date.now();
    Object.values(GameState.otherPlayers).forEach(other => {
      if (other.region_index !== undefined && other.region_index !== region) return;
      const oSprite = SpriteGenerator.getHeroSprite(other.class || 'Guerrero', other.direction || 'down', visualFrame);
      if (oSprite) ctx.drawImage(oSprite, other.x * TILE, other.y * TILE);
      // Nombre sobre el sprite
      const nameColor = other.moralColor || '#54a0ff';
      ctx.save();
      ctx.font = 'bold 6px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      const nameWidth = ctx.measureText(other.name || '?').width;
      ctx.fillRect(other.x * TILE + 8 - nameWidth / 2 - 2, other.y * TILE - 10, nameWidth + 4, 8);
      ctx.fillStyle = nameColor;
      ctx.fillText(other.name || '?', other.x * TILE + 8, other.y * TILE - 3);
      // Chat bubble
      if (other.chatBubble && other.chatBubble.expireAt > now) {
        drawChatBubble(ctx, other.x * TILE + 8, other.y * TILE - 14, other.chatBubble.text);
      } else if (other.chatBubble && other.chatBubble.expireAt <= now) {
        other.chatBubble = null;
      }
      ctx.restore();
    });

    // Dibujar el jugador local
    const playerSprite = SpriteGenerator.getHeroSprite(GameState.heroClass, this.playerDir, visualFrame);
    ctx.drawImage(playerSprite, this.playerX * TILE, this.playerY * TILE);

    // Nombre del jugador local
    ctx.save();
    ctx.font = 'bold 6px monospace';
    ctx.textAlign = 'center';
    const myName = GameState.heroName || '?';
    const myNameWidth = ctx.measureText(myName).width;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(this.playerX * TILE + 8 - myNameWidth / 2 - 2, this.playerY * TILE - 10, myNameWidth + 4, 8);
    ctx.fillStyle = '#feca57';
    ctx.fillText(myName, this.playerX * TILE + 8, this.playerY * TILE - 3);
    // Mi burbuja de chat
    if (GameState.myChatBubble) {
      if (GameState.myChatBubble.expireAt > now) {
        drawChatBubble(ctx, this.playerX * TILE + 8, this.playerY * TILE - 14, GameState.myChatBubble.text);
      } else {
        GameState.myChatBubble = null;
      }
    }
    ctx.restore();

    // Dibujar monstruos en tiempo real
    if (GameState.monsters) {
      const enemyFrame = Math.floor(gameTicks / 10) % 8;
      GameState.monsters.forEach(monster => {
        if (monster.isDead) return;

        const mSprite = SpriteGenerator.getEnemySprite(monster.name, enemyFrame);
        if (mSprite) {
          ctx.drawImage(mSprite, monster.x * TILE - 8, monster.y * TILE - 16);
        }

        ctx.save();
        ctx.font = 'bold 5px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        const mName = `${monster.name} [Lvl ${monster.level}]`;
        const mNameWidth = ctx.measureText(mName).width;
        ctx.fillRect(monster.x * TILE + 8 - mNameWidth / 2 - 2, monster.y * TILE - 29, mNameWidth + 4, 7);
        ctx.fillStyle = monster.isBoss ? '#fca5a5' : '#ffffff';
        ctx.fillText(mName, monster.x * TILE + 8, monster.y * TILE - 24);

        // Barra de vida
        const barWidth = TILE;
        const barHeight = 2;
        const hpPerc = Math.max(0, monster.hp / monster.maxHp);
        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(monster.x * TILE, monster.y * TILE - 20, barWidth, barHeight);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(monster.x * TILE, monster.y * TILE - 20, barWidth * hpPerc, barHeight);
        ctx.restore();
      });
    }

    // Dibujar textos flotantes
    if (this.floatingTexts) {
      this.floatingTexts.forEach(ft => {
        ctx.save();
        ctx.globalAlpha = ft.opacity;
        ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        const w = ctx.measureText(ft.text).width;
        ctx.fillRect(ft.x - w / 2 - 2, ft.y - 7, w + 4, 9);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();

        ft.y -= 0.4;
        ft.opacity = ft.life / 60;
        ft.life--;
      });
      this.floatingTexts = this.floatingTexts.filter(ft => ft.life > 0);
    }
  }
};

// Dibuja burbuja de chat sobre un sprite
function drawChatBubble(ctx, cx, baseY, text) {
  const maxWidth = 80;
  const lineH = 8;
  const padding = 4;
  ctx.save();
  ctx.font = '6px monospace';
  // Wrap text
  const words = text.split(' ');
  const lines = [];
  let current = '';
  for (const w of words) {
    const test = current ? current + ' ' + w : w;
    if (ctx.measureText(test).width > maxWidth - padding * 2) {
      if (current) lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  const bubbleW = Math.min(maxWidth, Math.max(...lines.map(l => ctx.measureText(l).width)) + padding * 2);
  const bubbleH = lines.length * lineH + padding * 2;
  const bx = cx - bubbleW / 2;
  const by = baseY - bubbleH - 4;
  // Background
  ctx.fillStyle = 'rgba(11, 20, 53, 0.88)';
  ctx.strokeStyle = '#c5a85c';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(bx, by, bubbleW, bubbleH, 2) : ctx.rect(bx, by, bubbleW, bubbleH);
  ctx.fill();
  ctx.stroke();
  // Text lines
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  lines.forEach((line, i) => {
    ctx.fillText(line, cx, by + padding + (i + 1) * lineH - 1);
  });
  ctx.restore();
}

// MOTOR DE COMBATE POR TURNOS (CombatEngine)
const CombatEngine = {
  enemy: null,
  turn: 1,
  defending: false,
  enemyDefending: false,
  activeEffect: '',
  effectDuration: 0,
  heroState: 'walk',
  enemyState: 'walk',
  combatTicks: 0,

  startCombat(enemyData) {
    this.enemy = enemyData;
    this.turn = 1;
    this.defending = false;
    this.enemyDefending = false;
    this.activeEffect = '';
    this.effectDuration = 0;
    this.heroState = 'walk';
    this.enemyState = 'walk';
    this.combatTicks = 0;

    // Configurar paneles laterales iniciales
    this.setupCombatCanvases();

    const consoleLog = document.getElementById('combat-logs-console');
    consoleLog.innerHTML = `
      <div class="log-entry turn-header">¡COMIENZA EL COMBATE!</div>
      <div class="log-entry">Te enfrentas a <strong>${this.enemy.name}</strong> de nivel ${this.enemy.level}.</div>
    `;

    this.updateBattleUI();
  },

  setupCombatCanvases() {
    const enemySide = document.getElementById('enemy-battle-side');
    enemySide.innerHTML = `
      <div class="combatant-wrapper">
        <div class="combatant-sprite-container">
          <canvas id="enemy-combat-canvas" width="64" height="64" style="image-rendering: pixelated; width: 96px; height: 96px;"></canvas>
        </div>
        <div class="combatant-info">
          <h4>${this.enemy.name}</h4>
          <p>Nivel: ${this.enemy.level}</p>
          <div class="bar-container" style="margin-top: 4px;">
            <div id="enemy-hp-text" style="font-size: 7px; color: var(--text-gray); margin-bottom: 2px;">${this.enemy.hp}/${this.enemy.maxHp}</div>
            <div class="bar-bg" style="height: 6px;"><div id="enemy-hp-bar" class="bar-fill hp" style="width: 100%;"></div></div>
          </div>
        </div>
      </div>
    `;

    const heroSide = document.getElementById('hero-battle-side');
    heroSide.innerHTML = `
      <div class="combatant-wrapper">
        <div class="combatant-info">
          <h4>${GameState.heroName}</h4>
          <p>Nivel: ${GameState.level}</p>
          <div class="bar-container" style="margin-top: 4px;">
            <div id="hero-combat-hp-text" style="font-size: 7px; color: var(--text-gray); margin-bottom: 2px;">${GameState.hp}/${GameState.maxHp}</div>
            <div class="bar-bg" style="height: 6px;"><div id="hero-combat-hp-bar" class="bar-fill hp" style="width: ${(GameState.hp / GameState.maxHp) * 100}%;"></div></div>
          </div>
        </div>
        <div class="combatant-sprite-container">
          <canvas id="hero-combat-canvas" width="64" height="64" style="image-rendering: pixelated; width: 96px; height: 96px;"></canvas>
        </div>
      </div>
    `;
  },

  renderSprites() {
    this.combatTicks++;
    const frame = Math.floor(this.combatTicks / 10) % 8;

    // Héroe
    const hCanvas = document.getElementById('hero-combat-canvas');
    if (hCanvas) {
      const ctx = hCanvas.getContext('2d');
      ctx.clearRect(0, 0, 64, 64);
      
      let xOffset = 16;
      let yOffset = 24;
      
      if (this.heroState === 'attack') {
        xOffset = 24; // Mover hacia adelante
      } else if (this.heroState === 'hurt') {
        xOffset = 16 + Math.sin(this.combatTicks * 0.5) * 4; // Agitar
      }

      ctx.save();
      if (this.heroState === 'dead') {
        // Dibujar tumba
        ctx.fillStyle = '#64748b';
        ctx.fillRect(20, 24, 24, 32);
        ctx.fillStyle = '#475569';
        ctx.strokeRect(20, 24, 24, 32);
        ctx.fillStyle = '#1e293b';
        ctx.font = '8px monospace';
        ctx.fillText('R.I.P', 25, 42);
      } else {
        const sprite = SpriteGenerator.getHeroSprite(GameState.heroClass, 'right', frame);
        ctx.drawImage(sprite, 0, 0, 16, 16, xOffset, yOffset, 32, 32);

        // Tintar de rojo si sufre daño
        if (this.heroState === 'hurt') {
          ctx.globalCompositeOperation = 'source-atop';
          ctx.fillStyle = 'rgba(239, 68, 68, 0.4)';
          ctx.fillRect(xOffset, yOffset, 32, 32);
        }
      }
      ctx.restore();
    }

    // Enemigo
    const eCanvas = document.getElementById('enemy-combat-canvas');
    if (eCanvas) {
      const ctx = eCanvas.getContext('2d');
      ctx.clearRect(0, 0, 64, 64);

      let xOffset = 16;
      let yOffset = 16;

      if (this.enemyState === 'attack') {
        xOffset = 8; // Mover adelante
      } else if (this.enemyState === 'hurt') {
        xOffset = 16 + Math.sin(this.combatTicks * 0.5) * 4;
      }

      ctx.save();
      if (this.enemyState === 'dead') {
        ctx.globalAlpha = Math.max(0, 1 - (this.combatTicks % 30) / 30); // Desvanecer
      }

      const sprite = SpriteGenerator.getEnemySprite(this.enemy.name, frame);
      if (sprite) {
        ctx.drawImage(sprite, 0, 0, 32, 32, xOffset, yOffset, 32, 32);
      }

      if (this.enemyState === 'hurt') {
        ctx.globalCompositeOperation = 'source-atop';
        ctx.fillStyle = 'rgba(239, 68, 68, 0.4)';
        ctx.fillRect(xOffset, yOffset, 32, 32);
      }
      ctx.restore();
    }
  },

  updateBattleUI() {
    // Dibujar HP
    const eHpBar = document.getElementById('enemy-hp-bar');
    const eHpTxt = document.getElementById('enemy-hp-text');
    if (eHpBar) eHpBar.style.width = `${(this.enemy.hp / this.enemy.maxHp) * 100}%`;
    if (eHpTxt) eHpTxt.innerText = `${this.enemy.hp}/${this.enemy.maxHp}`;

    const hHpBar = document.getElementById('hero-combat-hp-bar');
    const hHpTxt = document.getElementById('hero-combat-hp-text');
    if (hHpBar) hHpBar.style.width = `${(GameState.hp / GameState.maxHp) * 100}%`;
    if (hHpTxt) hHpTxt.innerText = `${GameState.hp}/${GameState.maxHp}`;

    this.renderASCIITable();
    this.renderCombatCommands();
  },

  renderASCIITable() {
    const tableContainer = document.getElementById('ascii-status-table');
    if (!tableContainer) return;
    
    // Column content width (excluding internal spaces and borders)
    const COL_WIDTH = 34;
    
    // Formatter function to create aligned side-by-side cells
    const padLine = (leftText, rightText) => {
      const leftPadded = leftText.padEnd(COL_WIDTH, ' ');
      const rightPadded = rightText.padEnd(COL_WIDTH, ' ');
      return `│ ${leftPadded} │ ${rightPadded} │`;
    };

    const headerLine = padLine('PARTY', 'ENEMIES');
    
    const heroNameWithIcon = GameState.heroName + " (" + ClassesData[GameState.heroClass].icon + ")";
    const nameLine = padLine(`Nombre: ${heroNameWithIcon}`, `Nombre: ${this.enemy.name}`);
    const hpLine = padLine(`HP: ${GameState.hp}/${GameState.maxHp}`, `HP: ${this.enemy.hp}/${this.enemy.maxHp}`);
    
    const formatMp = (mp, maxMp) => {
      if (mp === undefined) return '--/--';
      if (maxMp === undefined || isNaN(maxMp)) return `${mp}/--`;
      return `${mp}/${maxMp}`;
    };
    const mpLine = padLine(`MP: ${formatMp(GameState.mp, GameState.maxMp)}`, `MP: ${formatMp(this.enemy.mp, this.enemy.maxMp)}`);

    const turnText = `[ TURNO ${String(this.turn).padStart(2, '0')} ]`;
    const totalBorderWidth = 2 * COL_WIDTH + 7; // 75 chars
    const leftBorderWidth = Math.floor((totalBorderWidth - turnText.length) / 2) - 1;
    const rightBorderWidth = totalBorderWidth - turnText.length - leftBorderWidth - 2;

    const topBorder = '┌' + '─'.repeat(leftBorderWidth) + turnText + '─'.repeat(rightBorderWidth) + '┐';
    const midBorder = '├' + '─'.repeat(COL_WIDTH + 2) + '┼' + '─'.repeat(COL_WIDTH + 2) + '┤';
    const botBorder = '└' + '─'.repeat(COL_WIDTH + 2) + '┴' + '─'.repeat(COL_WIDTH + 2) + '┘';

    const table = [
      topBorder,
      headerLine,
      midBorder,
      nameLine,
      hpLine,
      mpLine,
      botBorder
    ].join('\n');
    
    tableContainer.textContent = table;
  },

  renderCombatCommands() {
    if (GameState.hp <= 0 || this.enemy.hp <= 0) return;
    const buttons = document.querySelectorAll('.btn-command');
    buttons.forEach(btn => btn.disabled = false);
  },

  triggerDamagePopup(amount, targetSide, isHeal = false) {
    const parent = document.getElementById('game-container');
    const popup = document.createElement('div');
    popup.className = `damage-popup ${isHeal ? 'heal' : ''}`;
    popup.innerText = isHeal ? `+${amount}` : `-${amount}`;
    
    if (targetSide === 'hero') {
      popup.style.top = '220px';
      popup.style.right = '200px';
    } else {
      popup.style.top = '220px';
      popup.style.left = '200px';
    }

    parent.appendChild(popup);
    setTimeout(() => popup.remove(), 800);
  },

  addLog(msg, type = '') {
    const consoleLog = document.getElementById('combat-logs-console');
    if (!consoleLog) return;
    const log = document.createElement('div');
    log.className = `log-entry ${type}`;
    log.innerHTML = msg;
    consoleLog.appendChild(log);
    consoleLog.scrollTop = consoleLog.scrollHeight;
  },

  executeAction(option, detail = null) {
    if (GameState.hp <= 0 || this.enemy.hp <= 0) return;

    AudioSynth.playSFX('menu_click');

    const buttons = document.querySelectorAll('.btn-command');
    buttons.forEach(btn => btn.disabled = true);

    this.addLog(`<br><strong style="color: var(--text-gold);">[Turno ${this.turn}] Tu Acción</strong>`, 'turn-header');

    if (option === 'attack') {
      this.heroState = 'attack';
      setTimeout(() => this.heroState = 'walk', 500);

      const baseDmg = GameState.stats.ATK;
      const targetDef = this.enemyDefending ? this.enemy.def * 2 : this.enemy.def;
      const rawDmg = Math.max(1, baseDmg - targetDef);
      const variance = (Math.random() * 0.2) - 0.1;
      const finalDmg = Math.round(rawDmg * (1 + variance));

      this.enemy.hp = Math.max(0, this.enemy.hp - finalDmg);
      
      AudioSynth.playSFX('attack_hit');
      this.enemyState = 'hurt';
      setTimeout(() => { if (this.enemy.hp > 0) this.enemyState = 'walk'; }, 400);

      this.triggerDamagePopup(finalDmg, 'enemy');
      this.addLog(`Cecil atacó físicamente. Daño: <strong>${finalDmg}</strong>.`, 'damage');
      
      if (!GameState.mastery['Ataque Básico']) GameState.mastery['Ataque Básico'] = 0;
      GameState.mastery['Ataque Básico']++;

      this.checkCombatStatus();

    } else if (option === 'skill') {
      const skill = detail;
      if (GameState.mp < skill.cost) {
        this.addLog(`¡No tienes suficiente MP para usar ${skill.name}!`, 'buff');
        this.checkCombatStatus();
        return;
      }

      GameState.mp -= skill.cost;
      
      if (!GameState.mastery[skill.name]) GameState.mastery[skill.name] = 0;
      GameState.mastery[skill.name]++;
      const hasMastery = GameState.mastery[skill.name] >= 50;
      const masteryMult = hasMastery ? 1.2 : 1.0;

      if (skill.heal) {
        this.heroState = 'attack';
        AudioSynth.playSFX('heal');
        setTimeout(() => this.heroState = 'walk', 500);

        const baseHeal = GameState.stats.MAG * skill.mult * masteryMult;
        const finalHeal = Math.round(baseHeal * (1 + (Math.random() * 0.2 - 0.1)));
        GameState.hp = Math.min(GameState.maxHp, GameState.hp + finalHeal);

        this.triggerDamagePopup(finalHeal, 'hero', true);
        this.addLog(`Cecil usó <strong>${skill.name}</strong>. Sana <strong>+${finalHeal} HP</strong>.`, 'heal');
      } else if (skill.type === 'buff') {
        AudioSynth.playSFX('heal');
        this.activeEffect = skill.name;
        this.effectDuration = skill.duration;
        
        if (skill.name === 'Escudo de Hierro' || skill.name === 'Barrera Mágica') {
          GameState.stats.DEF += skill.value;
          this.addLog(`Cecil usó <strong>${skill.name}</strong>. Defensa +${skill.value} por ${skill.duration} turnos.`, 'buff');
        } else if (skill.name === 'Furia Berserker') {
          GameState.stats.ATK += skill.value;
          GameState.stats.DEF -= 5;
          this.addLog(`Cecil usó <strong>${skill.name}</strong>. ATK +${skill.value}, DEF -5 por ${skill.duration} turnos.`, 'buff');
        }
      } else {
        this.heroState = 'attack';
        AudioSynth.playSFX('magic_cast');
        setTimeout(() => this.heroState = 'walk', 500);

        const statSource = skill.magical ? GameState.stats.MAG : GameState.stats.ATK;
        const baseDmg = statSource * skill.mult * masteryMult;
        const targetDef = this.enemyDefending ? this.enemy.def * 2 : this.enemy.def;
        const rawDmg = Math.max(1, baseDmg - targetDef);
        const finalDmg = Math.round(rawDmg * (1 + (Math.random() * 0.2 - 0.1)));

        this.enemy.hp = Math.max(0, this.enemy.hp - finalDmg);
        this.enemyState = 'hurt';
        setTimeout(() => { if (this.enemy.hp > 0) this.enemyState = 'walk'; }, 400);

        this.triggerDamagePopup(finalDmg, 'enemy');
        this.addLog(`Cecil desató <strong>${skill.name}</strong>. Daño infligido: <strong>${finalDmg}</strong>.`, 'damage');
        
        if (skill.status === 'Veneno') {
          this.addLog(`¡El enemigo ha sido infundido con veneno!`, 'buff');
        }
      }

      this.checkCombatStatus();

    } else if (option === 'item') {
      const item = detail;
      item.count--;
      AudioSynth.playSFX('heal');

      if (item.effect === 'HealHP') {
        GameState.hp = Math.min(GameState.maxHp, GameState.hp + item.value);
        this.triggerDamagePopup(item.value, 'hero', true);
        this.addLog(`Cecil usó <strong>${item.name}</strong>. Restaura <strong>+${item.value} HP</strong>.`, 'heal');
      } else if (item.effect === 'HealMP') {
        GameState.mp = Math.min(GameState.maxMp, GameState.mp + item.value);
        this.addLog(`Cecil usó <strong>${item.name}</strong>. Restaura <strong>+${item.value} MP</strong>.`, 'heal');
      } else if (item.effect === 'Revive') {
        // En combate no puedes usar pluma fénix si estás vivo
        this.addLog(`Cecil lanzó la Pluma de Fénix al aire. No hizo efecto.`, 'buff');
      }

      this.checkCombatStatus();

    } else if (option === 'defend') {
      AudioSynth.playSFX('defend');
      this.defending = true;
      this.addLog(`Cecil se cubre con su guardia. Recibirá daño reducido en el siguiente turno.`, 'buff');
      this.checkCombatStatus();

    } else if (option === 'run') {
      AudioSynth.playSFX('run');
      if (this.enemy.isBoss) {
        this.addLog(`¡No puedes escapar de una pelea contra un Jefe de Región!`, 'buff');
        this.checkCombatStatus();
      } else {
        this.addLog(`¡Huiste del combate con éxito!`, 'buff');
        setTimeout(() => {
          AudioSynth.stopBGM();
          document.getElementById('combat-screen').classList.remove('active');
          document.getElementById('adventure-screen').classList.add('active');
          AudioSynth.playBGM('exploration');
        }, 1500);
      }
    }
  },

  checkCombatStatus() {
    this.updateBattleUI();

    if (this.enemy.hp <= 0) {
      this.enemyState = 'dead';
      this.addLog(`<strong>¡El enemigo ha sido derrotado!</strong>`, 'heal');
      setTimeout(() => {
        StoryTeller.postCombatVictory();
      }, 1500);
      return;
    }

    // Turno del enemigo
    setTimeout(() => {
      this.executeEnemyTurn();
    }, 1500);
  },

  executeEnemyTurn() {
    if (GameState.hp <= 0 || this.enemy.hp <= 0) return;

    this.addLog(`<br><strong style="color: #f87171;">[Turno ${this.turn}] Acción Enemiga</strong>`, 'turn-header');
    
    let isAttacking = true;
    let isHealing = false;

    if (this.enemy.isBoss && this.enemy.hp < this.enemy.maxHp * 0.3 && this.enemy.mp >= 15) {
      isHealing = true;
      isAttacking = false;
    }

    if (isHealing) {
      this.enemyState = 'attack';
      AudioSynth.playSFX('heal');
      setTimeout(() => this.enemyState = 'walk', 500);

      const healVal = Math.round(this.enemy.level * 40);
      this.enemy.hp = Math.min(this.enemy.maxHp, this.enemy.hp + healVal);
      this.enemy.mp -= 15;
      
      this.triggerDamagePopup(healVal, 'enemy', true);
      this.addLog(`El Jefe canalizó magia vital para curarse <strong>+${healVal} HP</strong>.`, 'heal');
    } else {
      this.enemyState = 'attack';
      AudioSynth.playSFX('attack_hit');
      setTimeout(() => this.enemyState = 'walk', 500);

      const targetDef = this.defending ? GameState.stats.DEF * 2.5 : GameState.stats.DEF;
      const rawDmg = Math.max(1, this.enemy.atk - targetDef);
      const variance = (Math.random() * 0.2) - 0.1;
      const finalDmg = Math.round(rawDmg * (1 + variance));

      GameState.hp = Math.max(0, GameState.hp - finalDmg);
      
      this.heroState = 'hurt';
      setTimeout(() => { if (GameState.hp > 0) this.heroState = 'walk'; }, 400);

      this.triggerDamagePopup(finalDmg, 'hero');
      this.addLog(`El enemigo golpeó a Cecil. Daño recibido: <strong>${finalDmg}</strong>.`, 'damage');
    }

    this.defending = false;

    if (this.effectDuration > 0) {
      this.effectDuration--;
      if (this.effectDuration === 0) {
        this.addLog(`El efecto de ${this.activeEffect} ha expirado.`, 'buff');
        if (this.activeEffect === 'Escudo de Hierro' || this.activeEffect === 'Barrera Mágica') {
          GameState.stats.DEF -= 10;
        } else if (this.activeEffect === 'Furia Berserker') {
          GameState.stats.ATK -= 15;
          GameState.stats.DEF += 5;
        }
        this.activeEffect = '';
      }
    }

    this.turn++;
    this.updateBattleUI();

    if (GameState.hp <= 0) {
      this.heroState = 'dead';
      this.addLog(`<strong>¡Cecil ha sido derrotado!</strong>`, 'damage');
      setTimeout(() => {
        this.triggerGameOver();
      }, 1500);
    } else {
      const buttons = document.querySelectorAll('.btn-command');
      buttons.forEach(btn => btn.disabled = false);
    }
  },

  triggerGameOver() {
    AudioSynth.stopBGM();
    AudioSynth.playSFX('game_over');
    document.getElementById('combat-screen').classList.remove('active');
    const endScreen = document.getElementById('ending-screen');
    endScreen.classList.add('active');

    const title = document.getElementById('ending-title');
    const text = document.getElementById('ending-text');

    title.innerText = "¡FIN DEL JUEGO (GAME OVER)!";
    text.innerHTML = `
      Tu héroe ha caído en batalla ante la furia del guardián elemental. Los Cristales han quedado expuestos,
      y Lord Varek ha logrado derrumbar el velo entre el mundo terrenal y el Abismo para siempre...
      <br><br>
      Puedes volver a intentarlo y cambiar tu estrategia.
    `;
  }
};

// GESTIÓN DE PROGRESIÓN (EXPERIENCIA Y SUBIDAS DE NIVEL)
function addExperience(amount) {
  GameState.xp += amount;
  if (GameState.xp >= GameState.maxXp) {
    triggerLevelUp();
  }
}

function triggerLevelUp() {
  AudioSynth.playSFX('level_up');
  GameState.level++;
  GameState.xp -= GameState.maxXp;
  GameState.maxXp = Math.round(GameState.maxXp * 1.5);
  
  GameState.maxHp = Math.round(GameState.maxHp * 1.1);
  GameState.hp = GameState.maxHp;
  GameState.maxMp = Math.round(GameState.maxMp * 1.08);
  GameState.mp = GameState.maxMp;

  const modal = document.getElementById('level-up-modal');
  modal.style.display = 'flex';

  if (GameState.level % 5 === 0) {
    const classData = ClassesData[GameState.heroClass];
    const unlockedIndex = Math.min(2, Math.floor(GameState.level / 5) - 1);
    const newSkill = classData.activeSkills[unlockedIndex];
    if (newSkill && !GameState.skillsUnlocked.includes(newSkill.name)) {
      GameState.skillsUnlocked.push(newSkill.name);
      document.getElementById('levelup-desc').innerHTML += `<br><span style="color: #2ed573;">¡Nueva habilidad desbloqueada: <strong>${newSkill.name}</strong>!</span>`;
    }
  }

  if (GameState.level === 20 && !GameState.subclassSelected) {
    triggerSubclassSelection();
  }
}

function triggerSubclassSelection() {
  const modal = document.getElementById('level-up-modal');
  modal.style.display = 'flex';
  
  const choicesBox = document.querySelector('.level-up-stats-choices');
  choicesBox.innerHTML = ''; 

  const title = document.getElementById('levelup-title');
  title.innerText = "¡PROMOCIÓN DE CLASE (LVL 20)!";

  const desc = document.getElementById('levelup-desc');
  desc.innerHTML = "Elige tu subclase avanzada. Desbloquearás una habilidad máxima destructiva.";

  const options = ClassesData[GameState.heroClass].subclasses;
  for (const [subclass, data] of Object.entries(options)) {
    const btn = document.createElement('button');
    btn.className = 'btn-stat-choice';
    btn.innerHTML = `<span>${subclass.toUpperCase()}</span><span>Elegir</span>`;
    btn.onclick = () => {
      GameState.subclassSelected = subclass;
      GameState.stats.ATK += 15;
      GameState.stats.DEF += 10;
      GameState.stats.MAG += 10;
      modal.style.display = 'none';
      
      updateAdventureUI();
      AudioSynth.playSFX('level_up');
      GameState.saveGame();
    };
    choicesBox.appendChild(btn);
  }
}

function addInventoryItem(name, count) {
  const item = GameState.inventory.find(i => i.name === name);
  if (item) {
    item.count += count;
  } else {
    GameState.inventory.push({ name, count, effect: 'HealHP', value: 100, desc: 'Objeto de botín.' });
  }
}

// ACTUALIZACIÓN DE LA UI DE AVENTURA
function updateAdventureUI() {
  document.getElementById('hero-name-display').innerText = GameState.heroName;
  
  let classStr = GameState.heroClass;
  if (GameState.subclassSelected) {
    classStr += ` (${GameState.subclassSelected})`;
  }
  document.getElementById('hero-class-level').innerText = `${classStr} Nivel ${GameState.level}`;

  // Dibujar avatar HUD en canvas de HUD
  const hudCanvas = document.getElementById('hero-hud-canvas');
  if (hudCanvas) {
    const ctx = hudCanvas.getContext('2d');
    ctx.clearRect(0, 0, 32, 32);
    const sprite = SpriteGenerator.getHeroSprite(GameState.heroClass, 'down', 0);
    ctx.drawImage(sprite, 0, 0, 16, 16, 0, 0, 32, 32);
  }

  // Barras
  document.getElementById('hero-hp-text').innerText = `${GameState.hp}/${GameState.maxHp}`;
  document.getElementById('hero-hp-bar').style.width = `${(GameState.hp / GameState.maxHp) * 100}%`;
  
  document.getElementById('hero-mp-text').innerText = `${GameState.mp}/${GameState.maxMp}`;
  document.getElementById('hero-mp-bar').style.width = `${(GameState.mp / GameState.maxMp) * 100}%`;

  document.getElementById('hero-xp-text').innerText = `${GameState.xp}/${GameState.maxXp}`;
  document.getElementById('hero-xp-bar').style.width = `${(GameState.xp / GameState.maxXp) * 100}%`;

  // Stats Grid
  const statsDisplay = document.getElementById('hero-stats-display');
  statsDisplay.innerHTML = '';
  for (const [stat, val] of Object.entries(GameState.stats)) {
    const row = document.createElement('div');
    row.className = 'stat-row';
    row.innerHTML = `<span>${stat}:</span><span>${val}</span>`;
    statsDisplay.appendChild(row);
  }

  // Gear Display con botones de desequipar
  const gearDisplay = document.getElementById('hero-gear-display');
  const gearSlots = [
    { key: 'weapon', icon: '⚔️', label: 'Arma' },
    { key: 'armor', icon: '🛡️', label: 'Armadura' },
    { key: 'accessory', icon: '💍', label: 'Accesorio' }
  ];
  gearDisplay.innerHTML = '';
  gearSlots.forEach(({ key, icon, label }) => {
    const val = GameState.gear[key] || 'Ninguna';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;font-size:10px;';
    row.innerHTML = `
      <span style="color:var(--text-gray);">${icon} ${label}: <span style="color:#e2e8f0;">${val}</span></span>
      ${val !== 'Ninguna' ? `<button class="btn-use-item" style="font-size:8px;padding:2px 4px;" onclick="unequipItem('${key}')">Sacar</button>` : ''}
    `;
    gearDisplay.appendChild(row);
  });

  // Inventory Display: gear items -> Equipar, consumibles -> Usar
  const gearKeywords = ['ATK', 'DEF', 'MAG', 'SPD', 'LCK'];
  const inventoryDisplay = document.getElementById('hero-inventory-display');
  inventoryDisplay.innerHTML = '';
  GameState.inventory.forEach(item => {
    const isGear = gearKeywords.some(k => item.name.includes(k));
    const row = document.createElement('div');
    row.className = 'inventory-item-row';
    row.style.display = 'flex';
    row.style.justifyContent = 'space-between';
    row.style.alignItems = 'center';
    row.style.marginBottom = '6px';
    const btn = isGear
      ? `<button class="btn-use-item" style="background:rgba(74,222,128,0.15);border-color:#4ade80;font-size:8px;padding:2px 4px;" onclick="equipItem('${item.name}')">Equipar</button>`
      : `<button class="btn-use-item" onclick="useItem('${item.name}')">Usar</button>`;
    row.innerHTML = `
      <span>${isGear ? '⚔️' : '📦'} ${item.name} x${item.count}</span>
      ${btn}
    `;
    inventoryDisplay.appendChild(row);
  });

  // Alignment Bars
  const maxVal = Math.max(10, GameState.moral.light + GameState.moral.balance + GameState.moral.shadow);
  document.getElementById('moral-light-bar').style.width = `${(GameState.moral.light / maxVal) * 100}%`;
  document.getElementById('moral-balance-bar').style.width = `${(GameState.moral.balance / maxVal) * 100}%`;
  document.getElementById('moral-shadow-bar').style.width = `${(GameState.moral.shadow / maxVal) * 100}%`;
}

// BUCLE GENERAL DE RENDERING Y ANIMACIÓN (60 FPS)
let gameTicks = 0;
let visualFrame = 0;

function gameAnimationLoop() {
  gameTicks++;
  
  // Cambiar de frame cada 8 ticks (~130ms por frame)
  if (gameTicks % 8 === 0) {
    visualFrame = (visualFrame + 1) % 8;
  }

  const adventureActive = document.getElementById('adventure-screen').classList.contains('active');
  const creationActive = document.getElementById('character-creation').classList.contains('active');
  const combatActive = document.getElementById('combat-screen').classList.contains('active');
  const selectionActive = document.getElementById('character-selection').classList.contains('active');

  if (adventureActive) {
    TileMapEngine.drawMap();
  } else if (creationActive) {
    drawCreationPreview();
  } else if (selectionActive) {
    drawSelectionPreview();
  } else if (combatActive) {
    CombatEngine.renderSprites();
  }

  requestAnimationFrame(gameAnimationLoop);
}

function drawCreationPreview() {
  const canvas = document.getElementById('preview-sprite-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 48, 48);

  const selectedCard = document.querySelector('.class-card.selected');
  if (!selectedCard) return;
  const className = selectedCard.dataset.class;

  // Animar al héroe caminando de frente en el panel de creación
  const sprite = SpriteGenerator.getHeroSprite(className, 'down', visualFrame);
  ctx.drawImage(sprite, 0, 0, 16, 16, 0, 0, 48, 48);
}

function drawSelectionPreview() {
  const canvases = document.querySelectorAll('.selection-sprite-canvas');
  canvases.forEach(canvas => {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 48, 48);
    const className = canvas.dataset.class;
    const sprite = SpriteGenerator.getHeroSprite(className, 'down', visualFrame);
    ctx.drawImage(sprite, 0, 0, 16, 16, 0, 0, 48, 48);
  });
}

function renderCharacterSelectionList(players) {
  const container = document.getElementById('character-list');
  container.innerHTML = '';
  
  const playersList = players || [];
  
  // Actualizar contador de slots en la interfaz
  const slotCountEl = document.getElementById('char-slot-count');
  if (slotCountEl) {
    slotCountEl.innerText = `Slots: ${playersList.length} / 3`;
  }

  // Habilitar o deshabilitar botón de volver en la creación
  const btnBackCreation = document.getElementById('btn-back-creation');
  if (btnBackCreation) {
    if (playersList.length > 0) {
      btnBackCreation.style.display = 'block';
    } else {
      btnBackCreation.style.display = 'none';
    }
  }
  
  // Habilitar o deshabilitar botón de creación de nuevo héroe según el límite (3 slots)
  const btnCreateNewHero = document.getElementById('btn-create-new-hero');
  if (btnCreateNewHero) {
    if (playersList.length >= 3) {
      btnCreateNewHero.disabled = true;
      btnCreateNewHero.classList.add('disabled');
    } else {
      btnCreateNewHero.disabled = false;
      btnCreateNewHero.classList.remove('disabled');
    }
  }

  // Controlar botón de jugar si no hay personajes
  const playBtn = document.getElementById('btn-play-character');
  if (playBtn) {
    if (playersList.length === 0) {
      playBtn.disabled = true;
      playBtn.classList.add('disabled');
      playBtn.dataset.playerId = '';
    }
  }

  // Seleccionar el primer personaje por defecto si hay alguno
  const selectedPlayerId = playersList.length > 0 ? playersList[0].id : '';
  
  // Renderizar exactamente 3 slots de personajes (llenados de izquierda a derecha)
  for (let i = 0; i < 3; i++) {
    if (i < playersList.length) {
      const player = playersList[i];
      const card = document.createElement('div');
      card.className = `character-card${i === 0 ? ' selected' : ''}`;
      card.dataset.playerId = player.id;
      
      // Crear maquetación HTML con botón individual de eliminar
      card.innerHTML = `
        <button class="btn-delete-char" title="Eliminar héroe">🗑️</button>
        <div class="character-card-sprite">
          <canvas class="selection-sprite-canvas" data-class="${player.class}" width="48" height="48" style="image-rendering: pixelated;"></canvas>
        </div>
        <div class="character-card-name">${player.name}</div>
        <div class="character-card-class">${player.class}</div>
        <div class="character-card-level">Nivel ${player.level}</div>
        <div class="character-card-stats">
          <div class="character-card-stat"><span>HP:</span><span>${player.max_hp}</span></div>
          <div class="character-card-stat"><span>MP:</span><span>${player.max_mp}</span></div>
          <div class="character-card-stat"><span>ATK:</span><span>${player.atk}</span></div>
          <div class="character-card-stat"><span>DEF:</span><span>${player.def}</span></div>
          <div class="character-card-stat"><span>MAG:</span><span>${player.mag}</span></div>
          <div class="character-card-stat"><span>SPD:</span><span>${player.spd}</span></div>
          <div class="character-card-stat"><span>LCK:</span><span>${player.lck}</span></div>
          <div class="character-card-stat"><span>ORO:</span><span>${player.gold}</span></div>
        </div>
      `;
      
      // Configurar evento de eliminación con captcha escrito en modal JRPG
      const deleteBtn = card.querySelector('.btn-delete-char');
      if (deleteBtn) {
        deleteBtn.onclick = (e) => {
          e.stopPropagation(); // Evitar seleccionar la tarjeta al hacer clic en borrar
          AudioSynth.playSFX('menu_click');
          
          const modal = document.getElementById('delete-confirm-modal');
          const modalDesc = document.getElementById('delete-modal-desc');
          const captchaCodeEl = document.getElementById('delete-captcha-code');
          const captchaInput = document.getElementById('delete-captcha-input');
          const modalError = document.getElementById('delete-modal-error');
          const btnCancel = document.getElementById('btn-delete-cancel');
          const btnConfirm = document.getElementById('btn-delete-confirm');
          
          if (!modal || !modalDesc || !captchaCodeEl || !captchaInput || !modalError || !btnCancel || !btnConfirm) {
            // Fallback al prompt nativo si falta algún elemento del DOM
            const captcha = Math.random().toString(36).substring(2, 7).toUpperCase();
            const response = prompt(
              `¿Estás seguro de que deseas eliminar al héroe "${player.name}"?\nEsta acción no se puede deshacer.\n\nEscribe el siguiente captcha para confirmar: ${captcha}`
            );
            if (response === captcha) {
              AudioSynth.playSFX('menu_select');
              // Hacer desaparecer visualmente la tarjeta del personaje inmediatamente al acertar el captcha
              const cardEl = document.querySelector(`.character-card[data-player-id="${player.id}"]`);
              if (cardEl) {
                cardEl.style.opacity = '0';
                cardEl.style.transform = 'scale(0.8)';
                cardEl.style.transition = 'all 0.3s ease';
                cardEl.style.pointerEvents = 'none';
              }
              socket.emit('delete_character', { playerId: player.id });
            } else if (response !== null) {
              showJRPGAlert('Captcha incorrecto. Eliminación cancelada.', 'ERROR');
            }
            return;
          }
          
          // Generar captcha aleatorio alfanumérico de 5 caracteres en mayúsculas
          const captcha = Math.random().toString(36).substring(2, 7).toUpperCase();
          
          // Configurar el modal
          modalDesc.innerText = `¿Estás seguro de que deseas eliminar al héroe "${player.name}"?\nEsta acción no se puede deshacer.`;
          captchaCodeEl.innerText = captcha;
          captchaInput.value = '';
          modalError.style.display = 'none';
          modal.style.display = 'flex';
          captchaInput.focus();
          
          // Manejar tecla Escape
          const handleEscape = (ev) => {
            if (ev.key === 'Escape') {
              btnCancel.click();
            }
          };
          window.addEventListener('keydown', handleEscape);
          
          // Manejar eventos
          btnCancel.onclick = () => {
            AudioSynth.playSFX('menu_click');
            modal.style.display = 'none';
            window.removeEventListener('keydown', handleEscape);
          };
          
          btnConfirm.onclick = () => {
            const enteredVal = captchaInput.value.trim().toUpperCase();
            if (enteredVal === captcha) {
              AudioSynth.playSFX('menu_select');
              modal.style.display = 'none';
              window.removeEventListener('keydown', handleEscape);
              // Hacer desaparecer visualmente la tarjeta del personaje inmediatamente al acertar el captcha
              const cardEl = document.querySelector(`.character-card[data-player-id="${player.id}"]`);
              if (cardEl) {
                cardEl.style.opacity = '0';
                cardEl.style.transform = 'scale(0.8)';
                cardEl.style.transition = 'all 0.3s ease';
                cardEl.style.pointerEvents = 'none';
              }
              socket.emit('delete_character', { playerId: player.id });
            } else {
              AudioSynth.playSFX('menu_click');
              modalError.style.display = 'block';
              captchaInput.value = '';
              captchaInput.focus();
            }
          };

          // Permitir confirmar presionando Enter en el input
          captchaInput.onkeydown = (ev) => {
            if (ev.key === 'Enter') {
              btnConfirm.click();
            }
          };
        };
      }
      
      card.addEventListener('click', () => {
        // Sonido de selección
        AudioSynth.playSFX('menu_select');
        
        // Cambiar selección en la UI
        document.querySelectorAll('.character-card').forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        
        // Actualizar ID seleccionado y habilitar botón de jugar
        if (playBtn) {
          playBtn.disabled = false;
          playBtn.classList.remove('disabled');
          playBtn.dataset.playerId = player.id;
        }
      });
      
      container.appendChild(card);
    } else {
      // Slot vacío deshabilitado
      const card = document.createElement('div');
      card.className = 'character-card empty';
      card.innerHTML = `
        <div class="character-card-empty-inner">
          <div class="empty-slot-icon">🔒</div>
          <div class="empty-slot-title">SLOT VACÍO</div>
        </div>
      `;
      container.appendChild(card);
    }
  }
  
  // Configurar ID inicial en el botón de jugar
  if (playBtn && playersList.length > 0) {
    playBtn.disabled = false;
    playBtn.classList.remove('disabled');
    playBtn.dataset.playerId = selectedPlayerId;
  }
}

// =============================================
// EVENTOS DE SOCKET.IO - INTEGRACIÓN MMORPG
// =============================================

// LOGIN RESPONSE
socket.on('login_response', (res) => {
  const authMsg = document.getElementById('auth-message');
  if (res.success) {
    authMsg.style.color = '#2ed573';
    authMsg.textContent = '¡Sesión iniciada! Cargando personajes...';
    
    // Ocultar pantalla de título
    document.getElementById('title-screen').classList.remove('active');
    
    if (res.players && res.players.length > 0) {
      // Ir a la pantalla de selección de personajes
      document.getElementById('character-selection').classList.add('active');
      renderCharacterSelectionList(res.players);
      AudioSynth.playBGM('exploration');
    } else {
      // Ir a la pantalla de creación de héroe
      document.getElementById('character-creation').classList.add('active');
      AudioSynth.playBGM('exploration');
    }
  } else {
    authMsg.style.color = '#ff6b6b';
    authMsg.textContent = res.error || 'Credenciales incorrectas.';
  }
});

// SELECT CHARACTER RESPONSE
socket.on('select_character_response', (res) => {
  if (res.success) {
    socket.emit('join_game');
  } else {
    showJRPGAlert('Error al seleccionar personaje: ' + (res.error || 'desconocido'), 'ERROR');
  }
});

// REGISTER RESPONSE
socket.on('register_response', (res) => {
  const authMsg = document.getElementById('auth-message');
  if (res.success) {
    authMsg.style.color = '#2ed573';
    authMsg.textContent = '¡Cuenta creada! Ahora elige tu clase...';
    document.getElementById('title-screen').classList.remove('active');
    document.getElementById('character-creation').classList.add('active');
    AudioSynth.playBGM('exploration');
  } else {
    authMsg.style.color = '#ff6b6b';
    authMsg.textContent = res.error || 'Error al registrar.';
  }
});

// CREATE CHARACTER RESPONSE
socket.on('create_character_response', (res) => {
  if (res.success) {
    socket.emit('join_game');
  } else {
    showJRPGAlert('Error al crear personaje: ' + (res.error || 'desconocido'), 'ERROR');
  }
});

// GAME INIT - Recibimos todo el estado del servidor
socket.on('game_init', (data) => {
  const { player, others } = data;
  GameState.playerId = player.id;
  GameState.syncFromServer(player);

  // Cargar otros jugadores en el mapa
  GameState.otherPlayers = {};
  others.forEach(o => {
    GameState.otherPlayers[o.id] = o;
  });

  // Inicializar mapas y UI (preservando las coordenadas que vienen de la DB)
  TileMapEngine.init(true);
  updateAdventureUI();
  StoryTeller.init();

  AudioSynth.playSFX('menu_select');
  AudioSynth.playBGM('exploration');

  document.getElementById('character-creation').classList.remove('active');
  document.getElementById('character-selection').classList.remove('active');
  document.getElementById('title-screen').classList.remove('active');
  document.getElementById('adventure-screen').classList.add('active');

  // Mostrar mensaje de bienvenida
  const region = StoryTeller.regions[GameState.activeRegionIndex];
  document.getElementById('adventure-narrative-text').innerHTML = `
    <p style="color: var(--text-gold); font-family: 'Press Start 2P', monospace; font-size: 8px;">═══ MUNDO CONECTADO ═══</p>
    <p>¡Bienvenido a <strong>${region.name}</strong>, <strong>${GameState.heroName}</strong>!</p>
    <p>Estás conectado con otros aventureros. ¡Usa el chat para comunicarte!</p>
  `;
  document.getElementById('region-title').innerText = region.name;
});

// PLAYER JOINED - Otro jugador entró a nuestra región
socket.on('player_joined', (playerData) => {
  GameState.otherPlayers[playerData.id] = { ...playerData, chatBubble: null };
  addChatMessage(`[Sistema] ${playerData.name} se unió a la región.`, '#a0a0a0');
});

// PLAYER LEFT
socket.on('player_left', (data) => {
  const targetId = (data && typeof data === 'object') ? data.id : data;
  const p = GameState.otherPlayers[targetId];
  if (p) {
    addChatMessage(`[Sistema] ${p.name} ha abandonado la región.`, '#a0a0a0');
    delete GameState.otherPlayers[targetId];
  }
});

// LOGOUT RESPONSE
socket.on('logout_response', (res) => {
  if (res.success) {
    GameState.reset();
    document.getElementById('adventure-screen').classList.remove('active');
    document.getElementById('combat-screen').classList.remove('active');
    document.getElementById('ending-screen').classList.remove('active');
    document.getElementById('character-creation').classList.remove('active');
    document.getElementById('character-selection').classList.remove('active');
    document.getElementById('title-screen').classList.add('active');
    const lvModal = document.getElementById('level-up-modal');
    if (lvModal) lvModal.style.display = 'none';
    document.getElementById('auth-username').value = '';
    document.getElementById('auth-password').value = '';
    const authMsg = document.getElementById('auth-message');
    authMsg.style.color = '#2ed573';
    authMsg.textContent = 'Sesión cerrada correctamente.';
    AudioSynth.stopBGM();
  }
});

// CHANGE CHARACTER RESPONSE
socket.on('change_character_response', (res) => {
  if (res.success) {
    GameState.reset();
    document.getElementById('adventure-screen').classList.remove('active');
    document.getElementById('combat-screen').classList.remove('active');
    document.getElementById('ending-screen').classList.remove('active');
    document.getElementById('character-creation').classList.remove('active');
    
    // Ir a la pantalla de selección de personajes
    document.getElementById('character-selection').classList.add('active');
    renderCharacterSelectionList(res.players);
    AudioSynth.playBGM('exploration');

    const lvModal = document.getElementById('level-up-modal');
    if (lvModal) lvModal.style.display = 'none';
  } else {
    showJRPGAlert('Error al cambiar de personaje: ' + (res.error || 'desconocido'), 'ERROR');
  }
});

// DELETE CHARACTER RESPONSE
socket.on('delete_character_response', (res) => {
  if (res.success) {
    // Actualizar la lista inmediatamente para que el personaje desaparezca de fondo
    renderCharacterSelectionList(res.players);
    
    // Si no quedan personajes, transicionar a la pantalla de creación inmediatamente
    // sin esperar a que se cierre el alert, de modo que el alert sea puramente informativo
    if (!res.players || res.players.length === 0) {
      document.getElementById('character-selection').classList.remove('active');
      document.getElementById('character-creation').classList.add('active');
      if (typeof window.setRandomHeroName === 'function') {
        window.setRandomHeroName();
      }
      const btnBackCreation = document.getElementById('btn-back-creation');
      if (btnBackCreation) {
        btnBackCreation.style.display = 'none';
      }
    }

    // Mostrar la alerta informativa (sin callback para que sea puramente informativa)
    showJRPGAlert('Personaje eliminado correctamente.', 'ÉXITO');
  } else {
    showJRPGAlert('Error al eliminar personaje: ' + (res.error || 'desconocido'), 'ERROR');
  }
});

// PLAYER MOVED - Actualizar posición (otros jugadores Y reconciliación propia)
socket.on('player_moved', (data) => {
  if (data.id === GameState.playerId) {
    // Reconciliación: el servidor es la fuente de verdad.
    // Si el servidor corrigió nuestra posición, actualizamos el mapa local.
    TileMapEngine.playerX = data.x;
    TileMapEngine.playerY = data.y;
    TileMapEngine.playerDir = data.direction;
  } else if (GameState.otherPlayers[data.id]) {
    GameState.otherPlayers[data.id].x = data.x;
    GameState.otherPlayers[data.id].y = data.y;
    GameState.otherPlayers[data.id].direction = data.direction;
  }
});

// OTHERS UPDATE - Sync global de posiciones
socket.on('others_update', (players) => {
  // El servidor puede enviar un array o { others: [...] }
  const list = Array.isArray(players) ? players : (players.others || []);
  list.forEach(p => {
    if (p.id === GameState.playerId) {
      // Reconciliar posición propia si viene en el bulk update
      TileMapEngine.playerX = p.x;
      TileMapEngine.playerY = p.y;
      return;
    }
    if (GameState.otherPlayers[p.id]) {
      Object.assign(GameState.otherPlayers[p.id], p);
    } else {
      GameState.otherPlayers[p.id] = { ...p, chatBubble: null };
    }
  });
});

// CHAT RECEIVED
socket.on('chat_received', (data) => {
  // data: { playerId, name, message, moralColor }
  addChatMessage(`${data.name}: ${data.message}`, data.moralColor || '#ffffff');
  // Burbuja sobre el sprite
  if (data.playerId === GameState.playerId) {
    GameState.myChatBubble = { text: data.message, expireAt: Date.now() + 4000 };
  } else if (GameState.otherPlayers[data.playerId]) {
    GameState.otherPlayers[data.playerId].chatBubble = { text: data.message, expireAt: Date.now() + 4000 };
  }
});

// INTERACTION RESULT - Respuesta de interacción con NPC/Cofre del servidor
socket.on('interaction_result', (data) => {
  if (!data) return;
  const narrative = document.getElementById('adventure-narrative-text');
  const options = document.getElementById('adventure-decision-options');
  TileMapEngine.inDialogue = true;

  if (data.type === 'chest_empty') {
    narrative.innerHTML = '<p>El cofre del tesoro ya está vacío.</p>';
    options.innerHTML = '<button class="btn-decision" onclick="TileMapEngine.closeDialogue()">Cerrar</button>';
  } else if (data.type === 'chest_loot') {
    AudioSynth.playSFX('victory');
    GameState.syncFromServer(data.playerState);
    updateAdventureUI();
    narrative.innerHTML = `<p style="color: var(--text-gold); font-weight: bold;">[COFRE ABIERTO]</p><p>${data.lootDesc || 'Encontraste algo interesante.'}</p>`;
    options.innerHTML = '<button class="btn-decision" onclick="TileMapEngine.closeDialogue()">Excelente</button>';
  } else if (data.type === 'elder_dialogue') {
    narrative.innerHTML = `<p style="color: var(--text-gold); font-weight: bold;">[ALDEANO ANCIANO]</p><p>${data.text || ''}</p>`;
    options.innerHTML = '<button class="btn-decision" onclick="TileMapEngine.closeDialogue()">Entendido</button>';
  } else if (data.type === 'side_quest') {
    StoryTeller.startSideQuest();
  } else if (data.type === 'side_quest_resolved') {
    GameState.syncFromServer(data.playerState);
    updateAdventureUI();
    narrative.innerHTML = `
      <p>Misión resuelta. Tu alineación moral se ha adaptado. Las personas del pueblo recordarán tu decisión.
      ¡Puedes continuar explorando el mapa!</p>
    `;
    options.innerHTML = `
      <button class="btn-decision" onclick="TileMapEngine.closeDialogue()">[Cerrar Diálogo]</button>
    `;
  }
});

// TRIGGER INTERACTION (temple cleared, portal, portal locked)
socket.on('trigger_interaction', (data) => {
  if (!data) return;
  const narrative = document.getElementById('adventure-narrative-text');
  const options = document.getElementById('adventure-decision-options');
  TileMapEngine.inDialogue = true;

  if (data.type === 'temple_cleared') {
    const region = StoryTeller.regions[GameState.activeRegionIndex];
    narrative.innerHTML = `
      <p>El Templo de <strong>${region.name}</strong> está purificado de la corrupción. El portal dimensional parpadea activado.</p>
    `;
    options.innerHTML = `
      <button class="btn-decision" onclick="TileMapEngine.closeDialogue()">[Aceptar]</button>
    `;
  } else if (data.type === 'portal') {
    StoryTeller.triggerRegionalMoralDecision();
  } else if (data.type === 'portal_locked') {
    narrative.innerHTML = `
      <p>El portal está inactivo. Debes derrotar al Guardián del Templo primero.</p>
    `;
    options.innerHTML = `
      <button class="btn-decision" onclick="TileMapEngine.closeDialogue()">[Volver]</button>
    `;
  }
});

// REGION CHANGED
socket.on('region_changed', (data) => {
  GameState.syncFromServer(data.playerState);
  
  AudioSynth.playSFX('victory');
  StoryTeller.renderRegionSelection();
  TileMapEngine.loadRegionMap(GameState.activeRegionIndex);
  updateAdventureUI();

  TileMapEngine.inDialogue = true;
  const nextRegion = StoryTeller.regions[GameState.activeRegionIndex];
  const container = document.getElementById('adventure-narrative-text');
  const options = document.getElementById('adventure-decision-options');

  container.innerHTML = `
    <p style="color: var(--text-gold); font-family: 'Press Start 2P', monospace; font-size: 11px; margin-bottom: 12px;">═══ CAPÍTULO COMPLETADO ═══</p>
    <p>¡El cristal ha sido asegurado y calibrado!</p>
    <p>Tu viaje ahora continúa en la región: <strong>${nextRegion.name}</strong>.</p>
    <p>El portal te ha depositado al inicio del mapa. ¡Explora el sendero!</p>
  `;
  options.innerHTML = `
    <button class="btn-decision" onclick="TileMapEngine.closeDialogue()">[Comenzar Capítulo]</button>
  `;
  document.getElementById('region-title').innerText = nextRegion.name;
});

// TRIGGER ENDING
socket.on('trigger_ending', (data) => {
  GameState.syncFromServer(data.playerState);
  StoryTeller.triggerEnding();
});

// COMBAT START - Servidor inicia combate
socket.on('combat_start', (data) => {
  GameState.activeCombatId = data.combatId || data.id || ('combat_' + Date.now());
  GameState.combatTurnOwner = data.turnOwnerId || data.currentTurnPlayerId;
  const enemy = data.enemy || {};
  const enemyData = {
    name: enemy.name || 'Enemigo',
    hp: enemy.hp || 100,
    maxHp: enemy.maxHp || 100,
    mp: enemy.mp || 0,
    maxMp: enemy.maxMp || 0,
    atk: enemy.atk || 10,
    def: enemy.def || 5,
    isBoss: enemy.isBoss || false,
    level: enemy.level || 1
  };
  document.getElementById('adventure-screen').classList.remove('active');
  document.getElementById('combat-screen').classList.add('active');
  AudioSynth.playBGM(enemyData.isBoss ? 'boss' : 'battle');
  CombatEngine.startCombat(enemyData);
  updateTurnIndicator();
  // Log initial messages
  if (data.logs && Array.isArray(data.logs)) {
    data.logs.forEach(l => CombatEngine.addLog(l));
  }
});

// COMBAT UPDATE - Estado actualizado del combate
socket.on('combat_update', (data) => {
  // Server sends: { player: {hp,mp}, enemy: {hp,mp}, turnOwnerId, event: {log, logType, popup} }
  GameState.combatTurnOwner = data.turnOwnerId || data.currentTurnPlayerId;

  if (data.player) {
    GameState.hp = data.player.hp;
    GameState.mp = data.player.mp;
  }
  if (data.enemy && CombatEngine.enemy) {
    CombatEngine.enemy.hp = data.enemy.hp;
    if (data.enemy.mp !== undefined) CombatEngine.enemy.mp = data.enemy.mp;
  }

  const ev = data.event;
  if (ev) {
    if (ev.log) CombatEngine.addLog(ev.log, ev.logType || '');
    if (ev.popup) {
      CombatEngine.triggerDamagePopup(ev.popup.amount, ev.popup.side, ev.popup.isHeal);
      AudioSynth.playSFX(ev.popup.isHeal ? 'heal' : 'attack_hit');
    }
  }

  // Timer bar
  if (data.timerPercent !== undefined) {
    const atbBar = document.getElementById('combat-atb-bar');
    if (atbBar) atbBar.style.width = data.timerPercent + '%';
  }

  CombatEngine.updateBattleUI();
  updateTurnIndicator();
});

// COMBAT END
socket.on('combat_end', (data) => {
  GameState.activeCombatId = null;
  GameState.combatTurnOwner = null;

  const outcome = data.result || data.outcome;

  // Guardar posición actual en el mapa ANTES de sincronizar con el servidor.
  // La BD puede tener una posición desactualizada (solo se guarda al desconectar).
  const preX = TileMapEngine.playerX;
  const preY = TileMapEngine.playerY;

  // Sync full player state from server if provided (HP, MP, XP, Gold, etc.)
  if (data.playerState) {
    GameState.syncFromServer(data.playerState);
  }

  // Restaurar posición del mapa excepto en derrota (el servidor respawnea en 2,2)
  if (outcome !== 'defeat') {
    TileMapEngine.playerX = preX;
    TileMapEngine.playerY = preY;
    // Notificar al servidor nuestra posición real para re-sincronizar
    socket.emit('move', { dx: 0, dy: 0 });
  }

  if (outcome === 'victory') {
    if (data.xpGained) addExperience(data.xpGained);
    if (data.goldGained) GameState.gold += data.goldGained;
    if (data.isBoss) TileMapEngine.bossDefeated[GameState.activeRegionIndex] = true;
    if (data.leveledUp) {
      AudioSynth.playSFX('level_up');
      const modal = document.getElementById('level-up-modal');
      if (modal) modal.style.display = 'flex';
    }
    StoryTeller.postCombatVictory();
  } else if (outcome === 'defeat') {
    CombatEngine.heroState = 'dead';
    setTimeout(() => CombatEngine.triggerGameOver(), 1500);
  } else if (outcome === 'escaped') {
    AudioSynth.stopBGM();
    document.getElementById('combat-screen').classList.remove('active');
    document.getElementById('adventure-screen').classList.add('active');
    AudioSynth.playBGM('exploration');
  }

  updateAdventureUI();
});

// DUEL CHALLENGE RECEIVED
socket.on('duel_challenge_received', (data) => {
  // data: { challengerId, challengerName }
  const accept = confirm(`¡${data.challengerName} te desafía a un duelo PvP! ¿Aceptas?`);
  socket.emit('duel_response', { challengerId: data.challengerId, accepted: accept });
});

// SERVER ERROR
socket.on('server_error', (data) => {
  console.error('[Server Error]', data.message);
});

// GLOBAL USE ITEM METHOD
window.useItem = function(itemName) {
  socket.emit('use_item', { itemName });
};

// GLOBAL EQUIP ITEM METHOD
window.equipItem = function(itemName) {
  socket.emit('equip_item', { itemName });
};

// GLOBAL UNEQUIP ITEM METHOD
window.unequipItem = function(slot) {
  socket.emit('unequip_item', { slot });
};

// ARPG REAL-TIME SOCKET LISTENERS
socket.on('monsters_update', (monsters) => {
  GameState.monsters = monsters;
});

socket.on('monster_damaged', (data) => {
  if (GameState.monsters) {
    const monster = GameState.monsters.find(m => m.id === data.monsterId);
    if (monster) {
      monster.hp = data.hp;
      monster.maxHp = data.maxHp;
      TileMapEngine.addFloatingText(monster.x, monster.y, `-${data.damage}`, '#ffcc00');
      // Sonido de golpe sintetizado (sword swing)
      AudioSynth.playTone(300, 'square', 0.08, 0.05);
      AudioSynth.playTone(180, 'triangle', 0.06, 0.08);
      // Combat log: daño a monstruo
      if (data.attackerId === GameState.playerId) {
        addCombatLog(`⚔️ Hiciste ${data.damage} daño a ${monster.name}`, '#fde68a');
      } else {
        const attacker = GameState.otherPlayers[data.attackerId];
        const aName = attacker ? attacker.name : 'Aliado';
        addCombatLog(`⚔️ ${aName} hizo ${data.damage} daño a ${monster.name}`, '#fef3c7');
      }
    }
  }
});

socket.on('player_damaged', (data) => {
  if (data.playerId === GameState.playerId) {
    GameState.hp = data.hp;
    GameState.maxHp = data.maxHp;
    updateAdventureUI();
    TileMapEngine.addFloatingText(TileMapEngine.playerX, TileMapEngine.playerY, `-${data.damage}`, '#ef4444');
    AudioSynth.playTone(150, 'sawtooth', 0.12, 0.05);
    // Combat log: daño recibido
    addCombatLog(`💥 Recibiste ${data.damage} de daño`, '#fca5a5');
  } else {
    const other = GameState.otherPlayers[data.playerId];
    if (other) {
      TileMapEngine.addFloatingText(other.x, other.y, `-${data.damage}`, '#ef4444');
      AudioSynth.playTone(150, 'sawtooth', 0.12, 0.05);
      addCombatLog(`💥 ${other.name || 'Jugador'} recibió ${data.damage} de daño`, '#fca5a5');
    }
  }
});

socket.on('player_healed', (data) => {
  let col = '#22c55e';
  if (data.color === 'blue') col = '#00d2ff';
  else if (data.color === 'green') col = '#22c55e';

  if (data.playerId === GameState.playerId) {
    GameState.hp = data.hp;
    GameState.maxHp = data.maxHp;
    GameState.mp = data.mp;
    GameState.maxMp = data.maxMp;
    updateAdventureUI();
    TileMapEngine.addFloatingText(TileMapEngine.playerX, TileMapEngine.playerY, data.text, col);
    AudioSynth.playTone(440, 'sine', 0.2, 0.05);
    // Combat log: pocion propia
    const iname = data.itemName ? data.itemName : 'consumible';
    addCombatLog(`🧪 Usaste ${iname} (${data.text})`, '#4ade80');
  } else {
    const other = GameState.otherPlayers[data.playerId];
    if (other) {
      TileMapEngine.addFloatingText(other.x, other.y, data.text, col);
      AudioSynth.playTone(440, 'sine', 0.2, 0.05);
      const iname = data.itemName ? data.itemName : 'consumible';
      addCombatLog(`🧪 ${other.name || 'Otro'} usó ${iname} (${data.text})`, '#86efac');
    }
  }
});

socket.on('player_effect', (data) => {
  let col = '#ffffff';
  if (data.color === 'blue') col = '#00d2ff';
  else if (data.color === 'red') col = '#ef4444';
  else if (data.color === 'green') col = '#22c55e';

  if (data.playerId === GameState.playerId) {
    TileMapEngine.addFloatingText(TileMapEngine.playerX, TileMapEngine.playerY, data.text, col);
    AudioSynth.playTone(520, 'sine', 0.15, 0.05);
  } else {
    const other = GameState.otherPlayers[data.playerId];
    if (other) {
      TileMapEngine.addFloatingText(other.x, other.y, data.text, col);
      AudioSynth.playTone(520, 'sine', 0.15, 0.05);
    }
  }
});

socket.on('player_used_skill', (data) => {
  // data: { playerId, playerName, skillName, cost }
  if (data.playerId === GameState.playerId) {
    addCombatLog(`🔮 Usaste la habilidad ${data.skillName} (MP -${data.cost})`, '#93c5fd');
  } else {
    addCombatLog(`🔮 ${data.playerName} usó ${data.skillName}`, '#bfdbfe');
  }
});

socket.on('monster_died', (data) => {
  if (GameState.monsters) {
    const monster = GameState.monsters.find(m => m.id === data.monsterId);
    if (monster) {
      monster.isDead = true;
      TileMapEngine.addFloatingText(monster.x, monster.y, 'MUERTO', '#ef4444');
      AudioSynth.playTone(60, 'sawtooth', 0.3, 0.05);
      // Combat log: muerte de monstruo
      if (data.killerId === GameState.playerId) {
        addCombatLog(`💀 ¡Derrotaste a ${monster.name}! (+${data.xpGained} EXP, +${data.goldGained} Oro)`, '#facc15');
      } else {
        const killer = GameState.otherPlayers[data.killerId];
        const kName = killer ? killer.name : 'Aliado';
        addCombatLog(`💀 ${kName} derrotó a ${monster.name} (+${data.xpGained} EXP)`, '#d1d5db');
      }
    }
  }
});

socket.on('player_died', (data) => {
  GameState.hp = data.hp;
  GameState.mp = data.mp;
  GameState.gold = data.gold;
  TileMapEngine.playerX = data.x;
  TileMapEngine.playerY = data.y;
  updateAdventureUI();
  AudioSynth.playTone(50, 'sawtooth', 0.5, 0.1);
  addCombatLog('☠️ Has sido derrotado y reapareces en la aldea', '#f87171');
  showJRPGAlert('¡Has sido derrotado! Reapareces en la aldea y pierdes el 10% de tu oro.', 'DERROTA');
});

socket.on('player_levelup', () => {
  AudioSynth.playSFX('level_up');
  const modal = document.getElementById('level-up-modal');
  if (modal) modal.style.display = 'flex';
});

socket.on('player_update', (data) => {
  if (data.playerState) {
    GameState.syncFromServer(data.playerState);
    updateAdventureUI();
  }
});

// Helper: añadir mensaje al panel de chat
function addChatMessage(text, color = '#ffffff') {
  const container = document.getElementById('chat-messages-container');
  if (!container) return;
  const msg = document.createElement('div');
  msg.style.color = color;
  msg.style.marginBottom = '2px';
  msg.textContent = text;
  container.appendChild(msg);
  container.scrollTop = container.scrollHeight;
  // Mantener máximo 50 mensajes
  while (container.children.length > 51) {
    container.removeChild(container.children[1]); // skip header
  }
}

// Helper: añadir mensaje al panel de bitácora de combate
function addCombatLog(text, color = '#ffffff') {
  const container = document.getElementById('combat-log-messages');
  if (!container) return;
  const msg = document.createElement('div');
  msg.style.color = color;
  msg.style.marginBottom = '2px';
  msg.textContent = text;
  container.appendChild(msg);
  container.scrollTop = container.scrollHeight;
  // Mantener máximo 40 mensajes
  while (container.children.length > 41) {
    container.removeChild(container.children[1]); // skip header
  }
}

// Helper: indicador de turno
function updateTurnIndicator() {
  const indicator = document.getElementById('turn-indicator-text');
  if (!indicator) return;
  if (GameState.combatTurnOwner === GameState.playerId) {
    indicator.textContent = '⚔️ TU TURNO';
    indicator.style.color = '#feca57';
    const buttons = document.querySelectorAll('.btn-command');
    buttons.forEach(btn => btn.disabled = false);
  } else if (GameState.activeCombatId) {
    indicator.textContent = '⏳ TURNO ENEMIGO';
    indicator.style.color = '#f87171';
    const buttons = document.querySelectorAll('.btn-command');
    buttons.forEach(btn => btn.disabled = true);
  } else {
    indicator.textContent = 'TURNO DEL JUGADOR';
    indicator.style.color = 'var(--text-gold)';
  }
}

// ASOCIACIÓN DE EVENTOS E INICIALIZACIÓN DOM
document.addEventListener('DOMContentLoaded', () => {
  // Inicializar sprites antes de nada
  SpriteGenerator.init();

  // Botón Login
  document.getElementById('btn-login').onclick = () => {
    AudioSynth.playSFX('menu_click');
    const username = document.getElementById('auth-username').value.trim();
    const password = document.getElementById('auth-password').value;
    if (!username || !password) {
      document.getElementById('auth-message').textContent = 'Ingresa usuario y contraseña.';
      return;
    }
    document.getElementById('auth-message').textContent = 'Conectando...';
    socket.emit('login', { username, password });
  };

  // Botón Registrar
  document.getElementById('btn-register').onclick = () => {
    AudioSynth.playSFX('menu_click');
    const username = document.getElementById('auth-username').value.trim();
    const password = document.getElementById('auth-password').value;
    if (!username || !password) {
      document.getElementById('auth-message').textContent = 'Ingresa usuario y contraseña.';
      return;
    }
    if (password.length < 4) {
      document.getElementById('auth-message').textContent = 'Contraseña mínimo 4 caracteres.';
      return;
    }
    document.getElementById('auth-message').textContent = 'Creando cuenta...';
    socket.emit('register', { username, password });
  };

  // Enter key en inputs de auth
  ['auth-username', 'auth-password'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') document.getElementById('btn-login').click();
    });
  });

  document.getElementById('btn-credits').onclick = () => {
    AudioSynth.playSFX('menu_click');
    showJRPGAlert("Crónicas de Aethoria\n\nDesarrollado en pixel art procedural 2D con animaciones de 8 frames.\nInspirado en los RPG Maker clásicos de 16-bit.", "CRÉDITOS");
  };

  // Botón Logout
  const btnLogout = document.getElementById('btn-logout');
  if (btnLogout) {
    btnLogout.onclick = () => {
      AudioSynth.playSFX('menu_click');
      socket.emit('logout');
    };
  }

  // Botón Cambiar Personaje
  const btnChangeCharacter = document.getElementById('btn-change-character');
  if (btnChangeCharacter) {
    btnChangeCharacter.onclick = () => {
      AudioSynth.playSFX('menu_click');
      socket.emit('change_character');
    };
  }

  // Botones de Selección de Personajes
  const btnPlayCharacter = document.getElementById('btn-play-character');
  if (btnPlayCharacter) {
    btnPlayCharacter.onclick = () => {
      AudioSynth.playSFX('menu_click');
      const playerId = btnPlayCharacter.dataset.playerId;
      if (playerId) {
        socket.emit('select_character', { playerId: parseInt(playerId, 10) });
      }
    };
  }

  const btnCreateNewHero = document.getElementById('btn-create-new-hero');
  if (btnCreateNewHero) {
    btnCreateNewHero.onclick = () => {
      AudioSynth.playSFX('menu_click');
      document.getElementById('character-selection').classList.remove('active');
      document.getElementById('character-creation').classList.add('active');
      setRandomHeroName(); // Generar sugerencia de nombre aleatorio al abrir creación
    };
  }

  const btnBackCreation = document.getElementById('btn-back-creation');
  if (btnBackCreation) {
    btnBackCreation.onclick = () => {
      AudioSynth.playSFX('menu_click');
      document.getElementById('character-creation').classList.remove('active');
      document.getElementById('character-selection').classList.add('active');
    };
  }

  const btnLogoutSelection = document.getElementById('btn-logout-selection');
  if (btnLogoutSelection) {
    btnLogoutSelection.onclick = () => {
      AudioSynth.playSFX('menu_click');
      socket.emit('logout');
    };
  }

  // Listas de nombres para sugerencias (estilo JRPG y nombres populares)
  const SUGGESTED_HERO_NAMES = [
    "Cecil", "Kain", "Rydia", "Edge", "Rosa", "Terra", "Locke", "Edgar", "Sabin",
    "Shadow", "Cyan", "Gau", "Setzer", "Strago", "Relm", "Cloud", "Tifa", "Aerith",
    "Barret", "Yuffie", "Vincent", "Cid", "Zack", "Sephiroth", "Squall", "Rinoa",
    "Zidane", "Garnet", "Vivi", "Steiner", "Beatrix", "Tidus", "Yuna", "Auron",
    "Lulu", "Wakka", "Rikku", "Kimahri", "Vaan", "Ashe", "Balthier", "Fran", "Basch",
    "Penelo", "Noctis", "Luna", "Prompto", "Gladiolus", "Ignis", "Ardyn", "Clive", "Jill",
    "Eldrin", "Morrigan", "Garrick", "Thalia", "Kaelen", "Rowena", "Dorian",
    "Seraphina", "Aurelia", "Thorne", "Valera", "Broggan"
  ];

  function getRandomSuggestedName(nameList) {
    return nameList[Math.floor(Math.random() * nameList.length)];
  }

  function setRandomHeroName() {
    const input = document.getElementById('hero-name-input');
    if (input) {
      input.value = getRandomSuggestedName(SUGGESTED_HERO_NAMES);
    }
  }
  window.setRandomHeroName = setRandomHeroName;

  // Generar nombres aleatorios al cargar
  setRandomHeroName();


  const btnSuggestHero = document.getElementById('btn-suggest-hero');
  if (btnSuggestHero) {
    btnSuggestHero.onclick = () => {
      AudioSynth.playSFX('menu_click');
      setRandomHeroName();
    };
  }

  // Selector de Clases
  const classCards = document.querySelectorAll('.class-card');
  classCards.forEach(card => {
    card.onclick = () => {
      AudioSynth.playSFX('menu_click');
      classCards.forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      updateClassCreationDetails();
    };
  });

  function updateClassCreationDetails() {
    const selectedCard = document.querySelector('.class-card.selected');
    const className = selectedCard.dataset.class;
    const classData = ClassesData[className];

    document.getElementById('preview-class-name').innerText = className;
    document.getElementById('preview-class-role').innerText = classData.role;

    // Stats
    const statsList = document.getElementById('preview-stats-list');
    statsList.innerHTML = '';
    for (const [stat, val] of Object.entries(classData.stats)) {
      statsList.innerHTML += `<div class="stat-row"><span>${stat}:</span><span>${val}</span></div>`;
    }
    statsList.innerHTML += `<div class="stat-row"><span>HP Máx:</span><span>${classData.hp}</span></div>`;
    statsList.innerHTML += `<div class="stat-row"><span>MP Máx:</span><span>${classData.mp}</span></div>`;

    // Habilidades
    const skillsList = document.getElementById('preview-skills-list');
    skillsList.innerHTML = '';
    classData.activeSkills.forEach(skill => {
      skillsList.innerHTML += `
        <div class="skill-list-item">
          <div class="skill-header">
            <span class="skill-type active">ACTIVA</span>
            <span class="skill-name">${skill.name} (${skill.cost} MP)</span>
          </div>
          <div class="skill-desc">${skill.desc}</div>
        </div>
      `;
    });
    classData.passiveSkills.forEach(skill => {
      skillsList.innerHTML += `
        <div class="skill-list-item">
          <div class="skill-header">
            <span class="skill-type passive">PASIVA</span>
            <span class="skill-name">${skill.name}</span>
          </div>
          <div class="skill-desc">${skill.desc}</div>
        </div>
      `;
    });
  }

  // Confirmación Creación Personaje - Emitir al servidor
  document.getElementById('btn-confirm-character').onclick = () => {
    const heroName = document.getElementById('hero-name-input').value.trim() || 'Cecil';
    const className = document.querySelector('.class-card.selected').dataset.class;
    const classData = ClassesData[className];

    // Preparar datos para el servidor
    const hp = classData.hp;
    const mp = classData.mp;
    const stats = { ...classData.stats };
    const gold = 150;
    const skillsUnlocked = [classData.activeSkills[0].name];

    AudioSynth.playSFX('menu_select');

    // Emitir creación al servidor
    socket.emit('create_character', {
      name: heroName,
      className,
      hp,
      mp,
      stats,
      gold,
      skillsUnlocked
    });
  };

  // CONTROLES DE DIRECCIÓN Y KEYBOARD LISTENERS
  window.addEventListener('keydown', (e) => {
    const adventureActive = document.getElementById('adventure-screen').classList.contains('active');
    if (!adventureActive) return;

    // Si el chat está enfocado, solo Enter lo desfoca
    const chatInput = document.getElementById('chat-input');
    if (document.activeElement === chatInput) {
      if (e.key === 'Enter') {
        const msg = chatInput.value.trim();
        if (msg) {
          socket.emit('send_chat', { message: msg });
          chatInput.value = '';
        }
        chatInput.blur();
      }
      return;
    }

    // Prevenir el scroll por defecto con flechas
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault();
    }

    // Presionar Enter/T abre el chat
    if (e.key === 'Enter' || e.key.toLowerCase() === 't') {
      chatInput.focus();
      return;
    }

    switch(e.key.toLowerCase()) {
      case 'w':
      case 'arrowup':
        TileMapEngine.movePlayer(0, -1);
        break;
      case 's':
      case 'arrowdown':
        TileMapEngine.movePlayer(0, 1);
        break;
      case 'a':
      case 'arrowleft':
        TileMapEngine.movePlayer(-1, 0);
        break;
      case 'd':
      case 'arrowright':
        TileMapEngine.movePlayer(1, 0);
        break;
      case 'e':
      case 'f':
        TileMapEngine.interact();
        break;
      case ' ':
        socket.emit('action_attack');
        // Animación visual de ataque
        {
          const dir = TileMapEngine.playerDir;
          const tx = TileMapEngine.playerX + (dir === 'right' ? 1 : dir === 'left' ? -1 : 0);
          const ty = TileMapEngine.playerY + (dir === 'down' ? 1 : dir === 'up' ? -1 : 0);
          TileMapEngine.addAttackArc(tx, ty, dir);
          // Sonido chiptune de espada
          AudioSynth.playTone(440, 'square', 0.15, 0.06);
          AudioSynth.playTone(220, 'sawtooth', 0.10, 0.04);
        }
        break;
      case '1':
        socket.emit('action_skill', { skillIndex: 0 });
        break;
      case '2':
        socket.emit('action_skill', { skillIndex: 1 });
        break;
      case '3':
        socket.emit('action_skill', { skillIndex: 2 });
        break;
    }
  });

  // Chat - enviar con click en input + Enter
  const chatInputEl = document.getElementById('chat-input');
  if (chatInputEl) {
    chatInputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const msg = chatInputEl.value.trim();
        if (msg) {
          socket.emit('send_chat', { message: msg });
          chatInputEl.value = '';
        }
        chatInputEl.blur();
        e.stopPropagation();
      }
      e.stopPropagation(); // prevent movement keys while typing
    });
  }

  // Eventos de botones táctiles en pantalla
  document.getElementById('ctrl-up').onclick = () => TileMapEngine.movePlayer(0, -1);
  document.getElementById('ctrl-down').onclick = () => TileMapEngine.movePlayer(0, 1);
  document.getElementById('ctrl-left').onclick = () => TileMapEngine.movePlayer(-1, 0);
  document.getElementById('ctrl-right').onclick = () => TileMapEngine.movePlayer(1, 0);
  document.getElementById('ctrl-action').onclick = () => TileMapEngine.interact();

  // Botones de combate virtual
  const ctrlAttack = document.getElementById('ctrl-attack');
  if (ctrlAttack) {
    ctrlAttack.onclick = () => {
      socket.emit('action_attack');
      // Disparar animación de ataque local
      TileMapEngine.addAttackArc(TileMapEngine.playerX + (TileMapEngine.playerDir === 'right' ? 1 : TileMapEngine.playerDir === 'left' ? -1 : 0),
        TileMapEngine.playerY + (TileMapEngine.playerDir === 'down' ? 1 : TileMapEngine.playerDir === 'up' ? -1 : 0),
        TileMapEngine.playerDir);
      AudioSynth.playTone(440, 'square', 0.15, 0.06);
      AudioSynth.playTone(220, 'sawtooth', 0.10, 0.04);
    };
  }
  const ctrlSkill1 = document.getElementById('ctrl-skill-1');
  if (ctrlSkill1) ctrlSkill1.onclick = () => socket.emit('action_skill', { skillIndex: 0 });
  const ctrlSkill2 = document.getElementById('ctrl-skill-2');
  if (ctrlSkill2) ctrlSkill2.onclick = () => socket.emit('action_skill', { skillIndex: 1 });
  const ctrlSkill3 = document.getElementById('ctrl-skill-3');
  if (ctrlSkill3) ctrlSkill3.onclick = () => socket.emit('action_skill', { skillIndex: 2 });

  // COMANDOS DE COMBATE - Verificar turno antes de actuar
  document.getElementById('btn-combat-attack').onclick = () => {
    if (GameState.activeCombatId && GameState.combatTurnOwner !== GameState.playerId) return;
    if (GameState.activeCombatId) {
      socket.emit('combat_action', { combatId: GameState.activeCombatId, action: 'attack' });
    } else {
      CombatEngine.executeAction('attack');
    }
  };

  document.getElementById('btn-combat-skill').onclick = () => {
    const submenu = document.getElementById('combat-submenu-panel');
    const grid = document.getElementById('submenu-grid');
    const title = document.getElementById('submenu-title');
    
    title.innerText = "SELECCIONAR HABILIDAD";
    grid.innerHTML = '';

    const classData = ClassesData[GameState.heroClass];
    classData.activeSkills.forEach(skill => {
      const isUnlocked = GameState.skillsUnlocked.includes(skill.name);
      const btn = document.createElement('button');
      btn.className = 'btn-command';
      btn.innerHTML = `${skill.name} (${skill.cost} MP)`;
      btn.disabled = !isUnlocked || GameState.mp < skill.cost;
      btn.onclick = () => {
        submenu.style.visibility = 'hidden';
        CombatEngine.executeAction('skill', skill);
      };
      grid.appendChild(btn);
    });

    if (GameState.subclassSelected) {
      const subclassData = classData.subclasses[GameState.subclassSelected];
      subclassData.skills.forEach(skill => {
        const btn = document.createElement('button');
        btn.className = 'btn-command';
        btn.innerHTML = `🌟 ${skill.name} (${skill.cost} MP)`;
        btn.disabled = GameState.mp < skill.cost;
        btn.onclick = () => {
          submenu.style.visibility = 'hidden';
          CombatEngine.executeAction('skill', skill);
        };
        grid.appendChild(btn);
      });
    }

    submenu.style.visibility = submenu.style.visibility === 'visible' ? 'hidden' : 'visible';
  };

  document.getElementById('btn-combat-item').onclick = () => {
    const submenu = document.getElementById('combat-submenu-panel');
    const grid = document.getElementById('submenu-grid');
    const title = document.getElementById('submenu-title');

    title.innerText = "SELECCIONAR ÍTEM";
    grid.innerHTML = '';

    GameState.inventory.forEach(item => {
      const btn = document.createElement('button');
      btn.className = 'btn-command';
      btn.innerHTML = `${item.name} (x${item.count})`;
      btn.disabled = item.count <= 0;
      btn.onclick = () => {
        submenu.style.visibility = 'hidden';
        CombatEngine.executeAction('item', item);
      };
      grid.appendChild(btn);
    });

    submenu.style.visibility = submenu.style.visibility === 'visible' ? 'hidden' : 'visible';
  };

  document.getElementById('btn-combat-defend').onclick = () => {
    if (GameState.activeCombatId && GameState.combatTurnOwner !== GameState.playerId) return;
    if (GameState.activeCombatId) {
      socket.emit('combat_action', { combatId: GameState.activeCombatId, action: 'defend' });
    } else {
      CombatEngine.executeAction('defend');
    }
  };

  document.getElementById('btn-combat-run').onclick = () => {
    if (GameState.activeCombatId && GameState.combatTurnOwner !== GameState.playerId) return;
    if (GameState.activeCombatId) {
      socket.emit('combat_action', { combatId: GameState.activeCombatId, action: 'run' });
    } else {
      CombatEngine.executeAction('run');
    }
  };

  // Reiniciar juego - Volver a pantalla de login
  document.getElementById('btn-restart-game').onclick = () => {
    AudioSynth.playSFX('menu_select');
    document.getElementById('ending-screen').classList.remove('active');
    document.getElementById('title-screen').classList.add('active');
    document.getElementById('auth-message').textContent = '';
  };

  // Modales de subida de nivel
  const statButtons = document.querySelectorAll('.btn-stat-choice');
  statButtons.forEach(btn => {
    btn.onclick = () => {
      const stat = btn.dataset.stat;
      GameState.stats[stat] += 5;
      document.getElementById('level-up-modal').style.display = 'none';
      AudioSynth.playSFX('menu_select');
      updateAdventureUI();
      // Notificar al servidor la elección de subida de nivel
      socket.emit('select_levelup_stat', { stat });
    };
  });

  // Inicializar vista previa de clase en pantalla de creación
  updateClassCreationDetails();

  // Lógica de escalado dinámico de pantalla para adaptabilidad total
  function adjustGameScale() {
    const container = document.getElementById('game-container');
    if (!container) return;
    const w = 1024;
    const h = 600;
    const padding = 20; // Margen de seguridad de 20px
    const scaleX = (window.innerWidth - padding) / w;
    const scaleY = (window.innerHeight - padding) / h;
    const scale = Math.min(scaleX, scaleY);
    container.style.transform = `scale(${scale})`;
  }
  window.addEventListener('resize', adjustGameScale);
  adjustGameScale();

  // Lanzar el bucle central de renderizado
  gameAnimationLoop();
});
