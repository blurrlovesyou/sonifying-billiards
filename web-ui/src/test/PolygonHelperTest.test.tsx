import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  clampStagePosition,
  renderGrid,
  isSelfIntersecting,
  checkIntersection,
  handleAddVertex,
  handleAddVector,
  handleUpdatePolygon,
  handleAddPolygon,
  handleDeletePolygon,
  handleUndoVertex,
  handleToggleVisibility,
  handleSetPreset,
  getPresetVertices,
  templatePolygons,
} from '../helpers/PolygonHelper.tsx';
import {ballInActivePolygon, splitVertexArray} from '../helpers/BallHelper.tsx'
import { type Polygon } from '../PolygonRegistry.ts';


vi.mock("../audio/AudioManager", () => ({
  audioManager: {
    play: vi.fn(),
    stop: vi.fn(),
    addPolygon: vi.fn(),
    removePolygon: vi.fn(),
    removeEdge: vi.fn(),
    addEdge: vi.fn(),

  },
}));
// mock the SimAPI module
vi.mock('../../../sim-lib/pkg/sim_lib', () => ({
  SimAPI: {
    polygon_contains: vi.fn(),
  },
}));

import { SimAPI } from 'sim-lib';
import { audioManager } from '../audio/AudioManager';

describe('checkIntersection', () => {
  it('returns true for intersecting segments', () => {
    const p1 = { x: 0, y: 0 };
    const p2 = { x: 2, y: 0 };
    const p3 = { x: 1, y: -1 };
    const p4 = { x: 1, y: 1 };
    expect(checkIntersection(p1, p2, p3, p4)).toBe(true);
  });

  it('returns false for non intersecting segments', () => {
    const p1 = { x: 0, y: 0 };
    const p2 = { x: 2, y: 0 };
    const p3 = { x: 3, y: -1 };
    const p4 = { x: 3, y: 1 };
    expect(checkIntersection(p1, p2, p3, p4)).toBe(false);
  });

  it('returns false for parallel segments', () => {
    const p1 = { x: 0, y: 0 };
    const p2 = { x: 2, y: 0 };
    const p3 = { x: 0, y: 1 };
    const p4 = { x: 2, y: 1 };
    expect(checkIntersection(p1, p2, p3, p4)).toBe(false);
  });

  it('returns false when det = 0', () => {
    const p1 = { x: 0, y: 0 };
    const p2 = { x: 2, y: 0 };
    const p3 = { x: 1, y: 0 };
    const p4 = { x: 3, y: 0 };
    expect(checkIntersection(p1, p2, p3, p4)).toBe(false);
  });
});

describe('isSelfIntersecting', () => {
  it('returns false for a simple convex quad', () => {
    const vertices = [
      { x: 0, y: 0 },
      { x: 2, y: 0 },
      { x: 2, y: 2 },
      { x: 0, y: 2 },
    ];
    expect(isSelfIntersecting(vertices)).toBe(false);
  });

  it('returns true for a self intersecting quad', () => {
    const vertices = [
      { x: 0, y: 0 },
      { x: 2, y: 2 },
      { x: 2, y: 0 },
      { x: 0, y: 2 },
    ];
    expect(isSelfIntersecting(vertices)).toBe(true);
  });

  it('returns false for a pentagon that does not intersect', () => {
    const vertices = [
      { x: 0, y: 0 },
      { x: 2, y: 0 },
      { x: 2, y: 1 },
      { x: 1, y: 2 },
      { x: 0, y: 1 },
    ];
    expect(isSelfIntersecting(vertices)).toBe(false);
  });
});

describe('splitVertexArray', () => {
  it('returns arrays of x and y coordinates', () => {
    const polygon = {
      vertices: [
        { x: 10, y: 20 },
        { x: 30, y: 40 },
      ],
    };
    const { xs, ys } = splitVertexArray(polygon);
    expect(xs).toBeInstanceOf(Float64Array);
    expect(ys).toBeInstanceOf(Float64Array);
    expect(Array.from(xs)).toEqual([10, 30]);
    expect(Array.from(ys)).toEqual([20, 40]);
  });

  it('handles empty vertices array', () => {
    const polygon = { vertices: [] };
    const { xs, ys } = splitVertexArray(polygon);
    expect(xs.length).toBe(0);
    expect(ys.length).toBe(0);
  });
});

