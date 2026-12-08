// +--------------------------------------+
// |                 Pad                  |
// +--------------------------------------+
// | - name: string                       |
// | - sound: Audio                       |
// | - volume: number  (0 tot 1)          |
// | - isMuted: boolean                   |
// | - playCount: number                  |
// +--------------------------------------+
// | + constructor(name, soundUrl)        |
// | + play(): void                       |
// | + setVolume(value): void             |
// | + toggleMute(): void                 |
// | + getPlayCount(): number             |
// +--------------------------------------+


class Pad {
  constructor(name, soundUrl) {
    this.name = name;                  // bijv "kick", "snare", "hihat"
    this.sound = new Audio(soundUrl);  // het audiobestand dat afgespeeld wordt
    this.volume = 1;                   // 1 = full volume
    this.isMuted = false;
    this.playCount = 0;
  }

  play() {
    if (this.isMuted) return;          // een muted pad speelt geen geluid
    this.sound.currentTime = 0;        // start van het begin
    this.sound.volume = this.volume; 
    this.sound.play(); 
    this.playCount = this.playCount + 1; // tel het aantal keren dat dit pad is afgespeeld
  }

  setVolume(value) {
    this.volume = Math.min(1, Math.max(0, value));   // Houd tussen 0 and 1
  }

  toggleMute() {
    this.isMuted = !this.isMuted;      // true wordt false, false wordt true
  }

  getPlayCount() {
    return this.playCount;
  }
}


// instantie

const pads = {
  kick: new Pad('kick', '/sound/kick'),
  hihat: new Pad('hihat', '/sound/hihat'),
  snare: new Pad('snare', '/sound/snare'),
  clap: new Pad('clap', '/sound/clap'),
};

function playSound(name) {
  if (pads[name]) {
    pads[name].play();    // de pad speelt zijn geluid af en verhoogt de playCount
  }
}