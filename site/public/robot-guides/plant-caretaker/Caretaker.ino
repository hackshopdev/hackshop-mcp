// Hackshop / CoreS3 K128 + Unit Watering U101 on PORT.B.
// Supervised use only. Fill and submerge the inlet before each pulse.
// This sketch has no water-level sensor. Never leave it running unattended.
#include <M5Unified.h>
#include <esp_timer.h>
constexpr int sensor=8, pump=9;
constexpr uint32_t pulseMs=500; // Measure in a cup before changing. Limit each pulse to 2 s.
constexpr int dryMv=1550; // Example. Replace with a threshold between your wet and dry readings.
static_assert(pulseMs >= 100 && pulseMs <= 2000);
esp_timer_handle_t limitTimer;
uint32_t started=0, lastDraw=0;
bool running=false, locked=true;
int mv=0;
const char* state="OFF / check water";
void stopMotor(void*) { digitalWrite(pump,LOW); }
void stop(const char* msg) {
  stopMotor(nullptr);
  esp_timer_stop(limitTimer);
  running=false;
  locked=true;
  state=msg;
}
void setup(){
  pinMode(pump,OUTPUT);
  stopMotor(nullptr);
  M5.begin();
  pinMode(pump,OUTPUT);
  stopMotor(nullptr);
  pinMode(sensor,INPUT);
  analogReadResolution(12);
  M5.Display.setRotation(1);
  M5.Display.setTextSize(2);
  esp_timer_create_args_t cfg={};
  cfg.callback=stopMotor;
  cfg.name="pulse";
  if(M5.getPin(m5::pin_name_t::port_b_pin1)!=sensor ||
     M5.getPin(m5::pin_name_t::port_b_pin2)!=pump ||
     esp_timer_create(&cfg,&limitTimer)!=ESP_OK) {
    M5.Display.print("STOP / check K128");
    while(true) delay(1000);
  }
}
void loop(){
  M5.update();
  const auto t=M5.Touch.getDetail();
  const uint32_t now=millis();
  if(running && now-started>=pulseMs) stop("Done / OFF");
  if(!running && now-lastDraw>=200){
    uint32_t sum=0;
    for(int i=0;i<16;i++) sum+=analogReadMilliVolts(sensor);
    mv=sum/16;
    lastDraw=now;
    M5.Display.fillScreen(TFT_BLACK);
    M5.Display.setCursor(8,16);
    M5.Display.printf("%d mV   limit %d\n\n %s\n\n %u ms / supervised",mv,dryMv,state,(unsigned)pulseMs);
    M5.Display.fillRect(0,140,320,100,locked?TFT_DARKGREEN:TFT_NAVY);
    M5.Display.setCursor(8,175);
    M5.Display.print(locked?"Inlet wet? Tap to ARM":" CUP TEST  |  IF DRY");
  }
  if(t.wasPressed()){
    if(running) stop("Stopped / OFF");
    else if(t.y<140) { locked=true; state="Disarmed"; }
    else if(locked) { locked=false; state="Tap above to cancel"; }
    else if(t.x>=160 && (mv<dryMv || mv>=3050)) { locked=true; state="Wet or invalid / OFF"; }
    else {
      M5.Display.fillScreen(TFT_RED);M5.Display.setCursor(20,90);
      M5.Display.print("PUMP / tap to stop");
      started=millis(); running=true;
      digitalWrite(pump,HIGH);
      if(esp_timer_start_once(limitTimer,1000ULL*pulseMs)!=ESP_OK) stop("Timer error / OFF");
    }
    lastDraw=millis()-201;
  }
  delay(8);
}