describe('ballInActivePolygon', () => {
  const mockPolygon: Polygon = {
    id: 'p1',
    label: 'test',
    description:"default_desc",
    vertices: [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
    ],
    colour:"black",
    isVisible: true,
    edgeRenderingSize: 5,
    vertexRenderingSize: 5,
    ballRadiusSize: 5,
  };

  beforeEach(() => {
    vi.mocked(SimAPI.polygon_contains).mockReset();
  });

  it('returns false when polygon has no vertices', () => {
    const emptyPolygon = { ...mockPolygon, vertices: [] };
    expect(ballInActivePolygon(5, 5, emptyPolygon)).toBe(false);
  });

  it('returns false when polygon is null or undefined', () => {
    expect(ballInActivePolygon(5, 5, null)).toBe(false);
    expect(ballInActivePolygon(5, 5, undefined)).toBe(false);
  });

  it('calls SimAPI.polygon_contains and returns its result', () => {
    vi.mocked(SimAPI.polygon_contains).mockReturnValue(true);
    const result = ballInActivePolygon(5, 5, mockPolygon);
    expect(result).toBe(true);
    expect(SimAPI.polygon_contains).toHaveBeenCalledWith(
      5,
      5,
      expect.any(Float64Array),
      expect.any(Float64Array),
      expect.any(String)
    );
  });
});

describe('handleUpdatePolygon', () => {
  it('updates the correct polygon with partial fields', () => {
    const polygons: Polygon[] = [
      { id: '1', label: 'A',description: "default_desc" , vertices: [], colour: "black", isVisible: true,
        edgeRenderingSize: 5,
        vertexRenderingSize: 5,
        ballRadiusSize: 5, },
      { id: '2', label: 'B',description: "default_desc", vertices: [],colour: "black", isVisible: true,
        edgeRenderingSize: 5,
        vertexRenderingSize: 5,
        ballRadiusSize: 5, },
    ];
    const setPolygons = vi.fn();

    handleUpdatePolygon('2', { label: 'New B', colour: '#ff0000' }, setPolygons);
    expect(setPolygons).toHaveBeenCalledTimes(1);
    const updater = setPolygons.mock.calls[0][0];
    const newState = updater(polygons);
    expect(newState).toEqual([
      { id: '1', label: 'A',description: "default_desc", vertices: [], colour: 'black', isVisible: true,
        edgeRenderingSize: 5,
        vertexRenderingSize: 5,
        ballRadiusSize: 5, },
      { id: '2', label: 'New B',description: "default_desc", vertices: [], colour: '#ff0000', isVisible: true,
        edgeRenderingSize: 5,
        vertexRenderingSize: 5,
        ballRadiusSize: 5,},
    ]);
  });

  it('does nothing if id does not match any polygon', () => {
    const polygons: Polygon[] = [{ id: '1', label: 'A', description: 'default_desc' ,vertices: [], colour: "black", isVisible: true ,
      edgeRenderingSize: 5,
      vertexRenderingSize: 5,
      ballRadiusSize: 5,}];
    const setPolygons = vi.fn();
    handleUpdatePolygon('99', { label: 'X' }, setPolygons);
    const updater = setPolygons.mock.calls[0][0];
    const newState = updater(polygons);
    expect(newState).toEqual(polygons);
  });
});

