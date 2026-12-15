// KC-01, KC-02 and the supplied meshes. Units are mm, except tilt in degrees.
// Offset moves the tablet in X relative to the center of the foot pair.
// This checks an idealized cross-section, not load, friction or print tolerances.
export const defaults = Object.freeze({thickness:6.1, slot:7.4, spacing:112, offset:0, tilt:16})
const mm = x => Math.round(x*1e6)/1e6

export function checkFit(input = {}) {
  const issues = [], notes = []
  const invalid = {ok:false, issues, notes, clearance:null, edgeMargin:null,
    supportMargin:null, seated:false, tipRisk:null}
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    issues.push('Enter the stand measurements.')
    return invalid
  }
  const {thickness,slot,spacing,offset,tilt} = {...defaults,...input}
  if (![thickness,slot,spacing,offset,tilt].every(Number.isFinite)
    || thickness<=0 || slot<=0 || spacing<=0 || Math.abs(tilt)>90) {
    issues.push('Use finite measurements, positive sizes and a lean within 90° of vertical.')
    return invalid
  }
  const clearance = mm(slot-thickness)
  // 10 mm rounded corners leave a 183.2 mm straight bottom edge.
  const edgeMargin = mm(91.6-(spacing+23)/2-Math.abs(offset))
  if (clearance<=0) issues.push('No clearance. Remove the case or check the slot before fitting.')
  if (spacing<23) issues.push('The feet overlap. Move them farther apart.')
  if (edgeMargin<0) issues.push('A foot extends beyond the straight edge. Recenter or narrow the pair.')
  if (Math.abs(tilt-16)>1e-6) issues.push('The seat is fixed at 16°. This angle does not sit flush.')
  const seated = issues.length===0
  // Screening only. Uniform body, lower back edge pivot, both feet flat.
  // Project the bounding-box center onto the convex hull of Y=0 contact points.
  const angle=tilt*Math.PI/180
  const z=thickness/2*Math.cos(angle)-67.4*Math.sin(angle)
  const supportMargin=mm(Math.min((spacing+23)/2-Math.abs(offset),z+65.4,22.4-z))
  const tipRisk = supportMargin<=0
  if (tipRisk) issues.push('The tablet center projects on or outside the support boundary.')
  if (spacing!==112) notes.push('The drawing specifies 112 mm between foot centers.')
  if (slot!==7.4) notes.push('The supplied print files still have a 7.4 mm slot.')
  if (clearance>0 && clearance<1.3) notes.push('Less clearance than drawn. Check the test slot first.')
  if (clearance>1.3) notes.push('Extra clearance can allow movement. Check both lips.')
  notes.push('Geometry only. Support the tablet until you verify the printed fit and stability.')
  return {ok:!issues.length, issues, notes, clearance, edgeMargin, supportMargin, seated, tipRisk}
}
