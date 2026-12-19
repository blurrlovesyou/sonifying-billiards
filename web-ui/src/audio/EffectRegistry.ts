import * as Tone from "tone";
import {nanoid} from "nanoid";
import {type ParamDef} from "./sources/SoundSource";

/**
 * registry for all available effects
 *
 * HOW TO ADD A NEW EFFECT:
 * 1. Write a class that extends BaseEffect
 * 2. Add a factory entry to EFFECT_DEFINITIONS
 *
 * thats it ui will (SHOULD) pick up automatically
 */
export interface EffectNode {
  id: string;
  type: string;
  node: Tone.ToneAudioNode;
  paramDefs: ParamDef[];

  /**
   * updates a parameter value on the effect node
   * @param key parameter key
   * @param value new parameter value
   */
  setParam(key: string, value: number | boolean | string): void;

  /**
   * returns all current parameter values
   * @returns object containing parameter values
   */
  getParams(): Record<string, number | boolean | string>;
  label: string;
}

/**
 * simple base class for each effect
 */
abstract class BaseEffect implements EffectNode {
  public readonly id: string;
  public abstract readonly type: string;
  public abstract readonly label: string;
  public abstract readonly node: Tone.ToneAudioNode;
  public abstract readonly paramDefs: ParamDef[];

  /**
   * creates a new effect with a generated id
   */
  constructor() {
    this.id = nanoid(8);
  }

  /**
   * updates a parameter
   * @param key parameter key
   * @param value new parameter value
   */
  abstract setParam(key: string, value: number | boolean | string): void;

  /**
   * returns current parameters
   * @returns current parameters
   */
  abstract getParams(): Record<string, number | boolean | string>;
}

//all effects are completely pulled from the tone.js library with all their parameters, for now i added these three but we can
//add the rest later

/**
 * ---------- reverb -----------
 */
export class ReverbEffect extends BaseEffect {
  type = "reverb" as const;
  label = "Reverb";
  node: Tone.Reverb;

  paramDefs: ParamDef[] = [
    {key: "decay",   label: "Decay",   type: "number", min: 0.1, max: 30, step: 0.1, default: 2.5,  unit: "s"  },
    { key: "preDelay",label: "Pre-Delay",type:"number", min: 0,   max: 0.5,step: 0.001,default:0.01, unit: "s"  },
    { key: "wet",     label: "Wet",     type: "number", min: 0,   max: 1,  step: 0.01, default: 0.4              },
  ];

  /**
   * creates a reverb effect instance
   */
  constructor() {
    super();
    this.node = new Tone.Reverb({ decay: 2.5, preDelay: 0.01, wet: 0.4 });
  }

  /**
   * updates a parameter
   * @param key parameter key
   * @param value new parameter value
   */
  setParam(key: string, value: number | boolean | string) {
    const v = Number(value);
    if (key === "decay")    this.node.decay = v;
    if (key === "preDelay") this.node.preDelay = v;
    if (key === "wet")      this.node.wet.value = v;
  }

  /**
   * returns current parameters
   * @returns current parameters
   */
  getParams() {
    return {
      decay: this.node.decay as number,
      preDelay: this.node.preDelay as number,
      wet: this.node.wet.value,
    };
  }
}

/**
 * ---------- delay -----------
 */
export class DelayEffect extends BaseEffect {
  type = "delay" as const;
  label = "Delay";
  node: Tone.FeedbackDelay;

  paramDefs: ParamDef[] = [
    { key: "delayTime", label: "Time",     type: "number", min: 0,   max: 1,  step: 0.001, default: 0.25, unit: "s" },
    { key: "feedback",  label: "Feedback", type: "number", min: 0,   max: 0.99,step: 0.01, default: 0.3           },
    { key: "wet",       label: "Wet",      type: "number", min: 0,   max: 1,  step: 0.01,  default: 0.5           },
  ];

  /**
   * creates a dleay effect instance
   */
  constructor() {
    super();
    this.node = new Tone.FeedbackDelay({ delayTime: 0.25, feedback: 0.3, wet: 0.5 });
  }

