import React, {useState, useRef} from 'react';
import {Circle, Line} from 'react-konva';
import './PolygonEditorModule.css';
import {handleAddVertex, handleAddVector, getPresetVertices} from '../helpers/PolygonHelper';
import {getAllBalls, handleAddBallCoord, handleAddBallVector, ballInActivePolygon} from '../helpers/BallHelper';
import {audioManager} from "../audio/AudioManager";
import { useProjectManager } from '../components/ProjectManager';
import SharedCanvas, { type ViewState } from '../components/SharedCanvas';

/**
 * Polygon Editor Module
 *
 * This is the "main module", which is the default selected module. This Module allows for:
 * 1. Global navigation of the shared canvas
 * 2. Create new polygons
 *    - By placing vertices manually, by coordinates or by vector input
 *    - By placing preset shapes (e.g. Triangle, Square, Regular N-gons)
 * 3. Edit polygon settings
 * 4. Place Balls
 * 5. Edit ball settings
 * @returns {{ Sidebar: React.FC, Main: React.FC }} where the sidebar has all the settings, and the main part is an extenstion of SharedCanvas.tsx
 */


const evaluateAngleExpression = (inputStr: string, unitMode: 'degrees' | 'radians'): number => {
  try {
    let sanitized = inputStr
      .toLowerCase()
      .replace(/π|pi/g, `(${Math.PI})`)
      .replace(/e/g, `(${Math.E})`)
      .replace(/√\(([^)]+)\)/g, 'Math.sqrt($1)')
      .replace(/([0-9a-z.πe)]+)\s*\^\s*([0-9a-z.πe)]+)/g, 'Math.pow($1, $2)');

    let result = new Function(`return ${sanitized}`)();
    if (isNaN(result)) return 0;

    //convert to degrees if caluclated in radians mode
    if (unitMode === 'radians') {
      result = result * (180 / Math.PI);
    }
    return result;
  } catch (error) {
    return 0;
  }
};

