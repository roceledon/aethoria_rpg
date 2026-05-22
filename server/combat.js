const database = require('./database');

const activeMonsters = new Map(); // regionIndex -> list of monsters
let MAP_LAYOUT = null;

// Helper definitions for regions
const regions = [
  { level: 1, enemyName: "Dragón de Escarcha", bossName: "Vryndak el Dracolich" },
  { level: 8, enemyName: "Treant Corrupto", bossName: "La Madre Corrompida" },
  { level: 15, enemyName: "Serpiente del Sol", bossName: "El Sultán de Sombras" },
  { level: 22, enemyName: "Golem Tecnológico", bossName: "Lord Varek el Eterno" }
];

const ClassSkills = {
  'Guerrero': [
    { name: 'Golpe Brutal', cost: 5, range: 1, type: 'attack', mult: 1.5 },
    { name: 'Escudo de Hierro', cost: 8, range: 0, type: 'buff', stat: 'def', val: 10, dur: 10000 },
    { name: 'Furia Berserker', cost: 12, range: 0, type: 'buff_berserk', valAtk: 15, valDef: -5, dur: 10000 }
  ],
  'Mago': [
    { name: 'Bola de Fuego', cost: 8, range: 4, type: 'projectile', mult: 1.6, magical: true },
    { name: 'Tormenta Arcana', cost: 15, range: 2, type: 'aoe', mult: 2.2, magical: true },
    { name: 'Barrera Mágica', cost: 10, range: 0, type: 'buff', stat: 'def', val: 15, dur: 10000 }
  ],
  'Cazador': [
    { name: 'Flecha Doble', cost: 6, range: 4, type: 'projectile', mult: 1.4 },
    { name: 'Trampa de Hielo', cost: 10, range: 3, type: 'freeze', mult: 1.2 },
    { name: 'Ojo del Halcón', cost: 8, range: 0, type: 'buff', stat: 'atk', val: 12, dur: 10000 }
  ],
  'Curandero': [
    { name: 'Sanación Divina', cost: 8, range: 0, type: 'heal', mult: 2.0 },
    { name: 'Resurrección', cost: 20, range: 1, type: 'revive' },
    { name: 'Bendición', cost: 10, range: 0, type: 'buff_all', val: 8, dur: 10000 }
  ],
  'Pícaro': [
    { name: 'Apuñalada', cost: 5, range: 1, type: 'attack', mult: 1.8 },
    { name: 'Sombra Fugaz', cost: 8, range: 0, type: 'buff', stat: 'spd', val: 15, dur: 10000 },
    { name: 'Veneno Letal', cost: 10, range: 1, type: 'poison', mult: 1.1 }
  ],
  'Invocador': [
    { name: 'Invocar Bestia', cost: 10, range: 3, type: 'projectile', mult: 1.5, magical: true },
    { name: 'Pacto Elemental', cost: 12, range: 0, type: 'buff', stat: 'mag', val: 12, dur: 10000 },
    { name: 'Furia Invocada', cost: 18, range: 2, type: 'aoe', mult: 2.1, magical: true }
  ]
};

// Cooldown check map for items
const playerItemCooldowns = new Map(); // playerId -> lastUseTimestamp

// Dynamic Walkable Spawn finder
function findRandomWalkableCoordinates(mapLayout, count) {
  const coords = [];
  const height = mapLayout.length;
  const width = mapLayout[0].length;
  let attempts = 0;
  while (coords.length < count && attempts < 1000) {
    attempts++;
    const rx = Math.floor(Math.random() * width);
    const ry = Math.floor(Math.random() * height);
    if (rx === 2 && ry === 2) continue; // avoid starter tile
    const char = mapLayout[ry][rx];
    if (char === '.' || char === '_') {
      if (!coords.some(c => c.x === rx && c.y === ry)) {
        coords.push({ x: rx, y: ry });
      }
    }
  }
  // Fallback if map layout didn't yield enough
  while (coords.length < count) {
    coords.push({ x: 8, y: 1 });
  }
  return coords;
}

function findBossCoordinates(mapLayout) {
  let ex = 20, ey = 11;
  for (let y = 0; y < mapLayout.length; y++) {
    for (let x = 0; x < mapLayout[y].length; x++) {
      if (mapLayout[y][x] === 'E') {
        ex = x;
        ey = y;
        break;
      }
    }
  }
  const adj = [
    { x: ex, y: ey - 1 },
    { x: ex - 1, y: ey },
    { x: ex + 1, y: ey },
    { x: ex, y: ey + 1 }
  ];
  for (const c of adj) {
    if (c.x >= 0 && c.x < mapLayout[0].length && c.y >= 0 && c.y < mapLayout.length) {
      const char = mapLayout[c.y][c.x];
      if (char === '.' || char === '_') {
        return c;
      }
    }
  }
  return { x: ex, y: ey };
}

