import * as Tone from "tone";

export interface Recording {
  id: string;
  name: string;
  blob: Blob;
  url: string;
  duration: number;
  filetype: string;
}

/**
 * records the master bus output using Tone.Recorder and saves as a wav or webm file
 */
export class Recorder {
  private toneRecorder: Tone.Recorder;
  private state: "idle" | "recording" = "idle";
  private startTime = 0;
  private recordingCount = 0;

  /**
   * constructer which connects
   * @param master master audio node
   */
  constructor(master: Tone.ToneAudioNode) {
    this.toneRecorder = new Tone.Recorder();
    master.connect(this.toneRecorder);
  }

  /**
   * start a recording
   */
  async start() {
    if (this.state !== "idle") return;
    this.state = "recording";
    await this.toneRecorder.start();
    this.startTime = Tone.now();
  }

  /**
   * stop recoring and save it
   * @returns
   */
  async stop(): Promise<Recording | null> {
    if (this.state !== "recording") return null;

    const blob = await this.toneRecorder.stop();
    const duration = Tone.now() - this.startTime;
    this.state = "idle";
    this.recordingCount++;

    const url = URL.createObjectURL(blob);

    //map to what the browser uses
    let extension = "webm";
    if (blob.type.includes("ogg")) extension = "ogg";
    if (blob.type.includes("mp4")) extension = "m4a";

    return {
      id: `rec-${Date.now()}`,
      name: `Sonifiying Billiards Rec - ${this.recordingCount}.${extension}`,
      blob,
      url,
      duration,
      filetype: blob.type,
    };
  }

  /**
   * download a recording
   * @param entry entry
   */
  download(entry: Recording) {
    const a = document.createElement("a");
    a.href = entry.url;
    a.download = entry.name;
    a.click();
  }
}