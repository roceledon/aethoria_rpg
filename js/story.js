import { AudioSynth } from './audio.js';
import { GameState } from './state.js';
import { socket } from './socket.js';
import { TileMapEngine } from './map.js';
import { CombatEngine } from './combat.js';
import { addExperience, updateAdventureUI } from './ui.js';

export const StoryTeller = {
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
        Lord Varek falls de rodillas ante ti. Sonriendo con ambición, absorbes el poder de los 4 Cristales Elementales y ocupas el trono en el Abismo.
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

window.StoryTeller = StoryTeller;
