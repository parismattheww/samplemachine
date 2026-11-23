const int pinnen[4] = {5, 6, 7, 15};
const char* namen[4] = {"kick", "hihat", "clap", "snare"};

int lastReading[4];                  // wat we de vorige keer lazen
int stableState[4];                  // de bevestigde toestand van de knop
unsigned long lastChangeTime[4];     // wanneer het signaal voor het laatst veranderde
const unsigned long debounceDelay = 20;   // ms; probeer 20 tot 50

void setup() {
  Serial.begin(115200);
  for (int i = 0; i < 4; i++) {
    pinMode(pinnen[i], INPUT_PULLUP);
    lastReading[i] = HIGH;
    stableState[i] = HIGH;
    lastChangeTime[i] = 0;
  }
}

void loop() {
  for (int i = 0; i < 4; i++) {
    int reading = digitalRead(pinnen[i]);

    // Het signaal veranderde (misschien alleen door dender): timer opnieuw starten
    if (reading != lastReading[i]) {
      lastChangeTime[i] = millis();
    }

    // Is het signaal al 30 ms stabiel en anders dan de bevestigde toestand?
    if (millis() - lastChangeTime[i] > debounceDelay && reading != stableState[i]) {
      stableState[i] = reading;

      if (stableState[i] == LOW) {        // LOW = ingedrukt
        Serial.println(namen[i]);          // één bericht per druk
      }
    }

    lastReading[i] = reading;
  }
}
