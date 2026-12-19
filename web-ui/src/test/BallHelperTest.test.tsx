import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as BallHelpers from '../helpers/BallHelper.tsx';
import { SimAPI } from '../../../sim-lib/pkg/sim_lib';

//below are half clanker (the fisrt half mostly) and half mine
//as the clanker was tweaking

vi.mock('sim-lib', () => ({
  SimAPI: {
    polygon_contains: vi.fn(),
    init_sim: vi.fn(),
  },
}));

describe('getAllBalls', () => {
  it('returns an empty array when there are no balls', () => {
    expect(BallHelpers.getAllBalls({})).toEqual([]);
  });

  it('returns a single ball as an entry', () => {
    const balls = {
      ball1: {
        x: 100,
        y: 200,
        colour: 'red',
        label: 'A',
        speed: 5,
      },
    };

    expect(BallHelpers.getAllBalls(balls)).toEqual([
      [
        'ball1',
        {
          x: 100,
          y: 200,
          colour: 'red',
          label: 'A',
          speed: 5,
        },
      ],
    ]);
  });

  it('returns all balls as key-value pairs', () => {
    const balls = {
      ball1: {
        x: 100,
        y: 200,
        colour: 'red',
        label: 'A',
        speed: 5,
      },
      ball2: {
        x: 300,
        y: 400,
        colour: 'blue',
        label: 'B',
        speed: 10,
      },
    };

    expect(BallHelpers.getAllBalls(balls)).toEqual([
      [
        'ball1',
        {
          x: 100,
          y: 200,
          colour: 'red',
          label: 'A',
          speed: 5,
        },
      ],
      [
        'ball2',
        {
          x: 300,
          y: 400,
          colour: 'blue',
          label: 'B',
          speed: 10,
        },
      ],
    ]);
  });

  it('preserves the original ball data', () => {
    const balls = {
      ball1: {
        x: 50,
        y: 75,
        colour: 'green',
        label: 'Test',
        speed: 3,
      },
    };

    const result = BallHelpers.getAllBalls(balls);

    expect(result[0][1]).toEqual(balls.ball1);
  });
});

describe('handleAddBallCoord', () => {
  const mockSetBalls = vi.fn();
  const mockSetOriginalPos = vi.fn();
  const mockSetSelectedBallId = vi.fn();

  const originalBallDirX = {
    current: {} as Record<string, number>,
  };

  const originalBallDirY = {
    current: {} as Record<string, number>,
  };

  const simRefs = {
    current: {},
  };

  const polygon = {
    id: 'poly1',
    label: 'Triangle',
    description: 'A simple triangle',
    vertices: [
      { x: 8.0125 * 100, y: 3.385 * 100 },
      { x: 9.00125 * 100, y: 5.385 * 100 },
      { x: 7.00125 * 100, y: 5.385 * 100 },
    ],
    colour: '#2e21e4',
    isVisible: true,
    edgeRenderingSize: 5,
    vertexRenderingSize: 5,
    ballRadiusSize: 5,
  };

  beforeEach(() => {
    vi.clearAllMocks();

    // Mock Date.now to return a consistent timestamp
    vi.spyOn(Date, 'now').mockReturnValue(12345);

    // Mock SimAPI.polygon_contains to return true by default
    vi.mocked(SimAPI.polygon_contains).mockReturnValue(true);

    // Mock SimAPI.init_sim
    vi.mocked(SimAPI.init_sim).mockReturnValue('sim-instance' as any);

    // Mock splitVertexArray
    vi.spyOn(BallHelpers, 'splitVertexArray').mockReturnValue({
      xs: Float64Array.from([0, 100, 100]),
      ys: Float64Array.from([0, 0, 100]),
    });

    // Reset refs before each test
    originalBallDirX.current = {};
    originalBallDirY.current = {};
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns false when the ball is outside the polygon', () => {
    vi.mocked(SimAPI.polygon_contains).mockReturnValue(false);

    const result = BallHelpers.handleAddBallCoord(
      1,
      2,
      {},
      mockSetBalls,
      polygon,
      mockSetOriginalPos,
      mockSetSelectedBallId,
      originalBallDirX,
      originalBallDirY,
      simRefs
    );

    expect(result).toBe(false);
    expect(mockSetBalls).not.toHaveBeenCalled();
    expect(mockSetOriginalPos).not.toHaveBeenCalled();
    expect(mockSetSelectedBallId).not.toHaveBeenCalled();
  });

  it('returns true when the ball is added', () => {
    const result = BallHelpers.handleAddBallCoord(
      1,
      2,
      {},
      mockSetBalls,
      polygon,
      mockSetOriginalPos,
      mockSetSelectedBallId,
      originalBallDirX,
      originalBallDirY,
      simRefs
    );

    expect(result).toBe(true);
    expect(mockSetBalls).toHaveBeenCalled();
  });


  it('numbers balls based on existing balls in the polygon', () => {
    // Create existing balls with the same polygon prefix
    const existingBalls = {
      'poly1-ball-1': { label: 'Ball 1', x: 0, y: 0, colour: 'black', speed: 1 },
      'poly1-ball-2': { label: 'Ball 2', x: 0, y: 0, colour: 'black', speed: 1 },
      'other-ball-3': { label: 'Other', x: 0, y: 0, colour: 'black', speed: 1 }, // This shouldn't count
    };

    BallHelpers.handleAddBallCoord(
      1,
      1,
      existingBalls,
      mockSetBalls,
      polygon,
      mockSetOriginalPos,
      mockSetSelectedBallId,
      originalBallDirX,
      originalBallDirY,
      simRefs
    );

    // Get the updater function
    const updater = mockSetBalls.mock.calls[0][0];

    // Execute updater with existing balls
    const newState = updater(existingBalls);

    const ballId = 'poly1-ball-12345';
    expect(newState[ballId]).toBeDefined();
    // Should be Ball 3 because there are 2 existing balls with 'poly1-' prefix
    expect(newState[ballId].label).toBe('Ball 3');
  });

  it('initialises ball directions to empty', () => {
    BallHelpers.handleAddBallCoord(
      1,
      2,
      {},
      mockSetBalls,
      polygon,
      mockSetOriginalPos,
      mockSetSelectedBallId,
      originalBallDirX,
      originalBallDirY,
      simRefs
    );

    const ballId = 'poly1-ball-12345';
    expect(originalBallDirX.current[ballId]).toBe("");
    expect(originalBallDirY.current[ballId]).toBe("");
  });

  it('selects the new ball', () => {
    BallHelpers.handleAddBallCoord(
      1,
      2,
      {},
      mockSetBalls,
      polygon,
      mockSetOriginalPos,
      mockSetSelectedBallId,
      originalBallDirX,
      originalBallDirY,
      simRefs
    );

    expect(mockSetSelectedBallId).toHaveBeenCalledWith('poly1-ball-12345');
  });
});

