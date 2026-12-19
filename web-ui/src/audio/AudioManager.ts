import {AudioEngine} from "./AudioEngine";
import {type Recording} from "./Recorder";
import {SoundSource} from "./sources/SoundSource";
import {SynthSource} from "./sources/SynthSource";
import {SamplerSource} from "./sources/SamplerSource";
import {MixerChannel, type MixerChannelState} from "./MixerChannel";
import { type EffectType, createEffect } from "./EffectRegistry";

//note helpers
const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"] as const;
const ALL_NOTES: string[] = [];
for (let oct = 1; oct <= 8; oct++) {
  for (const n of NOTES) ALL_NOTES.push(`${n}${oct}`);
}

const C_MAJOR = ["C", "D", "E", "F", "G", "A", "B"] as const;
const FULL_C_MAJOR: string[] = [];
for (let oct = 1; oct <= 8; oct++) {
  for (const n of C_MAJOR) FULL_C_MAJOR.push(`${n}${oct}`);
}

/**
 *
 */
class AudioManager {
  private engine = AudioEngine.getInstance();
  private edgeUpdateListeners: (() => void)[] = [];

  /**
   * start audio context (after user interaction)
   */
  async start() {
    await this.engine.start();
  }

  /**
   * start recording audio
   */
  startRecording() {
    this.engine.recorder.start();
  }

  /**
   * stop recording
   * @returns the recorded blob
   */
  async stopRecording(): Promise<Recording | null> {
    return await this.engine.recorder.stop();
  }

  /**
   * download recording through recorder
   * @param entry recording
   */
  downloadRecording(entry: Recording) {
    this.engine.recorder.download(entry);
  }

  /**
   * @param db the volume in db
   * set master volume
   */
  setMasterVolume(db: number) {
    this.engine.setMasterVolume(db);
  }

  /**
   * to keep ui elements up to date
   * @param listener ear
   * @returns unsburcibe functoin
   */
  subscribeToEdgeUpdates(listener: () => void) {
    this.edgeUpdateListeners.push(listener);
    return () => this.edgeUpdateListeners = this.edgeUpdateListeners.filter(l => l !== listener);
  }

  /**
   * creates new mixerchannel for polygon
   * @param pId polygon id
   */
  addPolygon(pId: string) {
    this.engine.addPolygon(pId);
  }

  /**
   * removes the mixerchannel (and so its SoundSource)
   * @param pId polygon id
   */
  removePolygon(pId: string) {
    this.engine.removePolygon(pId);
  }

  /**
   * when an edge is added by the user
   * @param pId polygon id
   */
  addEdge(pId: string) {
    const src = this.engine.getSoundSource(pId);
    if (src instanceof SynthSource || src instanceof SamplerSource){ //keep updating edgeNotes, also in perEdge mode!
      const l = src.getEdgeNotes().size;
      const nextNote = FULL_C_MAJOR[(28 + l) % 56]; //auto assign incrementing notes in c major when building shape (loop around back to c1)
      src.setEdgeNotes(l, [nextNote]);
    }
    this.edgeUpdateListeners.forEach(listener => listener());
  }

  /**
   * the moment an edge is removed in ui, it cannot be trigger anyway, so this is pure for making space and keeping size logic in order
   * @param pId polygon id
   * @param eId edge id
   */
  removeEdge(pId: string, eId: number) {
    const src = this.engine.getSoundSource(pId);
    if(src instanceof SynthSource){
      src.removeEdgeNotes(eId);
    } else if (src instanceof SamplerSource){
      if (src.getMode() == "pitched"){
        src.removeEdgeNotes(eId);
      } else {//perEdge
        src.removeEdgeNotes(eId);
        src.removeEdgeSample(eId);
      }
    }
    this.edgeUpdateListeners.forEach(listener => listener());
  }

  /**
   * set the notes that are played by an edge when triggerd
   * @param pId polygon id
   * @param eId edge id
   * @param notes list of notes
   */
  setEdgeNotes(pId: string, eId: number, notes: string[]) {
    const src = this.engine.getSoundSource(pId);
    if (src instanceof SynthSource || src instanceof SamplerSource){
      src.setEdgeNotes(eId, notes);
    }
  }

  /**
   * get edge notes
   * @param pId poly id
   * @returns list of edge notes
   */
  getEdgeNotes(pId: string): string[][] {
    const src = this.engine.getSoundSource(pId);
    if (src instanceof SynthSource || src instanceof SamplerSource){
      const map = src.getEdgeNotes();
      const l: string[][] = [];
      map.forEach((edge, eId) => {
        l[eId] = edge.notes;
      });
      return l;
    } else return [];
  }

  //setEdgeSample here

