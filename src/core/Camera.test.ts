// ---------------------------------------------------------------------------
// Tests for Camera — pan, zoom, coordinate transforms
// ---------------------------------------------------------------------------

import { describe, it, expect } from 'vitest';
import { Camera } from './Camera';

describe('Camera', () => {
  // ---- screenToWorld / worldToScreen ------------------------------------

  describe('screenToWorld', () => {
    it('applies inverse transform (pan + zoom)', () => {
      const cam = new Camera();
      cam.pan(100, 50);
      // screenToWorld: (p.x - offsetX) / zoom, (p.y - offsetY) / zoom
      // With offset (100, 50) and zoom 1: (200 - 100)/1 = 100, (150 - 50)/1 = 100
      const result = cam.screenToWorld({ x: 200, y: 150 });
      expect(result.x).toBeCloseTo(100);
      expect(result.y).toBeCloseTo(100);
    });

    it('accounts for zoom level', () => {
      const cam = new Camera();
      cam.zoomAt(2, { x: 0, y: 0 });
      // After zoomAt(2, {0,0}): zoom=2, offset stays 0
      // screenToWorld: (100 - 0)/2 = 50
      const result = cam.screenToWorld({ x: 100, y: 100 });
      expect(result.x).toBeCloseTo(50);
      expect(result.y).toBeCloseTo(50);
    });
  });

  describe('worldToScreen', () => {
    it('applies forward transform', () => {
      const cam = new Camera();
      cam.pan(100, 50);
      // worldToScreen: p.x * zoom + offsetX = 50 * 1 + 100 = 150
      const result = cam.worldToScreen({ x: 50, y: 75 });
      expect(result.x).toBeCloseTo(150);
      expect(result.y).toBeCloseTo(125);
    });

    it('accounts for zoom level', () => {
      const cam = new Camera();
      cam.zoomAt(2, { x: 0, y: 0 });
      // worldToScreen: 50 * 2 + 0 = 100
      const result = cam.worldToScreen({ x: 50, y: 50 });
      expect(result.x).toBeCloseTo(100);
      expect(result.y).toBeCloseTo(100);
    });
  });

  // ---- pan --------------------------------------------------------------

  describe('pan', () => {
    it('shifts offset by dx and dy', () => {
      const cam = new Camera();
      cam.pan(30, 40);
      expect(cam.offsetX).toBe(30);
      expect(cam.offsetY).toBe(40);
    });

    it('accumulates multiple pans', () => {
      const cam = new Camera();
      cam.pan(10, 20);
      cam.pan(5, -10);
      expect(cam.offsetX).toBe(15);
      expect(cam.offsetY).toBe(10);
    });
  });

  // ---- zoomAt -----------------------------------------------------------

  describe('zoomAt', () => {
    it('zooms centered on the given screen point', () => {
      const cam = new Camera();
      // Zoom 2x at screen point (100, 100)
      // Before: world point at (100, 100) maps to screen (100, 100) at zoom=1
      // After: that world point should still be at screen (100, 100)
      cam.zoomAt(2, { x: 100, y: 100 });
      expect(cam.zoom).toBe(2);
      // The world point (100, 100) should still map to screen (100, 100)
      const screen = cam.worldToScreen({ x: 100, y: 100 });
      expect(screen.x).toBeCloseTo(100);
      expect(screen.y).toBeCloseTo(100);
    });

    it('keeps the world point under the screen point stable', () => {
      const cam = new Camera();
      cam.pan(50, 50);
      // Screen point (200, 200), world point = (200-50)/1 = 150
      const worldBefore = cam.screenToWorld({ x: 200, y: 200 });
      cam.zoomAt(1.5, { x: 200, y: 200 });
      const screenAfter = cam.worldToScreen(worldBefore);
      expect(screenAfter.x).toBeCloseTo(200);
      expect(screenAfter.y).toBeCloseTo(200);
    });
  });

  // ---- Zoom bounds ------------------------------------------------------

  describe('zoom bounds', () => {
    it('respects minimum zoom of 0.1', () => {
      const cam = new Camera();
      cam.zoomAt(0.01, { x: 0, y: 0 });
      expect(cam.zoom).toBeCloseTo(0.1);
    });

    it('respects maximum zoom of 10', () => {
      const cam = new Camera();
      cam.zoomAt(20, { x: 0, y: 0 });
      expect(cam.zoom).toBe(10);
    });

    it('clamps zoom when multiplied beyond bounds', () => {
      const cam = new Camera();
      // Zoom to 5, then try to multiply by 3 (would be 15)
      cam.zoomAt(5, { x: 0, y: 0 });
      cam.zoomAt(3, { x: 0, y: 0 });
      expect(cam.zoom).toBe(10);
    });
  });

  // ---- fitToContent -----------------------------------------------------

  describe('fitToContent', () => {
    it('sets zoom and pan to show all content with 10% padding', () => {
      const cam = new Camera();
      const bounds = { x: 100, y: 100, width: 200, height: 100 };
      cam.fitToContent(bounds, 800, 600);

      // With 10% padding: effective canvas = 800*0.9 = 720, 600*0.9 = 540
      // Scale to fit: min(720/200, 540/100) = min(3.6, 5.4) = 3.6
      expect(cam.zoom).toBeCloseTo(3.6);

      // Center of bounds = (200, 150)
      // Center of canvas = (400, 300)
      // offsetX = 400 - 200 * 3.6 = 400 - 720 = -320
      // offsetY = 300 - 150 * 3.6 = 300 - 540 = -240
      expect(cam.offsetX).toBeCloseTo(-320);
      expect(cam.offsetY).toBeCloseTo(-240);
    });

    it('works with content at origin', () => {
      const cam = new Camera();
      const bounds = { x: 0, y: 0, width: 100, height: 100 };
      cam.fitToContent(bounds, 500, 500);

      // Effective canvas: 450 x 450
      // Scale: min(450/100, 450/100) = 4.5
      expect(cam.zoom).toBeCloseTo(4.5);

      // Center of bounds = (50, 50)
      // Center of canvas = (250, 250)
      // offsetX = 250 - 50 * 4.5 = 250 - 225 = 25
      expect(cam.offsetX).toBeCloseTo(25);
      expect(cam.offsetY).toBeCloseTo(25);
    });
  });

  // ---- Round-trip -------------------------------------------------------

  describe('round-trip', () => {
    it('screenToWorld(worldToScreen(p)) is approximately p', () => {
      const cam = new Camera();
      cam.pan(37, -123);
      cam.zoomAt(2.7, { x: 100, y: 200 });

      const p = { x: 42, y: -17 };
      const roundTrip = cam.screenToWorld(cam.worldToScreen(p));
      expect(roundTrip.x).toBeCloseTo(p.x, 10);
      expect(roundTrip.y).toBeCloseTo(p.y, 10);
    });

    it('worldToScreen(screenToWorld(p)) is approximately p', () => {
      const cam = new Camera();
      cam.pan(200, 150);
      cam.zoomAt(0.5, { x: 400, y: 300 });

      const p = { x: 300, y: 250 };
      const roundTrip = cam.worldToScreen(cam.screenToWorld(p));
      expect(roundTrip.x).toBeCloseTo(p.x, 10);
      expect(roundTrip.y).toBeCloseTo(p.y, 10);
    });
  });

  // ---- Readonly getters -------------------------------------------------

  describe('getters', () => {
    it('exposes zoom, offsetX, offsetY as readonly', () => {
      const cam = new Camera();
      expect(cam.zoom).toBe(1);
      expect(cam.offsetX).toBe(0);
      expect(cam.offsetY).toBe(0);
    });
  });
});
