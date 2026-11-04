/*
 * Drukknop die over de USB-kabel meldt dat er gedrukt is.
 * Bord: ESP32-S3-DevKitC-1 (ESP32S3 Dev Module)
 * Seriële snelheid: 115200
 *
 * Schakeling:
 *   GPIO5 -- knop -- GND        (interne pull-up, dus ingedrukt = LOW)
 *   LED: de ingebouwde LED van het bordje (LED_BUILTIN)
 */

const int buttonPin = 5;

const unsigned long debounceDelay = 50;

int lastReading = HIGH;
int stableState = HIGH;
unsigned long lastChangeTime = 0;

void setup() {
  Serial.begin(115200);
  pinMode(buttonPin, INPUT_PULLUP);
  pinMode(LED_BUILTIN, OUTPUT);

  Serial.println("Klaar. Druk op de knop.");
}

void loop() {
  int reading = digitalRead(buttonPin);

  if (reading != lastReading) {
    lastChangeTime = millis();
  }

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

// Wordt precies één keer per knopdruk aangeroepen.
void handleButtonPress() {
  // Eén woord per knopdruk. De webapplicatie luistert hierop.
  Serial.println("button");
}