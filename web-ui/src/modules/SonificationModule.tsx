import React, { useState, useEffect, useRef, useCallback, memo, createContext, useContext, useMemo } from 'react';
import './SonificationModule.css';
import { audioManager } from "../audio/AudioManager";
import { useProjectManager } from '../components/ProjectManager';
import SharedCanvas from '../components/SharedCanvas';
import { Group, Panel, Separator } from "react-resizable-panels";
import { type EffectType, type EffectNode } from "../audio/EffectRegistry";

/**
 * Sonification Module
 *
 * This is the module where the sonification part is editable and customizable to the users biggest wishes, it consists of:
 * 1. The option to switch sound sources (Synth (SynthSource.ts), Pitched Sampler (pitched mode in SamplerSource.ts), Multi Sampler (perEdge mode in SamplerSoure.ts))
 * 2. Edit general source settings (eg duration/ rootnote)
 * 3. Edit Advanced source settings (eg waveshape, decay)
 * 4. Select which notes / samples are hit when edges are hit by the point mass
 * 5. Assign a polygons soundsource to a mixer channel (auto set to Master Channel)
 * 6. Edit channel settings (volume, panning, Mute and Solo)
 * 7. Add Effects to a mixer channel
 * 8. Edit the effect settings
 * 9. Record Master Channel output
 * @returns { Sidebar, Main } where the sidebar allows for 1 through 5, and the main component is the Shared Convas + mixing channel rack (which allows for 6 and 7)
 */

// note helpers
const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"] as const;
const NOTE_NAMES = [...NOTES];

//fixed amount of 16 channels + master channel
const CHANNEL_IDS = Array.from({ length: 17 }, (_, i) => `channel_${i}`);


// audio volume meter
interface VolumeMeterProps {
  meterRef: React.RefCallback<HTMLDivElement>;
}

const VolumeMeter: React.FC<VolumeMeterProps> = memo(({ meterRef }) => (
  <div className="volume-meter-container">
    <div ref={meterRef} className="volume-meter-bar" style={{ height: '0%' }} />
  </div>
));

/**
 * shared context so both main and sidebar know which effect is selected
 */
interface EffectSelectionCt {
  selectedEffectId: string | null;
  selectedEffectChannelId: string | null;
  selectEffect: (channelId: string | null, effectId: string | null) => void;
  clearEffect: () => void;
  activeChannelIds: React.RefObject<Set<string>>;
  activateChannel: (channelId: string) => void;
  deactivateChannel: (channelId: string) => void;
}

const EffectSelectionContext = createContext<EffectSelectionCt>({
  selectedEffectId: null,
  selectedEffectChannelId: null,
  selectEffect: () => {},
  clearEffect: () => {},
  activeChannelIds: { current: new Set<string>() },
  activateChannel: () => {},
  deactivateChannel: () => {},
});

const useEffectSelection = () => useContext(EffectSelectionContext);

// MIXER CHANNEL STRIPSS
//memoized so it only re-renders when its own controls change and is unneffected by other changes
interface MixerStripProps {
  channelId: string;
  isMaster: boolean;
  isSelected: boolean;
  onSelect: (id: string) => void;
  meterRef: React.RefCallback<HTMLDivElement>;
}

