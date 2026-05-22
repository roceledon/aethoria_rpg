// BASE DE DATOS DE CLASES, HABILIDADES Y EQUIPO
export const ClassesData = {
  Guerrero: {
    icon: '⚔️',
    role: 'Tanque Ofensivo',
    stats: { ATK: 15, DEF: 12, MAG: 5, SPD: 8, LCK: 6 },
    hp: 120,
    mp: 20,
    activeSkills: [
      { name: 'Golpe Brutal', cost: 5, mult: 1.5, desc: 'Golpe pesado con la espada. Daño físico aumentado.' },
      { name: 'Escudo de Hierro', cost: 8, type: 'buff', duration: 3, value: 10, desc: 'Aumenta la defensa por 3 turnos.' },
      { name: 'Furia Berserker', cost: 12, type: 'buff', duration: 2, value: 15, desc: 'Aumenta ataque, pero reduce defensa.' }
    ],
    passiveSkills: [
      { name: 'Piel de Acero', desc: 'Recibe un 10% menos de daño físico.' },
      { name: 'Coraje Combativo', desc: 'Aumenta el ATK en un 5% cada vez que su HP baja del 30%.' }
    ],
    gear: { weapon: 'Espada de Hierro', armor: 'Armadura de Placas', accessory: 'Anillo de Fuerza' },
    subclasses: {
      Paladín: {
        skills: [{ name: 'Luz Sagrada', cost: 15, mult: 1.8, heal: true, desc: 'Daño sagrado al enemigo y cura al héroe.' }],
        passive: 'Guardia Divina: 20% probabilidad de anular daño.'
      },
      Bárbaro: {
        skills: [{ name: 'Golpe Terremoto', cost: 18, mult: 2.2, desc: 'Ataque salvaje que sacude la tierra.' }],
        passive: 'Frenesí Brutal: +25% daño cuando el HP está bajo.'
      }
    }
  },
  Mago: {
    icon: '🔮',
    role: 'Control Mágico',
    stats: { ATK: 5, DEF: 6, MAG: 16, SPD: 10, LCK: 8 },
    hp: 80,
    mp: 50,
    activeSkills: [
      { name: 'Bola de Fuego', cost: 8, mult: 1.6, magical: true, desc: 'Dispara una bola de fuego abrasador.' },
      { name: 'Tormenta Arcana', cost: 15, mult: 2.2, magical: true, desc: 'Invoca relámpagos arcanos destructivos.' },
      { name: 'Barrera Mágica', cost: 10, type: 'buff', duration: 3, value: 15, desc: 'Escudo mágico que absorbe daño.' }
    ],
    passiveSkills: [
      { name: 'Mente Clara', desc: 'Recupera 3 MP al inicio de cada turno.' },
      { name: 'Amplificación Arcana', desc: 'Aumenta el daño mágico en 10%.' }
    ],
    gear: { weapon: 'Bastón de Fresno', armor: 'Toga Arcana', accessory: 'Amuleto de Maná' },
    subclasses: {
      Archimago: {
        skills: [{ name: 'Destello Astral', cost: 25, mult: 2.6, magical: true, desc: 'Fórmula de daño cósmico masivo.' }],
        passive: 'Concentración: +15% Poder Mágico.'
      },
      Hechicero: {
        skills: [{ name: 'Caos Elemental', cost: 20, mult: 2.0, status: 'Quemadura', desc: 'Hechizo caótico de fuego y veneno.' }],
        passive: 'Flujo Inestable: Probabilidad de duplicar hechizos.'
      }
    }
  },
  Cazador: {
    icon: '🏹',
    role: 'Daño a Distancia',
    stats: { ATK: 12, DEF: 8, MAG: 6, SPD: 14, LCK: 10 },
    hp: 95,
    mp: 25,
    activeSkills: [
      { name: 'Flecha Doble', cost: 6, mult: 1.4, desc: 'Dispara dos flechas veloces seguidas.' },
      { name: 'Trampa de Hielo', cost: 10, mult: 1.2, status: 'Congelado', desc: 'Ralentiza al enemigo reduciendo su SPD.' },
      { name: 'Ojo del Halcón', cost: 8, type: 'buff', duration: 3, value: 20, desc: 'Aumenta la probabilidad de crítico.' }
    ],
    passiveSkills: [
      { name: 'Paso Ligero', desc: '15% probabilidad de esquivar ataques físicos.' },
      { name: 'Tiro de Gracia', desc: 'El daño infligido a enemigos con menos del 25% de HP aumenta un 20%.' }
    ],
    gear: { weapon: 'Arco de Cazador', armor: 'Jubón de Cuero', accessory: 'Garra de Águila' },
    subclasses: {
      Francotirador: {
        skills: [{ name: 'Disparo Letal', cost: 18, mult: 2.4, desc: 'Impacto directo enfocado que ignora 30% de DEF.' }],
        passive: 'Precisión Extrema: Los golpes críticos infligen 2.0x daño.'
      },
      Druida: {
        skills: [{ name: 'Calamidad Natural', cost: 16, mult: 1.8, status: 'Veneno', desc: 'Invoca raíces y veneno del bosque.' }],
        passive: 'Espíritu Verde: Sana 5% de HP al final de cada turno.'
      }
    }
  },
  Curandero: {
    icon: '✨',
    role: 'Soporte y Cura',
    stats: { ATK: 7, DEF: 9, MAG: 12, SPD: 9, LCK: 9 },
    hp: 90,
    mp: 40,
    activeSkills: [
      { name: 'Sanación Divina', cost: 8, mult: 1.5, heal: true, desc: 'Restaura una gran cantidad de HP.' },
      { name: 'Resurrección', cost: 20, type: 'revive', desc: 'Revive al héroe si cae en combate.' },
      { name: 'Bendición', cost: 10, type: 'buff', duration: 4, value: 8, desc: 'Aumenta ATK y DEF de forma moderada.' }
    ],
    passiveSkills: [
      { name: 'Aura Sanadora', desc: 'Aumenta la curación realizada en un 20%.' },
      { name: 'Gracia Divina', desc: 'Al revivir, comienza con un escudo del 25% del HP máximo.' }
    ],
    gear: { weapon: 'Cetro de Luz', armor: 'Hábito de Clérigo', accessory: 'Rosario Sagrado' },
    subclasses: {
      Obispo: {
        skills: [{ name: 'Plegaria Celestial', cost: 22, mult: 2.2, heal: true, desc: 'Cura completa de HP y elimina estados.' }],
        passive: 'Milagro: Sobrevive a un golpe letal con 1 HP por batalla.'
      },
      Vidente: {
        skills: [{ name: 'Juicio Estelar', cost: 18, mult: 1.9, magical: true, desc: 'Lanza castigo sagrado al enemigo.' }],
        passive: 'Premonición: +15% de velocidad y evasión.'
      }
    }
  },
  Pícaro: {
    icon: '🗡️',
    role: 'Críticos y Veneno',
    stats: { ATK: 13, DEF: 7, MAG: 4, SPD: 15, LCK: 14 },
    hp: 85,
    mp: 20,
    activeSkills: [
      { name: 'Apuñalada', cost: 5, mult: 1.3, desc: 'Ataque rápido por la espalda con alta probabilidad de crítico.' },
      { name: 'Sombra Fugaz', cost: 8, type: 'buff', duration: 2, value: 30, desc: 'Aumenta enormemente la evasión.' },
      { name: 'Veneno Letal', cost: 10, mult: 1.1, status: 'Veneno', desc: 'Infunde las dagas con veneno que daña por turno.' }
    ],
    passiveSkills: [
      { name: 'Reflejos Felinos', desc: '10% de probabilidad de contraatacar tras evadir.' },
      { name: 'Oportunismo', desc: 'Los ataques a enemigos con estados alterados infligen +25% de daño.' }
    ],
    gear: { weapon: 'Dagas Gemelas', armor: 'Capa Tenebrosa', accessory: 'Colmillo Envenenado' },
    subclasses: {
      Asesino: {
        skills: [{ name: 'Ejecución Súbita', cost: 16, mult: 2.5, desc: 'Daño masivo. Si el enemigo tiene veneno, hace 3.5x.' }],
        passive: 'Letalidad: +15% de probabilidad de golpe crítico.'
      },
      Ladrón: {
        skills: [{ name: 'Saqueo Veloz', cost: 8, mult: 1.2, steal: true, desc: 'Roba un ítem valioso mientras ataca.' }],
        passive: 'Fortuna del Ladrón: Encuentra 50% más de oro e ítems tras los combates.'
      }
    }
  },
  Invocador: {
    icon: '🌀',
    role: 'Invoca Criaturas',
    stats: { ATK: 6, DEF: 8, MAG: 14, SPD: 11, LCK: 10 },
    hp: 90,
    mp: 45,
    activeSkills: [
      { name: 'Invocar Bestia', cost: 10, mult: 1.5, magical: true, summon: 'Bestia', desc: 'Invoca a la Bestia Ifrit para embestir con fuego.' },
      { name: 'Pacto Elemental', cost: 12, type: 'buff', duration: 3, value: 12, desc: 'Aumenta el stat de MAG del invocador.' },
      { name: 'Furia Invocada', cost: 18, mult: 2.1, magical: true, desc: 'Ataque mágico devastador desatado por los espíritus.' }
    ],
    passiveSkills: [
      { name: 'Vínculo Astral', desc: 'Reduce el costo de MP de todas las habilidades en un 15%.' },
      { name: 'Sangre de Cristal', desc: 'Aumenta la resistencia elemental del Invocador.' }
    ],
    gear: { weapon: 'Grimorio de Almas', armor: 'Manto del Pacto', accessory: 'Cristal Opaco' },
    subclasses: {
      Heraldo: {
        skills: [{ name: 'Invocación Suprema', cost: 28, mult: 2.8, magical: true, desc: 'Invoca a Bahamut para desatar el Megafulgor.' }],
        passive: 'Eco Espiritual: Al invocar, recupera 8% de HP.'
      },
      Líder: {
        skills: [{ name: 'Llamada del Rey', cost: 15, mult: 1.7, heal: true, desc: 'Invoca a Carbuncle para curar y bendecir.' }],
        passive: 'Protección Astral: Los espíritus absorben 15% del daño recibido.'
      }
    }
  }
};
