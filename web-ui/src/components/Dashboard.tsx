import React, {useState, useEffect} from 'react';
import {Group, Panel, Separator} from "react-resizable-panels";
import {MODULE_LIST} from '../ModuleRegistry';
import './Dashboard.css';
import {templatePolygons } from '../helpers/PolygonHelper';
import { templateBalls, templateBallDirections, templateOriginalBallPos, splitVertexArray} from '../helpers/BallHelper';
import {audioManager} from "../audio/AudioManager";
import TutorialOverlay, { polygonEditorModuleSteps, sonificationModuleSteps } from './TutorialOverlay';
import {type Recording} from "../audio/Recorder";
import { SimAPI } from 'sim-lib/sim_lib';
import { ProjectManagerProvider, useProjectManager } from './ProjectManager';
import { EffectSelectionProvider } from '../modules/SonificationModule';

/**
 * Dashboard Component
 *
 * The primary layout wrapper for the application, it handles:
 * 1. Global navigation between different modules.
 * 2. Shared state for the currently selected polygon across all modules.
 * 3. Resizable layout
 * @returns {React.ReactElement} which is the renderd dashboard layout.
 */


/**
 * Enters a blank scene
 */
function handleEnterBlankScene() {
  document.getElementById("popUp")!.style.display = "none";
  audioManager.start();
}
/**
 * Enters the import scene
 */
function handleImportScene(){
  document.getElementById("popUp")!.style.display = "none";
  document.getElementById("importWindow")!.style.display = "flex"
  audioManager.start();
}
/**
 *
 * @param setPolygons
 * @param setBalls
 * @param setBallDirection
 * @param setShowTutorial
 * @param setSelectedPolygonId
 * @param setSelectedBallId
 * @param tutorial
 * @param setOriginalPos
 * @param originalBallDirX
 * @param originalBallDirY
 */
function handleTemplateScene(setPolygons: Function, setBalls: Function, setBallDirection:Function, setShowTutorial:Function, setSelectedPolygonId: Function, setSelectedBallId: Function, tutorial: boolean, setOriginalPos: Function, originalBallDirX: any, originalBallDirY: any, simRefs: any){
  document.getElementById("popUp")!.style.display = "none";
  audioManager.start();
  //save the original directions of every ball
  originalBallDirX.current = Object.fromEntries(Object.entries(templateBallDirections).map(([key, value]) => [key, value.x])); 
  originalBallDirY.current = Object.fromEntries(Object.entries(templateBallDirections).map(([key, value]) => [key, value.y])); 
  const ballPolygons = Object.fromEntries(Object.entries(templateBalls).map(x => [x[0], x[1][1]]));
  const ballsToSet = Object.fromEntries(Object.entries(templateBalls).map(x => [x[0], x[1][0]]));
  const polygons = Object.fromEntries(templatePolygons.map(x => [x.id, x]))
  setPolygons(templatePolygons)
  setBalls(ballsToSet)
  setBallDirection(templateBallDirections)
  setOriginalPos(templateOriginalBallPos)

  Object.entries(ballsToSet).forEach(([id,ball]) => {
    console.log("currid " + ballPolygons[id])
    console.log("square = " + polygons["square"])
    console.log("square vert = " + polygons["square"].vertices[0].x)
    const {xs,ys} = splitVertexArray(polygons[ballPolygons[id]]) 
    simRefs.current[id] = SimAPI.init_sim(ball.x, ball.y, originalBallDirX.current[id], originalBallDirY.current[id], xs,ys,ballPolygons[id])
  })

  templatePolygons.forEach(p => {
    audioManager.addPolygon(p.id);
    const edgeCount = p.vertices?.length ?? 0;
    for (let i = 0; i < edgeCount; i++) {
      audioManager.addEdge(p.id);
    }
  });
  setShowTutorial((prev: boolean[]) =>
    prev.map(() => tutorial)
  );
  setSelectedPolygonId("square")
  setSelectedBallId("square-ball-template")
}

/**
 *
 */
function handleCancelImport(){
  document.getElementById("importWindow")!.style.display = "none";
  document.getElementById("popUp")!.style.display = "flex";
}

const THEMES = [
  {value: 'dark', label: 'Dark'},
  {value: 'high-contrast-dark', label: 'High Contrast Dark'},
  {value: 'light', label: 'Light'},
  {value: 'high-contrast-light', label: 'High Contrast Light'}
] as const;

type ThemeValue = typeof THEMES[number]['value'];


/**
 * inner dashboard is wrapped inside the projectmanager keep track of the project state
 * @returns innter component which keeps track and displays modules
 */
