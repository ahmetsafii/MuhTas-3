#include <Arduino.h>
#include <Audio.h>

// --- Audio Hardware Setup ---
AudioInputI2S            micInput;
AudioAmplifier           amp1;
AudioOutputUSB           usbOut;  

// --- Audio Routing ---
AudioConnection          patchCord1(micInput, 0, amp1, 0);

// Route the amplified mono mic signal to both the Left (0) and Right (1) channels of the USB
AudioConnection          patchCord2(amp1, 0, usbOut, 0); 
AudioConnection          patchCord3(amp1, 0, usbOut, 1);

void setup() {
  // Allocate plenty of memory for the audio stream
  AudioMemory(40);
  
  // Adjusted gain to 10.0 for a cleaner noise floor!
  amp1.gain(10.0); 
}

void loop() {
  // The Teensy Cortex-M7 DMA hardware handles the USB audio routing automatically in the background.
  // The loop stays completely empty!
}