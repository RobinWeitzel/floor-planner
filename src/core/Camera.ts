// ---------------------------------------------------------------------------
// Camera — pan, zoom, and coordinate transform for the floor-plan canvas
// ---------------------------------------------------------------------------

import type { Point, Rect } from '../api/types';

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 10;

export class Camera {
  private _offsetX = 0;
  private _offsetY = 0;
  private _zoom = 1;

  // ---- Readonly getters ---------------------------------------------------

  get offsetX(): number {
    return this._offsetX;
  }

  get offsetY(): number {
    return this._offsetY;
  }

  get zoom(): number {
    return this._zoom;
  }

  // ---- Coordinate transforms ----------------------------------------------

  /**
   * Convert a screen-space point to world-space by applying the inverse
   * of the current pan + zoom transform.
   */
  screenToWorld(p: Point): Point {
    return {
      x: (p.x - this._offsetX) / this._zoom,
      y: (p.y - this._offsetY) / this._zoom,
    };
  }

  /**
   * Convert a world-space point to screen-space by applying the forward
   * pan + zoom transform.
   */
  worldToScreen(p: Point): Point {
    return {
      x: p.x * this._zoom + this._offsetX,
      y: p.y * this._zoom + this._offsetY,
    };
  }

  // ---- Pan ----------------------------------------------------------------

  /** Shift the camera offset by the given deltas. */
  pan(dx: number, dy: number): void {
    this._offsetX += dx;
    this._offsetY += dy;
  }

  // ---- Zoom ---------------------------------------------------------------

  /**
   * Multiply the current zoom by `factor`, keeping the world point under
   * `screenPoint` visually stable.  Zoom is clamped to [0.1, 10].
   */
  zoomAt(factor: number, screenPoint: Point): void {
    // World point under the cursor before zoom
    const worldBefore = this.screenToWorld(screenPoint);

    // Apply zoom factor and clamp
    this._zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, this._zoom * factor));

    // Recompute offset so that the same world point stays under screenPoint
    this._offsetX = screenPoint.x - worldBefore.x * this._zoom;
    this._offsetY = screenPoint.y - worldBefore.y * this._zoom;
  }

  // ---- Fit to content -----------------------------------------------------

  /**
   * Set zoom and pan so that the given world-space `bounds` are fully
   * visible within a canvas of `canvasWidth` x `canvasHeight`, with 10%
   * padding on each side.
   */
  fitToContent(bounds: Rect, canvasWidth: number, canvasHeight: number): void {
    const padding = 0.9; // 10% padding → use 90% of the canvas
    const effectiveW = canvasWidth * padding;
    const effectiveH = canvasHeight * padding;

    const scaleX = effectiveW / bounds.width;
    const scaleY = effectiveH / bounds.height;
    this._zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.min(scaleX, scaleY)));

    // Center the bounds within the canvas
    const boundsCenterX = bounds.x + bounds.width / 2;
    const boundsCenterY = bounds.y + bounds.height / 2;
    const canvasCenterX = canvasWidth / 2;
    const canvasCenterY = canvasHeight / 2;

    this._offsetX = canvasCenterX - boundsCenterX * this._zoom;
    this._offsetY = canvasCenterY - boundsCenterY * this._zoom;
  }

  // ---- Canvas context helper ----------------------------------------------

  /**
   * Apply the current camera transform to a 2D canvas rendering context.
   */
  applyToContext(ctx: CanvasRenderingContext2D): void {
    ctx.setTransform(this._zoom, 0, 0, this._zoom, this._offsetX, this._offsetY);
  }
}
