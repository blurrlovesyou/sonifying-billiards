import { type Polygon } from '../PolygonRegistry';
import { audioManager } from '../audio/AudioManager';
import {Line} from 'react-konva'
import * as Sentry from "@sentry/react";
// Colour wheel to enable automatic colour switching on new polygons
const COLOR_WHEEL_32 = [
  "#ff0000",
  "#ff6600",
  "#ffcc00",
  "#ccff00",
  "#66ff00",
  "#00ff00",
  "#00ff66",
  "#00ffcc",
  "#00ccff",
  "#0066ff",
  "#0000ff",
  "#6600ff",
  "#cc00ff",
  "#ff00cc",
  "#ff0066",
  "#e61a1a",

  "#ff3300",
  "#ff9900",
  "#ffff00",
  "#99ff00",
  "#33ff00",
  "#00ff33",
  "#00ff99",
  "#00ffff",
  "#0099ff",
  "#0033ff",
  "#3300ff",
  "#9900ff",
  "#ff00ff",
  "#ff0099",
  "#ff0033",
  "#ff1a40"
];

/**
 * Calculates whether two line segments (p1-p2 and p3-p4) intersect.
 * Uses determinants to find the intersection point parameters (lambda and gamma).
 * @param p1 - Start point of the first segment
 * @param p2 - End point of the first segment
 * @param p3 - Start point of the second segment
 * @param p4 - End point of the second segment
 * @returns - True if the segments intersect, false otherwise
 */
const checkIntersection = (p1: any, p2: any, p3: any, p4: any) => {
  const det = (p2.x - p1.x) * (p4.y - p3.y) - (p4.x - p3.x) * (p2.y - p1.y);
  if (det === 0) return false;
  const lambda = ((p4.y - p3.y) * (p4.x - p1.x) + (p3.x - p4.x) * (p4.y - p1.y)) / det;
  const gamma = ((p1.y - p2.y) * (p4.x - p1.x) + (p2.x - p1.x) * (p4.y - p1.y)) / det;
  return (0 < lambda && lambda < 1) && (0 < gamma && gamma < 1);
};

/**
 * Checks if a polygon edge crosses over another.
 * Iterates through all non-adjacent edges to look for intersections.
 * @param vertices - Array of vertex coordinates defining the polygon
 * @returns - True if the polygon intersects itself, false otherwise
 */
const isSelfIntersecting = (vertices: any[]) => {
  try{
    if (vertices.length < 4) return false;
    for (let i = 0; i < vertices.length; i++) {
      for (let j = i + 2; j < vertices.length; j++) {
        if (i === 0 && j === vertices.length - 1) continue; // Skip adjacent
        if (checkIntersection(vertices[i], vertices[(i+1)%vertices.length], vertices[j], vertices[(j+1)%vertices.length])) {
          Sentry.captureMessage(`Polygon self-intersection detected between edges (${i}-${(i+1)%vertices.length}) and (${j}-${(j+1)%vertices.length})`);
          return true;
        }
      }
    }
    return false;}
  catch (error) {
    Sentry.captureException(error);
    return false;
  }
};

/**
 * Appends a new vertex to a polygon using cartesian (x, y) coordinates.
 * Handles both absolute coordinate inputs and local coordinates relative to the polygon's origin.
 * @param selectedPolygon - The polygon to mutate
 * @param inputX - The X coordinate input
 * @param inputY - The Y coordinate input
 * @param onUpdatePolygon - Callback to update the polygon state
 */
const handleAddVertex = (selectedPolygon: Polygon, inputX: number | string, inputY: number | string, onUpdatePolygon: any) => {
  if (!selectedPolygon) return;
  inputX = inputX as number;
  inputY = inputY as number;

  let finalX = inputX * 100; // multiply by 100 for more intuitive input with grid
  let finalY = inputY * 100; // same here

  const newVertex = { x: finalX, y: finalY };
  const updatedVertices = [...(selectedPolygon.vertices || []), newVertex];


  onUpdatePolygon(selectedPolygon.id, { vertices: updatedVertices });
  if(selectedPolygon.vertices.length >= 1){ //- one cause old poly
    audioManager.addEdge(selectedPolygon.id);
    if(selectedPolygon.vertices.length == 2){ //3vertices add extra edge
      audioManager.addEdge(selectedPolygon.id);
    }
  }};


/**
 * Appends a new vertex to a polygon using polar vector notation (angle and length).
 * The new vertex is placed relative to the heading of the previous edge.
 * @param selectedPolygon - The polygon to add to
 * @param vecAngle - The angle in degrees
 * @param vecLength - The distance to the new vertex
 * @param onUpdatePolygon - Function to update the polygon state
 */
