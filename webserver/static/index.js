let buttonX = 110;
let buttonY = 30;
let buttonWidth = 180;
let buttonHeight = 52;

let connectButtonX = 125;
let connectButtonY = 150;
let connectButtonWidth = 150;
let connectButtonHeight = 40;

let serialPort;
let statusMessage = 'Nog niet gedrukt';
let isBusy = false;

function setup() {
  createCanvas(400, 220);
  textAlign(CENTER, CENTER);
  textSize(15);
  noStroke();

  // De poort bestaat nu, maar is nog niet verbonden.
  serialPort = createSerial();
}

function draw() {
  background(245);

  readFromEsp32();

  // Grijs tijdens het versturen, donkerder als de muis erboven zweeft.
  if (isBusy) {
    fill(180);
  } else if (isMouseOver(buttonX, buttonY, buttonWidth, buttonHeight)) {
    fill(60, 110, 220);
  } else {
    fill(80, 140, 255);
  }
  rect(buttonX, buttonY, buttonWidth, buttonHeight, 10);
  fill(255);
  text(isBusy ? 'Bezig…' : 'Druk op de knop',
       buttonX + buttonWidth / 2, buttonY + buttonHeight / 2);

  fill(60);
  text(statusMessage, width / 2, 110);

  if (serialPort.opened()) {
    fill(40, 150, 90);
    text('● ESP32 verbonden', width / 2, connectButtonY + connectButtonHeight / 2);
  } else {
    fill(120);
    rect(connectButtonX, connectButtonY, connectButtonWidth, connectButtonHeight, 10);
    fill(255);
    text('Verbind', connectButtonX + connectButtonWidth / 2, connectButtonY + connectButtonHeight / 2);
  }
}

// Leest hooguit één regel per frame; dat is ruim genoeg voor een knop.
function readFromEsp32() {
  if (!serialPort.opened()) return;

  let incoming = serialPort.readUntil('\n');
  if (incoming.length === 0) return;

  incoming = incoming.trim();
  console.log('Va2: ' + incoming);

  // Alleen deze regel betekent een knopdruk; al het andere negeren we.
  if (incoming === 'button') {
    sendButtonPress();
  }
}

function mousePressed() {
  // Tijdens het versturen negeren we klikken, anders krijg je dubbele rijen.
  if (!isBusy && isMouseOver(buttonX, buttonY, buttonWidth, buttonHeight)) {
    sendButtonPress();
  }

  // De browser toont het poortvenster alleen na een klik.
  if (!serialPort.opened() &&
      isMouseOver(connectButtonX, connectButtonY, connectButtonWidth, connectButtonHeight)) {
    serialPort.open(115200);
  }
}

function isMouseOver(areaX, areaY, areaWidth, areaHeight) {
  return mouseX > areaX && mouseX < areaX + areaWidth &&
         mouseY > areaY && mouseY < areaY + areaHeight;
}

async function sendButtonPress() {
  isBusy = true;
  statusMessage = 'Versturen…';

  try {
    let response = await fetch('/knop', { method: 'POST' });

    // Een 404 of 500 is voor fetch geen fout; daar moeten we zelf op letten.
    if (!response.ok) {
      statusMessage = 'De server gaf fout ' + response.status;
      return;
    }

    let data = await response.json();
    statusMessage = 'Opgeslagen als rij ' + data.event_id;
  } catch (error) {
    statusMessage = 'Geen verbinding met de server';
    console.error(error);
  } finally {
    isBusy = false;
  }
}