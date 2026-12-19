import * as Tone from "tone";
import { SoundSource, type ParamDef } from "./SoundSource";

//if user inputs single audio sample -> use across all edges but pitch differently per edge -> pitched
//if user inputs a separete sample for each edge -> perEdge
//! perEdge is renamed to "MultiSampler" on front end
export type SamplerMode = "pitched" | "perEdge";

/**
 * each edge has separate velocity and notes
 */
interface EdgeData {
  notes: string[];
  v: number;
}

/**
 * Tone.js Sampler source, or map of Tone.js Player sources
 * similar to SynthSource but with inputed samples
 */
export class SamplerSource extends SoundSource {
  type = "sampler";
  label = "Sampler";
  private mode: SamplerMode = "pitched"; //current mode (standard is pitched). to edit use setParam with key = "mode"
  private channelNode: Tone.InputNode | null = null;
  private isReady = false;
  mixerChannelId: string;

  //used in pitched mode
  private sampler: Tone.Sampler; //sampler can handle pitch shifting and multiple notes
  private pitchedSampleName: string = ""; //used to display on front end afte switching modules
  private rootNote = "C4"; //rootNote of uploaded sample (eg if u upload a C4 piano note)
  private pitchedSampleUrl = "";
  //used in perEdge mode
  private edgePlayers: Map<number, Tone.Player> = new Map(); //each edge gets its own player
  private edgeSampleUrls: Map<number, { url: string; name: string }> = new Map(); //used to display on front end afte switching modules

  edgeNotes: Map<number, EdgeData> = new Map(); //like in SynthSource, only in pitched mode

  duration = "8n";

  //editable ui params
  paramDefs: ParamDef[] = [
    {key: "_mode", label: "Mode", type: "select", default: "pitched", options: ["pitched", "perEdge"],}, //add _ to filter out during nonlocal param changes
    {key: "_rootNote", label: "Root Note", type: "select", default: "C4", options: ["A3", "A#3", "B3", "C4", "C#4", "D4", "D#4", "E4", "F4", "F#4", "G4", "G#4"],},
    {key: "_duration", label: "Duration", type: "select", default: "8n", options: ["64n", "32n", "16n", "8n", "4n", "2n", "1n", "2m", "4m"],},
  ];

  //creates empty sampler, load samples later
  /**
   *
   */
  constructor() {
    super();
    this.sampler = new Tone.Sampler();
    this.mixerChannelId = "channel_0";
    console.log("created but not yet loaded");
    this.loadSample("../samples/piano-c4.mp3", "C4", "piano-c4.mp3");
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
   * only used in pitched mode
   * @param edgeIndex edge id
   * @param notes list of notes (ofcourse it can be a single note too)
   */
  setEdgeNotes(edgeIndex: number, notes: string[]) {
    const v = 1 / Math.sqrt(notes.length);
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
   * remove edge notes (once again only in pitched mode)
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
   * loads a single sample (pitched mode)
   * @param url the url of the sample
   * @param rootNote the rootnote of the sample
   * @param name
   */
  async loadSample(url: string, rootNote = "C4", name: string) {
    this.isReady = false;
    this.rootNote = rootNote;
    this.pitchedSampleUrl = url;
    this.sampler.dispose();
    this.sampler = new Tone.Sampler({ urls: { [rootNote]: url } });
    if (this.channelNode) this.sampler.connect(this.channelNode);
    await Tone.loaded();
    this.pitchedSampleName = name;
    this.isReady = true;
    console.log(url);
  }

  /**
   * loads a dedicated sample for a single edge (only used in perEdge)
   * @param edgeIndex edge id
   * @param url the url of the sample
   * @param filename
   */
  async loadEdgeSample(edgeIndex: number, url: string, filename: string) {
    this.isReady = false;
    const oldPlayer = this.edgePlayers.get(edgeIndex);
    if (oldPlayer) {
      oldPlayer.dispose();
    }
    this.edgeSampleUrls.set(edgeIndex, { url, name: filename });

    const player = new Tone.Player(url);
    if (this.channelNode) player.connect(this.channelNode);
    this.edgePlayers.set(edgeIndex, player);
    await Tone.loaded();
    this.isReady = true;
  }

  /**
   * gets filename of edge sample
   * @param edgeIndex edge id
   * @returns url
   */
  getEdgeSampleName(edgeIndex: number): string {
    return this.edgeSampleUrls.get(edgeIndex)?.name || "";
  }

  /**
   * gets filename of pitched sample
   * @returns url
   */
  getPitchedSample() {
    return {name: this.pitchedSampleName, rootNote: this.rootNote};
  }

  /**
   * remove edge sample
   * @param edgeIndex edge id
   */
  removeEdgeSample(edgeIndex: number) {
    const player = this.edgePlayers.get(edgeIndex);
    if (!player) return;
    player.dispose();
    this.edgePlayers.delete(edgeIndex);
  }

  /**
   * triggers playback when edge hit
   * @param edgeIndex edge id
   */
  trigger(edgeIndex: number) {
    if (!this.isReady) return;
    if (this.mode === "pitched") { //pitched mode
      const e = this.edgeNotes.get(edgeIndex);
      if (!e || !e.notes || e.notes.length === 0) return;
      this.sampler.triggerAttackRelease(e.notes, this.duration, Tone.now(), e.v);
      return;
    }
    //perEdge Mode
    const player = this.edgePlayers.get(edgeIndex);
    if (!player) return;
    player.start();
  }

  /**
   * connects sample(s) output into audio pipeline
   * @param node connect to mixerChannel head
   */
  connect(node: Tone.InputNode) {
    this.channelNode = node;
    this.sampler.connect(node); //pitched mode
    for (const player of this.edgePlayers.values()) {
      player.connect(node); //perEdge mode
    }
  }

  /**
   * disconnects sample(s) from pipeline
   */
  disconnect() {
    this.channelNode = null;
    this.sampler.disconnect(); //pitched mode
    for (const player of this.edgePlayers.values()) {
      player.disconnect(); //perEdge mode
    }
  }

  /**
   * updates a synth parameter
   * Tone.set() supports nested objects so we rebuild nested structures from flattened keys
   * @param key the parameter being changed
   * @param value the appropriate new value for the key
   */
  setParam(key: string, value: number | boolean | string) {
    if (key === "_mode") { //switch between pitched and perEdge
      this.mode = value as SamplerMode;
      return;
    }
    if (key === "_rootNote") {
      const newRootNote = String(value);
      this.rootNote = newRootNote;

      if (this.pitchedSampleUrl) {//reset sampler with new root note
        this.loadSample(this.pitchedSampleUrl, newRootNote, this.pitchedSampleName);
      }
      return;
    }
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
    this.sampler.set(nested);

    //apply same for all player in per edge mode
    for (const player of this.edgePlayers.values()) {
      player.set(nested);
    }
  }

  /**
   * just a getter
   * @returns current parameters
   */
  getParams(): Record<string, number | boolean | string> {
    return {mode: this.mode, rootNote: this.rootNote, duration: this.duration};
  }
  //! ^^^ most likely a dead method, remove later

  /**
   * just a getter
   * @returns current mode
   */
  getMode(): string {
    return this.mode;
  }

  /**
   * just a getter
   * @returns current duration
   */
  getDuration(): string {
    return this.duration;
  }

  /**
   * bye bye bye bye bye
   */
  dispose() {
    this.sampler.dispose();
    for (const player of this.edgePlayers.values()) {
      player.dispose();
    }
    this.edgePlayers.clear();
    this.edgeNotes.clear();
  }
}