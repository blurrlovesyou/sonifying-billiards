import React, {useRef, useEffect, useState, useMemo} from 'react';
import {Stage, Layer, Line, Circle, Text, Group, Shape} from 'react-konva';
import {isSelfIntersecting, renderGrid, clampStagePosition} from '../helpers/PolygonHelper';
import {useProjectManager} from './ProjectManager';

/**
 * Shared Konva Canvas
 *
 * This is the konva canvas that is shared accross modules
 * This way it doesnt rerender the same things twice
 * This shared canvas also has additinonal props which can differ depending on the selected module
 * @returns {SharedCanvas} which is (and should be) the only instance of the canvas in the project
 */

//viewstate for dimensoins in modules
export interface ViewState {
  stagePos: { x: number; y: number };
  stageScale: number;
  dimensions: { width: number; height: number };
  stageRef: React.RefObject<any>;
}

//these props are so modules can just inject their specific interactions depending on the module
// e.g. in PEM you can place ball/ move tool bar while in the sonification module you can only move around.
interface SharedCanvasProps {
  onStageClick?: (e: any, viewState: ViewState) => void;
  onPolyClick?: (polyId: string) => void;
  onCanvasMouseMove?: (e: React.MouseEvent<HTMLDivElement>, viewState: ViewState) => void;
  onCanvasMouseUp?: (e: React.MouseEvent<HTMLDivElement>, viewState: ViewState) => void;
  renderHtmlOverlays?: (viewState: ViewState) => React.ReactNode;
  renderKonvaOverlays?: (viewState: ViewState) => React.ReactNode;
}

