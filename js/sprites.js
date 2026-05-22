import { ClassesData } from './classes.js';

export const SpriteGenerator = {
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
