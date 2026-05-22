import { GameState } from './state.js';
import { SpriteGenerator } from './sprites.js';
import { AudioSynth } from './audio.js';
import { socket } from './socket.js';
import { StoryTeller } from './story.js';
import { gameTicks, visualFrame } from './main.js';

export const TileMapEngine = {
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
        const alpha = arc.life / arc.maxLife;
        const ax = arc.x * TILE + 8;
        const ay = arc.y * TILE + 8;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = '#feca57';
        ctx.lineWidth = 2;
        let ex = ax, ey = ay;
        if (arc.dir === 'right') ex = ax + TILE;
        else if (arc.dir === 'left') ex = ax - TILE;
        else if (arc.dir === 'down') ey = ay + TILE;
        else if (arc.dir === 'up') ey = ay - TILE;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        const cx1 = ax + (ex - ax) * 0.3 + (arc.dir === 'up' || arc.dir === 'down' ? TILE * 0.6 : 0);
        const cy1 = ay + (ey - ay) * 0.3 + (arc.dir === 'left' || arc.dir === 'right' ? TILE * 0.6 : 0);
        ctx.quadraticCurveTo(cx1, cy1, ex, ey);
        ctx.stroke();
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
      const nameColor = other.moralColor || '#54a0ff';
      ctx.save();
      ctx.font = 'bold 6px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      const nameWidth = ctx.measureText(other.name || '?').width;
      ctx.fillRect(other.x * TILE + 8 - nameWidth / 2 - 2, other.y * TILE - 10, nameWidth + 4, 8);
      ctx.fillStyle = nameColor;
      ctx.fillText(other.name || '?', other.x * TILE + 8, other.y * TILE - 3);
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

    ctx.save();
    ctx.font = 'bold 6px monospace';
    ctx.textAlign = 'center';
    const myName = GameState.heroName || '?';
    const myNameWidth = ctx.measureText(myName).width;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(this.playerX * TILE + 8 - myNameWidth / 2 - 2, this.playerY * TILE - 10, myNameWidth + 4, 8);
    ctx.fillStyle = '#feca57';
    ctx.fillText(myName, this.playerX * TILE + 8, this.playerY * TILE - 3);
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

function drawChatBubble(ctx, cx, baseY, text) {
  const maxWidth = 80;
  const lineH = 8;
  const padding = 4;
  ctx.save();
  ctx.font = '6px monospace';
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
  ctx.fillStyle = 'rgba(11, 20, 53, 0.88)';
  ctx.strokeStyle = '#c5a85c';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.rect(bx, by, bubbleW, bubbleH);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  lines.forEach((line, i) => {
    ctx.fillText(line, cx, by + padding + (i + 1) * lineH - 1);
  });
  ctx.restore();
}

window.TileMapEngine = TileMapEngine;