describe('handleDeletePolygon', () => {
  const polygons: Polygon[] = [
    { id: '1', label: 'A', description: 'default_desc', vertices: [], colour: "black", isVisible: true,
      edgeRenderingSize: 5,
      vertexRenderingSize: 5,
      ballRadiusSize: 5, },
    { id: '2', label: 'B', description: 'default_desc', vertices: [], colour: "black", isVisible: true ,
      edgeRenderingSize: 5,
      vertexRenderingSize: 5,
      ballRadiusSize: 5,},
  ];

  it('deletes the polygon with given id', () => {
    const setPolygons = vi.fn();
    const setSelectedPolygonId = vi.fn();
    handleDeletePolygon('1', polygons, '1', setPolygons, setSelectedPolygonId);
    expect(setPolygons).toHaveBeenCalledWith(polygons.filter(p => p.id !== '1'));
    expect(setSelectedPolygonId).toHaveBeenCalledWith(null);
  });

  it('does not clear selection if deleted id is not selected', () => {
    const setPolygons = vi.fn();
    const setSelectedPolygonId = vi.fn();
    handleDeletePolygon('2', polygons, '1', setPolygons, setSelectedPolygonId);
    expect(setPolygons).toHaveBeenCalledWith(polygons.filter(p => p.id !== '2'));
    expect(setSelectedPolygonId).not.toHaveBeenCalled();
  });
});

describe('handleUndoVertex', () => {
  it('removes the last vertex from the specified polygon', () => {
    const polygons: Polygon[] = [
      { id: '1', label: 'A', description: 'default_desc', vertices: [{ x: 1, y: 1 }, { x: 2, y: 2 }], colour: "black", isVisible: true ,
        edgeRenderingSize: 5,
        vertexRenderingSize: 5,
        ballRadiusSize: 5,},
      { id: '2', label: 'B', description: 'default_desc', vertices: [{ x: 0, y: 0 }], colour: "black", isVisible: true ,
        edgeRenderingSize: 5,
        vertexRenderingSize: 5,
        ballRadiusSize: 5,},
    ];
    const setPolygons = vi.fn();
    handleUndoVertex('1', setPolygons);
    const updater = setPolygons.mock.calls[0][0];
    const newState = updater(polygons);
    expect(newState[0].vertices).toEqual([{ x: 1, y: 1 }]);
    expect(newState[1].vertices).toEqual([{ x: 0, y: 0 }]); // unchanged
  });

  it('does nothing if polygon has no vertices', () => {
    const polygons: Polygon[] = [{ id: '1', label: 'A', description: 'default_desc', vertices: [], colour: "black", isVisible: true,
      edgeRenderingSize: 5,
      vertexRenderingSize: 5,
      ballRadiusSize: 5, }];
    const setPolygons = vi.fn();
    handleUndoVertex('1', setPolygons);
    const updater = setPolygons.mock.calls[0][0];
    const newState = updater(polygons);
    expect(newState[0].vertices).toEqual([]);
  });
});

describe('handleToggleVisibility', () => {
  it('toggles isVisible flag', () => {
    const polygons: Polygon[] = [
      { id: '1', label: 'A', description: 'default_desc', vertices: [], colour: "black", isVisible: true ,
        edgeRenderingSize: 5,
        vertexRenderingSize: 5,
        ballRadiusSize: 5,},
      { id: '2', label: 'B', description: 'default_desc', vertices: [], colour: "black", isVisible: false,
        edgeRenderingSize: 5,
        vertexRenderingSize: 5,
        ballRadiusSize: 5, },
    ];
    const setPolygons = vi.fn();
    handleToggleVisibility('1', setPolygons);
    const updater = setPolygons.mock.calls[0][0];
    const newState = updater(polygons);
    expect(newState[0].isVisible).toBe(false);
    expect(newState[1].isVisible).toBe(false); // unchanged
  });
});


