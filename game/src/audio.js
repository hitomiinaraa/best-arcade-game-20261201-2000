// Generated sound for Prism Warden: short WebAudio bleeps, no audio files. The context
// is created lazily on the first user gesture (browsers refuse sound before one), every
// effect is a tiny oscillator envelope, and M mutes the lot. Shot scenes never call
// ensure(), so screenshots stay silent and error-free.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;
  let lastShotAt = 0;

  function ensure() {
    if (context !== null) {
      if (context.state === 'suspended') context.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    context = new AudioCtor();
    master = context.createGain();
    master.gain.value = 0.16;
    master.connect(context.destination);
  }

  function tone(freqFrom, freqTo, seconds, type, volume) {
    if (context === null || muted) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  function arpeggio(notes, stepSeconds, type, volume) {
    if (context === null || muted) return;
    notes.forEach((freq, index) => {
      const now = context.currentTime + index * stepSeconds;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + stepSeconds * 1.8);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + stepSeconds * 1.9);
    });
  }

  return {
    ensure,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    shoot() {
      if (context === null) return;
      const now = context.currentTime;
      if (now - lastShotAt < 0.05) return;
      lastShotAt = now;
      tone(920, 420, 0.07, 'square', 0.25);
    },
    explosion() {
      tone(220, 40, 0.22, 'sawtooth', 0.5);
    },
    playerHit() {
      tone(160, 50, 0.35, 'sawtooth', 0.8);
    },
    shieldBlock() {
      tone(660, 990, 0.12, 'triangle', 0.6);
    },
    powerup() {
      arpeggio([523, 659, 784, 1047], 0.06, 'triangle', 0.5);
    },
    nova() {
      tone(1200, 80, 0.4, 'sawtooth', 0.7);
    },
    waveClear() {
      arpeggio([392, 523, 659, 784], 0.09, 'square', 0.35);
    },
    gameOver() {
      arpeggio([440, 349, 262, 196], 0.16, 'triangle', 0.55);
    },
    start() {
      arpeggio([262, 392, 523], 0.07, 'square', 0.35);
    },
  };
}
