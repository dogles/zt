/**
 * Input Handler Class
 * Manages keyboard and mouse input for player control.
 */

export class InputHandler {
  constructor(scene) {
    this.scene = scene;
    this.mouseX = 0;
    this.mouseY = 0;
    this.isMouseDown = false;
    this.keys = {};
  }

  update() {
    // This method will be implemented in Step 6
    // - Track mouse position
    // - Track button states
    // - Track keyboard states
  }

  getMouseAngle(x, y) {
    // This method will be implemented in Step 6
    // - Return angle from (x, y) to mouse
  }

  isRunning() {
    // This method will be implemented in Step 8
    // - Return true if mouse button pressed
  }
}

export default InputHandler;