const MixerStrip: React.FC<MixerStripProps> = memo(({
  channelId, isMaster, isSelected, onSelect, meterRef
}) => {
  const ch = audioManager.getChannelInstance(channelId);
  const [volume, setVolume] = useState(() => ch.getVolume());
  const [pan, setPan] = useState(() => ch.getPan());
  const [mute, setMute] = useState(() => ch.isMuted());
  const [solo, setSolo] = useState(() => ch.isSolo());

  const label = isMaster ? 'Master' : `Insert ${channelId.split('_')[1]}`;

  /**
   * Set volume for mixer channel
   */
  const handleVolume = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const db = parseFloat(e.target.value);
    audioManager.setChannelVolume(channelId, db);
    setVolume(db);
  }, [channelId]);

  /**
   * set panning for mixer channel
   */
  const handlePan = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const p = parseFloat(e.target.value);
    audioManager.setChannelPan(channelId, p);
    setPan(p);
  }, [channelId]);

  /**
   * mute mixer channel
   */
  const handleMute = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !mute;
    audioManager.setChannelMute(channelId, next);
    setMute(next);
  }, [channelId, mute]);

  /**
   * solo mixer channel -> mute all ohter mixer channels (which are not also solod)
   */
  const handleSolo = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !solo;
    audioManager.setChannelSolo(channelId, next);
    setSolo(next);
  }, [channelId, solo]);

  return (
    <div
      onClick={() => onSelect(channelId)}
      className={`mixer-strip ${isMaster ? 'master' : ''} ${isSelected ? 'selected' : ''}`}
    >
      <div className="volPlusSlider">
        {/*meter bar*/}
        <VolumeMeter meterRef={meterRef} />

        {/*volume slider*/}
        <div className="fader-slider-group">
          <input
            type="range" min="-60" max="6" step="1" value={volume}
            onChange={handleVolume}
            className="fader-slider-input"
            aria-label={`Volume for ${label}`}
          />
        </div>
      </div>

      <hr />

      {/*pan slider*/}
      <div className="pan-slider-group">
        <label className="pan-slider-label">PAN</label>
        <input
          type="range" min="-1" max="1" step="0.1" value={pan}
          onChange={handlePan}
          className="pan-slider-input"
          aria-label={`Panning for ${label}`}
        />
      </div>

      {/*mute/ solo buttons*/}
      <div className="mixer-btn-group">
        <button
          onClick={handleMute}
          className={`mixer-btn mixer-btn-mute ${mute ? 'active' : ''}`}
          aria-label={`Mute ${label}`}
          aria-pressed={mute}
          data-highlight ={`Mute ${label}`}
        >M</button>
        <button
          onClick={handleSolo}
          className={`mixer-btn mixer-btn-solo ${solo ? 'active' : ''}`}
          aria-label={`Solo ${label}`}
          aria-pressed={solo}
          data-highlight ={`Solo ${label}`}
        >S</button>
      </div>

      <div className="mixer-strip-title">{label}</div>
    </div>
  );
});





// Mixer channel effects rack
interface FxRackProps {
  selectedChannelId: string;
  selectedEffectId: string | null;
  onEffectSelect: (channelId: string | null, effectId: string | null) => void;
  setSelectedPolyId: (polyId: string | null) => void;
}

