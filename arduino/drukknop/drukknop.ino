/*
 * Drukknop uitlezen op de ESP32-S3, met ontdenderen.
 * Bord: ESP32-S3-DevKitC-1 (ESP32S3 Dev Module)
 * Seriële snelheid: 115200
 *
 * Schakeling:
 *   GPIO4  -- knop -- GND        (interne pull-up, dus ingedrukt = LOW)
 *   LED: de ingebouwde LED van het bordje (LED_BUILTIN)
 */

const int buttonPin = 5;

const unsigned long debounceDelay = 50;

int lastReading = HIGH;             // wat we vorige ronde lazen
int stableState = HIGH;             // de waarde die we vertrouwen
unsigned long lastChangeTime = 0;   // wanneer het signaal voor het laatst wiebelde
int pressCount = 0;

void setup() {
  Serial.begin(115200);
  pinMode(buttonPin, INPUT_PULLUP);
  pinMode(LED_BUILTIN, OUTPUT);

  Serial.println("Klaar. Druk op de knop.");
}

void loop() {
  int reading = digitalRead(buttonPin);

  // Elke verandering laat de klok opnieuw lopen.
  if (reading != lastReading) {
    lastChangeTime = millis();
  }

  // Pas als het signaal lang genoeg rustig is, geloven we het.
  if (millis() - lastChangeTime > debounceDelay && reading != stableState) {
    stableState = reading;

    if (stableState == LOW) {
      handleButtonPress();
      digitalWrite(LED_BUILTIN, HIGH);
    } else {
      digitalWrite(LED_BUILTIN, LOW);
    }
  }

  lastReading = reading;
}

// Wordt precies één keer per knopdruk aangeroepen. Straks stuur je hier
// één regel naar de browser.
void handleButtonPress() {
  pressCount = pressCount + 1;

  Serial.print("Knopdruk ");
  Serial.println(pressCount);
}