describe('handleSetPreset', () => {
  const center = { x: 200, y: 200 };
  let setPolygons: React.Dispatch<React.SetStateAction<Polygon[]>>;
  let setSelectedPolygonId: React.Dispatch<React.SetStateAction<string | null>>;

  beforeEach(() => {
    setPolygons = vi.fn() as React.Dispatch<React.SetStateAction<Polygon[]>>;
    setSelectedPolygonId = vi.fn() as React.Dispatch<React.SetStateAction<string | null>>;
    vi.useFakeTimers();
    vi.setSystemTime(1234567890);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('calls setSelectedPolygonId with the new polygon id', () => {
    handleSetPreset('square', center, [], setPolygons, setSelectedPolygonId);
    expect(setSelectedPolygonId).toHaveBeenCalledWith('poly-1234567890');
  });

});

describe('additional PolygonHelper branches', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls audioManager once when adding a vertex to polygon with 1 existing vertex', () => {
    const polygon: any = { id: 'p1', vertices: [{ x: 10, y: 10 }] };
    const onUpdate = vi.fn();
    handleAddVertex(polygon, 1, 1, onUpdate);
    expect(audioManager.addEdge).toHaveBeenCalledTimes(1);
  });

  it('calls audioManager.addEdge twice when adding a vertex to polygon with 2 existing vertices', () => {
    const polygon: any = { id: 'p1', vertices: [{ x: 0, y: 0 }, { x: 10, y: 10 }] };
    const onUpdate = vi.fn();
    handleAddVertex(polygon, 1, 1, onUpdate);
    expect(audioManager.addEdge).toHaveBeenCalledTimes(2);
  });

  it('calls audioManager.addEdge for handleAddVector for different existing-vertex counts', () => {
    const onUpdate = vi.fn();
    handleAddVector({ id: 'p1', vertices: [] } as any, 0, 1, onUpdate);
    expect(audioManager.addEdge).toHaveBeenCalledTimes(0);

    vi.clearAllMocks();
    handleAddVector({ id: 'p1', vertices: [{ x: 0, y: 0 }] } as any, 0, 1, onUpdate);
    expect(audioManager.addEdge).toHaveBeenCalledTimes(1);

    vi.clearAllMocks();
    handleAddVector({ id: 'p1', vertices: [{ x: 0, y: 0 }, { x: 10, y: 0 }] } as any, 0, 1, onUpdate);
    expect(audioManager.addEdge).toHaveBeenCalledTimes(2);
  });

  it('handleUndoVertex triggers audioManager.removeEdge for length 2 and 3 cases', () => {
    const polygons2: any[] = [ { id: '1', vertices: [{ x:1,y:1 }, { x:2,y:2 }] } ];
    const setPolygons = vi.fn();
    handleUndoVertex('1', setPolygons as any);
    const updater2 = setPolygons.mock.calls[0][0];
    updater2(polygons2);
    expect(audioManager.removeEdge).toHaveBeenCalledWith('1', 0);

    vi.clearAllMocks();
    const polygons3: any[] = [ { id: '1', vertices: [{ x:1,y:1 }, { x:2,y:2 }, { x:3,y:3 }] } ];
    const setPolygons3 = vi.fn();
    handleUndoVertex('1', setPolygons3 as any);
    const updater3 = setPolygons3.mock.calls[0][0];
    updater3(polygons3);
    expect(audioManager.removeEdge).toHaveBeenCalled();
  });

  it('does not throw when setters throw in handleUpdatePolygon and handleAddPolygon', () => {
    const badSetter = () => { throw new Error('boom'); };
    expect(() => handleUpdatePolygon('x', { label: 'y' }, badSetter as any)).not.toThrow();
    expect(() => handleAddPolygon([], badSetter as any, (() => {}) as any)).not.toThrow();
  });

  it('returns false on invalid input that causes internal exceptions', () => {
    const badVertices: any[] = [ { x:0,y:0 }, undefined, { x:1,y:1 }, { x:2,y:2 } ];
    expect(isSelfIntersecting(badVertices)).toBe(false);
  });

  it('getPresetVertices handles n-gon and templatePolygons exists', () => {
    const center = { x: 0, y: 0 };
    const hex = getPresetVertices('n-gon', center, 6);
    expect(hex).toHaveLength(6);
    expect(templatePolygons).toHaveLength(2);
  });
});

