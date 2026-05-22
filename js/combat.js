import { GameState } from './state.js';
import { SpriteGenerator } from './sprites.js';
import { AudioSynth } from './audio.js';
import { ClassesData } from './classes.js';
import { StoryTeller } from './story.js';
import { updateTurnIndicator, updateAdventureUI } from './ui.js';

export const CombatEngine = {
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
    const totalBorderWidth = 2 * COL_WIDTH + 7;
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

window.CombatEngine = CombatEngine;