const InnerDashboard: React.FC = () => {
  //this keeps count of which module (eg Polygon Editor, Language Analysis, ...)
  const [activeTabId, setActiveTabId] = useState(MODULE_LIST[0].id); //standard will be the first module
  const [activeTheme, setActiveTheme] = useState<ThemeValue>('dark');
  const [showTutorials, setShowTutorials] = useState([false, false, false]); //extend if more modules
  const setTutorials = (index: number, value: boolean) => {
    setShowTutorials(prev => {
      const updated = [...prev];
      updated[index] = value;
      return updated;
    });
  };
  
  const [isMobile, setIsMobile] = useState(() => 
    typeof window !== 'undefined' 
      ? window.matchMedia('(max-width: 767px) and (orientation: portrait)').matches 
      : false
  );
  const [sidebarOpen, setSidebarOpen] = useState(!isMobile); 

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 767px) and (orientation: portrait)');
    const handleMediaQueryChange = (e: MediaQueryListEvent) => {setIsMobile(e.matches);};
    mediaQuery.addEventListener('change', handleMediaQueryChange);
    return () => mediaQuery.removeEventListener('change', handleMediaQueryChange);
  }, []);

  //sync
  useEffect(() => {
    setSidebarOpen(!isMobile);
  }, [isMobile]);

  //states for recorder
  const [recordingState, setRecordingState] = useState<'idle' | 'recording' | 'stopped'>('idle');
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const [activeRecording, setActiveRecording] = useState<Recording | null>(null);

  useEffect(() => { //timer for recorder
    let timerInterval: ReturnType<typeof setInterval> | null = null;
    if (recordingState === 'recording') {
      timerInterval = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } else if (recordingState === 'idle') {
      setRecordingSeconds(0);
    }
    return () => {
      if (timerInterval) clearInterval(timerInterval);
    };
  }, [recordingState]);

  //helper to make have mm:ss format of time
  const formatRecordingTime = (totalSeconds: number) => {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  };

  const handleStartRecord = () => {
    audioManager.startRecording();
    setRecordingState('recording');
  };

  const handleStopRecord = async () => {
    const rec = await audioManager.stopRecording();
    if (rec) {
      setActiveRecording(rec);
    }
    setRecordingState('stopped');
  };

  const handleDownloadRecord = () => {
    if (activeRecording) {
      audioManager.downloadRecording(activeRecording);
    }
    setActiveRecording(null);
    setRecordingState('idle');
  };

  const handleDiscardRecord = () => {
    setActiveRecording(null);
    setRecordingState('idle');
  };

  /**
   * applies dark/light and low/high contrast themes
   * @param theme preset from index.css
   */
  const applyTheme = (theme: ThemeValue) => {
    setActiveTheme(theme);
    document.documentElement.setAttribute('data-theme', theme);
  };

  //the current module that is active, standard is first one (PEM)
  const currentModule = MODULE_LIST.find(m => m.id === activeTabId) || MODULE_LIST[0];

  //all project functions from project manager
  const {
    polygons, setPolygons, selectedPolyId, setSelectedPolyId, handleToggleVisibility,
    balls, setBalls, setBallDirection, setSelectedBallId, setOriginalBallPos, handleImport, originalBallDirX, originalBallDirY, simRefs
  } = useProjectManager();


  //global volume
  const [volume, setVolume] = useState(-12); // default dB

  const handleVolumeChange = (value: number) => {
    setVolume(value);
    audioManager.setMasterVolume(value);
  };

  return (
    <div>
      {/* opening scene on top for tabbing */
      /*this div deals with making sure that it stays on top and is semi-transparent, it also has the buttons to enter scene.*/}
      <div id="popUp" className="popup-overlay">
        <div className="popup-content">
          <h1>Welcome To Sonifying Billiards</h1>
          <p className="app-description">
            This is a web application that allows you to create polygonal scenes and simulate balls moving within them, with the unique feature of sonifying the interactions!
          </p>
          <div className="popup-buttons">
            <button className="popup-btn" id= "blank_scene" onClick={handleEnterBlankScene}>Enter Blank Scene</button>
            <button className="popup-btn" onClick={() => { handleTemplateScene(setPolygons, setBalls, setBallDirection, setShowTutorials, setSelectedPolyId, setSelectedBallId, true, setOriginalBallPos, originalBallDirX, originalBallDirY, simRefs);}}>Enter Tutorial Scene</button>
            <button className="popup-btn" onClick={() => { handleTemplateScene(setPolygons, setBalls, setBallDirection, setShowTutorials, setSelectedPolyId, setSelectedBallId, false, setOriginalBallPos, originalBallDirX, originalBallDirY, simRefs)}}>Enter Template Scene</button>
            <button className="popup-btn" onClick={handleImportScene}>Import Scene</button>
          </div>
          {showTutorials[0] && <TutorialOverlay steps = {polygonEditorModuleSteps} onFinish={() => setTutorials(0, false)}/>}
          {activeTabId == "Sonification" && showTutorials[1] && <TutorialOverlay steps = {sonificationModuleSteps} onFinish={() => setTutorials(1, false)}/>}
        </div>
      </div>

      <div id="importWindow" className="popup-overlay" style={{display: "none"}}>
        <div className="popup-content">
          <h1>Import a scene</h1>
          <p className="app-description">
            Paste in the JSON description of the exported scene into the text field below.
          </p>
          <p id="importWarning" style={{display: "none", color: "red"}}/>
          <div>
            <textarea className="import-box" id="schemaImport" name="schemaImport" placeholder="Paste your JSON schema here">
            </textarea>
          </div>
          <div className="import-buttons">
            <button className="popup-btn" onClick={() => handleImport((document.getElementById("schemaImport")! as HTMLInputElement).value)}>Import scene</button>
            <button className="popup-btn" onClick={handleCancelImport}>Cancel</button>
          </div>
        </div>
      </div>

        
      <div className={`dashboard-container ${sidebarOpen ? 'sidebar-open' : ''}`}>
        {/*top bar of dashboard*/}
        <header className="top-bar">
          <div className="app-logo">Sonifying Billiards</div>
          <nav className="tab-group">
            {MODULE_LIST.map(mod => (
              <button
                key={mod.id}
                className={`tab-btn ${activeTabId === mod.id ? 'active' : ''}`}
                onClick={() => setActiveTabId(mod.id)}
              >
                {mod.label}
              </button>
            ))}
          </nav>

          <div className="topRightControls">
            {/*audioooo recorderrrrrr*/}
            <div className="recorder-section" id="recorder">
              {recordingState === 'idle' && (
                <button className="btn btn-secondary btn-inline visibility-btn" onClick={handleStartRecord}>
                  Record
                </button>
              )}

              {recordingState === 'recording' && (
                <div>
                  <span className="recording-ball" />
                  <span className="recorder-time is-active">
                    {formatRecordingTime(recordingSeconds)}
                  </span>
                  <button className="btn btn-secondary btn-inline visibility-btn btn-stop" onClick={handleStopRecord}>
                    Stop
                  </button>
                </div>
              )}

              {recordingState === 'stopped' && (
                <div>
                  <span className="recorder-time is-stopped">
                    {formatRecordingTime(recordingSeconds)}
                  </span>
                  <button className="btn btn-secondary btn-inline visibility-btn btn-download" onClick={handleDownloadRecord}>
                    Download
                  </button>
                  <button className="btn btn-secondary btn-inline visibility-btn" onClick={handleDiscardRecord}>
                    Discard
                  </button>
                </div>
              )}
            </div>

            {/*main volume bar*/}
            <div className="topVolumeSlider">
              <label>Volume:</label>
              <input
                type="range"
                min="-60"
                max="0"
                step="0.1"
                value={volume}
                onChange={(e) => handleVolumeChange(Number(e.target.value))}
              />
              <p>{`${volume.toFixed(1)} dB`}</p>
            </div>

            {/*theme switcher*/}
            <div className="theme-btns">
              <button
                type="button"
                className="btn btn-secondary btn-inline visibility-btn"
                onClick={() => {
                  const isHighContrast = activeTheme.includes('high-contrast');
                  if (activeTheme.includes('dark')) {
                    applyTheme(isHighContrast ? 'high-contrast-light' : 'light');
                  } else {
                    applyTheme(isHighContrast ? 'high-contrast-dark' : 'dark');
                  }
                }}
              >
                {activeTheme.includes('dark') ? 'Mode: Dark' : 'Mode: Light'}
              </button>

              <button
                type="button"
                className="btn btn-secondary btn-inline visibility-btn"
                onClick={() => {
                  const isDark = activeTheme.includes('dark');
                  if (activeTheme.includes('high-contrast')) {
                    applyTheme(isDark ? 'dark' : 'light');
                  } else {
                    applyTheme(isDark ? 'high-contrast-dark' : 'high-contrast-light');
                  }
                }}
              >
                {activeTheme.includes('high-contrast') ? 'Contrast: High' : 'Contrast: Low'}
              </button>

            </div>
          </div>
        </header>

        {/*split between left side bar and right canvas*/}
        <Group key={isMobile ? 'mobile-portrait-layout' : 'standard-layout'} orientation="horizontal">

          {/*left sidebar*/}
          <Panel 
            defaultSize={isMobile ? "90" : "25"} 
            minSize={isMobile ? (sidebarOpen ? "90" : "0") : "5"} 
            maxSize={isMobile ? (sidebarOpen ? "90" : "0") : "95"}
            style={{ display: !isMobile || sidebarOpen ? 'block' : 'none' }}
          >
            <div className="sidebar-content">
              <Group orientation="vertical">
                {/*project overview which will probably be used in all modules */}
                <Panel defaultSize={"25"} minSize={"5"} maxSize={"95"}>
                  <section className="project-layer">
                    <button onClick={() => setSidebarOpen(false)} className="mobile-sidebar-close" aria-label="Close sidebar" id="close-sidebar-btn">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M18 6 6 18M6 6l12 12"/>
                      </svg>
                    </button>

                    <h3>Project Overview</h3>

                    <div className="polygon-list">
                      {polygons.length === 0 ? (
                        <p className="empty-text">
                          Empty project...
                        </p>
                      ) : (
                        polygons.map(poly => (
                          <button
                          type="button"
                            key={poly.id}
                            onClick={() => {
                              setSelectedPolyId(poly.id);

                              const pBalls = Object.keys(balls).filter(id => id.startsWith(poly.id));

                              if (pBalls.length > 0) {
                                const mostRecentBall = pBalls.sort((a, b) => {
                                  const timeA = Number(a.split('-ball-')[1]) || 0;
                                  const timeB = Number(b.split('-ball-')[1]) || 0;
                                  return timeB - timeA;
                                })[0];

                                setSelectedBallId(mostRecentBall);
                              } else {
                                setSelectedBallId(null);
                              }
                            }}
                            className={`poly-item ${selectedPolyId === poly.id ? 'selected' : ''}`}
                          >
                            <p style={{ margin: 0, flex: 1 }}>
                              {poly.label}
                            </p>

                          <span 
                            role="button" //this tells voic over control that its a button
                            tabIndex={0} //this is to allow tabbing interaction
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleToggleVisibility(poly.id);
                              }
                            }}
                            onClick={(e) => {
                              e.stopPropagation();//prevents clicking parent
                              handleToggleVisibility(poly.id);
                            }}
                            className="btn btn-secondary btn-inline"
                          >
                            {poly.isVisible ? 'Hide' : 'Show'}
                          </span>
                        </button>
                      )))}
                    </div>
                  </section>
                </Panel>

                {/*this is a draggable devider*/}
                <Separator className="separator-vert" />

                {/*the overview panel of the selected module*/}
                <Panel className="viewport-pane">
                  <section className="module-overview">
                    <h3>{currentModule.label} Overview</h3>
                    {/*changed to spread moduleProps here*/}
                    <currentModule.Sidebar/>
                  </section>
                </Panel>
              </Group>
            </div>
          </Panel>


          <Separator className="separator-horz" disabled={isMobile} style={{ display: isMobile ? 'none' : 'flex' }} />


          {/*right canvas (of the selected module)*/}
          <Panel className="viewport-pane">
            {/* also changed to spread moduleProps here*/}
            {!sidebarOpen && (
              <button onClick={() => setSidebarOpen(true)} className="mobile-sidebar-toggle" aria-label="Open sidebar" id="open-sidebar-btn">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="4" x2="20" y1="12" y2="12"/>
                  <line x1="4" x2="20" y1="6" y2="6"/>
                  <line x1="4" x2="20" y1="18" y2="18"/>
                </svg>
              </button>
            )}
            <currentModule.Main isActive={activeTabId === currentModule.id} />
          </Panel>

        </Group>
      </div>


      <div id="exportWindow" className="popup-overlay" style={{display: "none"}}>
        <div className="popup-content">
          <h1>Exporting the scene</h1>
          <p className="app-description">
            Paste this text into the import window to recreate the current scene
          </p>
          <div>
            <textarea className="import-box" id="exportData" name="schemaExport" readOnly>
            </textarea>
          </div>
          <div className="import-buttons">
            <button className="popup-btn" onClick={() => {document.getElementById("exportWindow")!.style.display = "none"}}>Close</button>
          </div>

        </div>
      </div>
    </div>
  );
};

/**
 * this wraps the project manager around teh innerDashboard to properly keep track
 * @returns complete dashboard instance
 */
const Dashboard: React.FC = () => {
  return (
    <ProjectManagerProvider>
      <EffectSelectionProvider>
        <InnerDashboard />
      </EffectSelectionProvider>
    </ProjectManagerProvider>
  )
};

export default Dashboard;