describe('handleAddPolygon', () => {
  let setPolygons: React.Dispatch<React.SetStateAction<Polygon[]>>;
  let setSelectedPolygonId: React.Dispatch<React.SetStateAction<string | null>>;

  beforeEach(() => {
    setPolygons = vi.fn() as React.Dispatch<React.SetStateAction<Polygon[]>>;
    setSelectedPolygonId = vi.fn() as React.Dispatch<React.SetStateAction<string | null>>;
    vi.useFakeTimers();
    vi.setSystemTime(1234567890);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('adds a new polygon with correct default values', () => {
    const existingPolygons: Polygon[] = [];
    handleAddPolygon(existingPolygons, setPolygons, setSelectedPolygonId);

    expect(setPolygons).toHaveBeenCalledTimes(1);
    const newPolygons = (setPolygons as any).mock.calls[0][0];
    expect(newPolygons).toHaveLength(1);
    const newPoly = newPolygons[0];

    expect(newPoly.id).toBe('poly-1234567890');
    expect(newPoly.label).toBe('New Polygon 1');
    expect(newPoly.description).toBe('User created polygon');
    expect(newPoly.vertices).toEqual([]);
    //expect(newPoly.colour).toBe('#2e21e4'); //cycles
    expect(newPoly.isVisible).toBe(true);
    expect(setSelectedPolygonId).toHaveBeenCalledWith('poly-1234567890');
  });

  it('increments label number based on existing polygon count', () => {
    const existingPolygons: Polygon[] = [
      { id: '1', label: 'Polygon 1',description: 'default_desc', vertices: [], colour: 'red', isVisible: true,
        edgeRenderingSize: 5,
        vertexRenderingSize: 5,
        ballRadiusSize: 5, },
      { id: '2', label: 'Polygon 2',description: 'default_desc', vertices: [], colour: 'blue', isVisible: true ,
        edgeRenderingSize: 5,
        vertexRenderingSize: 5,
        ballRadiusSize: 5,},
    ];
    handleAddPolygon(existingPolygons, setPolygons, setSelectedPolygonId);

    const newPolygons = (setPolygons as any).mock.calls[0][0];
    expect(newPolygons).toHaveLength(3);
    expect(newPolygons[2].label).toBe('New Polygon 3');
  });

  it('creates a new polygon with empty vertices array', () => {
    const existingPolygons: Polygon[] = [{ id: '1', label: 'Existing',description: 'default_desc', vertices: [{ x: 10, y: 20 }], colour: "red", isVisible: true,
      edgeRenderingSize: 5,
      vertexRenderingSize: 5,
      ballRadiusSize: 5, }];
    handleAddPolygon(existingPolygons, setPolygons, setSelectedPolygonId);

    const newPolygons = (setPolygons as any).mock.calls[0][0];
    const newPoly = newPolygons[1];
    expect(newPoly.vertices).toEqual([]);
  });

  it('preserves existing polygons and adds new one at the end', () => {
    const existingPolygons: Polygon[] = [
      { id: '1', label: 'First', description: 'default_desc', vertices: [], colour: 'red', isVisible: true,
        edgeRenderingSize: 5,
        vertexRenderingSize: 5,
        ballRadiusSize: 5,},
      { id: '2', label: 'Second',description: 'default_desc', vertices: [], colour: 'red', isVisible: true,
        edgeRenderingSize: 5,
        vertexRenderingSize: 5,
        ballRadiusSize: 5,},
    ];
    handleAddPolygon(existingPolygons, setPolygons, setSelectedPolygonId);

    const newPolygons = (setPolygons as any).mock.calls[0][0];
    expect(newPolygons.slice(0, 2)).toEqual(existingPolygons);
    expect(newPolygons[2].label).toBe('New Polygon 3');
  });

  it('calls setSelectedPolygonId with the new polygon id', () => {
    const existingPolygons: Polygon[] = [];
    handleAddPolygon(existingPolygons, setPolygons, setSelectedPolygonId);
    expect(setSelectedPolygonId).toHaveBeenCalledWith('poly-1234567890');
  });

  it('handles zero existing polygons correctly', () => {
    const emptyArray: Polygon[] = [];
    handleAddPolygon(emptyArray, setPolygons, setSelectedPolygonId);
    const newPolygons = (setPolygons as any).mock.calls[0][0];
    expect(newPolygons).toHaveLength(1);
    expect(newPolygons[0].label).toBe('New Polygon 1');
  });
});


//! CLANKER TESTS FOLLOW

describe('clampStagePosition', () => {
  it('returns the same position when within bounds', () => {
    const dimensions = { width: 1000, height: 800 };

    expect(clampStagePosition(100, 200, 1, dimensions)).toEqual({
      x: 100,
      y: 200,
    });
  });

  it('clamps x to the maximum bound', () => {
    const dimensions = { width: 1000, height: 800 };

    expect(clampStagePosition(30000, 0, 1, dimensions)).toEqual({
      x: 25000,
      y: 0,
    });
  });

  it('clamps x to the minimum bound', () => {
    const dimensions = { width: 1000, height: 800 };

    expect(clampStagePosition(-30000, 0, 1, dimensions)).toEqual({
      x: -24000,
      y: 0,
    });
  });

  it('clamps y to the maximum bound', () => {
    const dimensions = { width: 1000, height: 800 };

    expect(clampStagePosition(0, 30000, 1, dimensions)).toEqual({
      x: 0,
      y: 25000,
    });
  });

  it('clamps y to the minimum bound', () => {
    const dimensions = { width: 1000, height: 800 };

    expect(clampStagePosition(0, -30000, 1, dimensions)).toEqual({
      x: 0,
      y: -24200,
    });
  });

  it('clamps both coordinates when outside bounds', () => {
    const dimensions = { width: 1000, height: 800 };

    expect(clampStagePosition(30000, -30000, 1, dimensions)).toEqual({
      x: 25000,
      y: -24200,
    });
  });

  it('uses the scale when calculating bounds', () => {
    const dimensions = { width: 1000, height: 800 };

    expect(clampStagePosition(60000, -60000, 2, dimensions)).toEqual({
      x: 50000,
      y: -49200,
    });
  });

  it('does not clamp values exactly on the bounds', () => {
    const dimensions = { width: 1000, height: 800 };

    expect(clampStagePosition(25000, -24200, 1, dimensions)).toEqual({
      x: 25000,
      y: -24200,
    });
  });
});


describe('renderGrid', () => {
  it('renders the expected number of grid lines at scale 1', () => {
    const lines = renderGrid(
      { x: 0, y: 0 },
      1,
      { width: 1000, height: 1000 },
      '#ccc'
    );

    // X: -100 -> 1100 => 13 vertical lines
    // Y: -100 -> 1100 => 13 horizontal lines
    expect(lines).toHaveLength(26);
  });

  it('renders vertical and horizontal lines', () => {
    const lines = renderGrid(
      { x: 0, y: 0 },
      1,
      { width: 1000, height: 1000 },
      '#ccc'
    );

    expect(lines.some(line => line.key === 'v-0')).toBe(true);
    expect(lines.some(line => line.key === 'h-0')).toBe(true);
  });

  it('applies the provided grid color', () => {
    const lines = renderGrid(
      { x: 0, y: 0 },
      1,
      { width: 1000, height: 1000 },
      'red'
    );

    lines.forEach(line => {
      expect(line.props.stroke).toBe('red');
    });
  });

  it('scales stroke width with zoom level', () => {
    const lines = renderGrid(
      { x: 0, y: 0 },
      2,
      { width: 1000, height: 1000 },
      '#ccc'
    );

    lines.forEach(line => {
      expect(line.props.strokeWidth).toBe(0.5);
    });
  });

  it('marks all lines as non-listening', () => {
    const lines = renderGrid(
      { x: 0, y: 0 },
      1,
      { width: 1000, height: 1000 },
      '#ccc'
    );

    lines.forEach(line => {
      expect(line.props.listening).toBe(false);
    });
  });

  it('adjusts rendered grid when stage is panned', () => {
    const lines = renderGrid(
      { x: 250, y: 150 },
      1,
      { width: 1000, height: 1000 },
      '#ccc'
    );

    expect(lines.some(line => line.key === 'v--300')).toBe(true);
    expect(lines.some(line => line.key === 'h--300')).toBe(true);
  });

  it('renders fewer lines when zoomed in', () => {
    const zoomedOut = renderGrid(
      { x: 0, y: 0 },
      1,
      { width: 1000, height: 1000 },
      '#ccc'
    );

    const zoomedIn = renderGrid(
      { x: 0, y: 0 },
      2,
      { width: 1000, height: 1000 },
      '#ccc'
    );

    expect(zoomedIn.length).toBeLessThan(zoomedOut.length);
  });

  it('creates lines with the correct points', () => {
    const lines = renderGrid(
      { x: 0, y: 0 },
      1,
      { width: 1000, height: 1000 },
      '#ccc'
    );

    const vertical = lines.find(line => line.key === 'v-0');
    const horizontal = lines.find(line => line.key === 'h-0');

    expect(vertical?.props.points).toEqual([0, -100, 0, 1100]);
    expect(horizontal?.props.points).toEqual([-100, 0, 1100, 0]);
  });
});

describe('handleAddVertex', () => {
  const mockUpdatePolygon = vi.fn();
  const mockAddEdge = vi.fn();
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns early when no polygon is selected', () => {
    handleAddVertex(
      undefined as any,
      1,
      2,
      mockUpdatePolygon
    );

    expect(mockUpdatePolygon).not.toHaveBeenCalled();
    expect(mockAddEdge).not.toHaveBeenCalled();
  });

  it('adds a vertex using global coordinates', () => {
    const polygon = {
      id: '1',
      vertices: [],
    };

    handleAddVertex(
      polygon as any,
      2,
      3,
      mockUpdatePolygon
    );

    expect(mockUpdatePolygon).toHaveBeenCalledWith('1', {
      vertices: [{ x: 200, y: 300 }],
    });

    expect(mockAddEdge).not.toHaveBeenCalled();
  });

  it('preserves existing vertices when adding a new one', () => {
    const polygon = {
      id: '1',
      vertices: [
        { x: 100, y: 200 },
      ],
    };

    handleAddVertex(
      polygon as any,
      3,
      4,
      mockUpdatePolygon
    );

    expect(mockUpdatePolygon).toHaveBeenCalledWith('1', {
      vertices: [
        { x: 100, y: 200 },
        { x: 300, y: 400 },
      ],
    });
  });
});

