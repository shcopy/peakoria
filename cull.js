const still = () => {};
// Hides a far object and skips its transforms, which add up over a long trail.
export function show(object, on) {
  object.visible = on;
  if (on) delete object.updateMatrixWorld;
  else object.updateMatrixWorld = still;
}
