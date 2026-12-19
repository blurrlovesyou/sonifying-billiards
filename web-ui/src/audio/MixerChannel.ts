import * as Tone from "tone";
import {SoundSource} from "./sources/SoundSource";
import {type EffectNode} from "./EffectRegistry";

/**
 * Tone.Channel which has volume, pan, mute and solo and with an array of SoundSources (one per edge)
 * and an ordered effects chain
 *
 * signal flow = SoundSources => channelInput => [effect0 => effect1 => ...] => channelFader => masterBus
 */

export interface MixerChannelState {
  id: string; //"channel_1"
  label: string; //"Insert 1"
  volume: number;
  pan: number; //from -1 to 1
  mute: boolean;
  solo: boolean; //to just hear one polygon
  effects: EffectNode[];
}

/**
 * mixer channel
 */
export class MixerChannel {
  public readonly id: string;
  public readonly label: string;

  //separte sample per edge, but if user only inputs a single sample then all edges get same SoundSource,
  //and the sample is pitched per edge
  private sources: SoundSource[] = [];
  private effectChain: EffectNode[] = []; //orderd list of effects on mixerchannel (order needed)

  private channelInput: Tone.Gain;
  private faderPan: StereoPannerNode;
  private faderVol: Tone.Volume;
  // never touched by rewireEffects so the analyser connection is never severed
  private meterTap: Tone.Gain;
  private faderSolo: Tone.Solo;

  //runs off the audio thread, way more efficient than Tone.Meter
  private analyser: AnalyserNode;
  private analyserBuf: Float32Array<ArrayBuffer>;


  /**
   * create mixer channel and connect to masterBus
   * @param id id
   * @param masterBus b
   */
  constructor(id: string, masterBus: Tone.InputNode) {
    this.id = id;
    this.label = id === "channel_0" ? 'Master Channel' : `Insert ${id.split('_')[1]}`;

    const ctx = Tone.getContext().rawContext as AudioContext;

    this.channelInput = new Tone.Gain(1);
    this.channelInput.channelCount = 2;
    this.channelInput.channelCountMode = "explicit";

    //native stereo as tone.js doesnt support stereo input into Tone.Channel
    this.faderPan = ctx.createStereoPanner();
    this.faderPan.pan.value = 0;

    //Tone.Channel parts raw
    this.faderVol = new Tone.Volume(0);
    this.meterTap  = new Tone.Gain(1);
    this.faderSolo = new Tone.Solo();

    this.channelInput.connect(this.faderPan as unknown as Tone.InputNode);
    Tone.connect(this.faderPan, this.faderVol);
    this.faderVol.connect(this.meterTap);
    this.meterTap.connect(this.faderSolo);
    this.faderSolo.connect(masterBus);


    //analyses faderVol, does not perserve stereo in visual, could be changed in future
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 256; //visual res
    this.analyser.smoothingTimeConstant = 0.5; //smoothes visual
    this.analyserBuf = new Float32Array(this.analyser.frequencyBinCount);
    this.meterTap.connect(this.analyser as unknown as Tone.InputNode);
  }

  /**
   * add a sound source to the mixer channel
   * @param source -
   */
  addSource(source: SoundSource) {
    if (!this.sources.includes(source)) {
      this.sources.push(source);
      source.connect(this.channelInput);
    }
  }

  /**
   * used for masterChannel
   */
  public get input(): Tone.InputNode {
    return this.channelInput;
  }

  /**
   * peak amplitude level form 0.0 to 1.0
   */
  public getLevel(): number {
    this.analyser.getFloatTimeDomainData(this.analyserBuf);
    let peak = 0;
    for (let i = 0; i < this.analyserBuf.length; i++) {
      const abs = Math.abs(this.analyserBuf[i]);
      if (abs > peak) peak = abs;
    }
    return peak;
  }

  /**
   * get all sound sources
   * @returns soundSources
   */
  getSources(): SoundSource[] {
    return this.sources;
  }

  /**
   * remove source
   * @param source -
   */
  removeSource(source: SoundSource) {
    const idx = this.sources.indexOf(source);
    if (idx !== -1) {
      source.disconnect();
      this.sources.splice(idx, 1);
    }
  }

  /**
   * clears all sources connected to this channel
   */
  disconnectAllSources() {
    this.sources.forEach((src) => {
      src.disconnect();
    });
    this.sources = [];
  }

