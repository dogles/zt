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
    this.lastMouseX = null;
    this.lastMouseY = null;
    this.lastIsMouseDown = null;

    if (this.scene.input && this.scene.input.keyboard) {
      this.scene.input.keyboard.on('keydown', (event) => {
        this.keys[event.code] = true;
      });
      this.scene.input.keyboard.on('keyup', (event) => {
        this.keys[event.code] = false;
      });
    }
  }

  update() {
    const pointer = this.scene.input.activePointer;
    const camera = this.scene.cameras.main;
    const worldPoint = camera.getWorldPoint(pointer.x, pointer.y);

    this.mouseX = worldPoint.x;
    this.mouseY = worldPoint.y;
    this.isMouseDown = pointer.isDown;

    const positionChanged =
      this.lastMouseX === null ||
      this.lastMouseY === null ||
      Math.abs(this.mouseX - this.lastMouseX) > 1 ||
      Math.abs(this.mouseY - this.lastMouseY) > 1;
    const buttonChanged = this.lastIsMouseDown === null || this.isMouseDown !== this.lastIsMouseDown;
    const now = this.scene.time.now;

    this.lastMouseX = this.mouseX;
    this.lastMouseY = this.mouseY;
    this.lastIsMouseDown = this.isMouseDown;
  }

  getMouseAngle(x, y) {
    return Math.atan2(this.mouseY - y, this.mouseX - x);
  }

  isRunning() {
    return this.isMouseDown;
  }
}

export default InputHandler;