function initMonsters(mapLayout) {
  MAP_LAYOUT = mapLayout;
  const bossPos = findBossCoordinates(mapLayout);
  
  for (let r = 0; r < 4; r++) {
    const regionMonsters = [];
    const reg = regions[r];
    
    // Spawn 5 common monsters
    const spawnPoints = findRandomWalkableCoordinates(mapLayout, 5);
    spawnPoints.forEach((point, i) => {
      regionMonsters.push({
        id: `region_${r}_monster_${i}`,
        name: reg.enemyName,
        level: reg.level,
        x: point.x,
        y: point.y,
        spawnX: point.x,
        spawnY: point.y,
        hp: reg.level * 60 + 40,
        maxHp: reg.level * 60 + 40,
        mp: 30,
        maxMp: 30,
        atk: reg.level * 3 + 4,
        def: reg.level * 2 + 2,
        isBoss: false,
        lastMoveTime: 0,
        lastAttackTime: 0,
        agroTargetId: null,
        deathTime: null
      });
    });
    
    // Spawn 1 Boss
    regionMonsters.push({
      id: `region_${r}_boss`,
      name: reg.bossName,
      level: reg.level + 3,
      x: bossPos.x,
      y: bossPos.y,
      spawnX: bossPos.x,
      spawnY: bossPos.y,
      hp: reg.level * 200 + 150,
      maxHp: reg.level * 200 + 150,
      mp: 100,
      maxMp: 100,
      atk: reg.level * 5 + 10,
      def: reg.level * 4 + 8,
      isBoss: true,
      lastMoveTime: 0,
      lastAttackTime: 0,
      agroTargetId: null,
      deathTime: null
    });
    
    activeMonsters.set(r, regionMonsters);
  }
}

function isWalkable(x, y) {
  if (!MAP_LAYOUT) return false;
  if (x < 0 || x >= MAP_LAYOUT[0].length || y < 0 || y >= MAP_LAYOUT.length) return false;
  const tile = MAP_LAYOUT[y][x];
  return tile !== '#' && tile !== '~' && tile !== 'N' && tile !== 'C' && tile !== 'P' && tile !== 'E';
}

function isOccupiedByMonster(x, y, excludeId, monsters) {
  return monsters.some(m => m.id !== excludeId && m.deathTime === null && m.x === x && m.y === y);
}

function getStepTowards(mx, my, px, py, monsters) {
  const dx = px - mx;
  const dy = py - my;
  
  let moves = [];
  if (Math.abs(dx) >= Math.abs(dy)) {
    moves.push({ x: mx + (dx > 0 ? 1 : -1), y: my });
    moves.push({ x: mx, y: my + (dy > 0 ? 1 : -1) });
  } else {
    moves.push({ x: mx, y: my + (dy > 0 ? 1 : -1) });
    moves.push({ x: mx + (dx > 0 ? 1 : -1), y: my });
  }
  
  for (const move of moves) {
    if (isWalkable(move.x, move.y) && !isOccupiedByMonster(move.x, move.y, null, monsters)) {
      return move;
    }
  }
  return null;
}

function getPlayerAtk(player) {
  let val = player.atk;
  if (player.tempBuffs && player.tempBuffs.atk && Date.now() < player.tempBuffs.atk.expires) {
    val += player.tempBuffs.atk.val;
  }
  return val;
}

function getPlayerDef(player) {
  let val = player.def;
  if (player.tempBuffs && player.tempBuffs.def && Date.now() < player.tempBuffs.def.expires) {
    val += player.tempBuffs.def.val;
  }
  return val;
}

function getPlayerSpd(player) {
  let val = player.spd || 10;
  if (player.tempBuffs && player.tempBuffs.spd && Date.now() < player.tempBuffs.spd.expires) {
    val += player.tempBuffs.spd.val;
  }
  return val;
}