  //eeeefffeeeeeeccctttttttssssssssssss

  /**
   * add effect at tail of effects chain orrrrr at specific index!!!!!
   * @param effect -
   * @param atIndex -
   */
  addEffect(effect: EffectNode, atIndex?: number) {
    const idx = atIndex !== undefined ? atIndex : this.effectChain.length; //so if no index given just add at tail
    this.effectChain.splice(idx, 0, effect);
    this.rewireEffects();
  }

  /**
   * remove effect by id
   * @param effectId -
   */
  removeEffect(effectId: string) {
    const idx = this.effectChain.findIndex((e) => e.id === effectId);
    if (idx === -1) return;
    const [removed] = this.effectChain.splice(idx, 1);
    removed.node.dispose();
    this.rewireEffects();
  }

  /**
   * reorder effect from to
   * @param fromIndex x
   * @param toIndex x
   */
  reorderEffects(fromIndex: number, toIndex: number) {
    if (fromIndex === toIndex) return;
    const [moved] = this.effectChain.splice(fromIndex, 1);
    this.effectChain.splice(toIndex, 0, moved);
    this.rewireEffects();
  }

  /**
   *
   * @returns whole effect chain
   */
  getEffects(): EffectNode[] {
    return [...this.effectChain];
  }

  /**
   * change param of effect
   * @param effectId x
   * @param param x
   * @param value x
   */
  setEffectParam(effectId: string, param: string, value: number | string | boolean) {
    const fx = this.effectChain.find((e) => e.id === effectId);
    if (!fx) return;
    fx.setParam(param, value);
  }

  /**
   * return effect params of certain effect
   * @param effectId x
   * @returns return all effect params
   */
  getEffectParams(effectId: string): Record<string, unknown> {
    const fx = this.effectChain.find((e) => e.id === effectId);
    return fx ? fx.getParams() : {};
  }

  /**
   * disconnect everything and rewrite again!
   */
  private rewireEffects() {
    //dissconect
    this.channelInput.disconnect();
    this.faderPan.disconnect();
    this.effectChain.forEach(fx => fx.node.disconnect());

    //build signal flow from head to .. what comes before tail?
    if (this.effectChain.length === 0) {
      Tone.connect(this.channelInput, this.faderPan);
    } else {
      Tone.connect(this.channelInput, this.effectChain[0].node);
      for (let i = 0; i < this.effectChain.length - 1; i++) {
        Tone.connect(this.effectChain[i].node, this.effectChain[i + 1].node);
      }
      Tone.connect(this.effectChain[this.effectChain.length - 1].node, this.faderPan);
    }

    //complete fader chain
    Tone.connect(this.faderPan, this.faderVol);
  }

  //fader (tone.channel) controlls:

  /**
   *
   * @param db x
   */
  setVolume(db: number) { this.faderVol.volume.value = db; }
  /**
   *
   * @returns x
   */
  getVolume(): number { return this.faderVol.volume.value; }
  /**
   *
   * @param pan x
   */
  setPan(pan: number) { this.faderPan.pan.value = pan; }
  /**
   *
   * @returns x
   */
  getPan(): number { return this.faderPan.pan.value; }
  /**
   *
   * @param muted x
   */
  setMute(muted: boolean) { this.faderVol.mute = muted; }
  /**
   *
   * @returns x
   */
  isMuted(): boolean { return this.faderVol.mute; }
  /**
   *
   * @param solo x
   */
  setSolo(solo: boolean) { this.faderSolo.solo = solo; }
  /**
   *
   * @returns x
   */
  isSolo(): boolean { return this.faderSolo.solo; }
  /**
   * just return state of mixerchannel
   */
  getState(): MixerChannelState {
    return {
      id: this.id,
      label: this.label,
      volume: this.getVolume(),
      pan: this.getPan(),
      mute: this.isMuted(),
      solo: this.isSolo(),
      effects: this.getEffects(),
    };
  }

  /**
   * dispose
   */
  dispose() {
    this.disconnectAllSources()
    this.effectChain.forEach((fx) => fx.node.dispose());
    this.effectChain = [];
    this.channelInput.dispose();
    this.faderPan.disconnect();
    this.faderVol.dispose();
    this.meterTap.dispose();
    this.faderSolo.dispose();
    this.analyser.disconnect();
  }
}
