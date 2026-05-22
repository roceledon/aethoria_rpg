// MÓDULO SINTETIZADOR DE AUDIO RETRO CHIPTUNE (Web Audio API)
export const AudioSynth = {
  ctx: null,
  bgmNode: null,
  bgmInterval: null,
  currentBgmType: '',

  init() {
    // Inicializar el contexto de audio en la primera interacción del usuario
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
  },

  playTone(freq, type, duration, volume = 0.1, delay = 0) {
    this.init();
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime + delay);

    gainNode.gain.setValueAtTime(volume, this.ctx.currentTime + delay);
    gainNode.gain.exponentialRampToValueAtTime(0.00001, this.ctx.currentTime + delay + duration);

    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    osc.start(this.ctx.currentTime + delay);
    osc.stop(this.ctx.currentTime + delay + duration);
  },

  playSFX(name) {
    try {
      this.init();
      switch (name) {
        case 'menu_select':
          this.playTone(880, 'sine', 0.1, 0.08);
          this.playTone(1760, 'sine', 0.15, 0.05, 0.05);
          break;
        case 'menu_click':
          this.playTone(440, 'triangle', 0.08, 0.1);
          break;
        case 'attack_hit':
          this.playTone(150, 'sawtooth', 0.15, 0.15);
          this.playTone(80, 'triangle', 0.2, 0.2);
          break;
        case 'magic_cast':
          for (let i = 0; i < 5; i++) {
            this.playTone(600 + i * 200, 'sine', 0.2, 0.03, i * 0.04);
          }
          break;
        case 'heal':
          for (let i = 0; i < 6; i++) {
            this.playTone(400 + i * 150, 'sine', 0.3, 0.04, i * 0.05);
            this.playTone(800 + i * 150, 'triangle', 0.3, 0.02, i * 0.05);
          }
          break;
        case 'defend':
          this.playTone(120, 'square', 0.25, 0.1);
          break;
        case 'run':
          this.playTone(300, 'sine', 0.1, 0.1);
          this.playTone(200, 'sine', 0.1, 0.1, 0.05);
          this.playTone(100, 'sine', 0.1, 0.1, 0.1);
          break;
        case 'level_up':
          const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50];
          notes.forEach((note, i) => {
            this.playTone(note, 'square', 0.25, 0.08, i * 0.1);
          });
          break;
        case 'victory':
          const victoryNotes = [523.25, 523.25, 523.25, 523.25, 698.46, 587.33, 698.46, 783.99];
          const victoryDurations = [0.15, 0.15, 0.15, 0.3, 0.3, 0.15, 0.15, 0.6];
          let currentDelay = 0;
          victoryNotes.forEach((note, i) => {
            this.playTone(note, 'square', victoryDurations[i], 0.08, currentDelay);
            currentDelay += victoryDurations[i];
          });
          break;
        case 'game_over':
          const goNotes = [392.00, 349.23, 311.13, 293.66, 261.63, 246.94, 220.00, 196.00];
          goNotes.forEach((note, i) => {
            this.playTone(note, 'sawtooth', 0.4, 0.08, i * 0.25);
          });
          break;
      }
    } catch (e) {
      console.warn("Audio Context not allowed yet", e);
    }
  },

  playBGM(type) {
    if (this.currentBgmType === type) return;
    this.stopBGM();
    this.currentBgmType = type;
    this.init();

    let step = 0;
    let tempo = 130; // BPM
    let notes = [];

    if (type === 'exploration') {
      tempo = 100;
      // Arpegio pacífico
      notes = [
        329.63, 392.00, 523.25, 587.33, 523.25, 392.00,
        349.23, 440.00, 523.25, 587.33, 523.25, 440.00,
        293.66, 392.00, 493.88, 587.33, 493.88, 392.00,
        329.63, 392.00, 523.25, 587.33, 523.25, 392.00
      ];
    } else if (type === 'battle') {
      tempo = 140;
      // Ritmo rápido y tenso
      notes = [
        110.00, 220.00, 110.00, 220.00, 123.47, 246.94, 123.47, 246.94,
        130.81, 261.63, 130.81, 261.63, 146.83, 293.66, 130.81, 261.63
      ];
    } else if (type === 'boss') {
      tempo = 150;
      // Ritmo de urgencia y poder
      notes = [
        146.83, 174.61, 220.00, 174.61, 146.83, 174.61, 220.00, 174.61,
        130.81, 164.81, 196.00, 164.81, 130.81, 164.81, 196.00, 164.81
      ];
    }

    const noteLength = 60 / tempo;

    this.bgmInterval = setInterval(() => {
      try {
        const note = notes[step % notes.length];
        const synthType = type === 'exploration' ? 'sine' : (type === 'battle' ? 'triangle' : 'square');
        const vol = type === 'exploration' ? 0.03 : 0.04;
        this.playTone(note, synthType, noteLength * 0.8, vol);
        step++;
      } catch (e) {
        clearInterval(this.bgmInterval);
      }
    }, noteLength * 1000);
  },

  stopBGM() {
    if (this.bgmInterval) {
      clearInterval(this.bgmInterval);
      this.bgmInterval = null;
    }
    this.currentBgmType = '';
  }
};