  /**
   * updates a parameter
   * @param key parameter key
   * @param value new parameter value
   */
  setParam(key: string, value: number | boolean | string) {
    const v = Number(value);
    if (key === "delayTime") this.node.delayTime.value = v;
    if (key === "feedback")  this.node.feedback.value  = v;
    if (key === "wet")       this.node.wet.value        = v;
  }

  /**
   * returns current parameters
   * @returns current parameters
   */
  getParams() {
    return {
      delayTime: this.node.delayTime.value as number,
      feedback:  this.node.feedback.value,
      wet:       this.node.wet.value,
    };
  }
}

/**
 * ---------- distortion -----------
 */
export class DistortionEffect extends BaseEffect {
  type = "distortion" as const;
  label = "Distortion";
  node: Tone.Distortion;

  paramDefs: ParamDef[] = [
    { key: "distortion", label: "Drive",    type: "number", min: 0, max: 1,   step: 0.01, default: 0.4 },
    { key: "wet",        label: "Wet",      type: "number", min: 0, max: 1,   step: 0.01, default: 1   },
    { key: "oversample", label: "Oversample",type:"select",                   default: "2x", options: ["none","2x","4x"] },
  ];

  /**
   * creates a distortion effect instance
   */
  constructor() {
    super();
    this.node = new Tone.Distortion({ distortion: 0.4, wet: 1, oversample: "2x" });
  }

  /**
   * updates a parameter
   * @param key parameter key
   * @param value new parameter value
   */
  setParam(key: string, value: number | boolean | string) {
    if (key === "distortion") this.node.distortion = Number(value);
    if (key === "wet")        this.node.wet.value   = Number(value);
    if (key === "oversample") this.node.oversample  = value as OverSampleType;
  }

  /**
   * returns current parameters
   * @returns current parameters
   */
  getParams() {
    return {
      distortion: this.node.distortion,
      wet:        this.node.wet.value,
      oversample: this.node.oversample,
    };
  }
}

/**
 * ---------- chorus -----------
 */
export class ChorusEffect extends BaseEffect {
  type = "chorus" as const;
  label = "Chorus";
  node: Tone.Chorus;

  paramDefs: ParamDef[] = [
    { key: "frequency", label: "Rate",    type: "number", min: 0.01, max: 20,   step: 0.01, default: 1.5,  unit: "Hz" },
    { key: "delayTime", label: "Delay",   type: "number", min: 0,    max: 20,   step: 0.1,  default: 3.5,  unit: "ms" },
    { key: "depth",     label: "Depth",   type: "number", min: 0,    max: 1,    step: 0.01, default: 0.7            },
    { key: "spread",    label: "Spread",  type: "number", min: 0,    max: 180,  step: 1,    default: 180,  unit: "°"  },
    { key: "wet",       label: "Wet",     type: "number", min: 0,    max: 1,    step: 0.01, default: 0.5            },
  ];

  /**
   * creates a chorus effect instance
   */
  constructor() {
    super();
    this.node = new Tone.Chorus({ frequency: 1.5, delayTime: 3.5, depth: 0.7, spread: 180, wet: 0.5 });
    (this.node as Tone.Chorus).start();
  }

  /**
   * updates a parameter
   * @param key parameter key
   * @param value new parameter value
   */
  setParam(key: string, value: number | boolean | string) {
    const v = Number(value);
    if (key === "frequency") this.node.frequency.value = v;
    if (key === "delayTime") this.node.delayTime = v;
    if (key === "depth")     this.node.depth = v;
    if (key === "spread")    this.node.spread = v;
    if (key === "wet")       this.node.wet.value = v;
  }

  /**
   * returns current parameters
   * @returns current parameters
   */
  getParams() {
    return {
      frequency: this.node.frequency.value as number,
      delayTime: this.node.delayTime,
      depth:     this.node.depth,
      spread:    this.node.spread,
      wet:       this.node.wet.value,
    };
  }
}