const FxRack: React.FC<FxRackProps> = memo(({ selectedChannelId, selectedEffectId, onEffectSelect, setSelectedPolyId }) => {
  const [effects, setEffects] = useState<EffectNode[]>(() =>
    audioManager.getChannelInstance(selectedChannelId).getEffects()
  );

  //re sync when the selected channel changes
  useEffect(() => {
    setEffects(audioManager.getChannelInstance(selectedChannelId).getEffects());
  }, [selectedChannelId, selectedEffectId]);

  const syncEffects = useCallback(() => {
    setEffects(audioManager.getChannelInstance(selectedChannelId).getEffects());
  }, [selectedChannelId]);

  const title = selectedChannelId === 'channel_0'
    ? 'Master Channel'
    : `Insert ${selectedChannelId.split('_')[1]}`;

  return (
    <div className="fx-rack-container">
      <div className="fx-rack-header">
        <h3 className="fx-rack-title">Effects Rack: {title}</h3>
        <select
          defaultValue=""
          onChange={(e) => {
            if (e.target.value) {
              audioManager.addEffectToChannel(selectedChannelId, e.target.value as EffectType);
              syncEffects();
              //auto select the added effect
              const fx = audioManager.getChannelInstance(selectedChannelId).getEffects();
              const newest = fx[fx.length - 1];
              if (newest) onEffectSelect(selectedChannelId, newest.id);
              setSelectedPolyId(null)
              e.target.value = "";
            }
          }}
          className="fx-rack-select"
          id="addEffect"
        >
          {/*ADD OPTION FOR NEW EFFECT IF ADDED IN EFFECT REGISTRY*/}
          <option value="" disabled>+ Add Effect Slot</option>
          <option value="reverb">Reverb</option>
          <option value="delay">Delay</option>
          <option value="distortion">Distortion</option>
          <option value="chorus">Chorus</option>
          <option value="phaser">Phaser</option>
          <option value="eq3">Equalizer</option>
          <option value="autofilter">Filter</option>
        </select>
      </div>

      <div className="fx-rack-slots-list">
        {Array.from({length: 8}).map((_, index) => {
          const fx = effects[index] as EffectNode | undefined;
          const isSelected = fx ? fx.id === selectedEffectId : false;

          return (
            <div
              key={index}
              className={`fx-rack-slot-row ${fx ? 'active' : ''} ${isSelected ? 'selected' : ''}`}
              onClick={() => {
                if (fx){ onEffectSelect(selectedChannelId, fx.id);
                  setSelectedPolyId(null);
                }
              }}
            >
              <span className="fx-rack-slot-index">0{index + 1}</span>
              {fx ? (
                <div className="fx-rack-slot-controls">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      audioManager.removeEffectFromChannel(selectedChannelId, fx.id);
                      onEffectSelect(null, null);
                      syncEffects();
                    }}
                    title="Click to remove effect"
                    className="fx-rack-bypass-btn"
                  >⏻</button>
                  <label className="fx-rack-effect-name">{fx.type}</label>
                </div>
              ) : (
                <span className="fx-rack-empty-label">(none)</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
});







//sidebar changes depending on what polygon is selected (poly1 has different values then poly2)
const Sidebar: React.FC = () => {
  const { //add all setters and consts needed from project manager here
    polygons, selectedPolyId, setSelectedPolyId
  } = useProjectManager();
  const selectedPolygon = polygons.find(p => p.id === selectedPolyId);

  //states
  const [routingChannel, setRoutingChannel] = useState<string>("channel_0");
  const [soundSource, setSoundSource] = useState<string>("synth");
  const [edgeNotesMap, setEdgeNotesMap] = useState<string[][]>([]);
  const [edgeOctaves, setEdgeOctaves] = useState<Record<number, number>>({});
  const { selectedEffectId, selectEffect, selectedEffectChannelId, clearEffect, activateChannel, deactivateChannel } = useEffectSelection(); //effect selection from context
  const [effectParams, setEffectParams] = useState<Record<string, number | boolean | string>>({});

  const selectedEffectNode: EffectNode | null = selectedEffectId && selectedEffectChannelId
    ? (audioManager.getChannelInstance(selectedEffectChannelId).getEffects().find(e => e.id === selectedEffectId) ?? null) : null;

  useEffect(() => {
    if (selectedEffectNode) {
      setEffectParams(selectedEffectNode.getParams());
    } else {
      setEffectParams({});
    }
  }, [selectedEffectId, selectedEffectChannelId]);

  // states for expanding and closing subsections of sidebar
  type OpenSection = 'advanced' | 'list' | null;
  const [openSection, setOpenSection] = useState<OpenSection>('list');

  const { name: displayFilename, rootNote: displayRootNote } = selectedPolyId ? audioManager.getPitchedSample(selectedPolyId) : { name: "", rootNote: "" };
  const [displayWaveShape, setDisplayWaveShape] = useState(
    () => selectedPolyId ? audioManager.getWaveShape(selectedPolyId) : "sine"
  );
  const [displayNoteDuration, setDisplayNoteDuration] = useState(
    () => selectedPolyId ? audioManager.getNoteDuration(selectedPolyId) : "8n"
  );
  const [currentParams, setCurrentParams] = useState<Record<string, number | boolean | string>>(
    () => selectedPolyId ? audioManager.getCurrentParams(selectedPolyId) : {}
  );
  const advancedParams = [
    {key: "envelope.attack", label: "Attack", type: "number", min: 0.001, max: 5, step: 0.001, default: 0.01, unit: "s",},
    {key: "envelope.decay", label: "Decay", type: "number", min: 0.001, max: 5, step: 0.001, default: 0.1, unit: "s",},
    {key: "envelope.sustain", label: "Sustain", type: "number", min: 0, max: 1, step: 0.01, default: 0.5,},
    {key: "envelope.release", label: "Release", type: "number", min: 0.001, max: 10, step: 0.001, default: 1, unit: "s",},
    {key: "detune", label: "Detune", type: "number", min: -1200, max: 1200, step: 1, default: 0, unit: "¢",},
  ];

  useEffect(() => {
    if (selectedPolyId) {
      clearEffect();
    }
    const refreshNotes = () => {
      if (selectedPolyId) {
        setEdgeNotesMap(audioManager.getEdgeNotes(selectedPolyId));
        setRoutingChannel(audioManager.getRoutingChannel(selectedPolyId) || "channel_0");
        setSoundSource(audioManager.getSoundSourceType(selectedPolyId))
        setDisplayWaveShape(audioManager.getWaveShape(selectedPolyId) || "sine");
        setDisplayNoteDuration(audioManager.getNoteDuration(selectedPolyId) || "8n");
        setCurrentParams(audioManager.getCurrentParams(selectedPolyId));
      } else {
        setEdgeNotesMap([]);
        setRoutingChannel("channel_0");
        setSoundSource("synth");
        setDisplayWaveShape("sine");
        setDisplayNoteDuration("8n");
        setCurrentParams({});
      }
    };
    refreshNotes(); //polygon swtich
    const unsubscribe = audioManager.subscribeToEdgeUpdates(refreshNotes);
    return () => {unsubscribe();};
  }, [selectedPolyId]);

  const handleNoteToggle = useCallback((edgeId: number, note: string) => {
    if (!selectedPolyId) return;
    setEdgeNotesMap(prev => {
      const currentNotes = prev[edgeId] ?? [];
      const newNotes = currentNotes.includes(note) //remove if exists, add if it doesnt
        ? currentNotes.filter(n => n !== note)
        : [...currentNotes, note];
      audioManager.setEdgeNotes(selectedPolyId, edgeId, newNotes);
      const updated = [...prev];
      updated[edgeId] = newNotes;
      return updated;
    });
  }, [selectedPolyId]);

  if (!selectedPolygon && !selectedEffectNode) {
    return (
      <div className="dummy-sidebar">
        <p className="empty-text" style={{ marginBottom: '20px' }}>No polygon or effect selected...</p>
      </div>
    );
  }

  if (selectedPolygon){
    return (
      <div className="sidebar-container">
        {/* header row */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0 }}>{selectedPolygon.label}</h2>
          <button onClick={() => setSelectedPolyId(null)} className="btn btn-secondary btn-inline">
            Deselect
          </button>
        </div>

        <div>
          <hr />

          {/* route polygon sounde source to a mixer channel */}
          <section id="routeInput">
            <label>Route to Mixer Channel</label>
            <select
              value={routingChannel}
              onChange={(e) => {
                const cId = e.target.value;
                if (selectedPolyId) audioManager.setRoutingChannel(cId, selectedPolyId);
                deactivateChannel(routingChannel);
                activateChannel(cId);
                setRoutingChannel(cId);
              }}
            >
              {CHANNEL_IDS.map((id, i) => (
                <option key={id} value={id}>
                  {i === 0 ? 'Master Channel' : `Insert ${i}`}
                </option>
              ))}
            </select>
          </section>

          {/* switch between sound sources (in UI Multi Sampler is SamplerSource in perEdge mode)*/}
          <section id="selectSoundSource">
            <label>Select Sound Source</label>
            <select
              value={soundSource}
              onChange={(e) => {
                if (selectedPolyId) audioManager.switchSoundSource(selectedPolyId, e.target.value);
                setSoundSource(e.target.value);
              }}
            >
              <option value="synth">Synth Source</option>
              <option value="pitched">Pitched Sampler (input)</option>
              <option value="perEdge">Multi Sampler (input)</option>
            </select>
          </section>

          <hr />

          <div id="soundSourceSettings">

            {/*advanced settings for Synth Source (from ParamDefs)*/}
            {soundSource == "synth" && (
              <section>
                <div className="horz">
                  <label>Wave Shape</label>
                  <select
                    value={displayWaveShape}
                    className="select-inline"
                    onChange={(e) => {
                      if (selectedPolyId) audioManager.setWaveShape(selectedPolyId, e.target.value);
                      setDisplayWaveShape(e.target.value);
                    }}
                  >
                    <option value="sine">Sine</option>
                    <option value="triangle">Triangle</option>
                    <option value="square">Square</option>
                    <option value="sawtooth">Sawtooth</option>
                  </select>
                </div>
              </section>
            )}


            {/*upload single sample (only in Pitched mode of Sampler Source)*/}
            {soundSource == "pitched" && (
              <section>
                <label>Load Sample</label>
                <input
                  type="file"
                  accept="audio/*"
                  data-filename={displayFilename || "No file chosen..."}
                  className={displayFilename ? "has-file" : ""}
                  onChange={async e => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    if (selectedPolyId) await audioManager.setPitchedSample(selectedPolyId, URL.createObjectURL(file), file.name);
                  }}
                />

                <div className="horz">
                  <label>Sample Root Note</label>
                  <select
                    value={displayRootNote}
                    className="select-inline"
                    onChange={(e) => {
                      if (selectedPolyId) audioManager.setPitchedRootNote(selectedPolyId, e.target.value);
                    }}
                  >
                    <option value="A3">A3</option>
                    <option value="A#3">A#3</option>
                    <option value="B3">B3</option>
                    <option value="C4">C4</option>
                    <option value="C#4">C#4</option>
                    <option value="D4">D4</option>
                    <option value="D#4">D#4</option>
                    <option value="E4">E4</option>
                    <option value="F4">F4</option>
                    <option value="F#4">F#4</option>
                    <option value="G4">G4</option>
                    <option value="G#4">G#4</option>
                  </select>
                </div>
              </section>
            )}


            {/*adjust note duration (only relevant in Synth Source and Pitched Sampler)*/}
            {soundSource != "perEdge" && (
              <div>
                <div className="horz">
                  <label>Note Duration</label>
                  <select
                    value={displayNoteDuration}
                    className="select-inline"
                    onChange={(e) => {
                      if (selectedPolyId) audioManager.setNoteDuration(selectedPolyId, e.target.value);
                      setDisplayNoteDuration(e.target.value);
                    }}
                  >
                    <option value="64n">64th Note</option>
                    <option value="32n">32nd Note</option>
                    <option value="16n">16th Note</option>
                    <option value="8n">8th Note</option>
                    <option value="4n">Quarter Note</option>
                    <option value="2n">Half Note</option>
                    <option value="1n">Whole Note</option>
                    <option value="2m">2 Measures</option>
                    <option value="4m">4 Measures</option>
                  </select>
                </div>

                <hr />
              </div>
            )}

          </div>


        {/*advanced settings for Synth Source (from ParamDefs)*/}
        {soundSource == "synth" && (
          <div id="advancedSoundSourceSettings">
            <h4 
              role="button" //this tells voic over control that its a button
              tabIndex={0} //this is to allow tabbing interaction
              onClick={() => setOpenSection(openSection === 'advanced' ? null : 'advanced')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setOpenSection(openSection === 'advanced' ? null : 'advanced');
                }
              }}
              className="collapsible-header"
            >
              <span className={`arrow ${openSection === "advanced" ? 'open' : ''}`}>{"▶\uFE0E"}</span>
              Advanced Synth Settings
            </h4>
            {openSection === "advanced" && (
              <div className="section-content">
                {advancedParams.map((def) => {
                  const currentValue = currentParams[def.key] ?? def.default;

                    return (
                      <div className="slider" key={def.key}>
                        <div className="horz">
                          <label>{def.label}: </label>
                          <p>{currentValue} {def.unit}</p>
                        </div>
                        <input
                          type="range"
                          min={def.min}
                          max={def.max}
                          step={def.step}
                          value={currentValue as number}
                          onChange={(e) => {
                            if (selectedPolyId) audioManager.setSynthParam(selectedPolyId, def.key, Number(e.target.value));
                            setCurrentParams(prev => ({ ...prev, [def.key]: Number(e.target.value) }));
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              <hr />

            </div>
          )}


        {/* edge note list only for synthsource and pitchedmode of sample source */}
        {soundSource != "perEdge" && (
          <div id="edgeNotesList">
            <h4 
              role="button" //this tells voic over control that its a button
              tabIndex={0} //this is to allow tabbing interaction
              onClick={() => setOpenSection(openSection === 'list' ? null : 'list')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setOpenSection(openSection === 'list' ? null : 'list');
                }
              }}
              className="collapsible-header"
            >
              <span className={`arrow ${openSection === 'list' ? 'open' : ''}`}>{"▶\uFE0E"}</span>
              Edge Notes List
            </h4>
            {openSection === 'list'  && (
              <div className="section-content">
                {/* edge notes (edge samples later aswell when SampleSource is supported) */}
                <section className="edge-notes-container">
                  <div className="edge-notes-list">
                    {edgeNotesMap.length === 0 && <div className="empty-text">No Edges...</div>}
                    {edgeNotesMap.map((selectedNotes, eId) => {
                      const notesForEdge = selectedNotes ?? [];
                      const currentViewOctave = edgeOctaves[eId] ?? 5;
                      return (
                        <div key={eId} className="edge-note-card">
                          <div className="edge-meta">
                            <span className="edge-badge">Edge {eId + 1}</span>

                              {/*layout with pickable octive*/}
                              <div className="octave-selector-wrapper">
                                <label>Octave</label>
                                <select
                                  value={currentViewOctave}
                                  onChange={(e) => setEdgeOctaves(prev => ({ ...prev, [eId]: Number(e.target.value) }))}
                                  className="octave-dropdown"
                                >
                                  {[1, 2, 3, 4, 5, 6, 7, 8].map(o => (
                                    <option key={o} value={o}>Oct {o}</option>
                                  ))}
                                </select>
                              </div>
                            </div>
                            <div className="note-strip">
                              {NOTE_NAMES.map((noteName) => {
                                const fullNote = `${noteName}${currentViewOctave}`;
                                return (
                                  <button
                                    key={fullNote}
                                    type="button"
                                    className={`strip-cell ${notesForEdge.includes(fullNote) ? "active" : ""}`}
                                    onClick={() => handleNoteToggle(eId, fullNote)}
                                  >
                                    {noteName}
                                  </button>
                                );
                              })}
                            </div>
                            <div className="edge-preview">
                              Active: {notesForEdge.length ? notesForEdge.join(", ") : "Muted"}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                </div>
              )}
            </div>
          )}


        {/* edge sample list only for perEdge (Multi Sampler) of sample source */}
        {soundSource == "perEdge" && (
          <div>
            <h4 
              role="button" //this tells voic over control that its a button
              tabIndex={0} //this is to allow tabbing interaction
              onClick={() => setOpenSection(openSection === 'list' ? null : 'list')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setOpenSection(openSection === 'list' ? null : 'list');
                }
              }}
              className="collapsible-header"
            >
              <span className={`arrow ${openSection === 'list' ? 'open' : ''}`}>{"▶\uFE0E"}</span>
              Edge Notes List
            </h4>
            {openSection === 'list'  && (
              <div className="section-content">
                {/* edge samples */}
                <section className="edge-notes-container">
                  <div className="edge-notes-list">
                    {edgeNotesMap.length === 0 && <div className="empty-text">No Edges...</div>}
                    {edgeNotesMap.map((_, eId) => {
                      const displayFilename = selectedPolyId ? audioManager.getEdgeSampleName(selectedPolyId, eId) : "";
                      return (
                        <div key={eId} className="edge-note-card">
                          <div className="edge-meta">
                            <span className="edge-badge">Edge {eId + 1}</span>
                          </div>

                            <div className="file-strip">
                              <input
                                type="file"
                                accept="audio/*"
                                data-filename={displayFilename || "No Sample chosen..."}
                                className={displayFilename ? "has-file" : ""}
                                onChange={async e => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  if (selectedPolyId) await audioManager.setEdgeSample(selectedPolyId, eId, URL.createObjectURL(file), file.name);
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                </div>
              )}
            </div>
          )}


        </div>
      </div>
    );
  }



  // IF AN EFFECT IS SELECTED, SIDE BAR SHOWS EFFECT
  if (selectedEffectNode && selectedEffectChannelId) {
    return (
      <div className="sidebar-container">
        {/* header row */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0 }}>
            {selectedEffectNode.label +
              " - " +
              (selectedEffectChannelId === "channel_0"
                ? "Master"
                : `Insert ${Number(selectedEffectChannelId.split("_")[1])}`)}
          </h2>
          <button
            onClick={() => clearEffect()}
            className="btn btn-secondary btn-inline"
          >
            Deselect
          </button>
        </div>

        <div>
          <hr />

          {selectedEffectNode.paramDefs.map((def) => {
            const currentValue = effectParams[def.key] ?? def.default;

            if (def.type === "select") {
              return (
                <div className="horz" key={def.key} style={{ marginBottom: '8px' }}>
                  <label>{def.label}</label>
                  <select
                    value={currentValue as string}
                    className="select-inline"
                    onChange={(e) => {
                      audioManager.setChannelEffectParam(selectedEffectChannelId, selectedEffectNode.id, def.key, e.target.value);
                      setEffectParams(prev => ({ ...prev, [def.key]: e.target.value }));
                    }}
                  >
                    {def.options?.map(opt => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                </div>
              );
            }

            return (
              <div className="slider" key={def.key}>
                <div className="horz">
                  <label>{def.label}: </label>
                  <p>{typeof currentValue === 'number' ? currentValue.toFixed((def.step ?? 0.1) < 0.01 ? 3 : (def.step ?? 0.1) < 0.1 ? 2 : 1) : currentValue}{def.unit ? ` ${def.unit}` : ''}</p>
                </div>
                <input
                  type="range"
                  min={def.min}
                  max={def.max}
                  step={def.step}
                  value={currentValue as number}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    audioManager.setChannelEffectParam(selectedEffectChannelId, selectedEffectNode.id, def.key, v);
                    setEffectParams(prev => ({ ...prev, [def.key]: v }));
                  }}
                />
              </div>
            );
          })}
        </div>

        <hr/>

        <button className="btn btn-danger" id="delete-ball-button"
          onClick={() => {
            audioManager.removeEffectFromChannel(selectedEffectChannelId, selectedEffectNode.id);
            selectEffect(null, null);
          }}>
            Delete Effect
        </button>
      </div>
    );
  }
};




/**
 * This main integrates a resizable viewport split that anchors an authentic DAW mixer strip board and an FX rack beneath the interactive SharedCanvas view
 * @param root0
 * @param root0.isActive
 */
const Main: React.FC<{ isActive?: boolean }> = ({ isActive = true }) => {
  const isActiveRef = useRef(isActive);
  useEffect(() => { isActiveRef.current = isActive; }, [isActive]);
  const [selectedChannelId, setSelectedChannelId] = useState<string>('channel_0');
  const { selectedEffectId, selectEffect, activeChannelIds } = useEffectSelection(); //effect selection from context
  const { setSelectedPolyId} = useProjectManager();

  //one ref slot per channel bar element
  const meterBarRefs = useRef<(HTMLDivElement | null)[]>(Array(17).fill(null));
  const meterRefCallbacks = useMemo(
    () => CHANNEL_IDS.map((_, i) => (m: HTMLDivElement | null) => {
      meterBarRefs.current[i] = m;
    }),
    []
  );

  // update Meters by 24fps for beter performance
  useEffect(() => {
    let animId: number;
    let lastTime = 0;
    const INTERVAL = 1000 / 24;

    const loop = (timestamp: number) => {
      animId = requestAnimationFrame(loop);
      if (!isActiveRef.current) return;
      if (timestamp - lastTime < INTERVAL) return; //skip
      lastTime = timestamp;

      for (let i = 0; i < CHANNEL_IDS.length; i++) {
        const meter = meterBarRefs.current[i];
        if (!meter) continue;

        //SKIP channels that are not in use
        if (!activeChannelIds.current.has(CHANNEL_IDS[i])) {
          if (meter.style.height !== '0%') meter.style.height = '0%';
          continue;
        }

        const level = audioManager.getChannelInstance(CHANNEL_IDS[i]).getLevel(); // 0.0–1.0
        meter.style.height = `${Math.sqrt(level) * 100}%`;
      }
    };
    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, []); // runs once for the lifetime of Main

  const handleSelect = useCallback((id: string) => {
    setSelectedChannelId(id);
  }, []);

  return (
    <div className="main-viewport-container">
      <Group orientation="vertical">
        <Panel defaultSize={'50'} minSize={'25'} maxSize={'75'}>
          <div className="canvas-panel-wrapper">
            <SharedCanvas
              onPolyClick={(id) => {setSelectedPolyId(id)}}/>
          </div>
        </Panel>

        <Separator className="panel-resizer-horizontal" />

        <Panel>
          <div className="mixer-board-chassis" id="mixingRack">
            <Group orientation="horizontal">

              {/*mixer strips*/}
              <Panel defaultSize={'75'} minSize={'50'} maxSize={'80'}>
                <div className="mixer-channels-scroll-container" id="mixingChannels">
                  {CHANNEL_IDS.map((id, i) => (
                    <MixerStrip
                      key={id}
                      channelId={id}
                      isMaster={i === 0}
                      isSelected={selectedChannelId === id}
                      onSelect={handleSelect}
                      meterRef={meterRefCallbacks[i]}
                    />
                  ))}
                </div>
              </Panel>

              <Separator className="panel-resizer-vertical" />

              {/*fx rack*/}
              <Panel id="effectsRack">
                <FxRack
                  selectedChannelId={selectedChannelId}
                  selectedEffectId={selectedEffectId}
                  onEffectSelect={selectEffect}
                  setSelectedPolyId={setSelectedPolyId}
                />
              </Panel>
            </Group>
          </div>
        </Panel>
      </Group>
    </div>
  );
};

//Effect states is shared accross sidebar and main. So they need to be wrapped in this provider in Dashboard.tsx
export const EffectSelectionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [selectedEffectId, setSelectedEffectId] = useState<string | null>(null);
  const [selectedEffectChannelId, setSelectedEffectChannelId] = useState<string | null>(null);
  const activeChannelIds = useRef<Set<string>>(new Set(['channel_0'])); //to only render channel meters which are in use

  const channelRefCounts = useRef<Record<string, number>>({});//keep count

  //for effect editing in sidebar
  const selectEffect = useCallback((channelId: string | null, effectId: string | null) => {
    setSelectedEffectChannelId(channelId);
    setSelectedEffectId(effectId);
  }, []);
  const clearEffect = useCallback(() => {
    setSelectedEffectId(null);
    setSelectedEffectChannelId(null);
  }, []);

  //keep track of active channels to optimize performance
  const activateChannel = useCallback((channelId: string) => {
    channelRefCounts.current[channelId] = (channelRefCounts.current[channelId] ?? 0) + 1;
    activeChannelIds.current.add(channelId);
  }, []);
  const deactivateChannel = useCallback((channelId: string) => {
    if (channelId === 'channel_0') return;
    const count = (channelRefCounts.current[channelId] ?? 1) - 1;
    channelRefCounts.current[channelId] = count;
    if (count <= 0) {
      delete channelRefCounts.current[channelId];
      activeChannelIds.current.delete(channelId);
    }
  }, []);

  const contextValue = useMemo(() => ({
    selectedEffectId,
    selectedEffectChannelId,
    selectEffect,
    clearEffect,
    activeChannelIds,
    activateChannel,
    deactivateChannel,
  }), [selectedEffectId, selectedEffectChannelId, selectEffect, clearEffect, activateChannel, deactivateChannel]);

  return (
    <EffectSelectionContext.Provider value={contextValue}>
      {children}
    </EffectSelectionContext.Provider>
  );
};

export default { Sidebar, Main };