const handleAddVector = (selectedPolygon: Polygon, vecAngle: number | string, vecLength: number | string, onUpdatePolygon: any) => {
  if (!selectedPolygon) return;
  vecAngle = vecAngle as number;
  vecLength = vecLength as number;

  const vertices = selectedPolygon.vertices || [];
  const len = vertices.length;

  const lastPoint = len > 0 ? vertices[len - 1] : { x: 0, y: 0 };

  const scaledLength = vecLength * 100; // multiply by 100 to ensure consistency with coord inputs

  let currentHeading = 0;
  if (len >= 2) {
    const secondLastPoint = vertices[len - 2];
    currentHeading = Math.atan2(
      lastPoint.y - secondLastPoint.y,
      lastPoint.x - secondLastPoint.x
    );
  }
  const turnAngleRad = vecAngle * (Math.PI / 180);
  const finalHeadingRad = currentHeading + turnAngleRad;

  const newVertex = {
    x: lastPoint.x + scaledLength * Math.cos(finalHeadingRad),
    y: lastPoint.y + scaledLength * Math.sin(finalHeadingRad)
  };
  const updatedVertices = [...vertices, newVertex];

  onUpdatePolygon(selectedPolygon.id, { vertices: updatedVertices });

  if(selectedPolygon.vertices.length >= 1){ //- one cause old poly
    audioManager.addEdge(selectedPolygon.id);
    if(selectedPolygon.vertices.length == 2){ //3vertices add extra edge
      audioManager.addEdge(selectedPolygon.id);
    }
  }};
//
// /**
//  * Check if the ball is inside a polygon
//  * @param x the x-value of the ball
//  * @param y the y-value of the ball
//  * @param polygon the polygon of which to check if it's inside
//  */
// function ballInActivePolygon(x: number, y: number, polygon: any){
//   if (!polygon?.vertices?.length) return false;
//   const { xs, ys } = splitVertexArray(polygon);
//   return SimAPI.polygon_contains(x,y,xs,ys, polygon);
// }
//


/**
 * Updates existing polygon in the state array with new property values.
 * @param id - The ID of the polygon to update
 * @param updatedFields - An object containing the fields to update
 * @param setPolygons - State setter for the polygons array
 */
const handleUpdatePolygon = (id: string, updatedFields: Partial<Polygon>, setPolygons: React.Dispatch<React.SetStateAction<Polygon[]>>) => {
  try {
    setPolygons(prev => prev.map(poly =>
      poly.id === id ? { ...poly, ...updatedFields } : poly
    ));
  } catch (error) {
    Sentry.captureException(error);
  }

};

/**
 * Initialises and registers a new empty polygon on the canvas.
 * Automatically assigns a unique ID and a sequential colour from the preset wheel.
 * @param polygons - Current array of polygons
 * @param setPolygons - State setter for the polygons array
 * @param setSelectedPolygonId - State setter for the active polygon
 */
function handleAddPolygon(polygons: Polygon[], setPolygons: React.Dispatch<React.SetStateAction<Polygon[]>>, setSelectedPolygonId: React.Dispatch<React.SetStateAction<string | null>>): void {
  try{
    const newId = `poly-${Date.now()}`;
    const newColour = COLOR_WHEEL_32[polygons.length % COLOR_WHEEL_32.length];
    const newPoly: Polygon = {
      id: newId,
      label: `New Polygon ${polygons.length + 1}`,
      description: 'User created polygon',
      vertices: [],
      colour: newColour,
      isVisible: true,
      edgeRenderingSize: 5,
      vertexRenderingSize: 5,
      ballRadiusSize: 5,
    };
    setPolygons([...polygons, newPoly]);
    setSelectedPolygonId(newId);
    audioManager.addPolygon(newId);
  } catch (error) {
    Sentry.captureException(error);
  }

};

/**
 * Deletes a polygon from the state and clears its audio.
 * @param id - The ID of the polygon to delete
 * @param polygons - Current array of polygons
 * @param selectedPolygonId - The currently selected polygon's ID
 * @param setPolygons - State setter for the polygons array
 * @param setSelectedPolygonId - State setter to clear selection if the deleted polygon was active
 */
const handleDeletePolygon = (id: string, polygons: Polygon[], selectedPolygonId:string | null ,setPolygons: any, setSelectedPolygonId: any) => {
  setPolygons(polygons.filter(p => p.id !== id));
  if (selectedPolygonId === id) setSelectedPolygonId(null);
  audioManager.removePolygon(id);
};