const SharedCanvas: React.FC<SharedCanvasProps> = ({
  onStageClick,
  onPolyClick,
  onCanvasMouseMove,
  onCanvasMouseUp,
  renderHtmlOverlays,
  renderKonvaOverlays
}) => {

  const { //add all setters and consts needed from project manager here
    polygons, balls, placingBall, hitHistory, trails,
    stageScale, setStageScale, stagePos, setStagePos,
    warningDisplay, selectedPolyId, lastHitEdges
  } = useProjectManager();

  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<any>(null);
  //states for konva canvas
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });

  const [originColor, setOriginColor] = useState('#ff0000');
  const [vColor, setVColor] = useState('#00ff00');
  const [gridColor, setGridColor] = useState('#cccccc');

  //fetch colors only once, do not call .getPropertyValue() every render
  useEffect(() => {
    const rootStyle = getComputedStyle(document.documentElement);
    setOriginColor(rootStyle.getPropertyValue('--danger').trim());
    setVColor(rootStyle.getPropertyValue('--accent-color').trim());
    setGridColor(rootStyle.getPropertyValue('--grid-color').trim());
  }, []);

  const selectedColour = originColor;

  const viewState: ViewState = { stagePos, stageScale, dimensions, stageRef };

  useEffect(() => {
    if (!containerRef.current) return;

    const observeTarget = containerRef.current;
    const resizeObserver = new ResizeObserver((entries) => {
      requestAnimationFrame(() => {
        if (!entries.length) return;
        setDimensions({
          width: entries[0].contentRect.width,
          height: entries[0].contentRect.height,
        });
      });
    });

    resizeObserver.observe(observeTarget);
    return () => resizeObserver.disconnect();
  }, []);

  //zooming in and out of the canvas using the scrollwheel
  const handleZoom = (e: any) => {
    e.evt.preventDefault();
    const scaleBy = 1.1;
    const stage = e.target.getStage();
    const oldScale = stage.scaleX();
    const pointer = stage.getPointerPosition();

    const mousePointTo = {
      x: (pointer.x - stage.x()) / oldScale,
      y: (pointer.y - stage.y()) / oldScale,
    };

    let newScale = e.evt.deltaY < 0 ? oldScale * scaleBy : oldScale / scaleBy;

    const minScale = Math.max(dimensions.width, dimensions.height) / 25000;

    newScale = Math.max(newScale, minScale);
    setStageScale(newScale);

    const newPos = {
      x: pointer.x - mousePointTo.x * newScale,
      y: pointer.y - mousePointTo.y * newScale,
    };
    setStagePos(clampStagePosition(newPos.x, newPos.y, newScale, dimensions));
  };

  //zooming in and out on a mobile device:
  const lastDist = useRef<number>(0);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleNativeTouchStart = (e: TouchEvent) => {
      //if two fingers touch -> user is zooming on phone
      if (e.touches.length === 2) {
        const touch1 = e.touches[0];
        const touch2 = e.touches[1];
        lastDist.current = Math.hypot(touch2.clientX - touch1.clientX, touch2.clientY - touch1.clientY);
        
        const stage = stageRef.current;
        if (stage && stage.isDragging()) {
          stage.stopDrag();
        }
      }
    };

    const handleNativeTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2){
        e.preventDefault();
        const stage = stageRef.current;
        if (!stage) return;

        if (stage.isDragging()) { //stop dragging canvas logic when second finger hits screen
          stage.stopDrag();
        }

        const touch1 = e.touches[0];
        const touch2 = e.touches[1];
        const dist = Math.hypot(touch2.clientX - touch1.clientX, touch2.clientY - touch1.clientY);

        if (lastDist.current === 0) {
          lastDist.current = dist;
          return;
        }

        const scaleBy = dist / lastDist.current;
        lastDist.current = dist;
        const oldScale = stage.scaleX();
        const containerRect = container.getBoundingClientRect();

        //yada yada phone screen dimensions
        const midX = ((touch1.clientX + touch2.clientX) / 2) - containerRect.left;
        const midY = ((touch1.clientY + touch2.clientY) / 2) - containerRect.top;
        const mousePointTo = {x: (midX - stage.x()) / oldScale, y: (midY - stage.y()) / oldScale};

        const minScale = Math.max(dimensions.width, dimensions.height) / 25000;
        let newScale = oldScale * scaleBy;
        newScale = Math.max(newScale, minScale);
        setStageScale(newScale);
        const newPos = {x: midX - mousePointTo.x * newScale, y: midY - mousePointTo.y * newScale};
        setStagePos(clampStagePosition(newPos.x, newPos.y, newScale, dimensions));
      }
    };

    //reset when fingers lift of screen
    const handleNativeTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        lastDist.current = 0;
      }
    };

    //bypassing browser default prioritization
    container.addEventListener('touchstart', handleNativeTouchStart, { passive: true });
    container.addEventListener('touchmove', handleNativeTouchMove, { passive: false });
    container.addEventListener('touchend', handleNativeTouchEnd, { passive: true });

    return () => { //clean up
      container.removeEventListener('touchstart', handleNativeTouchStart);
      container.removeEventListener('touchmove', handleNativeTouchMove);
      container.removeEventListener('touchend', handleNativeTouchEnd);
    };
  }, [dimensions, stageScale, stagePos, setStageScale, setStagePos]);

  //MEMOIZE GRID LINES
  const gridLines = useMemo(
    () => renderGrid(stagePos, stageScale, dimensions, gridColor),
    [stagePos, stageScale, dimensions, gridColor]
  );

  //MEMOIZE INTERSECTION STATES
  const intersectionMap = useMemo(() => {
    const map: Record<string, boolean> = {};
    for (const poly of polygons) {
      map[poly.id] = isSelfIntersecting(poly.vertices);
    }
    return map;
  }, [polygons]);

  const anyIntersecting = useMemo(
    () => Object.values(intersectionMap).some(Boolean),
    [intersectionMap]
  );

  return (
    <div
      ref={containerRef}
      className="canvas"
      style={{ touchAction: 'none' }}
      //parse mouse events up to the module so it can handle specific elements such as tool bars (or placing balls)
      onMouseMove={(e) => onCanvasMouseMove?.(e, viewState)}
      onTouchMove={(e) => {
        if (e.touches.length > 1) return;
        const touch = e.touches[0];
        if (touch) {
          const mock = {  //mock of MouseMove object
            ...e,
            movementX: 0,
            movementY: 0,
          } as any;
          onCanvasMouseMove?.(mock, viewState);
        }
      }}
      onMouseUp={(e) => onCanvasMouseUp?.(e, viewState)}
      onTouchEnd={(e) => {
        if (e.touches.length > 0) return;
        onCanvasMouseUp?.(e as any, viewState);
      }}
    >
      {/*module specific HTML overlays like the toolbar go here */}
      {renderHtmlOverlays?.(viewState)}

      {/* intersection warning overlay */}
      {anyIntersecting && (
        <div className="canvas-warning">
          Intersection Warning: Check geometry!
        </div>
      )}


      {/* warning when editing with polygon with ball inside */ }
      {warningDisplay && (<div className="canvas-warning">
          Can't edit polygon with ball inside it!
      </div>)}

      {/* axis indicators */}
      <div style={{ position: 'absolute', bottom: 20, left: 20, zIndex: 10, pointerEvents: 'none' }}>
        <svg width="100" height="100" style={{ overflow: 'visible' }}>
          <defs>
            <marker id="arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#888" />
            </marker>
          </defs>

          {/* x axis */}
          <line x1="10" y1="50" x2="50" y2="50" stroke="#888" strokeWidth="2" markerEnd="url(#arrow)" />
          <text x="58" y="54" fill="#888" fontFamily="sans-serif" fontWeight="bold" fontSize="14">X</text>

          {/* y axis */}
          <line x1="10" y1="50" x2="10" y2="10" stroke="#888" strokeWidth="2" markerEnd="url(#arrow)" />
          <text x="5" y="0" fill="#888" fontFamily="sans-serif" fontWeight="bold" fontSize="14">Y</text>
        </svg>
      </div>

      {dimensions.width > 0 && dimensions.height > 0 && (
        <Stage
          ref={stageRef}
          width={dimensions.width}
          height={dimensions.height}
          draggable={!placingBall}
          scaleX={stageScale}
          scaleY={stageScale}
          x={stagePos.x}
          y={stagePos.y}
          onWheel={handleZoom}
          dragBoundFunc={(pos) => clampStagePosition(pos.x, pos.y, stageScale, dimensions)}
          onDragMove={(e) => setStagePos({x: e.target.x(), y: e.target.y()})}
          onClick={(e) => onStageClick?.(e, viewState)}
          onTap={(e) => onStageClick?.(e, viewState)}
        >
          {/* layer 1 - grid and overlays */}
          <Layer>
            {gridLines}
            {/* origin indicator */}
            <Group x={0} y={0}>
              {/* thicker axis layout lines */}
              <Line points={[-25000, 0, 25000, 0]} stroke="#b0b0b0" strokeWidth={2 / stageScale} />
              <Line points={[0, -25000, 0, 25000]} stroke="#b0b0b0" strokeWidth={2 / stageScale} />

              {/* centre dot */}
              <Circle x={0} y={0} radius={6 / stageScale} fill={originColor} />
              <Text
                x={10 / stageScale}
                y={10 / stageScale}
                text="(0, 0)"
                fontSize={14 / stageScale}
                fill={originColor}
                fontStyle="bold"
              />
            </Group>
          </Layer>

          {/* layer 2 - polygon rendering */}
          <Layer>
            {polygons.map((poly) => {
              // only render if visible
              if (poly.isVisible === false) return null;

              const intersecting = intersectionMap[poly.id];

              const activeColour = intersecting ? "#93000080" : `${poly.colour}80`;
              const polyPoints = poly.vertices.flatMap(v => [v.x, v.y]);

              const hit = lastHitEdges[poly.id];

              return (
                <Group key={poly.id}>
                  <Line
                    points={polyPoints}
                    stroke={"2f2f2f"}
                    strokeWidth={poly.edgeRenderingSize / stageScale} //edge size
                    closed={true}
                    fill={poly.vertices.length > 2 ? activeColour : undefined}

                    onClick={() => {
                      if (!placingBall) {
                        onPolyClick?.(poly.id);
                      }
                    }}
                    onTap={() => {
                      if (!placingBall) {
                        onPolyClick?.(poly.id);
                      }
                    }}
                    onMouseEnter={(e) => {
                      const container = e.target.getStage()?.container();
                      if (container) container.style.cursor = 'pointer';
                    }}
                    onMouseLeave={(e) => {
                      const container = e.target.getStage()?.container();
                      if (container) container.style.cursor = placingBall ? 'crosshair' : 'default';
                    }}
                  />

                  {/* last hit edge highlight overlay */}
                  {hit && hit.intensity > 0 && poly.vertices.length >= 3 && (() => {
                    const p1 = poly.vertices[hit.edgeIndex];
                    // wrap around if the last edge connects to vertex 0
                    const p2 = poly.vertices[(hit.edgeIndex + 1) % poly.vertices.length];

                    // guard if vertices are removed
                    if (!p1 || !p2) return null;

                    return (
                      <Line
                        points={[p1.x, p1.y, p2.x, p2.y]}
                        stroke="#ffffff"
                        strokeWidth={(poly.edgeRenderingSize + 4) / stageScale} // slightly thicker to look like a glow
                        opacity={hit.intensity}
                        lineCap="round"
                        listening={false}
                      />
                    );
                  })()}

                  {poly.vertices.map((v, i) => (
                    <Circle
                      key={i}
                      x={v.x}
                      y={v.y}
                      radius={poly.vertexRenderingSize / stageScale} //vertex size
                      fill={selectedPolyId == poly.id ? selectedColour : vColor}
                    />
                  ))}
                </Group>
              );
            })}
          </Layer>

          {/* layer 3 - balls */}
          <Layer>
            {/* trails */}
            {Object.entries(trails).map(([id, trail]) => {
              const poly = polygons.find(p => id.startsWith(p.id));
              if (trail.length < 2 || !poly || poly.isVisible === false) return null;

              const colour = balls[id]?.colour || '#000000';
              const maxRadius = poly.ballRadiusSize * 0.75;

              return (
                //use a shape instead of 50 seperate line segments
                <Shape
                  key={id}
                  listening={false} //for performance
                  sceneFunc={(context, _) => {
                    context.save();
                    const steps = 10; //resolution of trail (can be changed depending on performance needs)
                    const segmentsPerStep = Math.floor(trail.length / steps);

                    for (let step = 0; step < steps; step++) {
                      const progress = (step + 1) / steps;
                      const start = step * segmentsPerStep;
                      const end = Math.min(start + segmentsPerStep + 1, trail.length);

                      context.beginPath();
                      context.moveTo(trail[start].x, trail[start].y);
                      for (let i = start + 1; i < end; i++) {
                        context.lineTo(trail[i].x, trail[i].y);
                      }
                      context.lineWidth = Math.max(0.1, maxRadius * progress);
                      context.globalAlpha = 0.5 * progress;
                      context.strokeStyle = colour;
                      context.lineCap = 'round';
                      context.lineJoin = 'round';
                      context.stroke();
                    }
                    context.restore();
                  }}
                />
              );
            })}

            {/* balls */}
            {Object.entries(balls).map(([id, pos]) => {
              const poly = polygons.find(p => id.startsWith(p.id));

              if (!poly || poly.isVisible === false) return null;

              return (
                <Circle
                  key={id}
                  x={pos.x}
                  y={pos.y}
                  radius={poly.ballRadiusSize/stageScale}
                  fill={pos.colour || "black"}
                  listening={false}
                />
              );
            })}
          </Layer>

          {/*module specific Konva overlay elements like the ball on the cursor when placing a ball go here */}
          <Layer>
            {renderKonvaOverlays?.(viewState)}
          </Layer>
        </Stage>
      )}

      {/*log for word generation*/}
      <div className="hit-history-console">
        {Object.entries(hitHistory).length === 0 && (
          <span className="console-placeholder">...</span>
        )}

        {Object.entries(hitHistory).map(([id, historyStr]) => {
          const parentPoly = polygons.find(p => id.startsWith(p.id));
          const polyLabel = parentPoly?.label;
          const ballLabel = balls[id]?.label;

          return (
            <div key={id} className="console-row">
              <span className="console-label">{polyLabel} - {ballLabel}:</span>
              <span className="console-stream">{historyStr}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default SharedCanvas;