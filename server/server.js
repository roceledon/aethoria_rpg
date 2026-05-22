const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');
const database = require('./database');
const combat = require('./combat');

const regions = [
  { level: 1, enemyName: "Dragón de Escarcha", bossName: "Vryndak el Dracolich" },
  { level: 8, enemyName: "Treant Corrupto", bossName: "La Madre Corrompida" },
  { level: 15, enemyName: "Serpiente del Sol", bossName: "El Sultán de Sombras" },
  { level: 22, enemyName: "Golem Tecnológico", bossName: "Lord Varek el Eterno" }
];

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

const PORT = 8000;

// Serve static client files from the root directory
app.use(express.static(path.join(__dirname, '..')));

// Map Layout for Server-Side Collision Validation
const layoutStr = `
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
`.trim();

const MAP_LAYOUT = layoutStr.split('\n').map(line => line.padEnd(35, "#").substring(0, 35));

// Active Player Sessions
const activePlayers = new Map();

io.on('connection', (socket) => {
  console.log(`Un cliente se ha conectado: ${socket.id}`);

  // 1. REGISTER
  socket.on('register', async ({ username, password }) => {
    try {
      const res = await database.registerUser(username, password);
      socket.emit('register_response', res);
    } catch (err) {
      console.error(err);
      socket.emit('register_response', { success: false, error: 'Error del servidor durante el registro.' });
    }
  });

  // 2. LOGIN
  socket.on('login', async ({ username, password }) => {
    try {
      const res = await database.loginUser(username, password);
      if (res.success) {
        socket.userId = res.user.id;
      }
      socket.emit('login_response', res);
    } catch (err) {
      console.error(err);
      socket.emit('login_response', { success: false, error: 'Error del servidor durante el inicio de sesión.' });
    }
  });

  // 2b. SELECT CHARACTER
  socket.on('select_character', async ({ playerId }) => {
    try {
      if (!socket.userId) {
        return socket.emit('select_character_response', { success: false, error: 'Debe iniciar sesión primero.' });
      }
      const player = await database.getPlayer(playerId);
      if (!player || player.user_id !== socket.userId) {
        return socket.emit('select_character_response', { success: false, error: 'Héroe no encontrado o no pertenece a esta cuenta.' });
      }
      socket.playerId = playerId;
      socket.emit('select_character_response', { success: true, playerId });
    } catch (err) {
      console.error(err);
      socket.emit('select_character_response', { success: false, error: 'Error al seleccionar personaje.' });
    }
  });

  // 3. CREATE CHARACTER
  socket.on('create_character', async ({ name, className, hp, mp, stats, gold, skillsUnlocked }) => {
    try {
      if (!socket.userId) {
        return socket.emit('create_character_response', { success: false, error: 'Debe iniciar sesión primero.' });
      }

      // Validar límite de 3 personajes
      const existingPlayers = await database.getPlayersByUserId(socket.userId);
      if (existingPlayers && existingPlayers.length >= 3) {
        return socket.emit('create_character_response', { success: false, error: 'Límite de personajes alcanzado (máximo 3).' });
      }

      // Convert skills array to comma-separated string
      const skillsStr = (skillsUnlocked || []).join(',');

      const res = await database.createPlayer(socket.userId, name, className, hp, mp, stats, gold, skillsStr);
      if (res.success) {
        socket.playerId = res.playerId;
        const player = await database.getPlayer(res.playerId);
        socket.emit('create_character_response', { success: true, player });
      } else {
        socket.emit('create_character_response', res);
      }
    } catch (err) {
      console.error(err);
      socket.emit('create_character_response', { success: false, error: 'Error al crear el personaje.' });
    }
  });

  // 4. JOIN GAME WORLD
  socket.on('join_game', async () => {
    try {
      if (!socket.playerId) {
        return socket.emit('join_game_response', { success: false, error: 'Héroe no encontrado.' });
      }

      // Fetch player data and related tables
      const playerRow = await database.getPlayer(socket.playerId);
      if (!playerRow) {
        return socket.emit('join_game_response', { success: false, error: 'Personaje no cargado.' });
      }

      const inv = await database.getInventory(playerRow.id);
      const eq = (await database.getEquipment(playerRow.id)) || {};
      const chests = await database.getOpenedChests(playerRow.id);
      const npcs = await database.getSpokenNpcs(playerRow.id);
      const bosses = await database.getDefeatedBosses(playerRow.id);

      // Reconstruct inventory format for client
      const clientInventory = [];
      const itemTemplates = {
        'Poción de HP': { effect: 'HealHP', value: 50, desc: 'Restaura 50 HP.' },
        'Éter de MP': { effect: 'HealMP', value: 20, desc: 'Restaura 20 MP.' },
        'Pluma de Fénix': { effect: 'Revive', value: 1, desc: 'Revive con 25% HP.' },
        'Poción Suprema': { effect: 'HealHP', value: 9999, desc: 'Restaura todo HP/MP.' }
      };

      Object.keys(inv).forEach(itemId => {
        const qty = inv[itemId];
        if (qty > 0) {
          const templ = itemTemplates[itemId] || { effect: 'none', value: 0, desc: 'Objeto misterioso.' };
          clientInventory.push({
            name: itemId,
            count: qty,
            ...templ
          });
        }
      });

      // Default inventory if empty
      if (clientInventory.length === 0 && playerRow.level === 1) {
        clientInventory.push(
          { name: 'Poción de HP', count: 3, effect: 'HealHP', value: 50, desc: 'Restaura 50 HP.' },
          { name: 'Éter de MP', count: 2, effect: 'HealMP', value: 20, desc: 'Restaura 20 MP.' },
          { name: 'Pluma de Fénix', count: 1, effect: 'Revive', value: 1, desc: 'Revive con 25% HP.' }
        );
        // Save initial default inventory to DB
        const initialInvMap = { 'Poción de HP': 3, 'Éter de MP': 2, 'Pluma de Fénix': 1 };
        await database.saveInventory(playerRow.id, initialInvMap);
      }

      // Reconstruct player object for memory
      const playerObj = {
        id: playerRow.id,
        socketId: socket.id,
        name: playerRow.name,
        class: playerRow.class,
        level: playerRow.level,
        hp: playerRow.hp,
        max_hp: playerRow.max_hp,
        mp: playerRow.mp,
        max_mp: playerRow.max_mp,
        exp: playerRow.exp,
        region_index: playerRow.region_index,
        x: playerRow.x,
        y: playerRow.y,
        direction: 'down',
        alignment_light: playerRow.alignment_light,
        alignment_balance: playerRow.alignment_balance,
        alignment_shadow: playerRow.alignment_shadow,
        gold: playerRow.gold,
        atk: playerRow.atk,
        def: playerRow.def,
        mag: playerRow.mag,
        spd: playerRow.spd,
        lck: playerRow.lck,
        subclass_selected: playerRow.subclass_selected,
        skills_unlocked: playerRow.skills_unlocked ? playerRow.skills_unlocked.split(',') : [],
        completed_regions: playerRow.completed_regions ? playerRow.completed_regions.split(',').map(Number) : [],
        chatBubble: null,
        chestsOpened: chests,
        npcsSpoken: npcs,
        bossDefeated: bosses,
        inventory: clientInventory,
        gear: {
          weapon: eq.weapon || 'Ninguna',
          armor: eq.armor || 'Ninguna',
          accessory: eq.accessory || 'Ninguna'
        }
      };

      activePlayers.set(playerRow.id, playerObj);

      // Join regional Socket.io room
      const roomName = `region_${playerObj.region_index}`;
      socket.join(roomName);

      // Retrieve other players in region
      const otherPlayersInRegion = [];
      activePlayers.forEach((otherPlayer, otherId) => {
        if (otherId !== playerObj.id && otherPlayer.region_index === playerObj.region_index) {
          otherPlayersInRegion.push({
            id: otherPlayer.id,
            name: otherPlayer.name,
            class: otherPlayer.class,
            level: otherPlayer.level,
            x: otherPlayer.x,
            y: otherPlayer.y,
            direction: otherPlayer.direction,
            chatBubble: otherPlayer.chatBubble,
            moralColor: getPlayerMoralColor(otherPlayer)
          });
        }
      });

      // Send game initialization package
      socket.emit('game_init', {
        player: playerObj,
        others: otherPlayersInRegion
      });

      // Broadcast join to others in region
      socket.to(roomName).emit('player_joined', {
        id: playerObj.id,
        name: playerObj.name,
        class: playerObj.class,
        level: playerObj.level,
        x: playerObj.x,
        y: playerObj.y,
        direction: playerObj.direction,
        moralColor: getPlayerMoralColor(playerObj)
      });

    } catch (err) {
      console.error(err);
      socket.emit('join_game_response', { success: false, error: 'Error al unirse al mundo del juego.' });
    }
  });

  // 5. PLAYER MOVEMENT
  socket.on('move', async ({ dx, dy }) => {
    const player = getActivePlayerBySocketId(socket.id);
    if (!player) return;

    if (player.hp <= 0) return;

    // Set direction
    if (dx > 0) player.direction = 'right';
    else if (dx < 0) player.direction = 'left';
    else if (dy > 0) player.direction = 'down';
    else if (dy < 0) player.direction = 'up';

    const targetX = player.x + dx;
    const targetY = player.y + dy;

    // Boundaries
    if (targetX < 0 || targetX >= 35 || targetY < 0 || targetY >= 35) return;

    // Collision Check
    const tile = MAP_LAYOUT[targetY][targetX];
    if (tile === '#' || tile === '~' || tile === 'N' || tile === 'C') {
      return; // Obstructed (clash)
    }

    // Move player
    player.x = targetX;
    player.y = targetY;

    const roomName = `region_${player.region_index}`;
    // Broadcast movement to other players in region
    io.to(roomName).emit('player_moved', {
      id: player.id,
      x: player.x,
      y: player.y,
      direction: player.direction
    });

    // Check events
    if (tile === 'E') {
      // Entrance of Temple
      if (!player.bossDefeated[player.region_index]) {
        socket.emit('system_chat', { msg: `¡Has entrado en el territorio de <strong>${regions[player.region_index].bossName}</strong>! Ten cuidado.` });
      } else {
        socket.emit('trigger_interaction', { type: 'temple_cleared' });
      }
    } else if (tile === 'P') {
      // Portal final
      if (player.bossDefeated[player.region_index]) {
        socket.emit('trigger_interaction', { type: 'portal' });
      } else {
        socket.emit('trigger_interaction', { type: 'portal_locked' });
      }
    }
  });

  // 6. INTERACT WITH OBSTACLE (CHEST / NPC / PLAYER DUEL)
  socket.on('interact', async () => {
    const player = getActivePlayerBySocketId(socket.id);
    if (!player) return;

    if (player.hp <= 0) return;

    let fx = player.x;
    let fy = player.y;
    if (player.direction === 'down') fy++;
    else if (player.direction === 'up') fy--;
    else if (player.direction === 'left') fx--;
    else if (player.direction === 'right') fx++;

    if (fx < 0 || fx >= 35 || fy < 0 || fy >= 35) return;

    // Check if there is another player in front of us
    let targetPlayer = null;
    activePlayers.forEach((p) => {
      if (p.region_index === player.region_index && p.x === fx && p.y === fy) {
        targetPlayer = p;
      }
    });

    if (targetPlayer) {
      // Request a PvP Duel!
      socket.emit('system_chat', { msg: `Retaste a un duelo a <strong>${targetPlayer.name}</strong>. Esperando respuesta...` });
      io.to(targetPlayer.socketId).emit('duel_challenge_received', {
        challengerId: player.id,
        challengerName: player.name
      });
      return;
    }

    const tile = MAP_LAYOUT[fy][fx];
    const rIdx = player.region_index;
    const key = `${rIdx}_${fx}_${fy}`;

    if (tile === 'C') {
      if (player.chestsOpened[key]) {
        socket.emit('interaction_result', { type: 'chest_empty' });
      } else {
        player.chestsOpened[key] = true;
        await database.openChest(player.id, key);

        let lootDesc = '';
        if (fx === 5 && fy === 2) {
          // Supply chest
          if (rIdx === 0) {
            player.gold += 100; addInventoryMem(player, 'Poción de HP', 2);
            lootDesc = '¡Encontraste 2 Pociones de HP y 100 Oro!';
          } else if (rIdx === 1) {
            addInventoryMem(player, 'Poción de HP', 2); addInventoryMem(player, 'Éter de MP', 1);
            lootDesc = '¡Encontraste 2 Pociones de HP y 1 Éter de MP!';
          } else if (rIdx === 2) {
            player.gold += 200; addInventoryMem(player, 'Poción de HP', 3);
            lootDesc = '¡Encontraste 3 Pociones de HP y 200 Oro!';
          } else {
            addInventoryMem(player, 'Éter de MP', 3); player.gold += 300;
            lootDesc = '¡Encontraste 3 Éteres de MP y 300 Oro!';
          }
        } else if (fx === 6 && fy === 25) {
          // Cofre de equipo - va al inventario, no se auto-equipa
          if (rIdx === 0) {
            let wp = '';
            if (player.class === 'Guerrero') wp = 'Espada de Acero (+5 ATK)';
            else if (player.class === 'Mago') wp = 'Bastón de Fresno (+5 MAG)';
            else if (player.class === 'Cazador') wp = 'Arco Recurvo (+5 ATK)';
            else if (player.class === 'Curandero') wp = 'Cetro de Luz (+5 MAG)';
            else if (player.class === 'Pícaro') wp = 'Dagas Gemelas (+5 ATK)';
            else wp = 'Grimorio de Almas (+5 MAG)';
            addInventoryMem(player, wp, 1);
            lootDesc = `¡Encontraste la potente arma: ${wp}! (Equipa desde el inventario)`;
          } else if (rIdx === 1) {
            addInventoryMem(player, 'Armadura de Placas (+8 DEF)', 1);
            lootDesc = '¡Encontraste la armadura: Armadura de Placas (+8 DEF)! (Equipa desde el inventario)';
          } else if (rIdx === 2) {
            addInventoryMem(player, 'Botas de la Tempestad (+10 SPD)', 1);
            lootDesc = '¡Encontraste el accesorio: Botas de la Tempestad (+10 SPD)! (Equipa desde el inventario)';
          } else {
            addInventoryMem(player, 'Poción Suprema', 1);
            lootDesc = '¡Encontraste la legendaria: Poción Suprema (Restaura todo HP/MP)!';
          }
        } // cierre else if (fx === 6 && fy === 25)

        // Save inventory and player updates
        const invMap = {};
        player.inventory.forEach(i => invMap[i.name] = i.count);
        await database.saveInventory(player.id, invMap);
        await savePlayerMemoryToDb(player);
        // Save equipment if gear was auto-equipped (solo poción suprema no cambia gear)
        await database.saveEquipment(player.id, {
          weapon: player.gear.weapon,
          armor: player.gear.armor,
          accessory: player.gear.accessory
        });

        socket.emit('interaction_result', {
          type: 'chest_loot',
          lootDesc,
          playerState: getCleanPlayerState(player)
        });
      } // cierre if (tile === 'C')
    } else if (tile === 'N') {
      if (fx === 2 && fy === 0) {
        // Village Elder
        let dialogue = '';
        if (rIdx === 0) dialogue = '"¡Héroe! Lord Varek ha corrupto a Vryndak el Dracolich. Sigue el sendero helado hacia el sur para llegar al Templo."';
        else if (rIdx === 1) dialogue = '"El Bosque de Elaryon sufre. La Madre Corrompida llora savia venenosa en el templo del sur."';
        else if (rIdx === 2) dialogue = '"El sol quema en Sha\'Arak, pero el Sultán de las Sombras quemará tu alma. Camina hacia el sur."';
        else dialogue = '"Te encuentras en el reactor de Mireth. Lord Varek está en la cámara final. ¡El velo se derrumba!"';

        await database.speakNpc(player.id, key);
        player.npcsSpoken[key] = true;

        socket.emit('interaction_result', {
          type: 'elder_dialogue',
          text: dialogue
        });
      } else if (fx === 6 && fy === 10) {
        // Side Quest NPC
        if (player.npcsSpoken[key]) {
          socket.emit('interaction_result', {
            type: 'elder_dialogue',
            text: '"Muchas gracias por tu valiosa ayuda, héroe. Que los Cristales elementales guíen tu espada."'
          });
        } else {
          socket.emit('interaction_result', {
            type: 'side_quest',
            regionIndex: rIdx
          });
        }
      }
    }
  });

  // 7. SIDE QUEST MORAL RESOLUTION
  socket.on('resolve_side_quest', async ({ choice }) => {
    const player = getActivePlayerBySocketId(socket.id);
    if (!player) return;

    const key = `${player.region_index}_6_10`;
    player.npcsSpoken[key] = true;
    await database.speakNpc(player.id, key);

    const rIdx = player.region_index;
    let gearUpdated = false; // ya no se usa - gear va al inventario

    // Alignment points and rewards
    if (choice === 'light') {
      player.alignment_light += 10;
      if (rIdx === 0) {
        player.gold += 100;
      } else if (rIdx === 1) {
        player.max_hp += 15;
        player.hp = player.max_hp;
      } else if (rIdx === 2) {
        player.gold += 150;
      } else if (rIdx === 3) {
        player.max_mp += 10;
        player.mp = player.max_mp;
      }
    } else if (choice === 'balance') {
      player.alignment_balance += 10;
      if (rIdx === 0) {
        // Da al inventario en lugar de auto-equipar
        addInventoryMem(player, 'Anillo de Plata (+2 DEF)', 1);
      } else if (rIdx === 1) {
        addInventoryMem(player, 'Manto Verde (+4 DEF)', 1);
      } else if (rIdx === 2) {
        addInventoryMem(player, 'Botas del Viento (+4 SPD)', 1);
      } else if (rIdx === 3) {
        addInventoryMem(player, 'Cristal Rúnico (+4 MAG)', 1);
      }
    } else if (choice === 'shadow') {
      player.alignment_shadow += 10;
      if (rIdx === 0) {
        player.gold += 300;
      } else if (rIdx === 1) {
        player.atk += 5;
      } else if (rIdx === 2) {
        player.gold += 400;
      } else if (rIdx === 3) {
        player.mag += 8;
      }
    }

    if (gearUpdated) {
      await database.saveEquipment(player.id, {
        weapon: player.gear.weapon,
        armor: player.gear.armor,
        accessory: player.gear.accessory
      });
    }

    await savePlayerMemoryToDb(player);
    // Save inventory
    const sqInvMap = {};
    player.inventory.forEach(i => sqInvMap[i.name] = i.count);
    await database.saveInventory(player.id, sqInvMap);

    socket.emit('interaction_result', {
      type: 'side_quest_resolved',
      choice,
      playerState: getCleanPlayerState(player)
    });
  });

  // 8. TEMPLE BOSS FIGHT START (real-time boss exists on the map now, no-op)

  // 9. REGIONAL MORAL DECISION PORTAL
  socket.on('resolve_portal_decision', async ({ choice }) => {
    const player = getActivePlayerBySocketId(socket.id);
    if (!player) return;

    const rIdx = player.region_index;
    let gearUpdated = false; // equipo va al inventario

    // Save choice alignment and rewards
    if (choice === 'light') {
      player.alignment_light += 25;
      if (rIdx === 0) {
        addInventoryMem(player, 'Amuleto Celestial (+5 LCK)', 1);
      } else if (rIdx === 1) {
        player.max_hp += 20;
        player.hp = player.max_hp;
      } else if (rIdx === 2) {
        player.spd += 8;
      }
    } else if (choice === 'balance') {
      player.alignment_balance += 25;
      if (rIdx === 0) {
        addInventoryMem(player, 'Anillo Rúnico (+5 DEF)', 1);
      } else if (rIdx === 1) {
        player.max_mp += 15;
        player.mp = player.max_mp;
      } else if (rIdx === 2) {
        player.def += 8;
      }
    } else if (choice === 'shadow') {
      player.alignment_shadow += 25;
      if (rIdx === 0) {
        addInventoryMem(player, 'Daga del Abismo (+8 ATK)', 1);
      } else if (rIdx === 1) {
        player.mag += 10;
      } else if (rIdx === 2) {
        player.atk += 10;
      }
    }

    // Guardar inventario (equipo va al inventario)
    const portalInvMap = {};
    player.inventory.forEach(i => portalInvMap[i.name] = i.count);
    await database.saveInventory(player.id, portalInvMap);

    // Completed region
    if (!player.completed_regions.includes(player.region_index)) {
      player.completed_regions.push(player.region_index);
    }

    // Teleport to next region if not final
    const oldRegion = player.region_index;
    if (player.region_index < 3) {
      player.region_index += 1;
      player.x = 2;
      player.y = 2;
      
      await savePlayerMemoryToDb(player);

      // Leave old room, join new
      socket.leave(`region_${oldRegion}`);
      socket.join(`region_${player.region_index}`);

      socket.emit('region_changed', {
        playerState: getCleanPlayerState(player)
      });

      // Broadcast left to old region room
      io.to(`region_${oldRegion}`).emit('player_left', { id: player.id });

      // Notify new region room players
      const otherPlayersInRegion = [];
      activePlayers.forEach((otherPlayer, otherId) => {
        if (otherId !== player.id && otherPlayer.region_index === player.region_index) {
          otherPlayersInRegion.push({
            id: otherPlayer.id,
            name: otherPlayer.name,
            class: otherPlayer.class,
            level: otherPlayer.level,
            x: otherPlayer.x,
            y: otherPlayer.y,
            direction: otherPlayer.direction,
            chatBubble: otherPlayer.chatBubble,
            moralColor: getPlayerMoralColor(otherPlayer)
          });
        }
      });

      socket.emit('others_update', { others: otherPlayersInRegion });
      socket.to(`region_${player.region_index}`).emit('player_joined', {
        id: player.id,
        name: player.name,
        class: player.class,
        level: player.level,
        x: player.x,
        y: player.y,
        direction: player.direction,
        moralColor: getPlayerMoralColor(player)
      });
    } else {
      await savePlayerMemoryToDb(player);
      // Final Ending
      socket.emit('trigger_ending', {
        playerState: getCleanPlayerState(player)
      });
    }
  });

  // 10. REAL-TIME CHAT (accepts both 'chat_message' and 'send_chat')
  const handleChat = (msg) => {
    const player = getActivePlayerBySocketId(socket.id);
    if (!player) return;

    const trimmed = (typeof msg === 'string' ? msg : msg.message || '').trim().substring(0, 80);
    if (!trimmed) return;

    // Show floating bubble over head
    player.chatBubble = {
      text: trimmed,
      expiresAt: Date.now() + 4000 // 4 seconds bubble
    };

    const roomName = `region_${player.region_index}`;
    io.to(roomName).emit('chat_received', {
      playerId: player.id,
      name: player.name,
      message: trimmed,
      moralColor: getPlayerMoralColor(player)
    });
  };
  socket.on('chat_message', handleChat);
  socket.on('send_chat', handleChat);

  // 10b. DUEL RESPONSE
  socket.on('duel_response', async ({ challengerId, accepted }) => {
    const player = getActivePlayerBySocketId(socket.id);
    const challenger = activePlayers.get(challengerId);

    if (!player || !challenger) return;

    if (accepted) {
      // Start PvP fight in ARPG style: set duel properties
      const endTime = Date.now() + 60000; // 60s
      player.inDuelWith = challenger.id;
      player.duelEndTime = endTime;
      challenger.inDuelWith = player.id;
      challenger.duelEndTime = endTime;
      
      const r = player.region_index;
      io.to(`region_${r}`).emit('system_chat', {
        msg: `⚔️ ¡Ha comenzado un duelo a muerte de 60 segundos entre <strong>${challenger.name}</strong> y <strong>${player.name}</strong> en el mapa!`
      });
      
      // Send player updates
      socket.emit('player_update', { playerState: combat.getCleanPlayerState(player) });
      const challengerSocket = io.sockets.sockets.get(challenger.socketId);
      if (challengerSocket) {
        challengerSocket.emit('player_update', { playerState: combat.getCleanPlayerState(challenger) });
      }
      
      // Update DB to reflect memory state
      await combat.savePlayerMemoryToDb(player);
      await combat.savePlayerMemoryToDb(challenger);
    } else {
      io.to(challenger.socketId).emit('system_chat', { msg: `<strong>${player.name}</strong> rechazó tu desafío de duelo.` });
    }
  });

  // 11. ACTION ATTACK (ARPG)
  socket.on('action_attack', async () => {
    const player = getActivePlayerBySocketId(socket.id);
    if (!player) return;
    await combat.actionAttack(player, activePlayers, io);
  });

  // 12. ACTION SKILL (ARPG)
  socket.on('action_skill', async ({ skillIndex }) => {
    const player = getActivePlayerBySocketId(socket.id);
    if (!player) return;
    await combat.actionSkill(player, skillIndex, activePlayers, io);
  });

  // 12b. USE ITEM (ARPG)
  socket.on('use_item', async ({ itemName }) => {
    const player = getActivePlayerBySocketId(socket.id);
    if (!player) return;
    await combat.useItem(player, itemName, io);
  });

  // 12c. EQUIP ITEM
  socket.on('equip_item', async ({ itemName, slot }) => {
    const player = getActivePlayerBySocketId(socket.id);
    if (!player) return;

    // Determinar slot automáticamente si no se especifica
    let targetSlot = slot;
    if (!targetSlot) {
      if (itemName.includes('ATK') || itemName.toLowerCase().includes('espada') ||
          itemName.toLowerCase().includes('bastón') || itemName.toLowerCase().includes('arco') ||
          itemName.toLowerCase().includes('dagas') || itemName.toLowerCase().includes('grimorio') ||
          itemName.toLowerCase().includes('cetro') || itemName.toLowerCase().includes('daga')) {
        targetSlot = 'weapon';
      } else if (itemName.includes('DEF') && (itemName.toLowerCase().includes('armadura') || itemName.toLowerCase().includes('manto'))) {
        targetSlot = 'armor';
      } else {
        targetSlot = 'accessory';
      }
    }

    // Verificar que el jugador tiene el item en inventario
    const invIdx = player.inventory.findIndex(i => i.name === itemName);
    if (invIdx === -1 || player.inventory[invIdx].count <= 0) {
      socket.emit('system_chat', { msg: `No tienes ${itemName} en el inventario.` });
      return;
    }

    // Parsear bonus del item
    const bonusMatch = itemName.match(/\+(\d+)\s*(ATK|DEF|MAG|SPD|LCK)/i);
    const bonusVal = bonusMatch ? parseInt(bonusMatch[1]) : 0;
    const bonusStat = bonusMatch ? bonusMatch[2].toLowerCase() : null;

    // Remover item del inventario
    player.inventory[invIdx].count--;
    if (player.inventory[invIdx].count <= 0) player.inventory.splice(invIdx, 1);

    // Desequipar item anterior si existe (devolver al inventario)
    const oldItem = player.gear[targetSlot];
    if (oldItem && oldItem !== 'Ninguna') {
      // Revertir bonus anterior
      const oldMatch = oldItem.match(/\+(\d+)\s*(ATK|DEF|MAG|SPD|LCK)/i);
      if (oldMatch) {
        const oldVal = parseInt(oldMatch[1]);
        const oldStat = oldMatch[2].toLowerCase();
        if (oldStat === 'atk') player.atk -= oldVal;
        else if (oldStat === 'def') player.def -= oldVal;
        else if (oldStat === 'mag') player.mag -= oldVal;
        else if (oldStat === 'spd') player.spd -= oldVal;
        else if (oldStat === 'lck') player.lck -= oldVal;
      }
      // Devolver al inventario
      addInventoryMem(player, oldItem, 1);
    }

    // Equipar nuevo item
    player.gear[targetSlot] = itemName;
    if (bonusStat && bonusVal > 0) {
      if (bonusStat === 'atk') player.atk += bonusVal;
      else if (bonusStat === 'def') player.def += bonusVal;
      else if (bonusStat === 'mag') player.mag += bonusVal;
      else if (bonusStat === 'spd') player.spd += bonusVal;
      else if (bonusStat === 'lck') player.lck += bonusVal;
    }

    // Guardar en BD
    const eqInvMap = {};
    player.inventory.forEach(i => eqInvMap[i.name] = i.count);
    await database.saveInventory(player.id, eqInvMap);
    await database.saveEquipment(player.id, { weapon: player.gear.weapon, armor: player.gear.armor, accessory: player.gear.accessory });
    await savePlayerMemoryToDb(player);

    socket.emit('system_chat', { msg: `⚔️ Equipaste: ${itemName}` });
    socket.emit('player_update', { playerState: getCleanPlayerState(player) });
  });

  // 12d. UNEQUIP ITEM
  socket.on('unequip_item', async ({ slot }) => {
    const player = getActivePlayerBySocketId(socket.id);
    if (!player) return;

    const slots = ['weapon', 'armor', 'accessory'];
    if (!slots.includes(slot)) return;

    const equippedItem = player.gear[slot];
    if (!equippedItem || equippedItem === 'Ninguna') {
      socket.emit('system_chat', { msg: `No hay nada equipado en ${slot}.` });
      return;
    }

    // Revertir bonus
    const oldMatch = equippedItem.match(/\+(\d+)\s*(ATK|DEF|MAG|SPD|LCK)/i);
    if (oldMatch) {
      const oldVal = parseInt(oldMatch[1]);
      const oldStat = oldMatch[2].toLowerCase();
      if (oldStat === 'atk') player.atk -= oldVal;
      else if (oldStat === 'def') player.def -= oldVal;
      else if (oldStat === 'mag') player.mag -= oldVal;
      else if (oldStat === 'spd') player.spd -= oldVal;
      else if (oldStat === 'lck') player.lck -= oldVal;
    }
    // Devolver al inventario
    addInventoryMem(player, equippedItem, 1);
    player.gear[slot] = 'Ninguna';

    // Guardar
    const uqInvMap = {};
    player.inventory.forEach(i => uqInvMap[i.name] = i.count);
    await database.saveInventory(player.id, uqInvMap);
    await database.saveEquipment(player.id, { weapon: player.gear.weapon, armor: player.gear.armor, accessory: player.gear.accessory });
    await savePlayerMemoryToDb(player);

    socket.emit('system_chat', { msg: `Desequipaste: ${equippedItem}` });
    socket.emit('player_update', { playerState: getCleanPlayerState(player) });
  });

  // 13. STAT CHOICE ON LEVEL UP
  socket.on('select_levelup_stat', async ({ stat }) => {
    const player = getActivePlayerBySocketId(socket.id);
    if (!player) return;

    if (['ATK', 'DEF', 'MAG', 'SPD', 'LCK'].includes(stat)) {
      if (stat === 'ATK') player.atk += 5;
      else if (stat === 'DEF') player.def += 5;
      else if (stat === 'MAG') player.mag += 5;
      else if (stat === 'SPD') player.spd += 5;
      else if (stat === 'LCK') player.lck += 5;

      await savePlayerMemoryToDb(player);
      socket.emit('system_chat', { msg: `¡Aumentaste tu stat de ${stat} en +5!` });
      socket.emit('player_update', { playerState: getCleanPlayerState(player) });
    }
  });

  // 13b. SUBCLASS CHOICE AT LEVEL 20
  socket.on('select_subclass', async ({ subclass }) => {
    const player = getActivePlayerBySocketId(socket.id);
    if (!player) return;

    player.subclass_selected = subclass;
    player.atk += 15;
    player.def += 10;
    player.mag += 10;

    await savePlayerMemoryToDb(player);
    socket.emit('system_chat', { msg: `¡Te has promocionado a la subclase de ${subclass}! ATK +15, DEF +10, MAG +10` });
    socket.emit('player_update', { playerState: getCleanPlayerState(player) });
  });

  // 13.5. LOGOUT MANUAL
  socket.on('logout', async () => {
    const player = getActivePlayerBySocketId(socket.id);
    if (player) {
      // Save stats to db
      await savePlayerMemoryToDb(player);
      
      // Save equipment, inventory
      const invMap = {};
      player.inventory.forEach(i => invMap[i.name] = i.count);
      await database.saveInventory(player.id, invMap);

      // Broadcast left
      const roomName = `region_${player.region_index}`;
      socket.to(roomName).emit('player_left', { id: player.id });
      socket.leave(roomName);
      
      activePlayers.delete(player.id);
      combat.handleDisconnect(player.id);
    }
    socket.userId = null;
    socket.playerId = null;
    socket.emit('logout_response', { success: true });
  });

  // 13.6. CAMBIAR PERSONAJE (Cierra sesión del héroe actual sin desconectar al usuario en el servidor)
  socket.on('change_character', async () => {
    try {
      if (!socket.userId) {
        return socket.emit('change_character_response', { success: false, error: 'Debe iniciar sesión primero.' });
      }

      const player = getActivePlayerBySocketId(socket.id);
      if (player) {
        // Guardar progreso del personaje actual en DB
        await savePlayerMemoryToDb(player);

        // Guardar inventario
        const invMap = {};
        player.inventory.forEach(i => invMap[i.name] = i.count);
        await database.saveInventory(player.id, invMap);

        // Notificar que se va del mapa y sacarlo de la sala
        const roomName = `region_${player.region_index}`;
        socket.to(roomName).emit('player_left', { id: player.id });
        socket.leave(roomName);

        // Remover de la lista de activos
        activePlayers.delete(player.id);
        combat.handleDisconnect(player.id);
      }

      // Desvincular el ID de personaje del socket
      socket.playerId = null;

      // Recuperar la lista de personajes actualizada de la cuenta
      const players = await database.getPlayersByUserId(socket.userId);
      socket.emit('change_character_response', { success: true, players });
    } catch (err) {
      console.error(err);
      socket.emit('change_character_response', { success: false, error: 'Error al cambiar de personaje.' });
    }
  });

  // 13.7. ELIMINAR PERSONAJE
  socket.on('delete_character', async ({ playerId }) => {
    try {
      if (!socket.userId) {
        return socket.emit('delete_character_response', { success: false, error: 'Debe iniciar sesión primero.' });
      }

      // Si el personaje a eliminar es el activo, limpiar estado
      if (socket.playerId === playerId) {
        const player = getActivePlayerBySocketId(socket.id);
        if (player) {
          const roomName = `region_${player.region_index}`;
          socket.to(roomName).emit('player_left', { id: player.id });
          socket.leave(roomName);
          activePlayers.delete(player.id);
          combat.handleDisconnect(player.id);
        }
        socket.playerId = null;
      }

      // Eliminar de base de datos
      await database.deletePlayer(playerId, socket.userId);

      // Recuperar lista actualizada de personajes
      const players = await database.getPlayersByUserId(socket.userId);
      socket.emit('delete_character_response', { success: true, players });
    } catch (err) {
      console.error(err);
      socket.emit('delete_character_response', { success: false, error: 'Error al eliminar el personaje.' });
    }
  });

  // 14. DISCONNECT
  socket.on('disconnect', async () => {
    console.log(`Cliente desconectado: ${socket.id}`);
    const player = getActivePlayerBySocketId(socket.id);
    if (player) {
      // Save stats to db
      await savePlayerMemoryToDb(player);
      
      // Save equipment, inventory
      const invMap = {};
      player.inventory.forEach(i => invMap[i.name] = i.count);
      await database.saveInventory(player.id, invMap);

      // Broadcast left
      const roomName = `region_${player.region_index}`;
      socket.to(roomName).emit('player_left', { id: player.id });
      
      activePlayers.delete(player.id);
      combat.handleDisconnect(player.id);
    }
  });
});

