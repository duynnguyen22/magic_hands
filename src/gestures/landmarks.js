/**
 * MediaPipe hand landmark indices we use, by name. Full map:
 * https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker#models
 */
export const LM = Object.freeze({
  WRIST: 0,
  THUMB_IP: 3,
  THUMB_TIP: 4,
  INDEX_DIP: 7,
  INDEX_TIP: 8,
  MIDDLE_MCP: 9, // centre of the palm; used as the hand's position
  MIDDLE_TIP: 12,
});
