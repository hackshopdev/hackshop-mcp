import { editorialPosts } from "../site/lib/editorial";
import { editorialCopy } from "../site/app/ja/resources/ContentEditorial";
import { allFirmwarePlaybooks, buildFirmwareTitle } from "../site/lib/firmware-pages";
import { firmwareTitle } from "../site/app/ja/firmware/ContentFirmware";
import { allReverseEngineeringExamples, buildReverseEngineeringTitle } from "../site/lib/reverse-engineering-pages";
import { teardownPicture } from "../site/lib/teardown-picture";
import { recordTitle } from "../site/app/ja/reverse-engineering/ContentEvidence";
import { SETUP_BUILDS } from "../site/lib/community/builds";
import { SETUP_PICTURES } from "../site/lib/community/setup-pictures";
import { SETUPS_JA } from "../site/lib/community/setups-ja";
import { setupTile } from "../site/lib/tile-media";

const entries = [
  ...editorialPosts.map(post => ({ path: "resources/" + post.slug, en: post.title, ja: editorialCopy(post).title })),
  ...allFirmwarePlaybooks().map(record => ({ path: "firmware/" + record.id, en: buildFirmwareTitle(record), ja: firmwareTitle(record) })),
  ...allReverseEngineeringExamples().map(record => ({ path: "reverse-engineering/" + record.id, en: buildReverseEngineeringTitle(record), ja: recordTitle(record), device: record.device_name, picture: teardownPicture(record)?.src.replace("poster.webp", "hero.webp") })),
  ...SETUP_BUILDS.map(build => ({ path: "community/builds/" + build.id, en: build.title, ja: SETUPS_JA[build.id].title, device: SETUP_PICTURES[build.id].hardware, picture: setupTile(build.id)?.src.replace("poster.webp", "hero.webp") })),
];
process.stdout.write(JSON.stringify(entries));
