import { GameState } from './state.js';
import { TileMapEngine } from './map.js';
import { CombatEngine } from './combat.js';
import { StoryTeller } from './story.js';
import { AudioSynth } from './audio.js';
import {
  showJRPGAlert,
  renderCharacterSelectionList,
  addChatMessage,
  addCombatLog,
  updateTurnIndicator,
  updateAdventureUI,
  addExperience
} from './ui.js';

export const socket = io();
window.socket = socket;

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

  // Inicializar mapas y UI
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

    // Mostrar la alerta informativa
    showJRPGAlert('Personaje eliminado correctamente.', 'ÉXITO');
  } else {
    showJRPGAlert('Error al eliminar personaje: ' + (res.error || 'desconocido'), 'ERROR');
  }
});

// PLAYER MOVED
socket.on('player_moved', (data) => {
  if (data.id === GameState.playerId) {
    TileMapEngine.playerX = data.x;
    TileMapEngine.playerY = data.y;
    TileMapEngine.playerDir = data.direction;
  } else if (GameState.otherPlayers[data.id]) {
    GameState.otherPlayers[data.id].x = data.x;
    GameState.otherPlayers[data.id].y = data.y;
    GameState.otherPlayers[data.id].direction = data.direction;
  }
});

// OTHERS UPDATE
socket.on('others_update', (players) => {
  const list = Array.isArray(players) ? players : (players.others || []);
  list.forEach(p => {
    if (p.id === GameState.playerId) {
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
  addChatMessage(`${data.name}: ${data.message}`, data.moralColor || '#ffffff');
  if (data.playerId === GameState.playerId) {
    GameState.myChatBubble = { text: data.message, expireAt: Date.now() + 4000 };
  } else if (GameState.otherPlayers[data.playerId]) {
    GameState.otherPlayers[data.playerId].chatBubble = { text: data.message, expireAt: Date.now() + 4000 };
  }
});

// INTERACTION RESULT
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

// TRIGGER INTERACTION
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
    <p>Tu viaje ahora continúa en la region: <strong>${nextRegion.name}</strong>.</p>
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

// COMBAT START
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
  if (data.logs && Array.isArray(data.logs)) {
    data.logs.forEach(l => CombatEngine.addLog(l));
  }
});

// COMBAT UPDATE
socket.on('combat_update', (data) => {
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
  const preX = TileMapEngine.playerX;
  const preY = TileMapEngine.playerY;

  if (data.playerState) {
    GameState.syncFromServer(data.playerState);
  }

  if (outcome !== 'defeat') {
    TileMapEngine.playerX = preX;
    TileMapEngine.playerY = preY;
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
  const accept = confirm(`¡${data.challengerName} te desafía a un duelo PvP! ¿Aceptas?`);
  socket.emit('duel_response', { challengerId: data.challengerId, accepted: accept });
});

// SERVER ERROR
socket.on('server_error', (data) => {
  console.error('[Server Error]', data.message);
});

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
      AudioSynth.playTone(300, 'square', 0.08, 0.05);
      AudioSynth.playTone(180, 'triangle', 0.06, 0.08);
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
