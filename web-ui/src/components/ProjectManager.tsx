import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { POLYGONS as INITIAL_POLYGONS, type Polygon } from '../PolygonRegistry';
import init, { SimAPI } from '../../../sim-lib/pkg/sim_lib';
import { handleAddPolygon, handleUpdatePolygon, handleDeletePolygon, handleUndoVertex, handleToggleVisibility, handleSetPreset, COLOR_WHEEL_32 } from '../helpers/PolygonHelper';
import { handleDeleteBall } from '../helpers/BallHelper';
import { audioManager } from '../audio/AudioManager';


/**
 * Project Manager
 *
 * This is where all consts and their setters are defined
 * This is where simlib gets called from (this is and should be the only instance of simlib)
 * @returns {useProjectManager} which is the global hook to the project manager for allll modules
 */

//add consts and setters here for the project manager
interface ProjectManagerContextType {
  polygons: Polygon[];
  setPolygons: React.Dispatch<React.SetStateAction<Polygon[]>>;
  selectedPolyId: string | null;
  setSelectedPolyId: React.Dispatch<React.SetStateAction<string | null>>;
  balls: Record<string, any>;
  setBalls: React.Dispatch<React.SetStateAction<Record<string, any>>>;
  ballDirection: Record<string, { x: number, y: number }>;
  setBallDirection: React.Dispatch<React.SetStateAction<Record<string, { x: number, y: number }>>>;
  ballMoving: Record<string, boolean>;
  setBallMoving: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  selectedBallId: string | null;
  setSelectedBallId: React.Dispatch<React.SetStateAction<string | null>>;
  originalBallPos: Record<string, { x: number, y: number }>;
  setOriginalBallPos: React.Dispatch<React.SetStateAction<Record<string, { x: number, y: number }>>>;
  placingBall: boolean;
  setPlacingBall: React.Dispatch<React.SetStateAction<boolean>>;
  placingVertex: boolean;
  setPlacingVertex: React.Dispatch<React.SetStateAction<boolean>>;
  hitHistory: Record<string, string>;
  setHitHistory: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  trails: Record<string, { x: number, y: number }[]>;
  setTrails: React.Dispatch<React.SetStateAction<Record<string, { x: number, y: number }[]>>>;
  originalBallDirX: React.RefObject<Record<string, number | string>>;
  originalBallDirY: React.RefObject<Record<string, number | string>>;
  stageScale: number;
  setStageScale: React.Dispatch<React.SetStateAction<number>>;
  stagePos: { x: number; y: number };
  setStagePos: React.Dispatch<React.SetStateAction<{ x: number; y: number }>>;
  simRefs: React.RefObject<Record<string, SimAPI>>,
  warningDisplay: boolean;
  setWarningDisplay: React.Dispatch<React.SetStateAction<boolean>>;
  lastHitEdges: Record<string, { edgeIndex: number; intensity: number }>;
  //handlersss
  onAddPolygon: () => void;
  onUpdatePolygon: (id: string, updatedFields: Partial<Polygon>) => void;
  onDeletePolygon: (id: string) => void;
  onUndoVertex: (id: string) => void;
  onAddPreset: (type: string, center: { x: number, y: number }, sides?: number) => void; deleteBall: (id: string) => void;
  placingPreset: string | null;
  setPlacingPreset: React.Dispatch<React.SetStateAction<string | null>>;
  presetSides: number;
  setPresetSides: React.Dispatch<React.SetStateAction<number>>;
  handleToggleVisibility: (id: string) => void;
  handleImport: (json: string) => void;
  handleExport: () => void;

  // language states & handler
  maxLength: number;
  setMaxLength: React.Dispatch<React.SetStateAction<number>>;
  timeLimit: number;
  setTimeLimit: React.Dispatch<React.SetStateAction<number>>;
  generatedWords: string[];
  setGeneratedWords: React.Dispatch<React.SetStateAction<string[]>>;
  isGenerating: boolean;
  setIsGenerating: React.Dispatch<React.SetStateAction<boolean>>;
  searchQuery: string;
  setSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  activeTab: 'list' | 'tree';
  setActiveTab: React.Dispatch<React.SetStateAction<'list' | 'tree'>>;
  handleGenerateLanguage: () => Promise<void>;
  filterLength: number;
  setFilterLength: React.Dispatch<React.SetStateAction<number>>;

}

const ProjectManagerContext = createContext<ProjectManagerContextType | null>(null);

