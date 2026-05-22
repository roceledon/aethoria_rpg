const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');

const dbPath = path.join(__dirname, '..', 'aethoria.db');
const db = new sqlite3.Database(dbPath);

// Wrap db operations in Promises for async/await
const dbRun = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
};

const dbGet = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
};

const dbAll = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
};

async function initDb() {
  // Habilitar soporte para borrado en cascada (Foreign Keys) en SQLite
  await dbRun('PRAGMA foreign_keys = ON;');

  // Create tables
  await dbRun(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Check if players table already exists and needs migration
  const tableInfo = await dbGet(`SELECT sql FROM sqlite_master WHERE type='table' AND name='players'`);
  if (tableInfo) {
    const schema = tableInfo.sql;
    if (/user_id\s+INTEGER\s+UNIQUE/i.test(schema)) {
      console.log("Migrando la tabla players para remover la restricción UNIQUE en user_id...");
      await dbRun("BEGIN TRANSACTION");
      try {
        await dbRun("ALTER TABLE players RENAME TO players_old");
        await dbRun(`
          CREATE TABLE players (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            name TEXT UNIQUE NOT NULL,
            class TEXT NOT NULL,
            level INTEGER DEFAULT 1,
            hp INTEGER,
            max_hp INTEGER,
            mp INTEGER,
            max_mp INTEGER,
            exp INTEGER DEFAULT 0,
            region_index INTEGER DEFAULT 0,
            x INTEGER DEFAULT 15,
            y INTEGER DEFAULT 15,
            alignment_light INTEGER DEFAULT 0,
            alignment_balance INTEGER DEFAULT 0,
            alignment_shadow INTEGER DEFAULT 0,
            gold INTEGER DEFAULT 150,
            atk INTEGER,
            def INTEGER,
            mag INTEGER,
            spd INTEGER,
            lck INTEGER,
            subclass_selected TEXT DEFAULT '',
            skills_unlocked TEXT DEFAULT '',
            completed_regions TEXT DEFAULT '',
            FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
          )
        `);
        await dbRun(`
          INSERT INTO players (
            id, user_id, name, class, level, hp, max_hp, mp, max_mp, exp, region_index, x, y,
            alignment_light, alignment_balance, alignment_shadow, gold, atk, def, mag, spd, lck,
            subclass_selected, skills_unlocked, completed_regions
          )
          SELECT 
            id, user_id, name, class, level, hp, max_hp, mp, max_mp, exp, region_index, x, y,
            alignment_light, alignment_balance, alignment_shadow, gold, atk, def, mag, spd, lck,
            subclass_selected, skills_unlocked, completed_regions
          FROM players_old
        `);
        await dbRun("DROP TABLE players_old");
        await dbRun("COMMIT");
        console.log("¡Migración de la tabla players completada exitosamente!");
      } catch (err) {
        await dbRun("ROLLBACK");
        console.error("Error al migrar la tabla players, se realizó rollback.", err);
        throw err;
      }
    }
  }

  await dbRun(`
    CREATE TABLE IF NOT EXISTS players (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      name TEXT UNIQUE NOT NULL,
      class TEXT NOT NULL,
      level INTEGER DEFAULT 1,
      hp INTEGER,
      max_hp INTEGER,
      mp INTEGER,
      max_mp INTEGER,
      exp INTEGER DEFAULT 0,
      region_index INTEGER DEFAULT 0,
      x INTEGER DEFAULT 15,
      y INTEGER DEFAULT 15,
      alignment_light INTEGER DEFAULT 0,
      alignment_balance INTEGER DEFAULT 0,
      alignment_shadow INTEGER DEFAULT 0,
      gold INTEGER DEFAULT 150,
      atk INTEGER,
      def INTEGER,
      mag INTEGER,
      spd INTEGER,
      lck INTEGER,
      subclass_selected TEXT DEFAULT '',
      skills_unlocked TEXT DEFAULT '',
      completed_regions TEXT DEFAULT '',
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Corregir tablas que apuntan a 'players_old' debido al renombrado de SQLite
  const tablesWithOldFK = await dbAll(`SELECT name, sql FROM sqlite_master WHERE type='table' AND sql LIKE '%players_old%'`);
  for (const row of tablesWithOldFK) {
    const tableName = row.name;
    const oldTableName = `${tableName}_old_migration`;
    console.log(`Corrigiendo esquema de la tabla ${tableName} que hace referencia a players_old...`);
    await dbRun('PRAGMA foreign_keys = OFF;');
    await dbRun('BEGIN TRANSACTION');
    try {
      await dbRun(`ALTER TABLE "${tableName}" RENAME TO "${oldTableName}"`);
      const newSql = row.sql.replace(/['"]?players_old['"]?/gi, 'players');
      await dbRun(newSql);
      await dbRun(`INSERT INTO "${tableName}" SELECT * FROM "${oldTableName}"`);
      await dbRun(`DROP TABLE "${oldTableName}"`);
      await dbRun('COMMIT');
      console.log(`¡Tabla ${tableName} migrada correctamente a players!`);
    } catch (err) {
      await dbRun('ROLLBACK');
      console.error(`Error al migrar la tabla ${tableName}:`, err);
      throw err;
    } finally {
      await dbRun('PRAGMA foreign_keys = ON;');
    }
  }

  await dbRun(`
    CREATE TABLE IF NOT EXISTS inventories (
      player_id INTEGER,
      item_id TEXT NOT NULL,
      quantity INTEGER DEFAULT 1,
      PRIMARY KEY (player_id, item_id),
      FOREIGN KEY(player_id) REFERENCES players(id) ON DELETE CASCADE
    )
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS equipment (
      player_id INTEGER PRIMARY KEY,
      weapon TEXT DEFAULT NULL,
      armor TEXT DEFAULT NULL,
      accessory TEXT DEFAULT NULL,
      FOREIGN KEY(player_id) REFERENCES players(id) ON DELETE CASCADE
    )
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS chests_opened (
      player_id INTEGER,
      chest_key TEXT NOT NULL,
      PRIMARY KEY (player_id, chest_key),
      FOREIGN KEY(player_id) REFERENCES players(id) ON DELETE CASCADE
    )
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS npcs_spoken (
      player_id INTEGER,
      npc_key TEXT NOT NULL,
      PRIMARY KEY (player_id, npc_key),
      FOREIGN KEY(player_id) REFERENCES players(id) ON DELETE CASCADE
    )
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS bosses_defeated (
      player_id INTEGER,
      region_index INTEGER NOT NULL,
      PRIMARY KEY (player_id, region_index),
      FOREIGN KEY(player_id) REFERENCES players(id) ON DELETE CASCADE
    )
  `);

  console.log("Database tables initialized successfully.");
}

async function registerUser(username, password) {
  const passwordHash = await bcrypt.hash(password, 10);
  try {
    const result = await dbRun(
      `INSERT INTO users (username, password_hash) VALUES (?, ?)`,
      [username.trim(), passwordHash]
    );
    return { success: true, userId: result.lastID };
  } catch (err) {
    if (err.message.includes('UNIQUE')) {
      return { success: false, error: 'El nombre de usuario ya está registrado.' };
    }
    throw err;
  }
}

async function loginUser(username, password) {
  const user = await dbGet(`SELECT * FROM users WHERE username = ?`, [username.trim()]);
  if (!user) {
    return { success: false, error: 'Usuario no encontrado.' };
  }
  const isMatch = await bcrypt.compare(password, user.password_hash);
  if (!isMatch) {
    return { success: false, error: 'Contraseña incorrecta.' };
  }
  const players = await getPlayersByUserId(user.id);
  return { success: true, user: { id: user.id, username: user.username }, players };
}

async function createPlayer(userId, name, className, maxHp, maxMp, stats, gold = 150, skillsUnlocked = '') {
  try {
    const result = await dbRun(
      `INSERT INTO players (user_id, name, class, hp, max_hp, mp, max_mp, gold, atk, def, mag, spd, lck, skills_unlocked) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId, name.trim(), className, maxHp, maxHp, maxMp, maxMp, gold,
        stats.ATK, stats.DEF, stats.MAG, stats.SPD, stats.LCK,
        skillsUnlocked
      ]
    );
    const playerId = result.lastID;
    
    // Initialize default empty equipment
    await dbRun(`INSERT INTO equipment (player_id) VALUES (?)`, [playerId]);
    
    return { success: true, playerId };
  } catch (err) {
    if (err.message.includes('UNIQUE')) {
      return { success: false, error: 'El nombre del héroe ya está en uso.' };
    }
    throw err;
  }
}

