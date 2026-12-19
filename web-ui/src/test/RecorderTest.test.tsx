import { describe, it, expect, beforeEach, vi } from "vitest";

// --------------------
// Mock Tone.js Setup
// --------------------
let mockBlobType = "audio/webm";
let currentToneTime = 10;

const recorderMock = {
  start: vi.fn().mockResolvedValue(undefined),
  stop: vi.fn().mockImplementation(() =>
    Promise.resolve(new Blob(["audio-data"], { type: mockBlobType }))
  ),
};

vi.mock("tone", () => {
  return {
    Recorder: vi.fn().mockImplementation(function () {
      return recorderMock;
    }),
    now: vi.fn(() => currentToneTime),
  };
});

// --------------------
// Mock URL API
// --------------------
const mockCreateObjectURL = vi.fn(() => "blob:url");
const globalObj: any = globalThis;
Object.defineProperty(globalObj, "URL", {
  value: {
    createObjectURL: mockCreateObjectURL,
  },
});

// --------------------
// Mock DOM Link Click Element
// --------------------
const mockClick = vi.fn();
let mockAnchorElement: any = {};

beforeEach(() => {
  vi.clearAllMocks();
  mockBlobType = "audio/webm"; // Reset default codec format
  currentToneTime = 10; // Reset initial tone timeline sequence

  if (typeof document === "undefined") {
    (globalObj as any).document = {};
  }

  mockAnchorElement = {
    href: "",
    download: "",
    click: mockClick,
  };

  Object.defineProperty(document, "createElement", {
    value: vi.fn((tagName) => {
      if (tagName === "a") return mockAnchorElement;
      return {};
    }),
    configurable: true,
  });
});

// --------------------
// Target Class Import
// --------------------
import { Recorder, type Recording } from "../audio/Recorder";
import * as Tone from "tone";

describe("Recorder", () => {
  let masterBus: any;
  let recorder: Recorder;

  beforeEach(() => {
    masterBus = {
      connect: vi.fn(),
    };
    recorder = new Recorder(masterBus);
  });

  it("connects the master bus to a Tone.Recorder", () => {
    expect(Tone.Recorder).toHaveBeenCalled();
    expect(masterBus.connect).toHaveBeenCalledWith(recorderMock);
  });

  it("start/stop produces a Recording with correct duration and fields", async () => {
    currentToneTime = 10.0;
    await recorder.start();

    // advance mock time
    currentToneTime = 14.5;
    const res = await recorder.stop();

    expect(res).not.toBeNull();
    expect(res?.id).toContain("rec-");
    expect(res?.name).toBe("Sonifiying Billiards Rec - 1.webm");
    expect(res?.duration).toBeCloseTo(4.5, 5);
    expect(res?.url).toBe("blob:url");
    expect(res?.filetype).toBe("audio/webm");
  });

  it("stop called while idle returns null", async () => {
    const res = await recorder.stop();
    expect(res).toBeNull();
  });

  it("maps .ogg extension when blob.type includes 'ogg'", async () => {
    mockBlobType = "audio/ogg";
    await recorder.start();
    const res = await recorder.stop();
    expect(res?.filetype).toBe("audio/ogg");
    expect(res?.name).toBe("Sonifiying Billiards Rec - 1.ogg");
  });

  it("maps .m4a extension when blob.type includes 'mp4'", async () => {
    mockBlobType = "audio/mp4";
    await recorder.start();
    const res = await recorder.stop();
    expect(res?.filetype).toBe("audio/mp4");
    expect(res?.name).toBe("Sonifiying Billiards Rec - 1.m4a");
  });

  it("uses default .webm extension when type is wav (no mapping) and preserves filetype", async () => {
    const toneRec = (recorder as any).toneRecorder;
    toneRec.stop = vi.fn().mockResolvedValue(new Blob(["w"], { type: "audio/wav" }));
    await recorder.start();
    const res = await recorder.stop();
    expect(res).not.toBeNull();
    expect(res?.filetype).toBe("audio/wav");
    expect(res?.name).toBe("Sonifiying Billiards Rec - 1.webm");
  });

  it("handles falsy blob.type: filetype set to empty string, name uses default extension", async () => {
    const toneRec = (recorder as any).toneRecorder;
    toneRec.stop = vi.fn().mockResolvedValue(new Blob(["b"], { type: "" }));
    await recorder.start();
    const res = await recorder.stop();
    expect(res).not.toBeNull();
    expect(res?.filetype).toBe("");
    expect(res?.name).toBe("Sonifiying Billiards Rec - 1.webm");
  });

  it("download creates an anchor and triggers click", () => {
    const payload: Recording = {
      id: "rec-1",
      name: "Sonifiying Billiards Rec - 1.webm",
      blob: new Blob(),
      url: "blob:url",
      duration: 1,
      filetype: "audio/webm",
    };

    recorder.download(payload);

    expect(document.createElement).toHaveBeenCalledWith("a");
    expect(mockAnchorElement.href).toBe("blob:url");
    expect(mockAnchorElement.download).toBe(payload.name);
    expect(mockClick).toHaveBeenCalled();
  });

  it("calling start twice only starts underlying recorder once", async () => {
    await recorder.start();
    await recorder.start();
    const toneRec = (recorder as any).toneRecorder;
    expect(toneRec.start).toHaveBeenCalledTimes(1);
  });
});