async function updateMonstersTick(activePlayers, io) {
  const now = Date.now();
  
  for (let r = 0; r < 4; r++) {
    const regionMonsters = activeMonsters.get(r) || [];
    const playersInRegion = [];
    activePlayers.forEach(p => {
      if (p.region_index === r) {
        playersInRegion.push(p);
      }
    });
    
    let regionChanged = false;
    
    regionMonsters.forEach(monster => {
      // Respawn
      if (monster.deathTime !== null) {
        if (now - monster.deathTime >= 10000) { // 10s
          monster.hp = monster.maxHp;
          monster.x = monster.spawnX;
          monster.y = monster.spawnY;
          monster.deathTime = null;
          monster.agroTargetId = null;
          regionChanged = true;
        }
        return;
      }
      
      // Target finding
      let closestPlayer = null;
      let minDist = 999;
      
      playersInRegion.forEach(p => {
        if (p.hp <= 0) return;
        const dx = p.x - monster.x;
        const dy = p.y - monster.y;
        const dist = Math.max(Math.abs(dx), Math.abs(dy));
        if (dist < minDist) {
          minDist = dist;
          closestPlayer = p;
        }
      });
      
      if (closestPlayer && minDist <= 5) {
        monster.agroTargetId = closestPlayer.id;
        
        // Attack
        if (minDist === 1) {
          if (now - monster.lastAttackTime >= 1500) {
            monster.lastAttackTime = now;
            const damage = Math.round(Math.max(1, monster.atk - getPlayerDef(closestPlayer)) * (Math.random() * 0.2 + 0.9));
            closestPlayer.hp = Math.max(0, closestPlayer.hp - damage);
            
            io.to(`region_${r}`).emit('player_damaged', {
              playerId: closestPlayer.id,
              damage: damage,
              hp: closestPlayer.hp,
              maxHp: closestPlayer.max_hp
            });
            
            const targetSocket = io.sockets.sockets.get(closestPlayer.socketId);
            if (targetSocket) {
              targetSocket.emit('player_update', { playerState: getCleanPlayerState(closestPlayer) });
            }
            
            if (closestPlayer.hp <= 0) {
              handlePlayerDeath(closestPlayer, io);
            }
            regionChanged = true;
          }
        } else {
          // Chase
          if (now - monster.lastMoveTime >= 1000) {
            monster.lastMoveTime = now;
            const step = getStepTowards(monster.x, monster.y, closestPlayer.x, closestPlayer.y, regionMonsters);
            if (step) {
              monster.x = step.x;
              monster.y = step.y;
              regionChanged = true;
            }
          }
        }
      } else {
        // Patrol
        monster.agroTargetId = null;
        if (now - monster.lastMoveTime >= 3000) {
          monster.lastMoveTime = now;
          const directions = [
            { dx: 0, dy: -1 },
            { dx: 0, dy: 1 },
            { dx: -1, dy: 0 },
            { dx: 1, dy: 0 },
            { dx: 0, dy: 0 }
          ];
          const dir = directions[Math.floor(Math.random() * directions.length)];
          const tx = monster.x + dir.dx;
          const ty = monster.y + dir.dy;
          
          if (isWalkable(tx, ty) && !isOccupiedByMonster(tx, ty, monster.id, regionMonsters)) {
            monster.x = tx;
            monster.y = ty;
            regionChanged = true;
          }
        }
      }
    });
    
    // Check duels
    playersInRegion.forEach(p => {
      if (p.inDuelWith && p.duelEndTime && now > p.duelEndTime) {
        const opponent = activePlayers.get(p.inDuelWith);
        p.inDuelWith = null;
        p.duelEndTime = null;
        if (opponent) {
          opponent.inDuelWith = null;
          opponent.duelEndTime = null;
        }
        io.to(`region_${r}`).emit('system_chat', { msg: `El duelo entre <strong>${p.name}</strong> y <strong>${opponent ? opponent.name : 'oponente'}</strong> ha terminado por límite de tiempo.` });
        
        // notify clients
        const socket1 = io.sockets.sockets.get(p.socketId);
        if (socket1) socket1.emit('player_update', { playerState: getCleanPlayerState(p) });
        if (opponent) {
          const socket2 = io.sockets.sockets.get(opponent.socketId);
          if (socket2) socket2.emit('player_update', { playerState: getCleanPlayerState(opponent) });
        }
      }
    });
    
    if (regionChanged || playersInRegion.length > 0) {
      const clientMonsters = regionMonsters.map(m => ({
        id: m.id,
        name: m.name,
        level: m.level,
        x: m.x,
        y: m.y,
        hp: m.hp,
        maxHp: m.maxHp,
        isBoss: m.isBoss,
        isDead: m.deathTime !== null
      }));
      io.to(`region_${r}`).emit('monsters_update', clientMonsters);
    }
  }
}

async function handlePlayerDeath(player, io) {
  player.hp = Math.round(player.max_hp * 0.50);
  player.mp = Math.round(player.max_mp * 0.50);
  player.x = 2;
  player.y = 2;
  
  const goldLost = Math.floor(player.gold * 0.10);
  player.gold = Math.max(0, player.gold - goldLost);
  
  await savePlayerMemoryToDb(player);
  
  const roomName = `region_${player.region_index}`;
  io.to(roomName).emit('system_chat', { msg: `☠️ <strong>${player.name}</strong> ha sido derrotado y reaparece en la aldea. Perdió ${goldLost} de oro.` });
  
  const playerSocket = io.sockets.sockets.get(player.socketId);
  if (playerSocket) {
    playerSocket.emit('player_died', {
      hp: player.hp,
      mp: player.mp,
      x: player.x,
      y: player.y,
      gold: player.gold
    });
    playerSocket.emit('player_update', { playerState: getCleanPlayerState(player) });
  }
  
  io.to(roomName).emit('player_moved', {
    id: player.id,
    x: player.x,
    y: player.y,
    direction: player.direction
  });
}

