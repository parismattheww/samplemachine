// status dot
const dot = document.getElementById('dot');
const statustext = document.getElementById('status-text');

function setConnected(isConnected) {
  dot.classList.toggle('on', isConnected);
  statustext.textContent = isConnected ? 'Device connected' : 'Device not connected';
}


const sounds = {
  kick: new Audio('/sound/kick'),
  hihat: new Audio('/sound/hihat'),
  snare: new Audio('/sound/snare'),
  clap: new Audio('/sound/clap'),
};