  /**
   * trigger sound playing when ball hits edge of polygon
   * @param pId polygon id
   * @param eId edge id
   */
  triggerEdgeHit(pId: string, eId: number) {
    this.engine.triggerEdgeHit(pId, eId);
  }



  /**
   * switches between soundsource types and modes.
   * @param pId polygon id
   * @param isSampler "synth", "pitched", "perEdge" (multi -> perEdge in SamplerSource.ts)
   * @param type
   * @returns new SoundSource
   */
  switchSoundSource(pId: string, type: string): SoundSource {
    return this.engine.switchSoundSource(pId, type);
  }

  /**
   * gets the type of soundsource from the polygon
   * @param pId polygon id
   * @returns the type of the soundsource
   */
  getSoundSourceType(pId: string): string {
    const src = this.engine.getSoundSource(pId);
    if(src instanceof SynthSource) {
      return "synth";
    }
    if(src instanceof SamplerSource) {
      return src.getMode();
    }
    return "";
  }

  /**
   * set single sample (only in Pitched mode of Sampler Source)
   * @param pId polygon id
   * @param url
   * @param name
   */
  setPitchedSample(pId: string, url: string, name: string){
    const src = this.engine.getSoundSource(pId);
    if(src instanceof SamplerSource) src.loadSample(url, "C4", name)
  }

  /**
   * set single sample (only in Pitched mode of Sampler Source)
   * @param pId polygon id
   * @param eId
   * @param url
   * @param name
   */
  setEdgeSample(pId: string, eId: number, url: string, name: string){
    const src = this.engine.getSoundSource(pId);
    if(src instanceof SamplerSource) src.loadEdgeSample(eId, url, name);
  }

  /**
   * gets url of edge sample
   * @param edgeIndex edge id
   * @param pId
   * @param eId
   * @returns url
   */
  getEdgeSampleName(pId: string, eId: number): string {
    const src = this.engine.getSoundSource(pId);
    if (src instanceof SamplerSource) {
      return src.getEdgeSampleName(eId);
    }
    return "";
  }

  /**
   * gets filename of pitched sample
   * @param pId
   * @returns url
   */
  getPitchedSample(pId: string) {
    const src = this.engine.getSoundSource(pId);
    if (src instanceof SamplerSource) {
      return src.getPitchedSample();
    }
    return { name: "", rootNote: "" };
  }

  /**
   * set root note of pitched mode
   * @param pId polygon id
   * @param note root ntoe of sample
   */
  setPitchedRootNote(pId: string, note: string){
    const src = this.engine.getSoundSource(pId);
    if(src instanceof SamplerSource) src.setParam("_rootNote", note);
  }


  //===== SOURCE SETTINGS ======

  /**
   * set SynthSource wave shape
   * @param pId polygon id
   * @param shape ("sine", "triangle", "square", "sawtooth")
   */
  setWaveShape(pId: string, shape: string){
    const src = this.engine.getSoundSource(pId);
    if(src instanceof SynthSource) src.setParam("oscillator.type", shape);
  }

  /**
   * get wave shape (only relevant in SyntSource)
   * @param pId polygon id
   * @returns waveshpae  ("sine", "triangle", "square", "sawtooth")
   */
  getWaveShape(pId: string): string {
    const src = this.engine.getSoundSource(pId);
    if (src instanceof SynthSource) {
      const params = src.getParams();
      return params["oscillator.type"] as string;
    }
    return "";
  }

  /**
   * set note duratoin (only relevant in SynthSource and pitched mode of SamplerSource)
   * @param pId polygon id
   * @param duration duration of note
   * @param duratoin
   */
  setNoteDuration(pId: string, duratoin: string){
    const src = this.engine.getSoundSource(pId);
    if(src instanceof SamplerSource || src instanceof SynthSource) src.setParam("_duration", duratoin);
  }

  /**
   * get note duratoin (only relevant in SynthSource and pitched mode of SamplerSource)
   * @param pId polygon id
   * @returns duration duration of note
   */
  getNoteDuration(pId: string): string {
    const src = this.engine.getSoundSource(pId);
    if(src instanceof SamplerSource || src instanceof SynthSource) return src.getDuration();
    return "";
  }

  /**
   * set advanced param of synth source
   * @param pId polygon id
   * @param key key of parameter
   * @param value value of parameter change
   */
  setSynthParam(pId: string, key: string, value: number | boolean | string){
    const src = this.engine.getSoundSource(pId);
    if(src instanceof SamplerSource || src instanceof SynthSource) src.setParam(key, value);
  }