//sidebar changes depending on what polygon is selected (poly1 has different values then poly2)
const Sidebar: React.FC = () => {
  const { //add all setters and consts needed from project manager here
    polygons, selectedPolyId, onUpdatePolygon, onDeletePolygon, onUndoVertex, onAddPolygon, setSelectedPolyId, 
    simRefs, 
    balls, setBalls, deleteBall, ballDirection, setBallDirection, ballMoving, setBallMoving,
    selectedBallId, setSelectedBallId, originalBallPos, setOriginalBallPos, originalBallDirX, originalBallDirY, setHitHistory,
    setWarningDisplay
  } = useProjectManager();

  const selectedPolygon = polygons.find(p => p.id === selectedPolyId);

  // states for expanding and closing subsections of sidebar
  type OpenSection = 'poly' | 'transform' | 'ball' | null;
  const [openSection, setOpenSection] = useState<OpenSection>('ball');

  // states for coordinate input
  const [inputX, setInputX] = useState<number | string>("");
  const [inputY, setInputY] = useState<number | string>("");

  // states for vector input
  const [vecLength, setVecLength] = useState<number | string>("");
  const [vecAngleStr, setVecAngleStr] = useState<string>("");
  const [angleUnit, setAngleUnit] = useState<'degrees' | 'radians'>('degrees');
  const angleInputRef = useRef<HTMLInputElement>(null);
  const appendSymbol = (symbol: string) => {
    setVecAngleStr(prev => prev + symbol);
    if (angleInputRef.current) {
      angleInputRef.current.focus();
    }
  };

  // states for ball coordinate input
  const [inputBallX, setInputBallX] = useState<number | string>("");
  const [inputBallY, setInputBallY] = useState<number | string>("");

  //states for ball vector input
  const [ballVecLength, setBallVecLength] = useState<number | string>("");
  const [ballVecAngle, setBallVecAngle] = useState<number | string>("");

  if (!selectedPolygon) {
    return (
      <div className="sidebar-container" id="addPolygonBtn"> 
        <button id ="newPolygonBtn" className="btn btn-primary" onClick={() => {
          onAddPolygon();
          setOpenSection('transform'); 
        }}>
          + Create New Polygon
        </button>

        <label>Start/Stop All Balls</label>

        {/* Launch all ball button */}
        <div id = "allBallButton" className="horz">
          <button className="btn btn-secondary" onClick= { () =>
            Object.entries(balls).forEach(([id, _]) => {
              if(ballDirection[id]){ setBallMoving(prev => ({
                ...prev,
                [id]: true
              }));
              }
            })
          }>Start</button>
          <button className="btn btn-secondary" onClick= { () =>
            Object.entries(balls).forEach(([id, _]) => {
              if(ballDirection[id]){ setBallMoving(prev => ({
                ...prev,
                [id]: false
              }));
              }
            })
          }>Stop</button>

          <button className="btn btn-secondary" onClick={() => {
            if (!originalBallPos) return;

            Object.keys(balls).forEach((id) => {
              setHitHistory(prev => {
                const nextHistory = { ...prev };
                delete nextHistory[id];
                return nextHistory;
              });

              setBallMoving(prev => ({ ...prev, [id]: false }));

              if (originalBallPos[id]) {
                setBalls(prev => ({
                  ...prev,
                  [id]: {
                    ...prev[id],
                    x: originalBallPos[id].x,
                    y: originalBallPos[id].y
                  }
                }));
              }

              const dirX = originalBallDirX.current[id];
              const dirY = originalBallDirY.current[id];
              if (dirX !== undefined && dirY !== undefined && dirX !== "" && dirY !== "") {
                setBallDirection(prev => ({
                  ...prev,
                  [id]: { 
                    x: dirX as number,
                    y: dirY as number
                  }
                }));
              }

              if (simRefs.current && simRefs.current[id] && typeof simRefs.current[id].reset === 'function') {
                simRefs.current[id].reset();
              }
            });
          }}>Reset</button>
        </div>

        <hr />
        <p className="empty-text" id="no-polygon-text" style={{ marginBottom: '20px' }}>
          No polygon selected...
        </p>
      </div>
    );
  }

  return (
    <div className="sidebar-container"id="sidebar">
      {/* polygon addition */}
      <button onClick={() => {
          onAddPolygon();
          setOpenSection('transform'); 
        }}  id = "addPolygonBtn" className="btn btn-primary">
        + Create New Polygon
      </button>
      
      <label>Start/Stop All Balls</label>

      {/* Launch all ball button */}
      <div id = "allBallButton" className="horz">
        <button className="btn btn-secondary" onClick= { () =>
          Object.entries(balls).forEach(([id, _]) => {
            if(ballDirection[id]){ setBallMoving(prev => ({
              ...prev,
              [id]: true
            }));
            }
          })
        }>Start</button>
        <button className="btn btn-secondary" onClick= { () =>
          Object.entries(balls).forEach(([id, _]) => {
            if(ballDirection[id]){ setBallMoving(prev => ({
              ...prev,
              [id]: false
            }));
            }
          })
        }>Stop</button>

        <button className="btn btn-secondary" onClick={() => {
          if (!originalBallPos) return;

          Object.keys(balls).forEach((id) => {
            setHitHistory(prev => {
              const nextHistory = { ...prev };
              delete nextHistory[id];
              return nextHistory;
            });

            setBallMoving(prev => ({ ...prev, [id]: false }));

            if (originalBallPos[id]) {
              setBalls(prev => ({
                ...prev,
                [id]: {
                  ...prev[id],
                  x: originalBallPos[id].x,
                  y: originalBallPos[id].y
                }
              }));
            }

            const dirX = originalBallDirX.current[id];
            const dirY = originalBallDirY.current[id];
            if (dirX !== undefined && dirY !== undefined && dirX !== "" && dirY !== "") {
              setBallDirection(prev => ({
                ...prev,
                [id]: { 
                  x: dirX as number,
                  y: dirY as number
                }
              }));
            }

            if (simRefs.current && simRefs.current[id] && typeof simRefs.current[id].reset === 'function') {
              simRefs.current[id].reset();
            }
          });
        }}>Reset</button>
      </div>

      <hr />

      {/* header row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center'}} id="sidebar-header-row">
        <h2 style={{ margin: 0 }}>{selectedPolygon.label}</h2>
        <button
          onClick={() => setSelectedPolyId(null)}
          className="btn btn-secondary btn-inline"
          id="deselect-button"
        >
          Deselect
        </button>
      </div>

      <button className="btn btn-danger" onClick={() => onDeletePolygon(selectedPolygon.id)} id="delete-polygon-button">
        Delete Polygon
      </button>

      <hr />

      <div>
        <h4 
          role="button" //this tells voic over control that its a button
          tabIndex={0} //this is to allow tabbing interaction
          onClick={() => setOpenSection(openSection === 'poly' ? null : 'poly')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setOpenSection(openSection === 'poly' ? null : 'poly');
            }
          }}
          id="poly-settings-header"
          className="collapsible-header"
        >
          <span className={`arrow ${openSection === 'poly' ? 'open' : ''}`}>{"▶\uFE0E"}</span>
          Polygon Settings
        </h4>
        {openSection === 'poly' && (
          <div id = "polygonSettings" className="section-content">
            <div className="horzNoSpace">
              <label className="poly-description">Description: </label>
              <p> {selectedPolygon.description} </p>
            </div>

            <div className="slider">
              <div className="horz">
                <label>Edge Thickness: </label>
                <p>{selectedPolygon.edgeRenderingSize}</p>
              </div>
              <input id = "edgeThickness" type="range" min="1" max="30" value={selectedPolygon.edgeRenderingSize} onChange = {(e) => onUpdatePolygon(selectedPolygon.id, {edgeRenderingSize: e.target.valueAsNumber | 5 })} />
            </div>

            <div className="slider">
              <div className="horz">
                <label>Vertex Size: </label>
                <p>{selectedPolygon.vertexRenderingSize}</p>
              </div>
              <input id = "vertexSize" type="range" min="1" max="30" value={selectedPolygon.vertexRenderingSize} onChange = {(e) => onUpdatePolygon(selectedPolygon.id, {vertexRenderingSize: e.target.valueAsNumber | 5 })} />
            </div>

            <div className="horz">
              <label>Fill Colour: </label>
              <input
                type="color"
                value={selectedPolygon.colour}
                onChange={(e) => onUpdatePolygon(selectedPolygon.id, { colour: e.target.value })}
                id="fill-colour-picker"
              />
            </div>
          </div>
        )}
      </div>

      <hr />


      <div>
        <h4 
          role="button" //this tells voic over control that its a button
          tabIndex={0} //this is to allow tabbing interaction
          onClick={() => setOpenSection(openSection === 'transform' ? null : 'transform')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setOpenSection(openSection === 'transform' ? null : 'transform');
            }
          }}
          className="collapsible-header" 
          id = "vertex-settings"
        >
          <span className={`arrow ${openSection === 'transform' ? 'open' : ''}`}>{"▶\uFE0E"}</span>
          Polygon Vertex Input & Overview
        </h4>
        {openSection === 'transform' && (
          <div className="section-content">
            {/* coordinate input */}
            <section id = "xyVertexAddition" className="vertex-controls">
              <label>Add Vertex (Coordinate)</label>
              <div className="input-row">
                <input
                  id="vertex-input-x"
                  type="number"
                  step="any"
                  value={inputX}
                  onChange={e => setInputX(e.target.value)}
                  placeholder="X"
                />
                <input
                  id="vertex-input-y"
                  type="number"
                  step="any"
                  value={inputY === "" ? "" : Number(inputY) * -1}
                  onChange={e => setInputY(e.target.value === "" ? "" : (Number(e.target.value) * -1).toString())}
                  placeholder="Y"
                />
              </div>
              <button
                className="btn btn-secondary"
                id="add-vertex-button-coord"
                onClick={() => {
                  if(Object.values(balls).some((ball) => ballInActivePolygon(ball.x, ball.y, selectedPolygon))){
                    setWarningDisplay(true);
                    return;
                  };
                  handleAddVertex(selectedPolygon, inputX || 0, inputY || 0, onUpdatePolygon);
                }}
              >Add Point</button>
            </section>
            
            <hr/>

            {/* vector input */}
            <section id="vectorAddition" className="vertex-controls">
              <label>Add Vertex (Vector)</label>
              
              {/*switch between radians and degrees*/}
              <div style={{ display: 'flex', alignItems: 'center', marginBottom: '10px', gap: '8px' }}>
                <p style={{color: angleUnit === 'degrees' ? 'inherit' : 'var(--text-muted)'}}>Deg (°)</p>
                <label className="switch" style={{ position: 'relative', display: 'inline-block', width: '34px', height: '18px' }}>
                  <input 
                    type="checkbox" 
                    checked={angleUnit === 'radians'} 
                    onChange={() => setAngleUnit(prev => prev === 'degrees' ? 'radians' : 'degrees')}
                    style={{ opacity: 0, width: 0, height: 0 }}
                  />
                  <span className="slider" style={{ //switch
                    position: 'absolute', cursor: 'pointer', top: 0, left: 0, right: 0, bottom: 0,
                    backgroundColor: angleUnit === 'radians' ? 'var(--accent-color)' : '#7e7e7e', borderRadius: '18px', transition: '0.2s'
                  }}>
                    <span style={{ //ball of switch
                      position: 'absolute', height: '12px', width: '12px', left: '3px', bottom: '3px',
                      backgroundColor: 'white', borderRadius: '50%', transition: '0.2s',
                      transform: angleUnit === 'radians' ? 'translateX(16px)' : 'translateX(0)'
                    }} />
                  </span>
                </label>
                <p style={{color: angleUnit === 'radians' ? 'inherit' : 'var(--text-muted)'}}>Rad</p>
              </div>

              {/*length and angle inputs*/}
              <div className="input-row" style={{ display: 'flex', gap: '10px'}}>
                <div className="input-stack" style={{ flex: 1 }}>
                  <p>Length</p>
                  <input id="vertex-input-length" type="number" step="any" value={vecLength} onChange={e => setVecLength(e.target.value)} placeholder="L"/>
                </div>
                <div className="input-stack" style={{ flex: 2 }}>
                  <p>Angle ({angleUnit === 'degrees' ? '°' : 'rad'})</p>
                  <input 
                    ref={angleInputRef}
                    id="vertex-input-angle" 
                    type="text" 
                    value={vecAngleStr} 
                    onChange={e => setVecAngleStr(e.target.value)} 
                    placeholder={angleUnit === 'degrees' ? "e.g. 45 or 180-30" : "e.g. 2 * π or π / 4"}
                  />
                </div>
              </div>

              {/*math pad shrotcuts*/}
              <div className="math-shortcuts" style={{ display: 'flex', gap: '5px'}}>
                {angleUnit === 'radians' && (
                  <>
                    <button type="button" className="btn btn-secondary" onClick={() => appendSymbol('π')}>π</button>
                    <button type="button" className="btn btn-secondary" onClick={() => appendSymbol('e')}>e</button>
                  </>
                )}
                <button type="button" className="btn btn-secondary" onClick={() => appendSymbol('^2')}>^2</button>
                <button type="button" className="btn btn-secondary" onClick={() => appendSymbol('√(')}>√()</button>
              </div>

              <button 
                className="btn btn-secondary"
                id="add-vertex-button-vec"
                onClick={() => {
                  if(Object.values(balls).some((ball) => ballInActivePolygon(ball.x, ball.y, selectedPolygon))){
                    setWarningDisplay(true);
                    return;
                  };
                  const parsedAngle = evaluateAngleExpression(vecAngleStr, angleUnit);
                  const flippedAngle = parsedAngle * -1;
                  handleAddVector(selectedPolygon, flippedAngle, Number(vecLength) || 0, onUpdatePolygon);
                }}
              >Add Vector Step</button>
            </section>
            <hr />

            <section className="vertex-list-section" id="vertex-list-section">
              <label>Current Vertices</label>
              <div className="vertex-list-box">
                {selectedPolygon.vertices?.length === 0 ? (
                  <p className="empty-text">No vertices added yet.</p>
                ) : (
                  <ul className="vertex-list">
                    {selectedPolygon.vertices?.map((v, i) => (
                      <li key={i}>
                        <span className="vertex-index">{i + 1}.</span>
                        {/* div by 100 to show the user inputs */}
                        X: {v.x / 100} | Y: {(v.y / 100) * -1}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            {/* actions (undo/delete) */}
            <section className="action-buttons">
              <button className="btn btn-secondary" id="undo-vertex-button" onClick={() => {
                if(Object.values(balls).some((ball) => ballInActivePolygon(ball.x, ball.y, selectedPolygon))){
                  setWarningDisplay(true);
                  return;
                }
                onUndoVertex(selectedPolygon.id);
              }}>
                Undo Last Point
              </button>
            </section>
          </div>
        )}
      </div>

      <hr />




      <div>
        <h4 
          role="button" //this tells voic over control that its a button
          tabIndex={0} //this is to allow tabbing interaction
          onClick={() => setOpenSection(openSection === 'ball' ? null : 'ball')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setOpenSection(openSection === 'ball' ? null : 'ball');
            }
          }}
          className="collapsible-header" id="ball-settings1"
        >
          <span className={`arrow ${openSection === 'ball' ? 'open' : ''}`} id="ball-settings">{"▶\uFE0E"}</span>
          Ball Settings
        </h4>
        {openSection === 'ball' && (
          <div className="section-content">
            {/* coordinate ball input */}
            <section id = "ballSettings" className="vertex-controls">
              <label>Add Point Mass (Coordinate)</label>
              <div className="input-row">
                <div className="input-stack">
                  <input
                    id="ball-input-x"
                    type="number"
                    step="any"
                    value={inputBallX}
                    onChange={e => setInputBallX(e.target.value)}
                    placeholder="X"
                  />
                </div>
                <div className="input-stack">
                  <input
                    id="ball-input-y"
                    type="number"
                    step="any"
                    value={inputBallY === "" ? "" : Number(inputBallY) * -1}
                    onChange={e => setInputBallY(e.target.value === "" ? "" : (Number(e.target.value) * -1).toString())}
                    placeholder="Y"
                  />
                </div>
              </div>
              <button className="btn btn-secondary" id="add-ball-button"
                onClick={() => handleAddBallCoord(inputBallX || 0, inputBallY || 0, balls, setBalls,selectedPolygon,
                  setOriginalBallPos, setSelectedBallId, originalBallDirX, originalBallDirY, simRefs)}>
                  Add Ball</button>
            </section>

            {/* vector ball input */}
            <section id = "ballVectorSettings" className="vertex-controls">
              <label>Add Point Mass (Vector)</label>
              <div className="input-row">
                <div className="input-stack">
                  <p>Length</p>
                  <input id="ball-input-length" type="number" step="any" value={ballVecLength} onChange={e => setBallVecLength(e.target.value)} placeholder="L"/>
                </div>
                <div className="input-stack">
                  <p>Angle (°)</p>
                  <input id="ball-input-angle" type="number" step="any" value={ballVecAngle} onChange={e => setBallVecAngle(e.target.value)} placeholder="α"/>
                </div>
              </div>
              <button className="btn btn-secondary" onClick={() => {
                const flippedBallAngle = (Number(ballVecAngle) || 0) * -1;
                handleAddBallVector(ballVecLength || 0,
                  flippedBallAngle,
                  balls,
                  setBalls,
                  selectedPolygon,
                  setOriginalBallPos,
                  setSelectedBallId,
                  originalBallDirX,
                  originalBallDirY,
                  simRefs)
              }}>Add Ball</button>
            </section>

            <hr />


            {/* ball options */}
            <section>
              <label>Select Ball</label>
              <select id = "ballSelector"
                value={selectedBallId?? "No Ball Selected"}
                onChange={(e) => setSelectedBallId(e.target.value)}>
                <option value="">Select a ball</option>

                {getAllBalls(balls)
                  .filter(([id]) => id.startsWith(selectedPolyId ? selectedPolyId : ""))
                  .map(([id]) => {
                    const ballData = balls[id];

                    return (
                      <option key={id} value={id}>
                        {ballData?.label ?? "Unknown Ball"}
                      </option>
                    );
                  })}
              </select>
              {selectedBallId ? (
                <div>
                  <label> Ball Direction </label>

                  <div id = "ballDirectioner" className="input-row">
                    <input
                      type="number"
                      value={originalBallDirX.current[selectedBallId] ?? ""}
                      placeholder="X"
                      id="ball-input-dir-x"
                      onChange={e => {
                        setBallDirection(prev => ({
                          ...prev,
                          [selectedBallId]: { ...(prev[selectedBallId] ?? { x: 0, y: 0 }), x: e.target.value as any}
                        }));
                        originalBallDirX.current[selectedBallId] = e.target.value == "" ? "" : e.target.value;
                      }
                      }
                    />
                    <input
                      type="number"
                      id = "ball-input-dir-y"
                      value={
                        originalBallDirY.current[selectedBallId] === "" || originalBallDirY.current[selectedBallId] === undefined
                          ? ""
                          : Number(originalBallDirY.current[selectedBallId]) * -1
                      }placeholder="Y"
                      onChange={e => {
                        const val = e.target.value === "" ? "" : Number(e.target.value) * -1;
                        setBallDirection(prev => ({
                          ...prev,
                          [selectedBallId]: { ...(prev[selectedBallId] ?? { x: 0, y: 0 }), y: val as any }
                        }));
                        originalBallDirY.current[selectedBallId] = val as any;
                      }}
                    />
                    <input
                      type="number"
                      placeholder="Angle (°)"
                      value={(() => {
                        const dx = Number(originalBallDirX.current[selectedBallId]) || 0;
                        const dy = Number(originalBallDirY.current[selectedBallId]) || 0;
                        if (dx === 0 && dy === 0) return "";

                        // Calculate angle from vectors, flipped y so up is 90 deg
                        let angle = Math.atan2(dy * -1, dx) * (180 / Math.PI);
                        if (angle < 0) angle += 360;
                        return Math.round(angle * 100) / 100;
                      })()}
                      onChange={e => {
                        if (e.target.value === "") return;
                        const angleDeg = Number(e.target.value);
                        const angleRad = angleDeg * (Math.PI / 180);

                        // Convert angle back to direction vectors
                        const newX = Math.cos(angleRad);
                        const newY = -Math.sin(angleRad); // Reflip y for internal coordinates

                        setBallDirection(prev => ({
                          ...prev,
                          [selectedBallId]: { x: newX, y: newY }
                        }));
                        originalBallDirX.current[selectedBallId] = newX as any;
                        originalBallDirY.current[selectedBallId] = newY as any;
                      }}
                    />
                  </div>

                  <div className="horz">
                    <button id ="startStopBtn" className="btn btn-secondary" onClick={() => {
                      const dirX = originalBallDirX.current[selectedBallId];
                      const dirY = originalBallDirY.current[selectedBallId];
                      if (dirX === "" || dirX === undefined || dirY === "" || dirY === undefined) return;
                      if (dirX === 0 && dirY === 0) return;
                      setBallMoving(prev => ({ ...prev, [selectedBallId]: !prev[selectedBallId] }));
                    }}>
                      {ballMoving[selectedBallId] ? 'Stop' : 'Start'}
                    </button>
                    <button id = "ballResetBtn" className="btn btn-secondary" onClick={() => {
                      if (!originalBallPos || !selectedBallId) return;
                      setHitHistory(prev => {
                        const x = prev;
                        delete x[selectedBallId];
                        return x;
                      });
                      setBallMoving(prev => ({ ...prev, [selectedBallId]: false }));
                      setBalls(prev => ({
                        ...prev,
                        [selectedBallId]:{
                          ...prev[selectedBallId],
                          x: originalBallPos[selectedBallId]!.x,
                          y: originalBallPos[selectedBallId]!.y
                        }
                      }))
                      const dirX = originalBallDirX.current[selectedBallId] as number;
                      const dirY = originalBallDirY.current[selectedBallId] as number;
                      setBallDirection(prev => ({
                        ...prev,
                        [selectedBallId]:{
                          x: dirX,
                          y: dirY
                        }
                      }))
                      simRefs.current[selectedBallId].reset();
                      }}>
                        {'Reset'}
                    </button>
                  </div>
                  <div id = "ballSliders">
                    <div className="slider">
                      {/* sliders */}
                      { selectedBallId && balls[selectedBallId!] && (<div className="slider">
                        <div className="horz" id="ball-speed-slider">
                          <label>Ball Speed: </label>
                          <p>{balls[selectedBallId!].speed}</p>
                        </div>
                        <input type="range" min="0.1" max="10" step="0.01" value = {balls[selectedBallId!].speed}  onChange={e => setBalls(prev => ({
                          ...prev,
                          [selectedBallId!]: {
                            ...prev[selectedBallId!],
                            speed: Number(e.target.value)
                          }
                        }))}/>
                      </div>) }

                      <hr />

                      <div className="horz">
                        <label>Ball Colour: </label>
                        <input
                          className ="colourPicker"
                          id="ball-colour-picker"
                          type="color"
                          value={balls[selectedBallId!]?.colour || '#000000'}
                          onChange={(e) => setBalls(prev => ({
                            ...prev,
                            [selectedBallId!]: { ...prev[selectedBallId!], colour: e.target.value}
                          }))}
                        />
                      </div>


                      <div className="slider">
                        <div className="horz" id="ball-size-slider">
                          <label>Ball Size: </label>
                          <p> {selectedPolygon.ballRadiusSize}</p>
                        </div>
                        <input id = "ballSize" type="range" min="1" max="30" defaultValue= "5"  onChange={(e) => onUpdatePolygon(selectedPolygon.id, {ballRadiusSize: e.target.valueAsNumber}) }/>
                      </div>
                    </div>

                    <hr />

                    <button className="btn btn-danger" id="delete-ball-button"
                      onClick={() => {
                        if (selectedBallId) {
                          deleteBall(selectedBallId);
                          setSelectedBallId(null);
                        }
                      }}>
                    Delete Ball
                    </button>
                  </div>
                </div>
              ) : <div className="empty-text">No ball selected...</div>}
            </section>
          </div>
        )}
           
      </div>

    </div>

  );

};


/**
 * The main component makes use of the fucntions from project manager and uses the shared canvas
 * @returns the main canvas component for the PEM
 */
const Main: React.FC = () => {
  const { //add all setters and consts needed from project manager here
    polygons, selectedPolyId, onUpdatePolygon, onAddPreset, setSelectedPolyId,
    balls, setBalls, setOriginalBallPos, setSelectedBallId,
    placingBall, setPlacingBall,
    placingVertex, setPlacingVertex,
    simRefs, handleExport,
    placingPreset, setPlacingPreset, presetSides, setPresetSides,
    originalBallDirX, originalBallDirY,
    setWarningDisplay
  } = useProjectManager();

  //only relevant in PEM, so its here and not in SharedCanvas.tsx
  const [cursorPos, setCursorPos] = useState<{ x: number, y: number } | null>(null); // changed to fallback to null to not leave the cursor position at last mouse click
  const [toolbarPos, setToolbarPos] = useState({ x: 10, y: 10 });
  const [isDraggingToolbar, setIsDraggingToolbar] = useState(false);

  const selectedPolygon = polygons.find(p => p.id === selectedPolyId);

  //mouse click on main canvas/ either place ball or add vertex, or add preset
  const handleStageClick = (e: any) => {
    const stage = e.target.getStage();

    // 1. check for preset placement
    if (placingPreset) {
      if (e.target !== stage) return;
      const pointer = stage.getPointerPosition();
      if (!pointer) return;
      const worldX = (pointer.x - stage.x()) / stage.scaleX();
      const worldY = (pointer.y - stage.y()) / stage.scaleY();

      onAddPreset(placingPreset, { x: worldX, y: worldY }, presetSides);
      setPlacingPreset(null); // Cancel placement state after stamping once
      return;
    }

    // 2. check for vertex placement
    if (placingVertex) {
      if (e.target !== stage) return;
      if(Object.values(balls).some((ball) => ballInActivePolygon(ball.x, ball.y, selectedPolygon))){
        setWarningDisplay(true);
        return;
      }
      const pointer = stage.getPointerPosition();

      if (selectedPolygon && pointer) {
        const transformedX = (pointer.x - stage.x()) / stage.scaleX();
        const transformedY = (pointer.y - stage.y()) / stage.scaleY();
        const newVertex = { x: transformedX, y: transformedY };
        const updatedVertices = [...(selectedPolygon.vertices || []), newVertex];

        onUpdatePolygon(selectedPolygon.id, { vertices: updatedVertices });
        if(selectedPolygon.vertices.length >= 1){
          audioManager.addEdge(selectedPolygon.id);
          if(selectedPolygon.vertices.length == 2){
            audioManager.addEdge(selectedPolygon.id);
          }
        }
      }
      return;
    }

    // 3. check for ball placement
    if (placingBall) {
      //add a ball
      const pointer = stage?.getPointerPosition();
      if (!pointer || !selectedPolygon) return;
      //adjust for zoom and pan
      const worldX = (pointer.x - stage.x()) / stage.scaleX();
      const worldY = (pointer.y - stage.y()) / stage.scaleY();
      if (handleAddBallCoord(worldX / 100.0, worldY / 100.0, balls, setBalls, selectedPolygon!, setOriginalBallPos, setSelectedBallId, originalBallDirX, originalBallDirY, simRefs)) { //divide by 100 to keep world coordinates the same
        setPlacingBall(false); //if successfully placed, we finished placing the ball
      }
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLDivElement>, viewState: ViewState) => {
    if (isDraggingToolbar) {
      setToolbarPos(prev => ({ x: prev.x + e.movementX, y: prev.y + e.movementY }));
    }
    if (placingBall || placingPreset || placingVertex) {
      const stage = viewState.stageRef.current;
      if (stage) {
        const pointer = stage.getPointerPosition();
        if (pointer) setCursorPos({ x: pointer.x, y: pointer.y });
      }
    }
  };

  const getBallRadius = (scale: number) => (window.innerWidth * 0.0025) / scale;

  return (
    <SharedCanvas
      //inject actions into the SharedCanvas instance
      onStageClick={handleStageClick}
      onPolyClick={(id) => { if (!placingBall && !placingVertex) setSelectedPolyId(id); }}
      onCanvasMouseMove={handleCanvasMouseMove}
      onCanvasMouseUp={() => setIsDraggingToolbar(false)}

      //inject tool/preset bar (should only be used in PEM)
      renderHtmlOverlays={() => (
        <>
        <div className="export-div">

          <button className="btn btn-secondary btn-inline vibility-btn export-btn"
            type="button"
            onClick={() => {
                handleExport()
              }
            }
          >
            Export Canvas
          </button>
        </div>
        <div className="floating-toolbar" id="ball-and-preset-toolbar"
          style={{ position: 'absolute', top: toolbarPos.y, left: toolbarPos.x, zIndex: 100
        }}>
          <div
            onMouseDown={() => setIsDraggingToolbar(true)}
            className="toolbar-drag-handle"
            style={{cursor: 'grab'}}
            id="toolbar-drag-handle"
          >
            ⣿
            </div>

            <button data-highlight="Place a Ball" aria-label="Place a Ball" className="toolbar-btn" id="ball-btn" onClick={(e) => {
              e.stopPropagation(); // Keeps the click from triggering map/stage clicks
              setPlacingBall(prev => !prev);
              setPlacingVertex(false);
              setPlacingPreset(null);
              setCursorPos(null); // reset cursor after click
            }} style={{ color: placingBall ? 'var(--accent-color)' : 'var(--text-primary)'}}>●</button>
            <button data-highlight="Place a Vertex" aria-label="Place a Vertex" className="toolbar-btn" id ="vertex-button" onClick={(e) => {
              e.stopPropagation(); // Keeps the click from triggering map/stage clicks
              setPlacingBall(false);
              setPlacingVertex(prev => !prev);
              setPlacingPreset(null);
              setCursorPos(null); // reset cursor after click
            }} style={{ color: placingVertex ? 'var(--accent-color)' : 'var(--text-primary)'}}>✎</button>

            <div
              className="toolbar-drag-handle"
            >
            |
          </div>

          <button data-highlight = "Place a Triangle" aria-label="Place a Triangle" id="trianglePreset" className="toolbar-btn" onClick={(e) => {
            e.stopPropagation();
            setPlacingPreset(prev => prev === 'triangle' ? null : 'triangle');
            setPlacingBall(false); // clear ball
            setPlacingVertex(false); // clear vertex
            setCursorPos(null); // reset cursor after click
          }} style={{ color: placingPreset === 'triangle' ? 'var(--accent-color)' : 'var(--text-primary)'}}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 3L22 21H2L12 3Z" />
            </svg>
          </button>
          
          <button data-highlight = "Place a Square" aria-label="Place a Square" id="squarePreset" className="toolbar-btn" onClick={(e) => {
            e.stopPropagation();
            setPlacingPreset(prev => prev === 'square' ? null : 'square');
            setPlacingBall(false); // clear ball
            setPlacingVertex(false); // clear vertex
            setCursorPos(null); // reset cursor after click
          }} style={{ color: placingPreset === 'square' ? 'var(--accent-color)' : 'var(--text-primary)'}}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="1" />
            </svg>
          </button>

          {/* n-gon generator */}
          <div id="ngonPreset" style={{display: 'flex', alignItems: 'center'}}>
            <button data-highlight = "Place an N-gon" className="toolbar-btn" onClick={(e) => {
              e.stopPropagation();
              setPlacingPreset(prev => prev === 'n-gon' ? null : 'n-gon');
              setPlacingBall(false); // clear ball
              setPlacingVertex(false); // clear vertex
              setCursorPos(null); // reset cursor after click
            }} style={{ color: placingPreset === 'n-gon' ? 'var(--accent-color)' : 'var(--text-primary)'}}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 2.5L22 9.75L18.18 21.5H5.82L2 9.75L12 2.5Z" />
              </svg>
            </button>

              <div data-highlight = "Number of Sides (3-20)" aria-label = "Number of Sides (3-20)"> {/* in div for data highlighting, doesnt work for input otherwise*/}
                <input
                  className = "toolbar-btn"
                  id="n-gon-input-field"
                  title = "Number of sides for N-gon (3-20)"
                  type="string"
                  value={presetSides === 0 ? '' : presetSides}
                  onChange={(e) => {
                    const rawValue = e.target.value;

                    if (rawValue === '') {
                      setPresetSides(0);
                      return;
                    }
                    const parsed = parseInt(rawValue, 10);
                    if (!isNaN(parsed)) {
                    // enforce max 20
                      setPresetSides(Math.min(20, parsed));
                    }
                  }}
                  onBlur={() => {
                    // enforce min 3, not in the previous check to allow numbers like 12
                    setPresetSides(prev => prev < 3 ? 3 : prev);
                  }}
                  style={{
                    width: '40px',
                    marginLeft: '5px',
                    background: 'transparent',
                    color: 'inherit',
                    border: '1px solid gray',
                    borderRadius: '4px',
                    padding: '2px'
                  }}
                />
              </div>

            </div>

        </div>
        </>
      )}

      //inject ball AND template shape on cursor when placing ball/template (also only in PEM)
      renderKonvaOverlays={(viewState) => (
        <>
          {placingBall && cursorPos && (
            <Circle
              x={(cursorPos.x - viewState.stagePos.x) / viewState.stageScale}
              y={(cursorPos.y - viewState.stagePos.y) / viewState.stageScale}
              radius={getBallRadius(viewState.stageScale)}
              fill="black"
              opacity={0.5}
              listening={false}
            />
          )}
          {placingVertex && cursorPos && (
            <Circle
              x={(cursorPos.x - viewState.stagePos.x) / viewState.stageScale}
              y={(cursorPos.y - viewState.stagePos.y) / viewState.stageScale}
              radius={(selectedPolygon?.vertexRenderingSize || 6) / viewState.stageScale}
              fill="var(--accent-color)"
              opacity={0.5}
              listening={false}
            />
          )}
          {placingPreset && cursorPos && (
            <Line
              points={getPresetVertices(
                placingPreset,
                {
                  x: (cursorPos.x - viewState.stagePos.x) / viewState.stageScale,
                  y: (cursorPos.y - viewState.stagePos.y) / viewState.stageScale
                },
                presetSides
              ).flatMap(v => [v.x, v.y])}
              fill="black"
              opacity={0.5}
              closed={true}
              listening={false}
            />
          )}
        </>
      )}
    />
  );
};

export default { Sidebar, Main ,};
