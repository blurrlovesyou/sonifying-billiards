import * as Tone from "tone";

export type ParamType = "number" | "boolean" | "select";

/**
 * definition object for configurable parameters.
 */
export interface ParamDef {
  key: string;
  label: string;
  type: ParamType;
  min?: number;
  max?: number;
  step?: number;
  default: number | boolean | string;
  options?: string[];
  unit?: string;
}

interface EdgeData {
  notes: string[];
  v: number;
}

/**
 * abstract base class for every sound source in the pipeline.
 * eg for synth source and samplesource, maybe even more later?)
 */
export abstract class SoundSource {
  abstract readonly type: string; //id type (eg "synth" | "sampler")
  abstract readonly label: string; // use in ui
  abstract readonly paramDefs: ParamDef[];
  abstract mixerChannelId: string;
  abstract edgeNotes: Map<number, EdgeData>;
  abstract duration: string;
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
   * get notes
   * @returns edgeNotes
   */
  getEdgeNotes(){
    return this.edgeNotes;
  }

  /**
   * get duration of note
   * @returns duration
   */
  getDuration(){
    return this.duration;
  }


  /**
   * triggers playback of the sound source
   * @param note optional note value
   */
  abstract trigger(edgeIndex: number): void;

  /**
   * connects the source to an input node
   * @param node audio node
   */
  abstract connect(node: Tone.InputNode): void;

  /**
   * disconnects the source from the pipelines
   */
  abstract disconnect(): void;

  /**
   * disposes the sound
   */
  abstract dispose(): void;

  /**
   * updates a parameter value
   * @param key parameter key
   * @param value new parameter value
   */
  abstract setParam(key: string, value: number | boolean | string): void;

  /**
   * returns current parameter values
   * @returns object containing parameter values
   */
  abstract getParams(): Record<string, number | boolean | string>;
}