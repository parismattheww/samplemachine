// status dot
const dot = document.getElementById('dot');
const statustext = document.getElementById('status-text');

function setConnected(isConnected) {
  dot.classList.toggle('on', isConnected);
  statustext.textContent = isConnected ? 'Device connected' : 'Device not connected';
}