async function actionAttack(player, activePlayers, io) {
  if (player.hp <= 0) return;
  
  const spd = getPlayerSpd(player);
  const cooldown = Math.max(200, Math.round(1000 / (0.5 + (spd / 10))));
  const now = Date.now();
  if (now - (player.lastAttackTime || 0) < cooldown) return;
  player.lastAttackTime = now;
  
  let tx = player.x;
  let ty = player.y;
  if (player.direction === 'down') ty++;
  else if (player.direction === 'up') ty--;
  else if (player.direction === 'left') tx--;
  else if (player.direction === 'right') tx++;
  
  const r = player.region_index;
  const regionMonsters = activeMonsters.get(r) || [];
  
  // Hit monster check
  const hitMonster = regionMonsters.find(m => m.deathTime === null && m.x === tx && m.y === ty);
  if (hitMonster) {
    const damage = Math.round(Math.max(1, getPlayerAtk(player) - hitMonster.def) * (Math.random() * 0.2 + 0.9));
    hitMonster.hp = Math.max(0, hitMonster.hp - damage);
    
    io.to(`region_${r}`).emit('monster_damaged', {
      monsterId: hitMonster.id,
      damage: damage,
      hp: hitMonster.hp,
      maxHp: hitMonster.maxHp,
      attackerId: player.id
    });
    
    if (hitMonster.hp <= 0) {
      await handleMonsterKilled(player, hitMonster, io);
    }
    return;
  }
  
  // Hit player check (PvP)
  if (player.inDuelWith) {
    const opp = activePlayers.get(player.inDuelWith);
    if (opp && opp.region_index === r && opp.x === tx && opp.y === ty && opp.hp > 0) {
      const damage = Math.round(Math.max(1, getPlayerAtk(player) - getPlayerDef(opp)) * (Math.random() * 0.2 + 0.9));
      opp.hp = Math.max(0, opp.hp - damage);
      
      io.to(`region_${r}`).emit('player_damaged', {
        playerId: opp.id,
        damage: damage,
        hp: opp.hp,
        maxHp: opp.max_hp
      });
      
      const oppSocket = io.sockets.sockets.get(opp.socketId);
      if (oppSocket) {
        oppSocket.emit('player_update', { playerState: getCleanPlayerState(opp) });
      }
      
      if (opp.hp <= 0) {
        await handleDuelVictory(player, opp, activePlayers, io);
      }
    }
  }
}

function getPlayerSkill(player, index) {
  const baseSkills = ClassSkills[player.class];
  if (!baseSkills) return null;
  if (index >= 0 && index < 3) {
    return baseSkills[index];
  }
  if (index === 3 && player.subclass_selected) {
    const sub = player.subclass_selected;
    if (sub === 'Paladín') return { name: 'Luz Sagrada', cost: 15, range: 1, type: 'heal_damage', mult: 1.8 };
    if (sub === 'Bárbaro') return { name: 'Golpe Terremoto', cost: 18, range: 2, type: 'aoe', mult: 2.2 };
    if (sub === 'Archimago') return { name: 'Destello Astral', cost: 25, range: 4, type: 'projectile', mult: 2.6, magical: true };
    if (sub === 'Hechicero') return { name: 'Caos Elemental', cost: 20, range: 4, type: 'projectile', mult: 2.0, magical: true };
    if (sub === 'Francotirador') return { name: 'Disparo Letal', cost: 18, range: 4, type: 'projectile', mult: 2.4 };
    if (sub === 'Druida') return { name: 'Calamidad Natural', cost: 16, range: 3, type: 'poison', mult: 1.8 };
    if (sub === 'Obispo') return { name: 'Plegaria Celestial', cost: 22, range: 0, type: 'heal', mult: 9.9 };
    if (sub === 'Vidente') return { name: 'Juicio Estelar', cost: 18, range: 4, type: 'projectile', mult: 1.9, magical: true };
    if (sub === 'Asesino') return { name: 'Ejecución Súbita', cost: 16, range: 1, type: 'attack', mult: 2.5 };
    if (sub === 'Ladrón') return { name: 'Saqueo Veloz', cost: 8, range: 1, type: 'attack', mult: 1.2 };
    if (sub === 'Heraldo') return { name: 'Invocación Suprema', cost: 28, range: 4, type: 'projectile', mult: 2.8, magical: true };
  }
  return null;
}

