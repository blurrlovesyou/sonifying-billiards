import type React from 'react';
import { SimAPI } from '../../../sim-lib/pkg/sim_lib';
import { type Polygon } from '../PolygonRegistry';

/**
 * Returns the array of all balls in the application
 * @param balls the record of balls
 * @returns balls as a 2d array
 */
const getAllBalls = (balls: Record<string,{x:number, y:number, colour:string, label:string, speed: number}> ) => {
  return Object.entries(balls);
};
/**
 * Adds a new ball given specific coordinates iff it would be inside the selected polygon.
 * @param x the x-coordinate the ball will have when added
 * @param y the y-coordinate the ball will have when added
 * @param balls the record of all balls in the application
 * @param setBalls the function to update the aforementioned balls record
 * @param selectedPolygon the polygon in which the ball should be added
 * @param setOriginalPos the function to store the original position of the ball (for reset functionality)
 * @param setSelectedBallId function to change the selected ball (for selecting the current ball upon adding)
 * @param originalBallDirX - x component of original ball direction 
 * @param originalBallDirY - x component of original ball direction 
 * @param simRefs - Simulation reference used to serialise/deserialise into json
 * @returns if the ball was successfully added or not
 */
const handleAddBallCoord = (x: number | string, y: number | string, balls:  Record<string, { x: number, y: number, colour: string, label: string, speed: number }>,
  setBalls: React.Dispatch<React.SetStateAction<Record<string, { x: number, y: number, colour: string, label: string, speed: number }>>>, selectedPolygon: Polygon,
  setOriginalPos: React.Dispatch<React.SetStateAction<Record<string, {x: number, y: number}>>>,
  setSelectedBallId: (id: string | null) => void, originalBallDirX: React.RefObject<Record<string, number | string>>, originalBallDirY: React.RefObject<Record<string, number | string>>, simRefs: any) => {
  x = x as number;
  y = y as number;
  x = x * 100; //like with vertices, multiply by 100 for more intuitive input
  y = y * 100;
  const selectedPolyId = selectedPolygon.id;

  if (!ballInActivePolygon(x, y, selectedPolygon)) return false;



  // create unique ids for balls, to enable multiple balls in 1 poly
  const newBallId = `${selectedPolyId!}-ball-${Date.now()}`;
  const c = Object.keys(balls).filter(id => id.startsWith(selectedPolyId!)).length;
  const uiBallLabel = `Ball ${c + 1}`;

  // changed to use the new id instead of polygon id
  setBalls(prev => ({
    ...prev,
    [newBallId]: { x: x, y: y, colour: "#000000", label: uiBallLabel, speed: 1 }
  }));
  setOriginalPos(prev => ({
    ...prev,
    [newBallId]: {x: x, y: y}
  }));
  const { xs, ys } = splitVertexArray(selectedPolygon);
  simRefs.current[newBallId] = SimAPI.init_sim(x, y, 1, 0, xs, ys, selectedPolygon.id);
  originalBallDirX.current[newBallId] = "";
  originalBallDirY.current[newBallId] = "";
  setSelectedBallId(newBallId);
  return true;
};
/**
 * Adds a new ball given specific vector coordinates iff it would be inside the selected polygon.
 * @param length the length-value of the vectore coordinate the ball will have when added
 * @param angle the angle the ball will have when added
 * @param balls the record of all balls in the application
 * @param setBalls the function to update the aforementioned balls record
 * @param selectedPolygon the polygon in which the ball should be added
 * @param setOriginalPos the function to store the original position of the ball (for reset functionality)
 * @param setSelectedBallId function to change the selected ball (for selecting the current ball upon adding)
 * @param originalBallDirX - x component of original ball direction 
 * @param originalBallDirY - x component of original ball direction 
 * @param simRefs - Simulation reference used to serialise/deserialise into json
 * @returns if the ball was successfully added or not
 */
const handleAddBallVector = (length: number | string, angle: number | string, balls:  Record<string, { x: number, y: number, colour: string, label: string, speed: number }>,
  setBalls: React.Dispatch<React.SetStateAction<Record<string, { x: number, y: number, colour: string, label: string, speed: number }>>>, selectedPolygon: any,
  setOriginalPos: React.Dispatch<React.SetStateAction<Record<string, {x: number, y: number}>>>,
  setSelectedBallId: (id: string | null) => void, originalBallDirX: any, originalBallDirY: any, simRefs: any) => {
  length = length as number;
  angle = angle as number;
  const coords = vecToCoords(length, angle);
  return handleAddBallCoord(coords.x,coords.y, balls, setBalls, selectedPolygon, setOriginalPos, setSelectedBallId, originalBallDirX, originalBallDirY, simRefs);
}

const handleDeleteBall = (id: string, setBalls: React.Dispatch<React.SetStateAction<Record<string, { x: number, y: number, colour: string, label: string, speed: number }>>>) => {
  setBalls(arr => {
    const{[id] : _, ... other} = arr;
    return other;
  })
};
/**
 * Check if the ball is inside a polygon
 * @param x the x-value of the ball
 * @param y the y-value of the ball
 * @param polygon the polygon of which to check if it's inside
 * @returns true if ball position is in active polygon, false otherwise
 */
function ballInActivePolygon(x: number, y: number, polygon: any){
  if (!polygon?.vertices?.length) return false;
  const { xs, ys } = splitVertexArray(polygon);
  return SimAPI.polygon_contains(x,y,xs,ys, polygon.id);
}

//definitions of the balls in the template scene below

const templateBalls: Record<string,[{x:number, y:number, colour:string, label:string, speed: number}, string]> = {
  "square-ball-template": [{x:5.00125*100 , y: 4.385*100 , colour: "black", label: "Ball 1", speed: 1}, "square"], 
  "triangle-ball-template" : [{x:8.00125*100 , y: 4.45*100 , colour: "black", label: "Ball 1", speed: 1}, "triangle"]
}

const templateBallDirections: Record<string,{x:number, y:number}> = {
  "square-ball-template": {x:1 , y: 2},
  "triangle-ball-template" : {x:2 , y: 2}
}

const templateOriginalBallPos: Record<string,{x:number, y:number}> = {
  "square-ball-template": {x:5.00125*100 , y: 4.385*100},
  "triangle-ball-template" : {x:8.00125*100 , y: 4.45*100}
}


/**
 * Takes a polygon and returns 2 arrays: the x-values of its vertices and the y-values of its vertices
 * @param polygon the polygon of which to return these 2 arrays
 * @returns a struct containing the array of x-coordinates and y-coordinates respectively
 */
function splitVertexArray(polygon: any){
  const xs = new Float64Array(polygon.vertices.map((vertex:any) => vertex.x));
  const ys = new Float64Array(polygon.vertices.map((vertex:any) => vertex.y));
  return {xs, ys};
}
/**
 * Turns vector coordinates into x,y-coordinates
 * @param length the length value of the vector coordinates
 * @param angle the angle value of the vector coordinates
 * @returns a struct containing the x and y coordinates for these vector coordinates
 */
function vecToCoords(length: number, angle: number){
  const angleRad = angle * Math.PI / 180.0;
  return {x: length * Math.cos(angleRad), y: length * Math.sin(angleRad)};
}
export { getAllBalls, handleDeleteBall, handleAddBallCoord, handleAddBallVector, ballInActivePolygon, splitVertexArray, templateBalls, templateBallDirections, templateOriginalBallPos, vecToCoords};