async function getPlayer(playerId) {
  return await dbGet(`SELECT * FROM players WHERE id = ?`, [playerId]);
}

async function getPlayersByUserId(userId) {
  return await dbAll(`SELECT * FROM players WHERE user_id = ?`, [userId]);
}

async function deletePlayer(playerId, userId) {
  return await dbRun(`DELETE FROM players WHERE id = ? AND user_id = ?`, [playerId, userId]);
}

async function savePlayer(player) {
  await dbRun(
    `UPDATE players SET 
      level = ?, hp = ?, max_hp = ?, mp = ?, max_mp = ?, exp = ?,
      region_index = ?, x = ?, y = ?,
      alignment_light = ?, alignment_balance = ?, alignment_shadow = ?,
      gold = ?, atk = ?, def = ?, mag = ?, spd = ?, lck = ?,
      subclass_selected = ?, skills_unlocked = ?, completed_regions = ?
    WHERE id = ?`,
    [
      player.level, player.hp, player.max_hp, player.mp, player.max_mp, player.exp,
      player.region_index, player.x, player.y,
      player.alignment_light, player.alignment_balance, player.alignment_shadow,
      player.gold, player.atk, player.def, player.mag, player.spd, player.lck,
      player.subclass_selected || '', player.skills_unlocked || '', player.completed_regions || '',
      player.id
    ]
  );
}

