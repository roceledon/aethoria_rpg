import { GameState } from './state.js';
import { TileMapEngine } from './map.js';
import { CombatEngine } from './combat.js';
import { StoryTeller } from './story.js';
import { AudioSynth } from './audio.js';
import { SpriteGenerator } from './sprites.js';
import { ClassesData } from './classes.js';
import { socket } from './socket.js';
import {
  showJRPGAlert,
  updateAdventureUI,
  drawCreationPreview,
  drawSelectionPreview,
  setRandomHeroName
} from './ui.js';

// BUCLE GENERAL DE RENDERING Y ANIMACIÓN (60 FPS)
export let gameTicks = 0;
export let visualFrame = 0;

function gameAnimationLoop() {
  gameTicks++;
  
  // Cambiar de frame cada 8 ticks (~130ms por frame)
  if (gameTicks % 8 === 0) {
    visualFrame = (visualFrame + 1) % 8;
  }

  const adventureActive = document.getElementById('adventure-screen')?.classList.contains('active');
  const creationActive = document.getElementById('character-creation')?.classList.contains('active');
  const combatActive = document.getElementById('combat-screen')?.classList.contains('active');
  const selectionActive = document.getElementById('character-selection')?.classList.contains('active');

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

// ASOCIACIÓN DE EVENTOS E INICIALIZACIÓN DOM
document.addEventListener('DOMContentLoaded', () => {
  // Inicializar sprites antes de nada
  SpriteGenerator.init();

  // Botón Login
  const btnLogin = document.getElementById('btn-login');
  if (btnLogin) {
    btnLogin.onclick = () => {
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
  }

  // Botón Registrar
  const btnRegister = document.getElementById('btn-register');
  if (btnRegister) {
    btnRegister.onclick = () => {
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
  }

  // Enter key en inputs de auth
  ['auth-username', 'auth-password'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          const loginBtn = document.getElementById('btn-login');
          if (loginBtn) loginBtn.click();
        }
      });
    }
  });

  const btnCredits = document.getElementById('btn-credits');
  if (btnCredits) {
    btnCredits.onclick = () => {
      AudioSynth.playSFX('menu_click');
      showJRPGAlert("Crónicas de Aethoria\n\nDesarrollado en pixel art procedural 2D con animaciones de 8 frames.\nInspirado en los RPG Maker clásicos de 16-bit.", "CRÉDITOS");
    };
  }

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
    if (!selectedCard) return;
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
  const btnConfirmCharacter = document.getElementById('btn-confirm-character');
  if (btnConfirmCharacter) {
    btnConfirmCharacter.onclick = () => {
      const nameInput = document.getElementById('hero-name-input');
      const heroName = nameInput ? (nameInput.value.trim() || 'Cecil') : 'Cecil';
      const selectedCard = document.querySelector('.class-card.selected');
      const className = selectedCard ? (selectedCard.dataset.class || 'Guerrero') : 'Guerrero';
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
  }

  // CONTROLES DE DIRECCIÓN Y KEYBOARD LISTENERS
  window.addEventListener('keydown', (e) => {
    const adventureActive = document.getElementById('adventure-screen')?.classList.contains('active');
    if (!adventureActive) return;

    // Si el chat está enfocado, solo Enter lo desfoca
    const chatInput = document.getElementById('chat-input');
    if (chatInput && document.activeElement === chatInput) {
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
      if (chatInput) chatInput.focus();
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
  const ctrlUp = document.getElementById('ctrl-up');
  if (ctrlUp) ctrlUp.onclick = () => TileMapEngine.movePlayer(0, -1);
  const ctrlDown = document.getElementById('ctrl-down');
  if (ctrlDown) ctrlDown.onclick = () => TileMapEngine.movePlayer(0, 1);
  const ctrlLeft = document.getElementById('ctrl-left');
  if (ctrlLeft) ctrlLeft.onclick = () => TileMapEngine.movePlayer(-1, 0);
  const ctrlRight = document.getElementById('ctrl-right');
  if (ctrlRight) ctrlRight.onclick = () => TileMapEngine.movePlayer(1, 0);
  const ctrlAction = document.getElementById('ctrl-action');
  if (ctrlAction) ctrlAction.onclick = () => TileMapEngine.interact();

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
  const btnCombatAttack = document.getElementById('btn-combat-attack');
  if (btnCombatAttack) {
    btnCombatAttack.onclick = () => {
      if (GameState.activeCombatId && GameState.combatTurnOwner !== GameState.playerId) return;
      if (GameState.activeCombatId) {
        socket.emit('combat_action', { combatId: GameState.activeCombatId, action: 'attack' });
      } else {
        CombatEngine.executeAction('attack');
      }
    };
  }

  const btnCombatSkill = document.getElementById('btn-combat-skill');
  if (btnCombatSkill) {
    btnCombatSkill.onclick = () => {
      const submenu = document.getElementById('combat-submenu-panel');
      const grid = document.getElementById('submenu-grid');
      const title = document.getElementById('submenu-title');
      if (!submenu || !grid || !title) return;
      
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
  }

  const btnCombatItem = document.getElementById('btn-combat-item');
  if (btnCombatItem) {
    btnCombatItem.onclick = () => {
      const submenu = document.getElementById('combat-submenu-panel');
      const grid = document.getElementById('submenu-grid');
      const title = document.getElementById('submenu-title');
      if (!submenu || !grid || !title) return;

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
  }

  const btnCombatDefend = document.getElementById('btn-combat-defend');
  if (btnCombatDefend) {
    btnCombatDefend.onclick = () => {
      if (GameState.activeCombatId && GameState.combatTurnOwner !== GameState.playerId) return;
      if (GameState.activeCombatId) {
        socket.emit('combat_action', { combatId: GameState.activeCombatId, action: 'defend' });
      } else {
        CombatEngine.executeAction('defend');
      }
    };
  }

  const btnCombatRun = document.getElementById('btn-combat-run');
  if (btnCombatRun) {
    btnCombatRun.onclick = () => {
      if (GameState.activeCombatId && GameState.combatTurnOwner !== GameState.playerId) return;
      if (GameState.activeCombatId) {
        socket.emit('combat_action', { combatId: GameState.activeCombatId, action: 'run' });
      } else {
        CombatEngine.executeAction('run');
      }
    };
  }

  // Reiniciar juego - Volver a pantalla de login
  const btnRestartGame = document.getElementById('btn-restart-game');
  if (btnRestartGame) {
    btnRestartGame.onclick = () => {
      AudioSynth.playSFX('menu_select');
      document.getElementById('ending-screen').classList.remove('active');
      document.getElementById('title-screen').classList.add('active');
      document.getElementById('auth-message').textContent = '';
    };
  }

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