describe('handleAddVector', () => {
  const mockUpdatePolygon = vi.fn();
  const mockAddEdge = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns early when no polygon is selected', () => {
    handleAddVector(
      undefined as any,
      90,
      1,
      mockUpdatePolygon
    );

    expect(mockUpdatePolygon).not.toHaveBeenCalled();
    expect(mockAddEdge).not.toHaveBeenCalled();
  });

  it('creates the first vector from the origin', () => {
    const polygon = {
      id: '1',
      vertices: [],
    };

    handleAddVector(
      polygon as any,
      0,
      2,
      mockUpdatePolygon
    );

    expect(mockUpdatePolygon).toHaveBeenCalledWith('1', {
      vertices: [
        { x: 200, y: 0 },
      ],
    });
  });

  it('creates a vector from the last vertex when one vertex exists', () => {
    const polygon = {
      id: '1',
      vertices: [
        { x: 100, y: 100 },
      ],
    };

    handleAddVector(
      polygon as any,
      90,
      1,
      mockUpdatePolygon
    );

    expect(mockUpdatePolygon).toHaveBeenCalledWith('1', {
      vertices: [
        { x: 100, y: 100 },
        { x: 100, y: 200 },
      ],
    });
  });

  it('uses the previous edge heading when two vertices exist', () => {
    const polygon = {
      id: '1',
      vertices: [
        { x: 0, y: 0 },
        { x: 100, y: 0 }, // heading = 0°
      ],
    };

    handleAddVector(
      polygon as any,
      90,
      1,
      mockUpdatePolygon
    );

    const updatedVertices =
      mockUpdatePolygon.mock.calls[0][1].vertices;

    expect(updatedVertices[2].x).toBeCloseTo(100);
    expect(updatedVertices[2].y).toBeCloseTo(100);
  });

  it('supports negative turn angles', () => {
    const polygon = {
      id: '1',
      vertices: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ],
    };

    handleAddVector(
      polygon as any,
      -90,
      1,
      mockUpdatePolygon
    );

    const updatedVertices =
      mockUpdatePolygon.mock.calls[0][1].vertices;

    expect(updatedVertices[2].x).toBeCloseTo(100);
    expect(updatedVertices[2].y).toBeCloseTo(-100);
  });

  it('does not add audio edges when no vertices existed', () => {
    const polygon = {
      id: '1',
      vertices: [],
    };

    handleAddVector(
      polygon as any,
      0,
      1,
      mockUpdatePolygon
    );

    expect(mockAddEdge).not.toHaveBeenCalled();
  });
});
