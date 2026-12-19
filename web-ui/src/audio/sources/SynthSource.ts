import * as Tone from "tone";
import { SoundSource, type ParamDef } from "./SoundSource";

/**
 * Tone.js synth source, it looks very scary, but its just all synth parameters exposed from the tone js library
 * for now i just added the standard synth, later we can add AM, FM and al other synth types form the library
 * and all nested params are flattened for the UI.
 */

/**
 * each edge has separate velocity and notes
 */
interface EdgeData {
  notes: string[];
  v: number;
}

/**
 * Tone.js synth source,
 */
export class SynthSource extends SoundSource {
  type = "synth";
  label = "PolySynth"; //poly synth just means you can apply mutliple notes to single edge
  private synth: Tone.PolySynth;
  edgeNotes: Map<number, EdgeData> = new Map(); //because this is a polysynth, an edge can contain mutliple notes (a chord)
  mixerChannelId: string;

  //standard
  duration = "8n";

  //all editable UI parameters for the PolySynth, these are flattened so the UI can render them
  paramDefs: ParamDef[] = [
    {key: "oscillator.type", label: "Oscillator", type: "select", default: "sine", options: ["sine", "triangle", "square", "sawtooth"],},
    {key: "envelope.attack", label: "Attack", type: "number", min: 0.001, max: 5, step: 0.001, default: 0.01, unit: "s",},
    {key: "envelope.decay", label: "Decay", type: "number", min: 0.001, max: 5, step: 0.001, default: 0.1, unit: "s",},
    {key: "envelope.sustain", label: "Sustain", type: "number", min: 0, max: 1, step: 0.01, default: 0.5,},
    {key: "envelope.release", label: "Release", type: "number", min: 0.001, max: 10, step: 0.001, default: 1, unit: "s",},
    {key: "detune", label: "Detune", type: "number", min: -1200, max: 1200, step: 1, default: 0, unit: "c",},
    {key: "_duration", label: "Duration", type: "select", default: "8n", options: ["64n", "32n", "16n", "8n", "4n", "2n", "1n"],},
  ];

  /**
   * creates a polysynth instance with preloaded settings
   */
  constructor() {
    super();
    this.synth = new Tone.PolySynth(Tone.Synth, {oscillator: {type: "sine",}, envelope: {attack: 0.003, decay: 0.1, sustain: 0.5, release: 3}});
    this.mixerChannelId = "channel_0";
  }

  /**
   * get mixer channel id
   * @returns mixerChannelId
   */
  getMixerChannelId(){
    return this.mixerChannelId;
  }

  /**
   * get mixer channel id
   * @param id
   * @returns mixerChannelId
   */
  setMixerChannelId(id: string){
    this.mixerChannelId = id;
  }

  /**
   * @param edgeIndex edge id
   * @param notes list of notes (ofcourse it can be a single note too)
   */
  setEdgeNotes(edgeIndex: number, notes: string[]) {
    const v = 0.8 / Math.sqrt(notes.length);
    this.edgeNotes.set(edgeIndex, {notes, v});
  }

  /**
   * @param edgeIndex edge id
   * @param notes complete map of notes
   */
  setAllEdgeNotes(notes:  Map<number, EdgeData>) {
    this.edgeNotes = notes;
  }

  /**
   * remove edge notes
   * @param edgeIndex edge id
   */
  removeEdgeNotes(edgeIndex: number) {
    this.edgeNotes.delete(edgeIndex);
  }

  /**
   * get notes
   * @returns edgeNotes
   */
  getEdgeNotes(){
    return this.edgeNotes;
  }

  /**
   * triggers playback when edge hit
   * @param edgeIndex edge id
   */
  trigger(edgeIndex: number) {
    const e = this.edgeNotes.get(edgeIndex);
    if (!e || !e.notes || e.notes.length === 0) return;

    this.synth.triggerAttackRelease(e.notes, this.duration, Tone.now(), e.v);
  }

  /**
   * connects synth output into audio pipeline
   * @param node connect to mixerChannel head
   */
  connect(node: Tone.InputNode) {
    this.synth.connect(node);
  }

  /**
   * disconnects synth from pipeline
   */
  disconnect() {
    this.synth.disconnect();
  }

  /**
   * updates a synth parameter
   * Tone.set() supports nested objects so we rebuild nested structures from flattened keys
   * @param key the parameter being changed
   * @param value the appropriate new value for the key
   */
  setParam(key: string, value: number | boolean | string) {
    if (key === "_duration") {
      this.duration = String(value);
      return;
    }

    //converts key into object structure tone js expcts
    const parts = key.split(".");
    const nested: any = {};
    let cursor = nested;
    for (let i = 0; i < parts.length - 1; i++) {
      cursor[parts[i]] = {};
      cursor = cursor[parts[i]];
    }
    cursor[parts[parts.length - 1]] = value;
    this.synth.set(nested);
  }

  /**
   * just a getter
   * @returns current parameters
   */
  getParams(): Record<string, number | boolean | string> {
    const values: Record<string, number | boolean | string> = {
      _duration: this.duration,
    };

    //pulls synth values form tone so ui always shows true state
    for (const def of this.paramDefs) {
      if (def.key.startsWith("_")) continue;
      const parts = def.key.split(".");
      let current: any = this.synth.get();
      for (const part of parts) {
        current = current?.[part];
      }
      values[def.key] = current;
    }
    return values;
  }

  /**
   * just a getter
   * @returns current duration
   */
  getDuration(): string {
    return this.duration;
  }

  /**
   * bye bye
   */
  dispose() {
    this.synth.dispose();
    this.edgeNotes.clear();
  }
}