import { GameState } from './state.js';
import { ClassesData } from './classes.js';
import { SpriteGenerator } from './sprites.js';
import { AudioSynth } from './audio.js';
import { socket } from './socket.js';
import { visualFrame } from './main.js';

// Variable global para guardar la referencia del temporizador del alert JRPG
let jrpgAlertTimer = null;

// Función global para mostrar alertas con estética JRPG y temporizador de cierre
export function showJRPGAlert(message, title = 'AVISO', callback = null) {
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
window.showJRPGAlert = showJRPGAlert;

// GESTIÓN DE PROGRESIÓN (EXPERIENCIA Y SUBIDAS DE NIVEL)
export function addExperience(amount) {
  GameState.xp += amount;
  if (GameState.xp >= GameState.maxXp) {
    triggerLevelUp();
  }
}

export function triggerLevelUp() {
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

export function triggerSubclassSelection() {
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

// ACTUALIZACIÓN DE LA UI DE AVENTURA
export function updateAdventureUI() {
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

export function drawCreationPreview() {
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

export function drawSelectionPreview() {
  const canvases = document.querySelectorAll('.selection-sprite-canvas');
  canvases.forEach(canvas => {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 48, 48);
    const className = canvas.dataset.class;
    const sprite = SpriteGenerator.getHeroSprite(className, 'down', visualFrame);
    ctx.drawImage(sprite, 0, 0, 16, 16, 0, 0, 48, 48);
  });
}

export function renderCharacterSelectionList(players) {
  const container = document.getElementById('character-list');
  if (!container) return;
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

// Helper: añadir mensaje al panel de chat
export function addChatMessage(text, color = '#ffffff') {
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
export function addCombatLog(text, color = '#ffffff') {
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
export function updateTurnIndicator() {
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

export function setRandomHeroName() {
  const input = document.getElementById('hero-name-input');
  if (input) {
    input.value = getRandomSuggestedName(SUGGESTED_HERO_NAMES);
  }
}
window.setRandomHeroName = setRandomHeroName;