/**
 * Removes the most recently added vertex from a polygon.
 * Also removes the associated edge from the audioManager.
 * @param id - The ID of the polygon to modify
 * @param setPolygons - State setter for the polygons array
 */
const handleUndoVertex = (id: string, setPolygons: React.Dispatch<React.SetStateAction<Polygon[]>>) => {
  setPolygons(prev => prev.map(poly => {
    const currentL = poly.vertices.length;
    if (poly.id === id && currentL > 0) {
      if(currentL == 2) {
        audioManager.removeEdge(id, 0);
      } else {
        audioManager.removeEdge(id, currentL - 1);
      }
      if(currentL == 3) audioManager.removeEdge(id, 1); //remove when two edge are removed
      return { ...poly, vertices: poly.vertices.slice(0, -1) };
    }
    return poly;
  }));
};

/**
 * Toggles the rendered visibility of a polygon without deleting it.
 * @param id - The ID of the polygon to show/hide
 * @param setPolygons - State setter for the polygons array
 */
const handleToggleVisibility = (id: string, setPolygons: React.Dispatch<React.SetStateAction<Polygon[]>>) => {
  setPolygons(prev => prev.map(p =>
    p.id === id ? { ...p, isVisible: !p.isVisible } : p
  ));
};

/**
 * Generates an array of vertex coordinates for a preset shape based on a type input.
 * Supports squares, triangles, and regular n-gons.
 * @param type - The shape type ('square', 'triangle', or 'n-gon')
 * @param center - The center of the generated shape
 * @param center.x - x coordinate of the center
 * @param center.y - y coordinate of the center
 * @param sides - The number of sides (only used if type is 'n-gon')
 * @returns - An array of generated vertex coordinates
 */
const getPresetVertices = (type: string, center: { x: number, y: number }, sides: number = 5) => {
  const offset = 100;
  let vertices: { x: number, y: number }[] = [];

  if (type === 'square') {
    vertices = [
      { x: center.x - offset, y: center.y - offset },
      { x: center.x + offset, y: center.y - offset },
      { x: center.x + offset, y: center.y + offset },
      { x: center.x - offset, y: center.y + offset },
    ];
  } else if (type === 'triangle') {
    vertices = [
      { x: center.x, y: center.y - offset },
      { x: center.x + offset, y: center.y + offset },
      { x: center.x - offset, y: center.y + offset },
    ];
  } else if (type === 'n-gon') {
    // Generate regular polygon vertices
    for (let k = 0; k < sides; k++) {
      // Offset by -PI/2 so the polygon "points" upwards
      const angle = (2 * Math.PI * k) / sides - Math.PI / 2;
      vertices.push({
        x: center.x + offset * Math.cos(angle),
        y: center.y + offset * Math.sin(angle)
      });
    }
  }

  return vertices;
};

/**
 * Instantiates a preset shape on the canvas.
 * Hooks into the audioManager and selection state automatically.
 * @param type - The shape type to place ('square', 'triangle', 'n-gon')
 * @param center - The world coordinates to place the shape at
 * @param center.x - x coordinate of the center
 * @param center.y - y coordinate of the center
 * @param polygons - Current array of polygons
 * @param setPolygons - State setter for the polygons array
 * @param setSelectedPolygonId - State setter for the active polygon
 * @param [sides] - Optional side count for n-gons
 */
const handleSetPreset = (
  type: string,
  center: { x: number, y: number },
  polygons: Polygon[],
  setPolygons: React.Dispatch<React.SetStateAction<Polygon[]>>,
  setSelectedPolygonId: React.Dispatch<React.SetStateAction<string | null>>,
  sides?: number
) => {
  const newId = `poly-${Date.now()}`;
  const newColour = COLOR_WHEEL_32[polygons.length % COLOR_WHEEL_32.length];

  // use the helper to find vertex coordinates for the n-gon
  const vertices = getPresetVertices(type, center, sides);

  const newPoly: Polygon = {
    id: newId,
    label: `${type.charAt(0).toUpperCase() + type.slice(1)} ${polygons.length + 1}`,
    description: `User created ${type}`,
    vertices: vertices,
    colour: newColour,
    isVisible: true,
    edgeRenderingSize: 5,
    vertexRenderingSize: 5,
    ballRadiusSize: 5,
  };

  setPolygons([...polygons, newPoly]);
  setSelectedPolygonId(newId);
  audioManager.addPolygon(newId);
  vertices.forEach(() => {
    audioManager.addEdge(newId);
  });
};