describe('handleDeleteBall', () => {
  it('removes the specified ball from the balls object', () => {
    const balls = {
      'ball1': { x: 1, y: 2, colour: 'red', label: 'Ball 1', speed: 1 },
      'ball2': { x: 3, y: 4, colour: 'blue', label: 'Ball 2', speed: 2 },
      'ball3': { x: 5, y: 6, colour: 'green', label: 'Ball 3', speed: 3 },
    };

    const setBalls = vi.fn();

    BallHelpers.handleDeleteBall('ball2', setBalls);

    // Get the updater function
    const updater = setBalls.mock.calls[0][0];

    // Execute updater with the balls object
    const newState = updater(balls);

    // Check that ball2 is removed but others remain
    expect(newState).not.toHaveProperty('ball2');
    expect(newState).toHaveProperty('ball1');
    expect(newState).toHaveProperty('ball3');
    expect(Object.keys(newState)).toHaveLength(2);
  });
});

describe('splitVertexArray', () => {
  it('splits polygon vertices into x and y arrays', () => {
    const polygon = {
      vertices: [
        { x: 10, y: 20 },
        { x: 30, y: 40 },
        { x: 50, y: 60 },
      ],
    };

    const result = BallHelpers.splitVertexArray(polygon);

    expect(result.xs).toBeInstanceOf(Float64Array);
    expect(result.ys).toBeInstanceOf(Float64Array);
    expect(Array.from(result.xs)).toEqual([10, 30, 50]);
    expect(Array.from(result.ys)).toEqual([20, 40, 60]);
  });

  it('handles empty vertices array', () => {
    const polygon = { vertices: [] };
    const result = BallHelpers.splitVertexArray(polygon);

    expect(result.xs.length).toBe(0);
    expect(result.ys.length).toBe(0);
  });
});

describe('vecToCoords', () => {
  it('converts polar coordinates to Cartesian coordinates', () => {
    // Test 0 degrees
    const result1 = BallHelpers.vecToCoords(10, 0);
    expect(result1.x).toBe(10);
    expect(result1.y).toBe(0);

    // Test 90 degrees
    const result2 = BallHelpers.vecToCoords(10, 90);
    expect(result2.x).toBeCloseTo(0, 5);
    expect(result2.y).toBe(10);

    // Test 45 degrees
    const result3 = BallHelpers.vecToCoords(10, 45);
    expect(result3.x).toBeCloseTo(7.071, 2);
    expect(result3.y).toBeCloseTo(7.071, 2);

    // Test 180 degrees
    const result4 = BallHelpers.vecToCoords(10, 180);
    expect(result4.x).toBe(-10);
    expect(result4.y).toBeCloseTo(0, 5);
  });
});

describe('ballInActivePolygon', () => {
  it('returns false when polygon has no vertices', () => {
    const polygon = { id: 'test', vertices: [] };
    const result = BallHelpers.ballInActivePolygon(5, 5, polygon);
    expect(result).toBe(false);
  });

  it('returns false when polygon is null or undefined', () => {
    expect(BallHelpers.ballInActivePolygon(5, 5, null)).toBe(false);
    expect(BallHelpers.ballInActivePolygon(5, 5, undefined)).toBe(false);
  });

  it('calls SimAPI.polygon_contains when polygon is valid', () => {
    const polygon = {
      id: 'test',
      vertices: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
        { x: 0, y: 10 },
      ],
    };

    vi.mocked(SimAPI.polygon_contains).mockReturnValue(true);

    const result = BallHelpers.ballInActivePolygon(5, 5, polygon);

    expect(result).toBe(true);
    expect(SimAPI.polygon_contains).toHaveBeenCalledWith(
      5, 5, expect.any(Float64Array), expect.any(Float64Array), 'test'
    );
  });
});