function findTargetInLine(player, range, monsters, activePlayers) {
  let dx = 0, dy = 0;
  if (player.direction === 'down') dy = 1;
  else if (player.direction === 'up') dy = -1;
  else if (player.direction === 'left') dx = -1;
  else if (player.direction === 'right') dx = 1;
  
  for (let i = 1; i <= range; i++) {
    const cx = player.x + dx * i;
    const cy = player.y + dy * i;
    
    if (!isWalkable(cx, cy)) break;
    
    const m = monsters.find(mo => mo.deathTime === null && mo.x === cx && mo.y === cy);
    if (m) return m;
    
    if (player.inDuelWith) {
      const opp = activePlayers.get(player.inDuelWith);
      if (opp && opp.region_index === player.region_index && opp.x === cx && opp.y === cy && opp.hp > 0) {
        return opp;
      }
    }
  }
  return null;
}

function findTargetInFront(player, monsters, activePlayers) {
  return findTargetInLine(player, 1, monsters, activePlayers);
}

function emitPlayerEffect(player, text, color, io) {
  io.to(`region_${player.region_index}`).emit('player_effect', {
    playerId: player.id,
    text: text,
    color: color
  });
}

async function actionSkill(player, skillIndex, activePlayers, io) {
  if (player.hp <= 0) return;
  
  const skill = getPlayerSkill(player, skillIndex);
  if (!skill) return;
  
  if (player.mp < skill.cost) {
    const socket = io.sockets.sockets.get(player.socketId);
    if (socket) socket.emit('system_chat', { msg: `¡No tienes suficiente MP para usar ${skill.name}!` });
    return;
  }
  
  player.mp -= skill.cost;
  io.to(`region_${player.region_index}`).emit('player_used_skill', {
    playerId: player.id,
    playerName: player.name,
    skillName: skill.name,
    cost: skill.cost
  });
  
  const r = player.region_index;
  const regionMonsters = activeMonsters.get(r) || [];
  
  // Buff trigger
  if (skill.type === 'buff') {
    if (!player.tempBuffs) player.tempBuffs = {};
    player.tempBuffs[skill.stat] = {
      val: skill.val,
      expires: Date.now() + skill.dur
    };
    emitPlayerEffect(player, `+${skill.name}`, 'blue', io);
  } else if (skill.type === 'buff_berserk') {
    if (!player.tempBuffs) player.tempBuffs = {};
    player.tempBuffs.atk = { val: skill.valAtk, expires: Date.now() + skill.dur };
    player.tempBuffs.def = { val: skill.valDef, expires: Date.now() + skill.dur };
    emitPlayerEffect(player, `+Furia`, 'red', io);
  } else if (skill.type === 'buff_all') {
    if (!player.tempBuffs) player.tempBuffs = {};
    player.tempBuffs.atk = { val: skill.val, expires: Date.now() + skill.dur };
    player.tempBuffs.def = { val: skill.val, expires: Date.now() + skill.dur };
    emitPlayerEffect(player, `+Bendición`, 'blue', io);
  }
  
  // Heal trigger
  else if (skill.type === 'heal') {
    const healAmt = Math.round(player.mag * skill.mult);
    player.hp = Math.min(player.max_hp, player.hp + healAmt);
    emitPlayerEffect(player, `+${healAmt} HP`, 'green', io);
  }
  
  // Projectile trigger
  else if (skill.type === 'projectile') {
    const target = findTargetInLine(player, skill.range, regionMonsters, activePlayers);
    if (target) {
      const isMonster = target.id.toString().startsWith('region_') || (typeof target.id === 'string' && target.id.includes('monster'));
      const baseDamage = skill.magical ? player.mag : getPlayerAtk(player);
      const targetDef = isMonster ? target.def : getPlayerDef(target);
      const damage = Math.round(Math.max(1, baseDamage * skill.mult - targetDef) * (Math.random() * 0.2 + 0.9));
      
      if (isMonster) {
        target.hp = Math.max(0, target.hp - damage);
        io.to(`region_${r}`).emit('monster_damaged', {
          monsterId: target.id,
          damage: damage,
          hp: target.hp,
          maxHp: target.maxHp,
          attackerId: player.id
        });
        if (target.hp <= 0) {
          await handleMonsterKilled(player, target, io);
        }
      } else {
        target.hp = Math.max(0, target.hp - damage);
        io.to(`region_${r}`).emit('player_damaged', {
          playerId: target.id,
          damage: damage,
          hp: target.hp,
          maxHp: target.max_hp
        });
        const oppSocket = io.sockets.sockets.get(target.socketId);
        if (oppSocket) oppSocket.emit('player_update', { playerState: getCleanPlayerState(target) });
        if (target.hp <= 0) {
          await handleDuelVictory(player, target, activePlayers, io);
        }
      }
    }
  }
  
  // Direct touch skills (melee)
  else if (skill.type === 'attack' || skill.type === 'poison' || skill.type === 'freeze') {
    const target = findTargetInFront(player, regionMonsters, activePlayers);
    if (target) {
      const isMonster = target.id.toString().startsWith('region_') || (typeof target.id === 'string' && target.id.includes('monster'));
      const baseDamage = skill.magical ? player.mag : getPlayerAtk(player);
      const targetDef = isMonster ? target.def : getPlayerDef(target);
      const damage = Math.round(Math.max(1, baseDamage * skill.mult - targetDef) * (Math.random() * 0.2 + 0.9));
      
      if (isMonster) {
        target.hp = Math.max(0, target.hp - damage);
        io.to(`region_${r}`).emit('monster_damaged', {
          monsterId: target.id,
          damage: damage,
          hp: target.hp,
          maxHp: target.maxHp,
          attackerId: player.id
        });
        if (skill.type === 'freeze') {
          target.lastMoveTime = Date.now() + 3000; // stun 3s
        }
        if (target.hp <= 0) {
          await handleMonsterKilled(player, target, io);
        }
      } else {
        target.hp = Math.max(0, target.hp - damage);
        io.to(`region_${r}`).emit('player_damaged', {
          playerId: target.id,
          damage: damage,
          hp: target.hp,
          maxHp: target.max_hp
        });
        const oppSocket = io.sockets.sockets.get(target.socketId);
        if (oppSocket) oppSocket.emit('player_update', { playerState: getCleanPlayerState(target) });
        if (target.hp <= 0) {
          await handleDuelVictory(player, target, activePlayers, io);
        }
      }
    }
  }
  
  // AoE trigger
  else if (skill.type === 'aoe') {
    regionMonsters.forEach(m => {
      if (m.deathTime !== null) return;
      const dist = Math.max(Math.abs(m.x - player.x), Math.abs(m.y - player.y));
      if (dist <= skill.range) {
        const baseDamage = skill.magical ? player.mag : getPlayerAtk(player);
        const damage = Math.round(Math.max(1, baseDamage * skill.mult - m.def) * (Math.random() * 0.2 + 0.9));
        m.hp = Math.max(0, m.hp - damage);
        io.to(`region_${r}`).emit('monster_damaged', {
          monsterId: m.id,
          damage: damage,
          hp: m.hp,
          maxHp: m.maxHp,
          attackerId: player.id
        });
        if (m.hp <= 0) {
          handleMonsterKilled(player, m, io);
        }
      }
    });
    
    if (player.inDuelWith) {
      const opp = activePlayers.get(player.inDuelWith);
      if (opp && opp.region_index === r && opp.hp > 0) {
        const dist = Math.max(Math.abs(opp.x - player.x), Math.abs(opp.y - player.y));
        if (dist <= skill.range) {
          const baseDamage = skill.magical ? player.mag : getPlayerAtk(player);
          const damage = Math.round(Math.max(1, baseDamage * skill.mult - opp.def) * (Math.random() * 0.2 + 0.9));
          opp.hp = Math.max(0, opp.hp - damage);
          io.to(`region_${r}`).emit('player_damaged', {
            playerId: opp.id,
            damage: damage,
            hp: opp.hp,
            maxHp: opp.max_hp
          });
          const oppSocket = io.sockets.sockets.get(opp.socketId);
          if (oppSocket) oppSocket.emit('player_update', { playerState: getCleanPlayerState(opp) });
          if (opp.hp <= 0) {
            handleDuelVictory(player, opp, activePlayers, io);
          }
        }
      }
    }
  }
  
  // Mixed effects (heal + damage)
  else if (skill.type === 'heal_damage') {
    // heal self
    const healAmt = Math.round(player.mag * 0.8);
    player.hp = Math.min(player.max_hp, player.hp + healAmt);
    emitPlayerEffect(player, `+${healAmt} HP`, 'green', io);
    
    // hit front
    const target = findTargetInFront(player, regionMonsters, activePlayers);
    if (target) {
      const isMonster = target.id.toString().startsWith('region_') || (typeof target.id === 'string' && target.id.includes('monster'));
      const damage = Math.round(Math.max(1, getPlayerAtk(player) * skill.mult - target.def) * (Math.random() * 0.2 + 0.9));
      
      if (isMonster) {
        target.hp = Math.max(0, target.hp - damage);
        io.to(`region_${r}`).emit('monster_damaged', {
          monsterId: target.id,
          damage: damage,
          hp: target.hp,
          maxHp: target.maxHp,
          attackerId: player.id
        });
        if (target.hp <= 0) {
          await handleMonsterKilled(player, target, io);
        }
      } else {
        target.hp = Math.max(0, target.hp - damage);
        io.to(`region_${r}`).emit('player_damaged', {
          playerId: target.id,
          damage: damage,
          hp: target.hp,
          maxHp: target.max_hp
        });
        const oppSocket = io.sockets.sockets.get(target.socketId);
        if (oppSocket) oppSocket.emit('player_update', { playerState: getCleanPlayerState(target) });
        if (target.hp <= 0) {
          await handleDuelVictory(player, target, activePlayers, io);
        }
      }
    }
  }
  
  await savePlayerMemoryToDb(player);
  
  const socket = io.sockets.sockets.get(player.socketId);
  if (socket) {
    socket.emit('player_update', { playerState: getCleanPlayerState(player) });
  }
}

