/** The library picture shown beside a project template. Templates without a matching device have none. */
const PICTURES: Record<string, string> = {
  "old-phone-as-clock": "google-nexus-5x",
  "epaper-family-calendar": "seeed-reterminal-e1002",
  "bricked-frame-revival": "electric-objects-eo1",
  "ipad-smart-home-panel": "ipad-2",
  "tidbyt-now-playing": "tidbyt-gen1",
  "pebble-time-dashboard": "pebble-time",
  "boox-recipe-display": "boox-poke-3",
  "old-phone-baby-monitor": "google-pixel-3a",
  "old-phone-doorbell": "samsung-galaxy-s9",
  "wyze-cam-no-cloud": "wyze-cam-v2",
  "pi-zero-wildlife-cam": "raspberry-pi-zero-2w",
  "echo-dot-aux-speaker": "amazon-echo-dot-2nd-gen-echocli",
  "phone-spotify-speaker": "oneplus-5t",
  "roomba-as-robot": "irobot-roomba-980-dorita",
  "router-as-pihole": "linksys-wrt3200acm",
  "wyse-proxmox-node": "dell-wyse-5070",
  "pi-print-server": "raspberry-pi-zero-2w",
  "3ds-emulator": "nintendo-3ds",
  "esp32-conference-badge": "lilygo-ttgo-t5-epaper",
};

export function templatePicture(template: { slug: string; device_id?: string }): string | undefined {
  return template.device_id ?? PICTURES[template.slug];
}