  /**
   * get note duratoin (only relevant in SynthSource and pitched mode of SamplerSource)
   * @param pId polygon id
   * @returns duration duration of note
   */
  getCurrentParams(pId: string): Record<string, number | boolean | string> {
    const src = this.engine.getSoundSource(pId);
    if(src instanceof SynthSource) return src.getParams();
    return {};
  }


  //======MIXER CHANNEL LOGIC======

  /**
   * get all mixer channels
   * @returns MixerChannel[]
   */
  getAllChannels(): MixerChannel[] {
    return this.engine.getAllChannels();
  }

  /**
   * gets master channel instance
   * @returns Mixerchannel of master channel isntance
   */
  getMasterChannel() : MixerChannel {
    return this.engine.getMasterChannel();
  }

  /**
   * sets routing channel for the soundsource of a polygon
   * @param cId channel id
   * @param pId polygon id
   */
  setRoutingChannel(cId: string, pId: string) {
    const chIndex = Number(cId.split('_')[1]);
    const ch = this.engine.getAllChannels()[chIndex];

    const src = this.engine.getSoundSource(pId);
    const oldCId = src?.getMixerChannelId();
    const OldChIndex = Number(oldCId?.split('_')[1]);
    const oldCh = this.engine.getAllChannels()[OldChIndex];

    if(src){
      if (oldCh) oldCh.removeSource(src);
      if (ch) {
        ch.addSource(src);
        console.log("added to new ch");
      }
      src.setMixerChannelId(cId);
    }
  }

  /**
   * get id of routing channel of polygon soundsource
   * @param pId polygon id
   * @returns mixerchannel id
   */
  getRoutingChannel(pId: string): string | undefined {
    const src = this.engine.getSoundSource(pId);
    return src ? src.mixerChannelId : undefined;
  }


  /**
   * get the instance by id of mixer channel
   * @param cId channel id
   * @returns instance of channel
   */
  getChannelInstance(cId: string): MixerChannel {
    const chIndex = Number(cId.split('_')[1]);
    return this.engine.getAllChannels()[chIndex];
  }


  /**
   * gets all states of all mixer channels
   * @returns MixerChannelState[]
   */
  getChannelsState(): MixerChannelState[] {
    return this.engine.getAllChannels().map(ch => ch.getState());
  }

  /**
   * set the volume of a channel
   * @param cId channel id
   * @param db db value (form -60 to +6?)
   */
  setChannelVolume(cId: string, db: number) {
    const chIndex = Number(cId.split('_')[1]);
    const ch = this.engine.getAllChannels()[chIndex];
    if (ch) ch.setVolume(db);
  }

  /**
   * set the pan of a channel
   * @param cId channel id
   * @param pan pan value
   */
  setChannelPan(cId: string, pan: number) {
    const chIndex = Number(cId.split('_')[1]);
    const ch = this.engine.getAllChannels()[chIndex];
    if (ch) ch.setPan(pan);
  }

  /**
   * set the mute of a channel
   * @param cId channel id
   * @param mute mute true or false
   */
  setChannelMute(cId: string, mute: boolean) {
    const chIndex = Number(cId.split('_')[1]);
    const ch = this.engine.getAllChannels()[chIndex];
    if (ch) ch.setMute(mute);
  }

  /**
   * set the solo of a channel
   * @param cId channel id
   * @param solo solo true or false
   */
  setChannelSolo(cId: string, solo: boolean) {
    const chIndex = Number(cId.split('_')[1]);
    const ch = this.engine.getAllChannels()[chIndex];
    if (ch) ch.setSolo(solo);
  }

  /**
   * add effect to Channel
   * @param cId channel id
   * @param effectType type of effect
   */
  addEffectToChannel(cId: string, effectType: EffectType) {
    const chIndex = Number(cId.split('_')[1]);
    const ch = this.engine.getAllChannels()[chIndex];
    if (ch) {
      const fx = createEffect(effectType);
      ch.addEffect(fx);
    }
  }

  /**
   * remove effect from Channel
   * @param cId channel id
   * @param effectType type of effect
   * @param effectId
   */
  removeEffectFromChannel(cId: string, effectId: string) {
    const chIndex = Number(cId.split('_')[1]);
    const ch = this.engine.getAllChannels()[chIndex];
    if (ch) ch.removeEffect(effectId);
  }

  /**
   * change parameter of effect
   * @param cId channel id
   * @param effectId type of effect
   * @param param effect parameter
   * @param value value for parameter
   */
  setChannelEffectParam(cId: string, effectId: string, param: string, value: number | string | boolean) {
    const chIndex = Number(cId.split('_')[1]);
    const ch = this.engine.getAllChannels()[chIndex];
    if (ch) ch.setEffectParam(effectId, param, value);
  }





  //rest follows
}

export const audioManager = new AudioManager();