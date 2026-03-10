import { describe, it, expect } from 'vitest';
import { buildWallChains } from './wallChains';

interface SimpleWall {
  id: string;
  x1: number; y1: number;
  x2: number; y2: number;
  thickness: number;
}

describe('buildWallChains', () => {
  it('returns a single chain for two walls sharing an endpoint', () => {
    const walls: SimpleWall[] = [
      { id: 'w1', x1: 0, y1: 0, x2: 100, y2: 0, thickness: 8 },
      { id: 'w2', x1: 100, y1: 0, x2: 100, y2: 100, thickness: 8 },
    ];
    const chains = buildWallChains(walls);
    expect(chains).toHaveLength(1);
    expect(chains[0].points).toEqual([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
    ]);
    expect(chains[0].thickness).toBe(8);
    expect(chains[0].closed).toBe(false);
  });

  it('returns separate chains for disconnected walls', () => {
    const walls: SimpleWall[] = [
      { id: 'w1', x1: 0, y1: 0, x2: 100, y2: 0, thickness: 8 },
      { id: 'w2', x1: 200, y1: 200, x2: 300, y2: 200, thickness: 8 },
    ];
    const chains = buildWallChains(walls);
    expect(chains).toHaveLength(2);
  });

  it('detects a closed loop (rectangle)', () => {
    const walls: SimpleWall[] = [
      { id: 'w1', x1: 0, y1: 0, x2: 100, y2: 0, thickness: 8 },
      { id: 'w2', x1: 100, y1: 0, x2: 100, y2: 100, thickness: 8 },
      { id: 'w3', x1: 100, y1: 100, x2: 0, y2: 100, thickness: 8 },
      { id: 'w4', x1: 0, y1: 100, x2: 0, y2: 0, thickness: 8 },
    ];
    const chains = buildWallChains(walls);
    expect(chains).toHaveLength(1);
    expect(chains[0].closed).toBe(true);
    expect(chains[0].points).toHaveLength(4);
  });

  it('splits chains at T-junctions (degree > 2)', () => {
    // T-junction: three walls meet at (100,0)
    const walls: SimpleWall[] = [
      { id: 'w1', x1: 0, y1: 0, x2: 100, y2: 0, thickness: 8 },
      { id: 'w2', x1: 100, y1: 0, x2: 200, y2: 0, thickness: 8 },
      { id: 'w3', x1: 100, y1: 0, x2: 100, y2: 100, thickness: 8 },
    ];
    const chains = buildWallChains(walls);
    // Each wall becomes its own chain at a T-junction
    expect(chains).toHaveLength(3);
  });

  it('splits chains where thickness changes', () => {
    const walls: SimpleWall[] = [
      { id: 'w1', x1: 0, y1: 0, x2: 100, y2: 0, thickness: 8 },
      { id: 'w2', x1: 100, y1: 0, x2: 100, y2: 100, thickness: 12 },
    ];
    const chains = buildWallChains(walls);
    expect(chains).toHaveLength(2);
  });

  it('handles a single standalone wall', () => {
    const walls: SimpleWall[] = [
      { id: 'w1', x1: 0, y1: 0, x2: 100, y2: 0, thickness: 8 },
    ];
    const chains = buildWallChains(walls);
    expect(chains).toHaveLength(1);
    expect(chains[0].points).toEqual([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ]);
    expect(chains[0].closed).toBe(false);
  });

  it('handles empty input', () => {
    const chains = buildWallChains([]);
    expect(chains).toHaveLength(0);
  });
});