// Helper functions for memory state
function getActivePlayerBySocketId(socketId) {
  let found = null;
  activePlayers.forEach((p) => {
    if (p.socketId === socketId) found = p;
  });
  return found;
}

function addInventoryMem(player, name, count) {
  const existing = player.inventory.find(i => i.name === name);
  if (existing) {
    existing.count += count;
  } else {
    let effect = 'none';
    let value = 0;
    let desc = '';
    if (name === 'Poción de HP') { effect = 'HealHP'; value = 50; desc = 'Restaura 50 HP.'; }
    else if (name === 'Éter de MP') { effect = 'HealMP'; value = 20; desc = 'Restaura 20 MP.'; }
    else if (name === 'Pluma de Fénix') { effect = 'Revive'; value = 1; desc = 'Revive con 25% HP.'; }
    else if (name === 'Poción Suprema') { effect = 'HealHP'; value = 9999; desc = 'Restaura todo HP/MP.'; }
    player.inventory.push({ name, count, effect, value, desc });
  }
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

function getPlayerMoralColor(player) {
  const light = player.alignment_light || 0;
  const balance = player.alignment_balance || 0;
  const shadow = player.alignment_shadow || 0;
  if (light === 0 && balance === 0 && shadow === 0) return '#94a3b8'; // grey
  const max = Math.max(light, balance, shadow);
  if (max === 0) return '#94a3b8';
  if (light >= balance && light >= shadow) return '#feca57'; // gold
  if (shadow >= light && shadow >= balance) return '#a855f7'; // purple
  return '#54a0ff'; // blue
}

// Bucle general para limpiar burbujas de chat expiradas y sincronizar
setInterval(() => {
  const now = Date.now();
  activePlayers.forEach((player) => {
    if (player.chatBubble && now > player.chatBubble.expiresAt) {
      player.chatBubble = null;
      // Send bubble clear event
      io.to(`region_${player.region_index}`).emit('bubble_clear', { id: player.id });
    }
  });
}, 1000);

// Initialize DB and Start server
database.initDb().then(() => {
  // Inicializar monstruos en tiempo real
  combat.initMonsters(MAP_LAYOUT);

  // Tick loop de monstruos a 5 Hz (200 ms)
  setInterval(() => {
    combat.updateMonstersTick(activePlayers, io);
  }, 200);

  server.listen(PORT, () => {
    console.log(`Servidor MMORPG escuchando en http://localhost:${PORT}`);
  });
}).catch(err => {
  console.error("No se pudo iniciar la base de datos:", err);
});

// Manejadores para apagado ordenado del servidor (guardar todo antes de salir)
async function gracefulShutdown(signal) {
  console.log(`\n[Servidor] Recibida señal ${signal}. Guardando estado de todos los jugadores activos...`);
  const savePromises = [];
  activePlayers.forEach((player) => {
    // Crear promesa para guardar estadísticas
    const p1 = savePlayerMemoryToDb(player).catch(err => {
      console.error(`Error guardando datos de ${player.name}:`, err);
    });
    // Crear promesa para guardar inventario
    const invMap = {};
    player.inventory.forEach(i => invMap[i.name] = i.count);
    const p2 = database.saveInventory(player.id, invMap).catch(err => {
      console.error(`Error guardando inventario de ${player.name}:`, err);
    });
    savePromises.push(p1, p2);
  });
  
  try {
    await Promise.all(savePromises);
    console.log("[Servidor] Todos los jugadores activos guardados con éxito.");
  } catch (err) {
    console.error("[Servidor] Error durante el guardado preventivo:", err);
  }
  process.exit(0);
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
