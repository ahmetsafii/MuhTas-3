#include <Arduino.h>
#include <SPI.h>
#include <VitalHome_inferencing.h>   // EI library first
#include <Audio.h>                   // Teensy Audio second

AudioInputI2S      micInput;
AudioAmplifier     amp1;
AudioRecordQueue   queue1;
AudioConnection    patchCord1(micInput, 0, amp1, 0);
AudioConnection    patchCord2(amp1, 0, queue1, 0);

// 1 second at 44.1 kHz == EI_CLASSIFIER_RAW_SAMPLE_COUNT samples (~44100)
static float features[EI_CLASSIFIER_RAW_SAMPLE_COUNT];
static int   feature_index = 0;

const int CS_PIN = 10;
const unsigned long COOLDOWN_MS = 30000;     // 30 s per class
const int FOOTSTEP_CONSECUTIVE = 3;          // ~3 windows (~3 s) of steps before triggering

// Per-class trigger thresholds (%). background never triggers. Tune these on-device.
float thresholdFor(const char *label) {
  if (strcmp(label, "gunshot")     == 0) return 80.0f;
  if (strcmp(label, "glass_break") == 0) return 80.0f;
  if (strcmp(label, "drill")       == 0) return 80.0f;
  if (strcmp(label, "baby_cry")    == 0) return 80.0f;
  if (strcmp(label, "footstep")    == 0) return 95.0f;
  return 999.0f;   // background / unknown -> never fires
}

float getValue(ei_impulse_result_t &r, const char *name) {
  for (size_t i = 0; i < EI_CLASSIFIER_LABEL_COUNT; i++)
    if (strcmp(r.classification[i].label, name) == 0)
      return r.classification[i].value * 100.0f;
  return 0.0f;
}

void setup() {
  Serial.begin(115200);
  while (!Serial && millis() < 3000);
  Serial.println("Smart Home Security AI starting...");

  pinMode(CS_PIN, OUTPUT);
  digitalWrite(CS_PIN, HIGH);
  SPI.begin();

  AudioMemory(100);
  amp1.gain(10.0);             // MUST match the gain used when recording training data
  queue1.begin();
  Serial.println("Listening...");
}

void loop() {
  if (queue1.available() < 1) return;

  // Fill the feature buffer with RAW samples (no decimation)
  int16_t *buffer = queue1.readBuffer();
  for (int j = 0; j < 128 && feature_index < EI_CLASSIFIER_RAW_SAMPLE_COUNT; j++) {
    features[feature_index++] = (float)buffer[j];
  }
  queue1.freeBuffer();

  if (feature_index < EI_CLASSIFIER_RAW_SAMPLE_COUNT) return;  // not a full second yet

  // ---- One full second collected: classify ----
  signal_t signal;
  numpy::signal_from_buffer(features, EI_CLASSIFIER_RAW_SAMPLE_COUNT, &signal);
  ei_impulse_result_t result = { 0 };
  run_classifier(&signal, &result, false);

  Serial.println("===========================");
  for (size_t ix = 0; ix < EI_CLASSIFIER_LABEL_COUNT; ix++) {
    Serial.print(result.classification[ix].label);
    Serial.print(": ");
    Serial.print(result.classification[ix].value * 100.0f, 1);
    Serial.println("%");
  }

  // ---- Decision logic ----
  static unsigned long last_trigger_time[EI_CLASSIFIER_LABEL_COUNT] = {0};
  static int footstep_streak = 0;
  unsigned long now = millis();

  // Footstep consecutive-detection counter
  if (getValue(result, "footstep") >= thresholdFor("footstep")) footstep_streak++;
  else footstep_streak = 0;

  bool triggerAlarm = false;
  char alarmLabel[16] = {0};

  for (size_t ix = 0; ix < EI_CLASSIFIER_LABEL_COUNT; ix++) {
    const char *label = result.classification[ix].label;
    float pct = result.classification[ix].value * 100.0f;
    if (strcmp(label, "background") == 0) continue;

    bool met = pct >= thresholdFor(label);
    if (strcmp(label, "footstep") == 0)        // footstep needs the streak
      met = met && (footstep_streak >= FOOTSTEP_CONSECUTIVE);
    if (!met) continue;

    if (last_trigger_time[ix] == 0 || (now - last_trigger_time[ix] >= COOLDOWN_MS)) {
      triggerAlarm = true;
      strncpy(alarmLabel, label, 15);
      last_trigger_time[ix] = now;
      if (strcmp(label, "footstep") == 0) footstep_streak = 0;
      break;
    } else {
      unsigned long left = (COOLDOWN_MS - (now - last_trigger_time[ix])) / 1000;
      Serial.print(label); Serial.print(" on cooldown, ");
      Serial.print(left);  Serial.println(" s left");
    }
  }

  // ---- Send to ESP32 if triggered ----
  if (triggerAlarm) {
    Serial.print("ALARM TRIGGERED: ");
    Serial.println(alarmLabel);

    SPI.beginTransaction(SPISettings(4000000, MSBFIRST, SPI_MODE0));
    digitalWrite(CS_PIN, LOW);

    char header[16] = {0};
    strncpy(header, alarmLabel, 15);
    for (int i = 0; i < 16; i++) SPI.transfer(header[i]);

    for (int i = 0; i < EI_CLASSIFIER_RAW_SAMPLE_COUNT; i++) {
      int16_t s = (int16_t)features[i];
      SPI.transfer(s & 0xFF);
      SPI.transfer((s >> 8) & 0xFF);
    }

    digitalWrite(CS_PIN, HIGH);
    SPI.endTransaction();
    Serial.println("Audio sent.");
  }

  feature_index = 0;   // start collecting the next second (no queue clear)
}