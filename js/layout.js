// Where everything stands, in metres. The floor of the room and the lawn of the garden are both at y = 0; the camera
// travels towards −z: room → French doors → clouds → garden.
export const LAYOUT = {
  arch: { z: 0, halfW: 3.0, springY: 4.2, band: 0.55, wallHalfW: 10, wallH: 9.5, depth: 0.6 }, // crown at 7.2 m
  room: { halfW: 5, back: -8, front: 24, height: 8, frontHeight: 9.5 },
  stage: { halfW: 3.2, z0: -0.4, z1: -7.95, h: 0.12 },
  doors: { z: -8, halfW: 1.25, sill: 0.12, springY: 3.6 }, // arched French doors, crown at 4.85 m
  sign: { x: 0, y: 4.45, z: -6.5, w: 4.0, h: 2.6 }, // the welcome sign hung over the thrones; the welcome card is set on it
  garden: { y: 0, z0: -40, z1: -132, halfW: 10 },
  cloudSeaY: -3.5,
  // the camera's way from the welcome to the invitation: up the stage between the chairs, out through the French
  // doors, up into the clouds, and down over the garden. Each point: where the camera is, and what it looks at.
  passage: [
    { cam: [0, 1.9, -3.4], look: [0, 2.0, -9] },
    { cam: [0, 2.0, -9.6], look: [0, 2.8, -20] },
    { cam: [0, 5.6, -20], look: [0, 6, -32] },
    { cam: [0, 6.2, -31], look: [0, 2.6, -47] },
  ],
};
