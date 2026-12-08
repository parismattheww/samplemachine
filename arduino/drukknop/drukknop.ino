// 8 knoppen voor de sample machine.
// Elke knop: één poot aan de pin, de andere poot aan GND (geen weerstand nodig).
// De volgorde van de knoppen is gelijk aan Pad 1 t/m Pad 8 op de webpagina.

const int AANTAL = 8;
const int pinnen[AANTAL] = {5, 6, 7, 15, 4, 16, 17, 18};
const char* namen[AANTAL] = {"kick", "hihat", "clap", "snare", "pad5", "pad6", "pad7", "pad8"};

const unsigned long LOCKOUT = 25;   // ms waarin een knop na een verandering niet opnieuw telt

int toestand[AANTAL];               // de toestand van de knop: HIGH = los, LOW = ingedrukt
unsigned long laatsteVerandering[AANTAL];

void setup() {
  Serial.begin(115200);             // moet gelijk zijn aan baudRate: 115200 in index.js
  for (int i = 0; i < AANTAL; i++) {
    pinMode(pinnen[i], INPUT_PULLUP);
    toestand[i] = HIGH;
    laatsteVerandering[i] = 0;
  }
}

void loop() {
  unsigned long nu = millis();

  for (int i = 0; i < AANTAL; i++) {
    int lezing = digitalRead(pinnen[i]);

    // Veranderde de knop, en is de vorige verandering lang genoeg geleden?
    // Dan telt het direct. De dender daarna wordt genegeerd, dus er is geen extra vertraging.
    if (lezing != toestand[i] && nu - laatsteVerandering[i] >= LOCKOUT) {
      toestand[i] = lezing;
      laatsteVerandering[i] = nu;

      if (lezing == LOW) {          // LOW = ingedrukt
        Serial.println(namen[i]);   // één bericht per druk
      }
    }
  }
}