async function useItem(player, itemName, io) {
  const now = Date.now();
  const lastUse = playerItemCooldowns.get(player.id) || 0;
  if (now - lastUse < 2000) { // 2 seconds cooldown
    const socket = io.sockets.sockets.get(player.socketId);
    if (socket) socket.emit('system_chat', { msg: `¡Inventario en enfriamiento! Espera un momento.` });
    return;
  }
  
  const itemIndex = player.inventory.findIndex(i => i.name === itemName);
  if (itemIndex === -1 || player.inventory[itemIndex].count <= 0) {
    const socket = io.sockets.sockets.get(player.socketId);
    if (socket) socket.emit('system_chat', { msg: `No tienes ${itemName} en tu inventario.` });
    return;
  }
  
  const item = player.inventory[itemIndex];
  
  if (player.hp <= 0 && item.name !== 'Pluma de Fénix') {
    const socket = io.sockets.sockets.get(player.socketId);
    if (socket) socket.emit('system_chat', { msg: `¡Estás derrotado! Usa una Pluma de Fénix para revivir.` });
    return;
  }
  
  if (player.hp > 0 && item.name === 'Pluma de Fénix') {
    const socket = io.sockets.sockets.get(player.socketId);
    if (socket) socket.emit('system_chat', { msg: `No necesitas revivir.` });
    return;
  }
  
  playerItemCooldowns.set(player.id, now);
  
  item.count--;
  if (item.count === 0) {
    player.inventory.splice(itemIndex, 1);
  }
  
  let effectText = '';
  let color = 'green';
  
  if (item.name === 'Poción de HP') {
    const healAmt = 50;
    player.hp = Math.min(player.max_hp, player.hp + healAmt);
    effectText = `+50 HP`;
  } else if (item.name === 'Éter de MP') {
    const healAmt = 20;
    player.mp = Math.min(player.max_mp, player.mp + healAmt);
    effectText = `+20 MP`;
    color = 'blue';
  } else if (item.name === 'Poción Suprema') {
    player.hp = player.max_hp;
    player.mp = player.max_mp;
    effectText = `HP/MP MÁX`;
    color = 'green';
  } else if (item.name === 'Pluma de Fénix') {
    player.hp = Math.round(player.max_hp * 0.25);
    effectText = `REVIVIR`;
    color = 'green';
  }
  
  // Save to DB
  const invMap = {};
  player.inventory.forEach(i => invMap[i.name] = i.count);
  await database.saveInventory(player.id, invMap);
  await savePlayerMemoryToDb(player);
  
  const r = player.region_index;
  io.to(`region_${r}`).emit('player_healed', {
    playerId: player.id,
    text: effectText,
    color: color,
    hp: player.hp,
    maxHp: player.max_hp,
    mp: player.mp,
    maxMp: player.max_mp,
    itemName: item.name
  });
  
  const socket = io.sockets.sockets.get(player.socketId);
  if (socket) {
    socket.emit('player_update', { playerState: getCleanPlayerState(player) });
  }
}

