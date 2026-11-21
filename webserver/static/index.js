// status dot green or red
const dot = document.getElementById('dot');
const statustext = document.getElementById('status-text');

function setConnected(isConnected) {
  dot.classList.toggle('on', isConnected);
  statustext.textContent = isConnected ? 'Device connected' : 'Device not connected';
}

const sounds = { // audio bron
  kick: new Audio('/sound/kick'),
  hihat: new Audio('/sound/hihat'),
  snare: new Audio('/sound/snare'),
  clap: new Audio('/sound/clap'),
};

// Speel geluid af als de ESP32 een button press doorstuurt
function playSound(name) {
  if (sounds[name]) {
    sounds[name].currentTime = 0;   // start from the beginning
    sounds[name].play();
  }
}

// Connect met ESP32 and wachten op button presses
async function connectToDevice() {
  const port = await navigator.serial.requestPort();   // venster opent waar je de ESP32 kunt selecteren
  await port.open({ baudRate: 115200 });               // zelfde snelheid als .ino
  setConnected(true);                                  // dot wordt groen

  const reader = port.readable.pipeThrough(new TextDecoderStream()).getReader(); // zet de ruwe data van de ESP32 om naar tekst

  while (true) {
    const result = await reader.read();                // wacht op data van ESP32
    if (result.done) break;                            // connection closed, stop
    playSound(result.value.trim());                    // "kick\r\n" wordt "kick"
  }

  setConnected(false);                                 // dot wordt rood
}

// wanneer je de knop "connect" indrukt, wordt connectToDevice uitgevoerd
document.getElementById('connect').onclick = connectToDevice;