/**
 * ---------- phaser -----------
 */
export class PhaserEffect extends BaseEffect {
  type = "phaser" as const;
  label = "Phaser";
  node: Tone.Phaser;

  paramDefs: ParamDef[] = [
    { key: "frequency",     label: "Rate",      type: "number", min: 0.01, max: 20,   step: 0.01, default: 0.5,  unit: "Hz" },
    { key: "octaves",       label: "Octaves",   type: "number", min: 1,    max: 8,    step: 1,    default: 3              },
    { key: "Q",             label: "Q",         type: "number", min: 0.1,  max: 20,   step: 0.1,  default: 10             },
    { key: "baseFrequency", label: "Base Freq", type: "number", min: 50,   max: 2000, step: 1,    default: 350,  unit: "Hz" },
    { key: "wet",           label: "Wet",       type: "number", min: 0,    max: 1,    step: 0.01, default: 0.5            },
  ];

  /**
   * creates a phaser effect instance
   * note: stages is a constructor-only option with no public getter/setter in Tone.js
   */
  constructor() {
    super();
    this.node = new Tone.Phaser({ frequency: 0.5, octaves: 3, stages: 10, baseFrequency: 350, wet: 0.5 });
  }

  /**
   * updates a parameter
   * @param key parameter key
   * @param value new parameter value
   */
  setParam(key: string, value: number | boolean | string) {
    const v = Number(value);
    if (key === "frequency")     this.node.frequency.value = v;
    if (key === "octaves")       this.node.octaves = v;
    if (key === "Q")             this.node.Q.value = v;
    if (key === "baseFrequency") this.node.baseFrequency = v;
    if (key === "wet")           this.node.wet.value = v;
  }

  /**
   * returns current parameters
   * @returns current parameters
   */
  getParams() {
    return {
      frequency:    this.node.frequency.value as number,
      octaves:      this.node.octaves,
      Q:            this.node.Q.value,
      baseFrequency: this.node.baseFrequency as number,
      wet:          this.node.wet.value,
    };
  }
}

/**
 * ---------- eq3 -----------
 */
export class EQ3Effect extends BaseEffect {
  type = "eq3" as const;
  label = "EQ3";
  node: Tone.EQ3;

  paramDefs: ParamDef[] = [
    { key: "low",     label: "Low",     type: "number", min: -40, max: 40, step: 0.1, default: 0,   unit: "dB" },
    { key: "mid",     label: "Mid",     type: "number", min: -40, max: 40, step: 0.1, default: 0,   unit: "dB" },
    { key: "high",    label: "High",    type: "number", min: -40, max: 40, step: 0.1, default: 0,   unit: "dB" },
    { key: "lowFrequency",  label: "Low Freq",  type: "number", min: 20,  max: 1000, step: 1, default: 400,  unit: "Hz" },
    { key: "highFrequency", label: "High Freq", type: "number", min: 1000, max: 20000, step: 10, default: 2500, unit: "Hz" },
  ];

  /**
   * creates an eq3 effect instance
   */
  constructor() {
    super();
    this.node = new Tone.EQ3({ low: 0, mid: 0, high: 0, lowFrequency: 400, highFrequency: 2500 });
  }

  /**
   * updates a parameter
   * @param key parameter key
   * @param value new parameter value
   */
  setParam(key: string, value: number | boolean | string) {
    const v = Number(value);
    if (key === "low")           this.node.low.value = v;
    if (key === "mid")           this.node.mid.value = v;
    if (key === "high")          this.node.high.value = v;
    if (key === "lowFrequency")  this.node.lowFrequency.value = v;
    if (key === "highFrequency") this.node.highFrequency.value = v;
  }

  /**
   * returns current parameters
   * @returns current parameters
   */
  getParams() {
    return {
      low:           this.node.low.value,
      mid:           this.node.mid.value,
      high:          this.node.high.value,
      lowFrequency:  this.node.lowFrequency.value,
      highFrequency: this.node.highFrequency.value,
    };
  }
}

