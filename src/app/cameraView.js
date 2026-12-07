/**
 * Shows the full-screen camera (or the snowy backdrop when it is not shown) and
 * maps hands onto what the player sees. Shared by Card Mode and Gesture Race.
 * @param {{ stage: import('../scene/Stage.js').Stage, backdrop: import('three').Object3D, bgVideo: HTMLVideoElement }} deps
 * @param {boolean} shown  true: camera fills the screen; false: backdrop
 */
export function showCameraView({ stage, backdrop, bgVideo }, shown) {
  backdrop.visible = !shown;
  bgVideo.hidden = !shown;
  if (shown && bgVideo.srcObject && bgVideo.paused) {
    // Autoplay can be held back while the element was hidden; a refused play()
    // just leaves the night gradient showing, which Hide me already covers.
    bgVideo.play().catch(() => {});
  }
  // Hands must map onto the full-screen camera the player sees (cursors, flight starts).
  stage.setCoverSource(shown ? bgVideo : null);
}