function handleDisconnect(playerId) {
  // Clear any duel states referencing this player
  playerItemCooldowns.delete(playerId);
}

function getMonstersInRegion(regionIndex) {
  return activeMonsters.get(regionIndex) || [];
}

async function savePlayerMemoryToDb(player) {
  const row = {
    id: player.id,
    level: player.level,
    hp: player.hp,
    max_hp: player.max_hp,
    mp: player.mp,
    max_mp: player.max_mp,
    exp: player.exp,
    region_index: player.region_index,
    x: player.x,
    y: player.y,
    alignment_light: player.alignment_light,
    alignment_balance: player.alignment_balance,
    alignment_shadow: player.alignment_shadow,
    gold: player.gold,
    atk: player.atk,
    def: player.def,
    mag: player.mag,
    spd: player.spd,
    lck: player.lck,
    subclass_selected: player.subclass_selected,
    skills_unlocked: player.skills_unlocked.join(','),
    completed_regions: player.completed_regions.join(',')
  };
  await database.savePlayer(row);
}

function getCleanPlayerState(player) {
  return {
    id: player.id,
    name: player.name,
    class: player.class,
    level: player.level,
    hp: player.hp,
    max_hp: player.max_hp,
    mp: player.mp,
    max_mp: player.max_mp,
    exp: player.exp,
    region_index: player.region_index,
    x: player.x,
    y: player.y,
    alignment_light: player.alignment_light,
    alignment_balance: player.alignment_balance,
    alignment_shadow: player.alignment_shadow,
    gold: player.gold,
    atk: player.atk,
    def: player.def,
    mag: player.mag,
    spd: player.spd,
    lck: player.lck,
    subclass_selected: player.subclass_selected,
    skills_unlocked: player.skills_unlocked,
    completed_regions: player.completed_regions,
    inventory: player.inventory,
    gear: player.gear
  };
}