/**
 * ---------- autofilter -----------
 */
export class AutoFilterEffect extends BaseEffect {
  type = "autofilter" as const;
  label = "Auto Filter";
  node: Tone.AutoFilter;

  paramDefs: ParamDef[] = [
    { key: "frequency",    label: "Rate",        type: "number", min: 0.01, max: 20,    step: 0.01, default: 1,    unit: "Hz"  },
    { key: "baseFrequency", label: "Base Freq",  type: "number", min: 20,   max: 20000, step: 1,    default: 200,  unit: "Hz"  },
    { key: "octaves",      label: "Octaves",     type: "number", min: 1,    max: 8,     step: 0.5,  default: 2.6              },
    { key: "depth",        label: "Depth",       type: "number", min: 0,    max: 1,     step: 0.01, default: 1                },
    { key: "wet",          label: "Wet",         type: "number", min: 0,    max: 1,     step: 0.01, default: 1                },
    { key: "type",         label: "LFO Shape",   type: "select",                        default: "sine", options: ["sine", "square", "triangle", "sawtooth"] },
    { key: "filterType",   label: "Filter Type", type: "select",                        default: "lowpass", options: ["lowpass", "highpass", "bandpass", "notch"] },
  ];

  /**
   * creates an autofilter effect instance
   */
  constructor() {
    super();
    this.node = new Tone.AutoFilter({ frequency: 1, baseFrequency: 200, octaves: 2.6, depth: 1, wet: 1, type: "sine" });
    // AutoFilter LFO must be started to modulate
    this.node.start();
  }

  /**
   * updates a parameter
   * @param key parameter key
   * @param value new parameter value
   */
  setParam(key: string, value: number | boolean | string) {
    if (key === "frequency")     this.node.frequency.value = Number(value);
    if (key === "baseFrequency") this.node.baseFrequency = Number(value);
    if (key === "octaves")       this.node.octaves = Number(value);
    if (key === "depth")         this.node.depth.value = Number(value);
    if (key === "wet")           this.node.wet.value = Number(value);
    if (key === "type")          this.node.type = value as Tone.ToneOscillatorType;
    if (key === "filterType")    this.node.filter.type = value as BiquadFilterType;
  }

  /**
   * returns current parameters
   * @returns current parameters
   */
  getParams() {
    return {
      frequency:    this.node.frequency.value as number,
      baseFrequency: this.node.baseFrequency as number,
      octaves:      this.node.octaves,
      depth:        this.node.depth.value,
      wet:          this.node.wet.value,
      type:         this.node.type,
      filterType:   this.node.filter.type,
    };
  }
}


export type EffectType = "reverb" | "delay" | "distortion" | "chorus" | "phaser" | "eq3" | "autofilter";

export type AnyEffect = ReverbEffect | DelayEffect | DistortionEffect | ChorusEffect | PhaserEffect | EQ3Effect | AutoFilterEffect;

/**
 * all effect definitions
 * to add more effects add here and create effect class that extends base effect class
 */
export const EFFECT_DEFINITIONS: Record<EffectType, { label: string; create: () => AnyEffect }> = {
  reverb:      { label: "Reverb",      create: () => new ReverbEffect()      },
  delay:       { label: "Delay",       create: () => new DelayEffect()       },
  distortion:  { label: "Distortion",  create: () => new DistortionEffect()  },
  chorus:      { label: "Chorus",      create: () => new ChorusEffect()      },
  phaser:      { label: "Phaser",      create: () => new PhaserEffect()      },
  eq3:         { label: "EQ3",         create: () => new EQ3Effect()         },
  autofilter:  { label: "Auto Filter", create: () => new AutoFilterEffect()  },
};

/**
 * creates an effect instance from the registry
 * @param type effect type
 * @returns created effect instance
 */
export function createEffect(type: EffectType): AnyEffect {
  return EFFECT_DEFINITIONS[type].create();
}