---
format: hackshop-kit/1
title: Plant thirst light
summary: A soil sensor in a houseplant pot turns a small light amber when the plant needs water, so nobody has to remember to check.
category: home
difficulty: beginner
build_time: 1 evening
status: idea
made_by: Hackshop
cost_usd: { min: 12, max: 25 }
source_url: https://esphome.io/components/sensor/adc.html
parts:
  - id: board
    name: Seeed Studio XIAO ESP32C3
    qty: 1
    price_usd: 5
    url: https://www.seeedstudio.com/Seeed-XIAO-ESP32C3-p-5431.html
    role: Reads the soil sensor and drives the light
  - id: soil-sensor
    name: Capacitive soil moisture sensor v1.2
    qty: 1
    price_usd: 3
    role: Sits in the pot and reports how wet the soil is (~ price from common sellers)
  - id: led
    name: WS2812B LED, single pixel on a small board
    qty: 1
    price_usd: 2
    role: Glows green when the soil is fine and amber when it is dry (~ price)
  - id: usb-power
    name: USB-C phone charger, 5 V 1 A or more
    qty: 1
    price_usd: 8
    role: Powers the board from a wall socket
    optional: true
accounts: []
software:
  - name: ESPHome
    url: https://esphome.io/
connections:
  - from: soil-sensor
    to: board
    via: 3 jumper wires
  - from: board
    to: led
    via: Data pin D6
  - from: usb-power
    to: board
    via: USB-C
  - from: board
    to: wifi
    via: Wi-Fi (optional)
---

## What it does

A small light sits next to a houseplant. It glows green while the soil is damp and turns amber when the plant needs water. Anyone in the house can see it at a glance, so watering stops depending on one person remembering.

## How it works

A capacitive sensor pushed into the soil gives a voltage that drops as the soil gets wetter. The board reads it every minute and sets the LED color from two thresholds you choose. Nothing leaves the house: Wi-Fi is only needed if you want to change the thresholds over the air or see the reading in Home Assistant.

## Steps

1. **Flash the board.** Install ESPHome, create a device for an ESP32-C3, and flash it over USB. Untested by Hackshop: this kit is a starting point, not a finished build.
   Check: the ESPHome dashboard shows the device online.
2. **Wire the sensor.** Connect the sensor's power to 3V3, ground to GND and its signal to pin A0.
   Check: the raw reading changes when you dip the sensor tip in a glass of water.
3. **Wire the light.** Connect the LED's data input to pin D6, power to 5V and ground to GND.
   Check: the LED lights when you set it on from the dashboard.
4. **Set the thresholds.** Read the value in dry soil and right after watering, and set "dry" a little above the wet reading.
   Check: the light turns amber in dry soil and green a minute after watering.

## Safety and privacy

Everything runs on 5 V USB power, so there is no mains wiring. Keep the board and charger out of the drip tray. No camera or microphone, and no data is sent to any outside service.

## Wiring

| From | To |
| --- | --- |
| Sensor VCC | Board 3V3 |
| Sensor GND | Board GND |
| Sensor AOUT | Board A0 |
| LED DIN | Board D6 |
| LED 5V | Board 5V |
| LED GND | Board GND |

## Tips

Capacitive sensors last longer than the bare two-prong kind, which corrode in wet soil.