/**
 * Generates Konva Line elements to render an infinite background grid.
 * Culls lines outside the current viewport and a buffer for performance.
 * @param stagePos - The current pan position of the stage
 * @param stagePos.x - x coordinate of current pan position
 * @param stagePos.y - y coordinate of current pan position
 * @param stageScale - The current zoom scale of the stage
 * @param dimensions - The width and height of the canvas viewport
 * @param dimensions.width - Width of the canvas viewport
 * @param dimensions.height - Height of the canvas viewport
 * @param gridColor - The color for the Grid Lines
 * @returns An array of Konva Line components
 */
const renderGrid = (stagePos: {x: number, y: number}, stageScale: number, dimensions: {width: number, height: number}, gridColor: string) => {
  const gridSpacing = 100;
  const buffer = 100;
  const lines = [];

  // find base view bounds
  const viewMinX = -stagePos.x / stageScale;
  const viewMaxX = (dimensions.width - stagePos.x) / stageScale;
  const viewMinY = -stagePos.y / stageScale;
  const viewMaxY = (dimensions.height - stagePos.y) / stageScale;

  // expand bounding box by buffer
  const minX = viewMinX - buffer;
  const maxX = viewMaxX + buffer;
  const minY = viewMinY - buffer;
  const maxY = viewMaxY + buffer;

  // find boundaries using gridspacing
  const startX = Math.floor(minX / gridSpacing) * gridSpacing;
  const endX = Math.ceil(maxX / gridSpacing) * gridSpacing;
  const startY = Math.floor(minY / gridSpacing) * gridSpacing;
  const endY = Math.ceil(maxY / gridSpacing) * gridSpacing;

  // vert lines
  for (let x = startX; x <= endX; x += gridSpacing) {
    lines.push(
      <Line
        key={`v-${x}`}
        points={[x, startY, x, endY]}
        stroke={gridColor}
        strokeWidth={1 / stageScale}
        listening={false}
      />
    );
  }

  // hor lines
  for (let y = startY; y <= endY; y += gridSpacing) {
    lines.push(
      <Line
        key={`h-${y}`}
        points={[startX, y, endX, y]}
        stroke={gridColor}
        strokeWidth={1 / stageScale}
        listening={false}
      />
    );
  }

  return lines;
};

/**
 * Clamps the stage x and y coordinates to prevent the screen edges from
 * panning or zooming outside the coordinate grid limits.
 * @param x - The horizontal position of the stage in pixels.
 * @param y - The vertical position of the stage in pixels.
 * @param scale - The current zoom scale factor of the stage.
 * @param dimensions - Dimensions of stage
 * @param dimensions.width - Width of the canvas viewport
 * @param dimensions.height - Height of the canvas viewport
 * @returns An object containing the safely clamped `x` and `y` coordinates.
 */
const clampStagePosition = (x: number, y: number, scale: number, dimensions: {width: number, height: number}) => {
  const limit = 25000;

  const minX = dimensions.width - limit * scale;
  const maxX = limit * scale;
  const minY = dimensions.height - limit * scale;
  const maxY = limit * scale;

  return {
    x: Math.max(minX, Math.min(x, maxX)),
    y: Math.max(minY, Math.min(y, maxY))
  };
};

// Array of the 2 basic template polygons
const templatePolygons: Polygon[] = [
  {id: 'square',
    label: 'Square',
    description: 'A simple square',
    vertices: [{x:4.00125 * 100,y:3.385 * 100},{x:6.00125 * 100,y:3.385 * 100},{x:6.00125 * 100,y:5.385 * 100},{x:4.00125 * 100,y:5.385 * 100}],
    colour: '#2e21e4',
    isVisible: true,
    edgeRenderingSize: 5,
    vertexRenderingSize: 5,
    ballRadiusSize: 5,
  },
  {id: 'triangle',
    label: 'Triangle',
    description: 'A simple triangle',
    vertices: [{x: 8.0125 * 100, y: 3.385 * 100}, {x:9.00125 * 100, y:5.385 * 100}, {x:7.00125 * 100 ,y:5.385 * 100}],
    colour: '#2e21e4',
    isVisible: true,
    edgeRenderingSize: 5,
    vertexRenderingSize: 5,
    ballRadiusSize: 5,
  }
]





export {clampStagePosition, renderGrid, isSelfIntersecting, checkIntersection, handleAddVertex, handleAddVector, handleUpdatePolygon, handleAddPolygon, handleDeletePolygon, handleUndoVertex, handleToggleVisibility, handleSetPreset, templatePolygons, getPresetVertices, COLOR_WHEEL_32}
