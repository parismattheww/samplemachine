let buttonX = 90;
let buttonY = 50;
let buttonWidth = 180;
let buttonHeight = 56;
let pressCount = 0;

function setup() {
  createCanvas(360, 180);
  textAlign(CENTER, CENTER);
  textSize(16);
  noStroke();
}

function draw() {
  background(245);

  fill(isMouseOverButton() ? color(60, 110, 220) : color(80, 140, 255));
  rect(buttonX, buttonY, buttonWidth, buttonHeight, 10);

  fill(255);
  text('Druk op de knop', buttonX + buttonWidth / 2, buttonY + buttonHeight / 2);

  fill(60);
  textSize(14);
  text(pressCount + ' keer gedrukt', width / 2, 140);
  textSize(16);
}

function mousePressed() {
  if (isMouseOverButton()) {
    pressCount = pressCount + 1;
  }
}

function isMouseOverButton() {
  return mouseX > buttonX && mouseX < buttonX + buttonWidth &&
         mouseY > buttonY && mouseY < buttonY + buttonHeight;
}

fetch('/knop', { method: 'POST' });