import { describe, it, expect } from 'vitest';
import { BlueprintStyle } from './DrawingStyle';

describe('BlueprintStyle', () => {
  it('provides all required DrawingStyle properties', () => {
    const style = BlueprintStyle;

    // Color properties
    expect(style.background).toBe('#1E6EB6');
    expect(style.wall).toBe('#FFFFFF');
    expect(style.wallFill).toBe('#FFFFFF');
    expect(style.furnitureFill).toBe('transparent');
    expect(style.furnitureStroke).toBe('#FFFFFF');
    expect(style.furnitureLabel).toBe('rgba(255,255,255,0.8)');
    expect(style.grid).toBe('rgba(255,255,255,0.08)');
    expect(style.gridMajor).toBe('rgba(255,255,255,0.18)');
    expect(style.selection).toBe('#FFD700');
    expect(style.selectionGlow).toBe('rgba(255,215,0,0.3)');
    expect(style.preview).toBe('rgba(255,255,255,0.4)');
    expect(style.openingClear).toBe('#1E6EB6');

    // Line properties
    expect(style.wallLineCap).toBe('butt');

    // Grid type
    expect(style.gridType).toBe('lines');

    // Furniture drawing method
    expect(typeof style.drawFurniture).toBe('function');
  });
});
