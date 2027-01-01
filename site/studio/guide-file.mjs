// Studio keeps the original filenames inside each pack so local step
// references stay portable. Only the public asset names vary by language.
/** @param {string} name @param {boolean} ja */
export function workshopFile(name, ja) {
  if (!ja || !/^(?:guide\.pdf|(?:checklist|connections|parts|V1)\.csv|[a-z0-9-]+\.svg)$/.test(name)) return name
  return name.replace(".", ".ja.")
}
