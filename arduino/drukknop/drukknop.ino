const int pinnen[4] = {5, 6, 7, 15};
const char* namen[4] = {"kick", "hihat", "clap", "snare"};
bool was[4];

void setup() {
  Serial.begin(115200);
  for (int i = 0; i < 4; i++) pinMode(pinnen[i], INPUT_PULLUP);
}

void loop() {
  for (int i = 0; i < 4; i++) {
    bool nu = (digitalRead(pinnen[i]) == LOW);   // LOW = ingedrukt
    if (nu != was[i]) {
      if (nu) Serial.println(namen[i]);
      was[i] = nu;
      delay(30);                                  // debounce
    }
  }
}