async function handleMonsterKilled(player, monster, io) {
  monster.deathTime = Date.now();
  
  const xpGained = monster.isBoss ? (monster.level * 80) : (monster.level * 15 + 10);
  const goldGained = monster.isBoss ? (monster.level * 40) : (monster.level * 5 + Math.floor(Math.random() * 6));
  
  player.exp += xpGained;
  player.gold += goldGained;
  
  const nextLevelXp = Math.round(100 * Math.pow(1.5, player.level - 1));
  let leveledUp = false;
  if (player.exp >= nextLevelXp) {
    player.exp -= nextLevelXp;
    player.level++;
    player.max_hp += 15;
    player.max_mp += 5;
    player.hp = player.max_hp;
    player.mp = player.max_mp;
    player.atk += 2;
    player.def += 2;
    leveledUp = true;
  }
  
  if (monster.isBoss) {
    player.bossDefeated[player.region_index] = true;
    await database.defeatBoss(player.id, player.region_index);
  }
  
  await savePlayerMemoryToDb(player);
  
  const r = player.region_index;
  io.to(`region_${r}`).emit('monster_died', {
    monsterId: monster.id,
    killerId: player.id,
    xpGained: xpGained,
    goldGained: goldGained
  });
  io.to(`region_${r}`).emit('system_chat', {
    msg: `⚔️ <strong>${player.name}</strong> derrotó a <strong>${monster.name}</strong> (+${xpGained} EXP, +${goldGained} Oro).`
  });
  
  if (leveledUp) {
    io.to(`region_${r}`).emit('system_chat', {
      msg: `🎉 ¡<strong>${player.name}</strong> ha subido al nivel ${player.level}!`
    });
    
    const socket = io.sockets.sockets.get(player.socketId);
    if (socket) {
      socket.emit('player_levelup');
    }
  }
  
  const socket = io.sockets.sockets.get(player.socketId);
  if (socket) {
    socket.emit('player_update', { playerState: getCleanPlayerState(player) });
  }
}

async function handleDuelVictory(winner, loser, activePlayers, io) {
  winner.inDuelWith = null;
  winner.duelEndTime = null;
  loser.inDuelWith = null;
  loser.duelEndTime = null;
  
  loser.hp = Math.round(loser.max_hp * 0.25); // queda al 25% de vida
  
  await savePlayerMemoryToDb(winner);
  await savePlayerMemoryToDb(loser);
  
  const r = winner.region_index;
  io.to(`region_${r}`).emit('system_chat', {
    msg: `👑 ¡<strong>${winner.name}</strong> ha derrotado a <strong>${loser.name}</strong> en un duelo de honor!`
  });
  
  // Enviar updates
  const wSocket = io.sockets.sockets.get(winner.socketId);
  if (wSocket) {
    wSocket.emit('player_update', { playerState: getCleanPlayerState(winner) });
  }
  
  const lSocket = io.sockets.sockets.get(loser.socketId);
  if (lSocket) {
    lSocket.emit('player_update', { playerState: getCleanPlayerState(loser) });
  }
  
  // Mostrar efecto de curación/restablecimiento del perdedor
  io.to(`region_${r}`).emit('player_healed', {
    playerId: loser.id,
    text: `DUELO FIN`,
    color: 'green',
    hp: loser.hp,
    maxHp: loser.max_hp,
    mp: loser.mp,
    maxMp: loser.max_mp
  });
}

module.exports = {
  initMonsters,
  updateMonstersTick,
  actionAttack,
  actionSkill,
  useItem,
  handleDisconnect,
  getMonstersInRegion,
  getCleanPlayerState,
  savePlayerMemoryToDb
};