async function getInventory(playerId) {
  const rows = await dbAll(`SELECT item_id, quantity FROM inventories WHERE player_id = ?`, [playerId]);
  const inv = {};
  rows.forEach(row => {
    inv[row.item_id] = row.quantity;
  });
  return inv;
}

async function saveInventory(playerId, inventory) {
  // Clear old inventory
  await dbRun(`DELETE FROM inventories WHERE player_id = ?`, [playerId]);
  // Insert new inventory items
  for (const itemId of Object.keys(inventory)) {
    const quantity = inventory[itemId];
    if (quantity > 0) {
      await dbRun(
        `INSERT INTO inventories (player_id, item_id, quantity) VALUES (?, ?, ?)`,
        [playerId, itemId, quantity]
      );
    }
  }
}

async function getEquipment(playerId) {
  return await dbGet(`SELECT weapon, armor, accessory FROM equipment WHERE player_id = ?`, [playerId]);
}

async function saveEquipment(playerId, equipment) {
  await dbRun(
    `UPDATE equipment SET weapon = ?, armor = ?, accessory = ? WHERE player_id = ?`,
    [equipment.weapon || null, equipment.armor || null, equipment.accessory || null, playerId]
  );
}

async function openChest(playerId, chestKey) {
  await dbRun(`INSERT OR IGNORE INTO chests_opened (player_id, chest_key) VALUES (?, ?)`, [playerId, chestKey]);
}

async function getOpenedChests(playerId) {
  const rows = await dbAll(`SELECT chest_key FROM chests_opened WHERE player_id = ?`, [playerId]);
  const chests = {};
  rows.forEach(r => chests[r.chest_key] = true);
  return chests;
}

async function speakNpc(playerId, npcKey) {
  await dbRun(`INSERT OR IGNORE INTO npcs_spoken (player_id, npc_key) VALUES (?, ?)`, [playerId, npcKey]);
}

async function getSpokenNpcs(playerId) {
  const rows = await dbAll(`SELECT npc_key FROM npcs_spoken WHERE player_id = ?`, [playerId]);
  const npcs = {};
  rows.forEach(r => npcs[r.npc_key] = true);
  return npcs;
}

async function defeatBoss(playerId, regionIndex) {
  await dbRun(`INSERT OR IGNORE INTO bosses_defeated (player_id, region_index) VALUES (?, ?)`, [playerId, regionIndex]);
}

async function getDefeatedBosses(playerId) {
  const rows = await dbAll(`SELECT region_index FROM bosses_defeated WHERE player_id = ?`, [playerId]);
  const bosses = {};
  rows.forEach(r => bosses[r.region_index] = true);
  return bosses;
}

module.exports = {
  initDb,
  registerUser,
  loginUser,
  createPlayer,
  getPlayer,
  getPlayersByUserId,
  deletePlayer,
  savePlayer,
  getInventory,
  saveInventory,
  getEquipment,
  saveEquipment,
  openChest,
  getOpenedChests,
  speakNpc,
  getSpokenNpcs,
  defeatBoss,
  getDefeatedBosses
};

