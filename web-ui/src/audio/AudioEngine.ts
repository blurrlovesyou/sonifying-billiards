import * as Tone from "tone";
import {MixerChannel} from "./MixerChannel";
import {Recorder} from "./Recorder";
import {SoundSource} from "./sources/SoundSource";
import {SynthSource} from "./sources/SynthSource";
import {SamplerSource} from "./sources/SamplerSource";

export type PolygonId = string; //like in the polygon registry

/**
 * Tone.js audio engine
 * owns the master output, recorder, and the registry of polygon channels.
 * every polygon gets separate mixerchannel which can have a reorderable effects chain
 *
 * Extend by:
 * adding new effects in EffectRegistry
 * adding new soundsource types in sources/
 */
export class AudioEngine {
  private static instance: AudioEngine | null = null;
  private masterGain: Tone.Gain;
  private masterLimiter: Tone.Limiter;
  private channels: MixerChannel[] = [];
  private masterChannel: MixerChannel;
  private sources: Map<PolygonId, SoundSource> = new Map(); //one source per polygon
  public readonly recorder: Recorder; //audio recorder (records master channel)

  /**
   * constructor of audio engine
   */
  private constructor() {
    this.masterGain = new Tone.Gain(0.25); //about -12 db

    this.masterChannel = new MixerChannel("channel_0", this.masterGain);
    this.channels.push(this.masterChannel);

    for (let i = 1; i <= 16; i++) {
      const id = `channel_${i}`;
      const ch = new MixerChannel(id, this.masterChannel.input);
      this.channels.push(ch);
    }

    //first run through fairly rough compressor
    const compressor = new Tone.Compressor({threshold: -6, ratio: 20, attack: 0.001, release: 0.1, knee: 0});

    //then through limiter just under 0.0
    this.masterLimiter = new Tone.Limiter(-0.1);

    //brick wall (nothing exceeds 1.0)
    const brickWall = new Tone.WaveShaper((x) => {
      const threshold = 0.95;
      if (Math.abs(x) <= threshold) return x;
      const sign = x > 0 ? 1 : -1;
      return sign * (threshold + (1 - threshold) * Math.tanh((Math.abs(x) - threshold) / (1 - threshold)));
    }, 65536); //high resolution is fine (2^16) as it gets precomputed once and thats it


    this.masterGain.connect(compressor);
    compressor.connect(this.masterLimiter);
    this.masterLimiter.connect(brickWall);
    brickWall.toDestination();

    this.recorder = new Recorder(brickWall); //record post brick wall
  }

  /**
   * get isntance of AudioEngine
   * @returns AudioEngine
   */
  static getInstance(): AudioEngine {
    if (!AudioEngine.instance) {
      AudioEngine.instance = new AudioEngine();
    }
    return AudioEngine.instance;
  }

  /**
   * should be called after user clicks on any of the project options form the intro pop up
   * make sure to have separte start method for the template
   */
  async start() {
    await Tone.start();
  }

  /**
   * create new mixer channel when new polygon is added, auto add to masterChannel
   * @param id The polygon identifier.
   * @returns MixerChannel
   */
  addPolygon(id: PolygonId): SoundSource {
    if (this.sources.has(id)) return this.sources.get(id)!;
    const s = new SynthSource();
    this.sources.set(id, s);
    this.masterChannel.addSource(s);
    return s;
  }

  /**
   * switches between soundsource types and modes.
   * @param id The polygon identifier.
   * @param isSampler "synth", "pitched", "perEdge" (multi -> perEdge in SamplerSource.ts)
   * @param type
   * @returns new SoundSource
   */
  switchSoundSource(id: PolygonId, type: string): SoundSource {
    const currentSource = this.sources.get(id);
    let mixerChannelId = "channel_0"; //auto master channel
    let edgeNotes = new Map();
    let duration = "8n";
    if (currentSource){ //copy previous settings
      mixerChannelId = currentSource.getMixerChannelId();
      edgeNotes = currentSource.getEdgeNotes();
      duration = currentSource.getDuration();
    }

    if(type == "synth"){ //SynthSource
      const s = new SynthSource();
      this.sources.set(id, s);
      this.channels[Number(mixerChannelId.split('_')[1])].addSource(s);
      s.setMixerChannelId(mixerChannelId);
      s.setAllEdgeNotes(edgeNotes);
      s.setParam("_duration", duration);
      return s;
    } else if(type == "pitched") { //pitched mode SamplerSource

      console.log("switched to pitched");

      if (currentSource instanceof SamplerSource){ //only switch modes
        currentSource.setParam("_mode", "pitched");
        return currentSource;
      }
      let s = new SamplerSource;
      this.sources.set(id, s);
      this.channels[Number(mixerChannelId.split('_')[1])].addSource(s);
      s.setMixerChannelId(mixerChannelId);
      s.setAllEdgeNotes(edgeNotes);
      s.setParam("_duration", duration);
      return s;
    } else { //multi/perEdge mode SamplerSource
      if (currentSource instanceof SamplerSource){//only switch modes
        currentSource.setParam("_mode", "perEdge");
        return currentSource;
      }
      let s = new SamplerSource;
      this.sources.set(id, s);
      this.channels[Number(mixerChannelId.split('_')[1])].addSource(s);
      s.setMixerChannelId(mixerChannelId);
      s.setAllEdgeNotes(edgeNotes);
      s.setParam("_duration", duration);
      s.setParam("_mode", "perEdge");
      return s;
    }
  }

  /**
   * delete sound source when polygon is deleted
   * @param id The polygon identifier.
   */
  removePolygon(id: PolygonId) {
    const s = this.sources.get(id);
    if(s){
      this.channels.forEach(ch => ch.removeSource(s));
      s.dispose();
      this.sources.delete(id);
    }
  }

  /**
   * get sound source
   * @param id The polygon identifier.
   * @returns SoundSource | undefined
   */
  getSoundSource(id: PolygonId): SoundSource | undefined {
    return this.sources.get(id);
  }

  /**
   * get all SoundSources
   * @returns Map<PolygonId, SoundSource>
   */
  getAllSources(): Map<PolygonId, SoundSource> {
    return this.sources;
  }


  /**
   * get all mixer channels
   * @returns MixerChannel[]
   */
  getAllChannels(): MixerChannel[] {
    return this.channels;
  }

  /**
   * get master channel
   * @returns MixerChannel
   */
  getMasterChannel(): MixerChannel {
    return this.masterChannel;
  }

  /**
   * @param db the volume in db
   * set master volume
   */
  setMasterVolume(db: number) { //basic volume control, connect to volume knob
    if (db == -60) { //absolute mute
      this.masterGain.gain.rampTo(0, 0.05);
    } else {
      this.masterGain.gain.rampTo(Tone.dbToGain(db), 0.05);
    }
  }

  /**
   * get master volume
   * @returns number
   */
  getMasterVolume(): number {
    return Tone.gainToDb(this.masterGain.gain.value);
  }

  /**
   * @param polygonId The polygon identifier.
   * @param edgeIndex The edge identifier.
   */
  triggerEdgeHit(polygonId: PolygonId, edgeIndex: number) {
    const s = this.sources.get(polygonId);
    if (!s) return;
    s.trigger(edgeIndex);
  }

  /**
   * Clear whole audio bus
   */
  dispose() {
    this.channels.forEach((ch) => ch.dispose());
    this.channels = [];
    this.masterGain.dispose();
    this.masterLimiter.dispose();
    AudioEngine.instance = null;
  }
}
