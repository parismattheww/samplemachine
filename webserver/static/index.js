let buttonX = 90;
let buttonY = 50;
let buttonWidth = 180;
let buttonHeight = 56;
let pressCount = 0;
let statusMessage = '';

function setup() {
  createCanvas(360, 180);
  textAlign(CENTER, CENTER);
  textSize(16);
  noStroke();
}

function draw() {
  background(245);

  // Knop
  fill(isMouseOverButton() ? color(60, 110, 220) : color(80, 140, 255));
  rect(buttonX, buttonY, buttonWidth, buttonHeight, 10);

  fill(255);
  text('Druk op de knop', buttonX + buttonWidth / 2, buttonY + buttonHeight / 2);

  // Teller en status
  fill(60);
  textSize(14);
  text(pressCount + ' keer gedrukt', width / 2, 125);
  text(statusMessage, width / 2, 150);
  textSize(16);
}

function mousePressed() {
  if (isMouseOverButton()) {
    pressCount = pressCount + 1;
    sendButtonPress();
  }
}

async function sendButtonPress() {
  statusMessage = 'Bezig…';

  try {
    let response = await fetch('/knop', { method: 'POST' });

    if (!response.ok) {
      statusMessage = 'De server gaf fout ' + response.status;
      console.error('Serverfout:', response.status, await response.text());
      return;
    }

    // Flask kan JSON of gewone tekst teruggeven; beide worden opgevangen.
    let body = await response.text();
    try {
      let data = JSON.parse(body);
      statusMessage = 'Opgeslagen als rij ' + data.event_id;
    } catch (e) {
      statusMessage = 'Opgeslagen!';
    }
  } catch (error) {
    // Hier kom je als de server helemaal niet antwoordt.
    statusMessage = 'Geen verbinding met de server';
    console.error(error);
  }
}

function isMouseOverButton() {
  return mouseX > buttonX && mouseX < buttonX + buttonWidth &&
         mouseY > buttonY && mouseY < buttonY + buttonHeight;
}