#include <Adafruit_seesaw.h>

// RedBoard digital pins: green Start, red adjustment, yellow display.
const byte START_PIN = 2, CATEGORY_PIN = 3, DISPLAY_PIN = 4;
const byte ENCODER_SWITCH = 24;  // Seesaw rotary encoder push switch.
const unsigned long DEBOUNCE_MS = 25, HOLD_MS = 1000, DOUBLE_MS = 260;

Adafruit_seesaw encoder;
bool encoderReady = false;
bool powered = false;
byte phase = 0;          // 0 ready, 1 running, 2 stopped
byte category = 0;       // 0 temperature, 1 volume, 2 light shield
byte displayMode = 0;    // 0 immersive, 1 dark, 2 passthrough
int temperature = 26, volume = 30, shield = 80;

struct Button {
  byte pin;
  bool raw, down, holdHandled;
  unsigned long changed, pressedAt;
};
Button buttons[] = {{START_PIN}, {CATEGORY_PIN}, {DISPLAY_PIN}};
Button knobButton = {ENCODER_SWITCH};
bool waitingForSecondStart = false;
unsigned long firstStartRelease = 0;
char commandBuffer[48];
byte commandLength = 0;

const char* displayName() {
  if (displayMode == 1) return "DISPLAY_DARK";
  if (displayMode == 2) return "DISPLAY_PASSTHROUGH";
  return "DISPLAY_IMMERSIVE";
}

void sendState() {
  Serial.print(F("STATE|")); Serial.print(powered ? F("ON|") : F("OFF|"));
  Serial.print(phase == 1 ? F("RUNNING|") : phase == 2 ? F("STOPPED|") : F("READY|"));
  Serial.print(category == 0 ? F("T|") : category == 1 ? F("V|") : F("L|"));
  Serial.print(displayName()); Serial.print('|');
  Serial.print(temperature); Serial.print('|');
  Serial.print(volume); Serial.print('|');
  Serial.print(shield); Serial.print('|');
  // Keep legacy packet fields for the serial viewer.
  Serial.println(F("VIEW|0|BT_OFF"));
}
void emit(const char* event) { Serial.println(event); sendState(); }

void powerOn() {
  if (powered) return;
  powered = true; phase = 0; category = 0; displayMode = 0;
  emit("PWR_ON");
}
void powerOff() {
  if (!powered) return;
  powered = false; phase = 0;
  emit("PWR_OFF");
}
void toggleRun() {
  if (!powered) return;
  phase = phase == 1 ? 2 : 1;
  emit(phase == 1 ? "START" : "STOP");
}
void restartBreak() {
  if (!powered) return;
  phase = 1;
  emit("RESTART");
}
void cycleCategory() {
  if (!powered) return;
  category = (category + 1) % 3;
  emit(category == 0 ? "MODE_T" : category == 1 ? "MODE_V" : "MODE_L");
}
void cycleDisplay() {
  if (!powered) return;
  displayMode = (displayMode + 1) % 3;
  emit(displayName());
}
void setDisplay(byte next) {
  if (!powered) return;
  displayMode = next;
  emit(displayName());
}
void turn(int direction) {
  if (!powered) return;
  if (category == 0) temperature = constrain(temperature + direction, 20, 35);
  else if (category == 1) volume = constrain(volume + direction * 5, 0, 100);
  else shield = constrain(shield + direction * 5, 0, 100);
  emit(direction > 0 ? "TURN_CW" : "TURN_CCW");
}
void knobPress() {
  if (powered) emit("KNOB_PRESS");
}

void processCommand(const char* command) {
  if (!strcmp(command,"CMD_STATUS")) sendState();
  else if (!strcmp(command,"CMD_POWER_ON")) powerOn();
  else if (!strcmp(command,"CMD_POWER_OFF")) powerOff();
  else if (!strcmp(command,"CMD_TOGGLE_RUN")) toggleRun();
  else if (!strcmp(command,"CMD_RESTART")) restartBreak();
  else if (!strcmp(command,"CMD_CYCLE_CATEGORY")) cycleCategory();
  else if (!strcmp(command,"CMD_CYCLE_DISPLAY")) cycleDisplay();
  else if (!strcmp(command,"CMD_DISPLAY_IMMERSIVE")) setDisplay(0);
  else if (!strcmp(command,"CMD_DISPLAY_DARK")) setDisplay(1);
  else if (!strcmp(command,"CMD_DISPLAY_PASSTHROUGH")) setDisplay(2);
  else if (!strcmp(command,"CMD_TURN_CW")) turn(1);
  else if (!strcmp(command,"CMD_TURN_CCW")) turn(-1);
  else if (!strcmp(command,"CMD_KNOB_PRESS")) knobPress();
}
void readCommands() {
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\r') continue;
    if (c == '\n') {
      commandBuffer[commandLength] = 0;
      processCommand(commandBuffer);
      commandLength = 0;
    } else if (commandLength < sizeof(commandBuffer) - 1) commandBuffer[commandLength++] = c;
    else commandLength = 0;
  }
}

void startShortTap(unsigned long now) {
  if (!powered) return;
  if (waitingForSecondStart && now - firstStartRelease <= DOUBLE_MS) {
    waitingForSecondStart = false; restartBreak();
  } else {
    waitingForSecondStart = true; firstStartRelease = now;
  }
}
void updateButton(Button &button, bool down, unsigned long now) {
  if (down != button.raw) { button.raw = down; button.changed = now; }
  if (button.raw != button.down && now - button.changed >= DEBOUNCE_MS) {
    button.down = button.raw;
    if (button.down) {
      button.pressedAt = button.changed; button.holdHandled = false;
    } else if (!button.holdHandled && button.changed - button.pressedAt < HOLD_MS) {
      if (button.pin == START_PIN) startShortTap(now);
      else if (button.pin == CATEGORY_PIN) cycleCategory();
      else if (button.pin == DISPLAY_PIN) cycleDisplay();
      else knobPress();
    }
  }
  if (button.pin == START_PIN && button.down &&
      (button.raw || button.changed - button.pressedAt >= HOLD_MS) &&
      !button.holdHandled &&
      now - button.pressedAt >= HOLD_MS) {
    button.holdHandled = true;
    waitingForSecondStart = false;
    if (powered) powerOff();
    else powerOn();
  }
}

void setup() {
  Serial.begin(9600);
  // Check this marker in Serial Monitor after upload, then close it before connecting the web page.
  Serial.println(F("SENSO_FW|2026-12-05|HOLD_TO_POWER_OFF"));
  for (Button &button : buttons) pinMode(button.pin, INPUT_PULLUP);
  encoderReady = encoder.begin(0x36);
  if (encoderReady) {
    encoder.pinMode(ENCODER_SWITCH, INPUT_PULLUP);
    encoder.getEncoderDelta();
  } else Serial.println(F("Encoder missing: check Qwiic"));
}
void loop() {
  unsigned long now = millis();
  readCommands();
  for (Button &button : buttons) updateButton(button, digitalRead(button.pin) == LOW, now);
  if (waitingForSecondStart && now - firstStartRelease > DOUBLE_MS) {
    waitingForSecondStart = false; toggleRun();
  }
  if (encoderReady) {
    updateButton(knobButton, encoder.digitalRead(ENCODER_SWITCH) == LOW, now);
    int32_t delta = encoder.getEncoderDelta();
    if (delta) {
      int direction = delta < 0 ? 1 : -1; // Same physical direction as your v3.ino.
      byte steps = min((int32_t)12, delta < 0 ? -delta : delta);
      for (byte i = 0; i < steps; i++) turn(direction);
    }
  }
  delay(5);
}
