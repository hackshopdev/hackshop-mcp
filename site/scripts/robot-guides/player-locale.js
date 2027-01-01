import { japaneseLabel } from './player-labels.mjs'

export function translateDrawing(sheet) {
  for (const label of sheet.querySelectorAll('text')) {
    const original = label.textContent.trim().replace(/\s+/g, ' ')
    const translated = japaneseLabel(original)
    if (translated !== original) label.textContent = translated
  }
}