export const ProjectManagerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  //!all shared state from Dashboard.tsx is moved here
  const [polygons, setPolygons] = useState<Polygon[]>(INITIAL_POLYGONS);
  const [selectedPolyId, setSelectedPolyId] = useState<string | null>(null);
  const [selectedBallId, setSelectedBallId] = useState<string | null>(null);

  const [balls, setBalls] = useState<Record<string, { x: number, y: number, colour: string, label: string, speed: number; }>>({});
  const [ballDirection, setBallDirection] = useState<Record<string, { x: number, y: number }>>({});
  const [ballMoving, setBallMoving] = useState<Record<string, boolean>>({});
  const [originalBallPos, setOriginalBallPos] = useState<Record<string, {x: number, y: number}>>({});

  //canvas states
  const [placingBall, setPlacingBall] = useState(false);
  const [placingVertex, setPlacingVertex] = useState(false);
  const [hitHistory, setHitHistory] = useState<Record<string, string>>({});
  const [trails, setTrails] = useState<Record<string, { x: number, y: number }[]>>({});
  const trailsRef = useRef(trails);
  useEffect(() => { trailsRef.current = trails; }, [trails]);

  //to keep global panning and zoom on canvas
  const [stageScale, setStageScale] = useState<number>(1);
  const [stagePos, setStagePos] = useState<{ x: number; y: number }>(() => {
    if (typeof window === 'undefined') return { x: 0, y: 0 };

    const workspaceWidth = window.innerWidth * 0.75;

    return {
      x: workspaceWidth / 2,
      y: window.innerHeight / 2
    };
  });

  const trailpositions = 50;
  const VERTEX_EPS = 1e-9;
  const MAX_BOUNCES_PER_FRAME = 5; //for if a ball flies in a corner and gets stuck in it

  //states for original ball directions
  const originalBallDirX = useRef<Record<string, number | string>>({});
  const originalBallDirY = useRef<Record<string, number | string>>({});

  //states for edge highlighting
  const [lastHitEdges, setLastHitEdges] = useState<Record<string, { edgeIndex: number; intensity: number }>>({});
  const lastHitEdgesRef = useRef(lastHitEdges);
  useEffect(() => { lastHitEdgesRef.current = lastHitEdges; }, [lastHitEdges]);

  const [warningDisplay, setWarningDisplay] = useState<boolean>(false);
  //clear the warning after 1s
  useEffect(() => {
    if (!warningDisplay) return;
    const timer = setTimeout(() => setWarningDisplay(false), 1000);
    return () => clearTimeout(timer);
  }, [warningDisplay]);

  //handlersss implemented
  const onAddPolygon = () => {
    setSelectedBallId(null);
    handleAddPolygon(polygons, setPolygons, setSelectedPolyId);
  };
  const onUpdatePolygon = (id: string, updatedFields: Partial<Polygon>) => handleUpdatePolygon(id, updatedFields, setPolygons);
  const onDeletePolygon = (id: string) => handleDeletePolygon(id, polygons, selectedPolyId, setPolygons, setSelectedPolyId);
  const onUndoVertex = (id: string) => handleUndoVertex(id, setPolygons);
  const onAddPreset = (type: string, center: { x: number, y: number }, sides?: number) => {
    setSelectedBallId(null);
    handleSetPreset(type, center, polygons, setPolygons, setSelectedPolyId, sides);
  };
  const [placingPreset, setPlacingPreset] = useState<string | null>(null);
  const [presetSides, setPresetSides] = useState<number>(5);
  const deleteBall = (id: string) => {
    handleDeleteBall(id, setBalls);

    setTrails(prev => {
      const next = { ...prev };
      delete next[id];
      return next;
    });

    setHitHistory(prev => {
      const next = { ...prev };
      delete next[id];
      return next;
    });

    delete simRefs.current[id];
    delete positionsRef.current[id];
    delete directionsRef.current[id];
    delete targetsRef.current[id];

    setBallMoving(prev => {
      const next = { ...prev };
      delete next[id];
      return next; 
    });
    setBallDirection(prev => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };
  const toggleVisibility = (id: string) => handleToggleVisibility(id, setPolygons);

  //simlib states
  const simRefs = useRef<Record<string, SimAPI>>({});
  const positionsRef = useRef<Record<string, { x: number, y: number }>>({});
  const directionsRef = useRef<Record<string, { x: number, y: number }>>({});
  const targetsRef = useRef<Record<string, { x: number, y: number }>>({});

  //initialize simlib
  useEffect(() => {
    const asyncSim = async () => {
      await init();
    };
    asyncSim();
  }, []);

  // used refs here so the loop can access new state
  // without needing to be destroyed and recreated every state change
  
  const ballMovingRef = useRef(ballMoving);
  useEffect(() => { ballMovingRef.current = ballMoving; }, [ballMoving]);

  const ballDirectionRef = useRef(ballDirection);
  useEffect(() => { ballDirectionRef.current = ballDirection; }, [ballDirection]);

  const polygonsRef = useRef(polygons);
  useEffect(() => { polygonsRef.current = polygons; }, [polygons]);

  const ballsRef = useRef(balls);
  useEffect(() => { ballsRef.current = balls; }, [balls]);

  const handleImport = (json: string) => {
    try {
      const parsed = JSON.parse(json);
      const seen = new Set(polygons.map(p => p.id));     // already-existing ids
      const newPolygons: Polygon[] = [];

      parsed.forEach((element: any, i: any) => {
        // SimAPI.validate_import(JSON.stringify(element));
        let sim = SimAPI.import(JSON.stringify(element));
        const polyId = element.polygon.id;

        if (!seen.has(polyId)) {
          seen.add(polyId);
          const newColour = COLOR_WHEEL_32[(polygons.length + newPolygons.length) % COLOR_WHEEL_32.length];
          const verts = element.polygon.vertices.map((a: any) => ({ x: a[0], y: a[1] }));

          newPolygons.push({
            id: polyId,
            label: `New Polygon ${polygons.length + newPolygons.length + 1}`,
            description: 'Imported polygon',
            vertices: verts,
            colour: newColour,
            isVisible: true,
            edgeRenderingSize: 5,
            vertexRenderingSize: 5,
            ballRadiusSize: 5

          });

          audioManager.addPolygon(polyId);
          verts.forEach(() => audioManager.addEdge(polyId));
        }

        const newBallId = `${polyId}-ball-${crypto.randomUUID()}`;
        console.log(newBallId);
        const ballLabel = `Ball ${i + 1}`;

        simRefs.current[newBallId] = sim;

        setBalls(prev => ({
          ...prev,
          [newBallId]: { x: element.ball.position[0], y: element.ball.position[1], colour: '#000000', label: ballLabel, speed: 1 }
        }));
        setOriginalBallPos(prev => ({
          ...prev,
          [newBallId]: { x: element.ball.position[0], y: element.ball.position[1] },
        }));
        setBallDirection(prev => ({
          ...prev,
          [newBallId]: { x: element.ball.direction[0], y: element.ball.direction[1] },
        }));
      });

      if (newPolygons.length) {
        setPolygons(prev => [...prev, ...newPolygons]);
      }
      document.getElementById("importWindow")!.style.display = "none";
    } catch (e) {
      console.log(e);
      const warning = document.getElementById("importWarning")!;
      warning.style.display = "flex";
      warning.innerText = "Please enter a valid JSON schema";
    }
  }

  const handleExport = () => {
    console.log(simRefs.current);
    const exportString = Object.values(simRefs.current).map((sim) => sim.export()).join(',');
    document.getElementById("exportWindow")!.style.display = "flex";
    (document.getElementById("exportData")! as HTMLInputElement).value = `[${exportString}]`;
  }

  //constantly move the ball if ballMoving set to true and check for collisions.
  useEffect(() => {
    const interval = setInterval(() => {

      const dirUpdates: Record<string, { x: number; y: number }> = {};
      const hitHistoryUpdates: Record<string, string> = {};
      const nextBalls = { ...ballsRef.current };

      if (Object.keys(nextBalls).length === 0) return; //skip if no balls are active at all

      const trailUpdates: Record<string, { x: number; y: number }[]> = {};
      let hasTrailUpdates = false;
      let hasMoved = false; //only update on change

      const edgeUpdates = { ...lastHitEdgesRef.current };
      let hasEdgeUpdates = false;
      Object.keys(edgeUpdates).forEach((polyId) => {
        if (edgeUpdates[polyId].intensity > 0) {
          edgeUpdates[polyId] = {
            ...edgeUpdates[polyId],
            // Decays intensity by 0.05 every 16ms (lasts ~320ms total)
            intensity: Math.max(0, edgeUpdates[polyId].intensity - 0.05),
          };
          hasEdgeUpdates = true;
        }
      });

      Object.entries(nextBalls).forEach(([id, pos]) => {
        // skip if this ball is not moving
        if (!ballMovingRef.current[id]) {
          // keep updating the trail of the ball when it is not moving, causing it to vanish when the ball is standing still
          setTrails(prev => {
            prev[id] = [...(prev[id] || []), {x: pos.x, y: pos.y}].slice(-trailpositions);
            return prev;
          });

          //if last pos doenst equal sim pos, user clicked reset so clear it.
          const lastPos = positionsRef.current[id];
          if (lastPos && (Math.abs(pos.x - lastPos.x) > 0.001 || Math.abs(pos.y - lastPos.y) > 0.001)) {
            delete targetsRef.current[id];
            delete directionsRef.current[id];
            positionsRef.current[id] = { x: pos.x, y: pos.y };
          }
          return;
        }

        // find the parent polygon
        const poly = polygonsRef.current.find(p => id.startsWith(p.id));
        if (!poly || poly.vertices.length < 3) return;

        // if the ball overlaps with an edge (hits a corner, quit) unless it started there
        if(
          targetsRef.current[id] &&
          poly.vertices.some(point => Math.abs(point.x - pos.x) < VERTEX_EPS && Math.abs(point.y - pos.y) < VERTEX_EPS)
        ){
          ballMovingRef.current[id] = false;
          return;
        }

        // initialise simulation for this ball
        if (!targetsRef.current[id]) {
          const initialdir = ballDirectionRef.current[id] ?? { x: 1, y: 0 };
          const dirlength = Math.hypot(initialdir.x, initialdir.y);
          const nDir = dirlength === 0
            ? { x: 0, y: 0 }
            : { x: initialdir.x / dirlength, y: initialdir.y / dirlength };

          directionsRef.current[id] = nDir;
          positionsRef.current[id] = { x: pos.x, y: pos.y };

          const sim = simRefs.current[id];
          sim.set_dir(initialdir.x, initialdir.y);
          const dir = sim.get_dir();
          sim.step();
          const coords = sim.get_pos();

          if (coords) {
            targetsRef.current[id] = { x: coords[0], y: coords[1] };
            directionsRef.current[id] = { x: dir[0], y: dir[1] }
          }
          simRefs.current[id] = sim;
        }

        // perform the step for this ball
        let currTarget = targetsRef.current[id];
        let currDir = directionsRef.current[id];
        const sim = simRefs.current[id];

        if (!currTarget || !currDir || !sim) return;

        let remainingSpeed = pos.speed;
        let currX = pos.x;
        let currY = pos.y;
        let bounceFallback = MAX_BOUNCES_PER_FRAME;

        while (remainingSpeed > 0 && bounceFallback > 0) {
          if (!currTarget || !currDir) break;

          const distToWall = Math.hypot(currTarget.x - currX, currTarget.y - currY);

          if (remainingSpeed >= distToWall) {
            remainingSpeed -= distToWall;
            currX = currTarget.x;
            currY = currTarget.y;

            //dont trigger sound or edge highlight when hitting corner
            if (poly.vertices.some(point => Math.abs(point.x - currX) < VERTEX_EPS && Math.abs(point.y - currY) < VERTEX_EPS)) {
              ballMovingRef.current[id] = false;
              setBallMoving(prev => ({ //rerender
                ...prev,
                [id]: false
              }));
              delete targetsRef.current[id];
              delete directionsRef.current[id];
              remainingSpeed = 0;
              break;
            }

            const edgeId = sim.get_last_hit_edge();
            if (edgeId !== undefined) {
              audioManager.triggerEdgeHit(poly.id, edgeId);
              const edgeChar = String.fromCharCode(65 + edgeId);
              hitHistoryUpdates[id] = edgeChar; 
              edgeUpdates[poly.id] = { edgeIndex: edgeId, intensity: 1.0 };
              hasEdgeUpdates = true;
            }

            const nextDirArr = sim.get_dir();
            currDir = { x: nextDirArr[0], y: nextDirArr[1] };
            directionsRef.current[id] = currDir;
            dirUpdates[id] = currDir;

            sim.step();
            const nextPosArr = sim.get_pos();
            currTarget = { x: nextPosArr[0], y: nextPosArr[1] };
            targetsRef.current[id] = currTarget;

            bounceFallback--;
          } else {
            currX += remainingSpeed * currDir.x;
            currY += remainingSpeed * currDir.y;
            remainingSpeed = 0;
          }
        }

        positionsRef.current[id] = { x: currX, y: currY };
        nextBalls[id] = { ...pos, x: currX, y: currY };

        hasMoved = true;
        const currentTrail = trailsRef.current[id] || [];
        trailUpdates[id] = [...currentTrail, { x: currX, y: currY }].slice(-trailpositions);
        hasTrailUpdates = true;
      });

      // push all updates to React state
      if (hasMoved) {
        setBalls(nextBalls);
      }

      if (Object.keys(dirUpdates).length) {
        setBallDirection(prev => ({ ...prev, ...dirUpdates }));
      }

      if (hasTrailUpdates) {
        setTrails(prev => ({ ...prev, ...trailUpdates })); //clean reactivity instead of stacking for each ball
      }

      if (hasEdgeUpdates) {
        setLastHitEdges(edgeUpdates);
      }
      if (Object.keys(hitHistoryUpdates).length) {
        setHitHistory(prevHistory => {
          const nextHistory = { ...prevHistory };
          Object.entries(hitHistoryUpdates).forEach(([id, edgeId]) => {
            const currentStr = nextHistory[id] || "";
            const newStr = currentStr + edgeId;
            nextHistory[id] = newStr.length > 60 ? "..." + newStr.slice(-57) : newStr;
          });
          return nextHistory;
        });
      }

    }, 16);

    return () => clearInterval(interval);
  }, []);


  // initialised states for language generation
  const [maxLength, setMaxLength] = useState<number>(6);
  const [timeLimit, setTimeLimit] = useState<number>(20);
  const [generatedWords, setGeneratedWords] = useState<string[]>([]);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'list' | 'tree'>('list');
  const [filterLength, setFilterLength] = useState<number>(0);

  const handleGenerateLanguage = async () => {
    if (!selectedPolyId) return;

    // find the active simulation associated with the selected polygon
    const match = Object.entries(balls).find(([id]) => id.startsWith(selectedPolyId));
    if (!match) {
      console.warn("No active simulation found for this polygon.");
      return;
    }

    const [ballId] = match;
    const sim = simRefs.current[ballId];

    if (!sim) {
      console.error("SimAPI instance not found in simRefs.");
      return;
    }

    setIsGenerating(true);

    try {
      let m = document.getElementById("langMessage");
      if (m) {
        m.style.display = "none";
      }
      // small pause to yield back to UI main thread so loading icon can draw
      await new Promise(resolve => setTimeout(resolve, 10));
      // initialise with user-defined k (maxLength) and user-defined timeLimit
      sim.init_gen(maxLength, BigInt(timeLimit));

      let d = document.getElementById("langDisplay");
      if (d) {
        d.style.display = "flex";
      }
      // pull generated array values
      const words = sim.get_language();
      setGeneratedWords(words);
    } catch (error) {
      let m = document.getElementById("langMessage");
      if (m) {
        m.style.display = "flex";
      }
      let d = document.getElementById("langDisplay");
      if (d) {
        d.style.display = "none";
      }
      console.error("Error generating language bounds:", error);
    } finally {
      setIsGenerating(false);
    }
  };


  return (
    <ProjectManagerContext.Provider value={{
      polygons, setPolygons, selectedPolyId, setSelectedPolyId, balls, setBalls,
      ballDirection, setBallDirection, ballMoving, setBallMoving,
      selectedBallId, setSelectedBallId, originalBallPos, setOriginalBallPos,
      placingBall, setPlacingBall, hitHistory, setHitHistory, trails, setTrails, originalBallDirX, originalBallDirY,
      stageScale, setStageScale, stagePos, setStagePos,
      placingVertex, setPlacingVertex,
      lastHitEdges,
      onAddPolygon, onUpdatePolygon, onDeletePolygon, onUndoVertex, onAddPreset, placingPreset, setPlacingPreset, presetSides, setPresetSides, deleteBall,
      simRefs, handleImport, handleExport,
      handleToggleVisibility: toggleVisibility, warningDisplay, setWarningDisplay,
      maxLength, setMaxLength, timeLimit, setTimeLimit, generatedWords, setGeneratedWords,
      isGenerating, setIsGenerating, searchQuery, setSearchQuery, activeTab, setActiveTab, handleGenerateLanguage,
      filterLength, setFilterLength
    }}>
      {children}
    </ProjectManagerContext.Provider>
  );
};

//hook created so any module can access the global state easily
export const useProjectManager = () => {
  const context = useContext(ProjectManagerContext);
  if (!context) {
    throw new Error("useProjectManager must be used within a ProjectManagerProvider");
  }
  return context;
};

