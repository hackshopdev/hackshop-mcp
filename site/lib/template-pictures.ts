/** The library picture shown beside a project template. Templates without a matching device have none. */
const PICTURES: Record<string, string> = {
  "old-phone-as-clock": "google-nexus-5x",
  "epaper-family-calendar": "waveshare-7-5-epaper-hat",
  "bricked-frame-revival": "electric-objects-eo1",
  "tidbyt-now-playing": "tidbyt-gen1",
  "pebble-time-dashboard": "pebble-time",
  "boox-recipe-display": "boox-poke-3",
  "old-phone-baby-monitor": "google-pixel-3a",
  "old-phone-doorbell": "samsung-galaxy-s9",
  "wyze-cam-no-cloud": "wyze-cam-v2",
  "echo-dot-aux-speaker": "amazon-echo-dot-2nd-gen-echocli",
  "phone-spotify-speaker": "oneplus-5t",
  "router-as-pihole": "linksys-wrt3200acm",
  "wyse-proxmox-node": "dell-wyse-5070",
  "3ds-emulator": "nintendo-3ds",
  "esp32-conference-badge": "lilygo-ttgo-t5-epaper",
};

export function templatePicture(template: { slug: string; device_id?: string }): string | undefined {
  return template.device_id ?? PICTURES[template.slug];
}
