// Where everything stands, in metres. The floor of the room and the lawn of the garden are both at y = 0; the camera
// travels towards −z: room → French doors → clouds → garden.
export const LAYOUT = {
  arch: { z: 0, halfW: 3.0, springY: 4.2, band: 0.55, wallHalfW: 10, wallH: 9.5, depth: 0.6 }, // crown at 7.2 m
  room: { halfW: 5, back: -8, front: 24, height: 8, frontHeight: 9.5 },
  stage: { halfW: 3.2, z0: -0.4, z1: -7.95, h: 0.12 },
  doors: { z: -8, halfW: 1.25, sill: 0.12, springY: 3.6 }, // arched French doors, crown at 4.85 m
  garden: { y: 0, z0: -40, z1: -132, halfW: 10 },
  cloudSeaY: -3.5,
};
