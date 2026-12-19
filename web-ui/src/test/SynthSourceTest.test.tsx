import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import * as Tone from "tone";

// Mock Tone.js
vi.mock("tone", () => {
  const mockPolySynthMethods = {
    triggerAttackRelease: vi.fn(),
    connect: vi.fn(),
    disconnect: vi.fn(),
    set: vi.fn(),
    get: vi.fn(),
    dispose: vi.fn(),
  };

  const PolySynthMock = vi.fn().mockImplementation(function (this: any, ..._args: any[]) {
    // assign methods to the constructed instance so `new PolySynthMock()` works
    Object.assign(this, mockPolySynthMethods);
  });

  /**
   *
   */
  class MockSynth {}

  return {
    now: vi.fn().mockReturnValue(0),
    PolySynth: PolySynthMock,
    Synth: MockSynth,
  };
});

// Import after mock
import { SynthSource } from "../audio/sources/SynthSource";
import { SoundSource } from "../audio/sources/SoundSource";

describe("SynthSource", () => {
  let synthSource: SynthSource;

  beforeEach(() => {
    vi.clearAllMocks();
    synthSource = new SynthSource();
  });

  afterEach(() => {
    if (synthSource) {
      synthSource.dispose();
    }
  });

  describe("constructor", () => {
    it("should create a SynthSource instance", () => {
      expect(synthSource).toBeInstanceOf(SynthSource);
      expect(synthSource).toBeInstanceOf(SoundSource);
    });

    it("should have correct type and label", () => {
      expect(synthSource.type).toBe("synth");
      expect(synthSource.label).toBe("PolySynth");
    });

    it("should initialize with default mixerChannelId", () => {
      expect(synthSource.getMixerChannelId()).toBe("channel_0");
    });

    it("should initialize with default duration", () => {
      expect(synthSource.getDuration()).toBe("8n");
    });

    it("should initialize empty edgeNotes map", () => {
      expect(synthSource.getEdgeNotes()).toBeInstanceOf(Map);
      expect(synthSource.getEdgeNotes().size).toBe(0);
    });

    it("should create a PolySynth instance", () => {
      expect(Tone.PolySynth).toHaveBeenCalledWith(Tone.Synth, {
        oscillator: { type: "sine" },
        envelope: { attack: 0.003, decay: 0.1, sustain: 0.5, release: 3 },
      });
    });


  });

  describe("getMixerChannelId and setMixerChannelId", () => {
    it("should return the current mixer channel ID", () => {
      expect(synthSource.getMixerChannelId()).toBe("channel_0");
    });

    it("should update the mixer channel ID", () => {
      synthSource.setMixerChannelId("channel_5");
      expect(synthSource.getMixerChannelId()).toBe("channel_5");
    });
  });

  describe("setEdgeNotes", () => {
    it("should set notes for an edge with volume scaling", () => {
      const edgeIndex = 0;
      const notes = ["C4", "E4", "G4"];

      synthSource.setEdgeNotes(edgeIndex, notes);

      const edgeNotes = synthSource.getEdgeNotes();
      expect(edgeNotes.has(edgeIndex)).toBe(true);

      const edgeData = edgeNotes.get(edgeIndex);
      expect(edgeData).toBeDefined();
      expect(edgeData?.notes).toEqual(notes);
      // Volume should be 0.8 / sqrt(3) ≈ 0.462
      expect(edgeData?.v).toBeCloseTo(0.8 / Math.sqrt(3), 3);
    });

    it("should set notes for single note with correct volume", () => {
      const edgeIndex = 1;
      const notes = ["C4"];

      synthSource.setEdgeNotes(edgeIndex, notes);

      const edgeData = synthSource.getEdgeNotes().get(edgeIndex);
      expect(edgeData?.v).toBeCloseTo(0.8, 3);
    });
  });

  describe("setAllEdgeNotes", () => {
    it("should replace all edge notes with new map", () => {
      const newEdgeNotes = new Map();
      const edgeData1 = { notes: ["C4"], v: 0.8 };
      const edgeData2 = { notes: ["D4", "F4"], v: 0.5 };

      newEdgeNotes.set(0, edgeData1);
      newEdgeNotes.set(1, edgeData2);

      synthSource.setAllEdgeNotes(newEdgeNotes);

      const edgeNotes = synthSource.getEdgeNotes();
      expect(edgeNotes.size).toBe(2);
      expect(edgeNotes.get(0)).toEqual(edgeData1);
      expect(edgeNotes.get(1)).toEqual(edgeData2);
    });
  });

  describe("removeEdgeNotes", () => {
    it("should remove notes for a specific edge", () => {
      synthSource.setEdgeNotes(0, ["C4"]);
      synthSource.setEdgeNotes(1, ["D4"]);

      expect(synthSource.getEdgeNotes().has(0)).toBe(true);
      expect(synthSource.getEdgeNotes().has(1)).toBe(true);

      synthSource.removeEdgeNotes(0);

      expect(synthSource.getEdgeNotes().has(0)).toBe(false);
      expect(synthSource.getEdgeNotes().has(1)).toBe(true);
    });

    it("should not throw when removing non-existent edge", () => {
      expect(() => synthSource.removeEdgeNotes(99)).not.toThrow();
    });
  });

  describe("getEdgeNotes", () => {
    it("should return the edge notes map", () => {
      const edgeNotes = synthSource.getEdgeNotes();
      expect(edgeNotes).toBeInstanceOf(Map);

      synthSource.setEdgeNotes(0, ["C4"]);
      expect(edgeNotes.size).toBe(1);
    });
  });

  describe("trigger", () => {
    it("should trigger attack release when edge has notes", () => {
      const edgeIndex = 0;
      const notes = ["C4", "E4"];
      synthSource.setEdgeNotes(edgeIndex, notes);

      synthSource.trigger(edgeIndex);

      const synth = (synthSource as any).synth;
      const edgeData = synthSource.getEdgeNotes().get(edgeIndex);
      expect(synth.triggerAttackRelease).toHaveBeenCalledWith(
        notes,
        "8n",
        0,
        edgeData?.v
      );
    });

    it("should not trigger when edge has no notes", () => {
      const edgeIndex = 0;
      synthSource.trigger(edgeIndex);

      const synth = (synthSource as any).synth;
      expect(synth.triggerAttackRelease).not.toHaveBeenCalled();
    });

    it("should not trigger when notes array is empty", () => {
      const edgeIndex = 0;
      synthSource.setEdgeNotes(edgeIndex, []);

      synthSource.trigger(edgeIndex);

      const synth = (synthSource as any).synth;
      expect(synth.triggerAttackRelease).not.toHaveBeenCalled();
    });

    it("should use current duration value", () => {
      const edgeIndex = 0;
      synthSource.setEdgeNotes(edgeIndex, ["C4"]);
      synthSource.setParam("_duration", "4n");

      synthSource.trigger(edgeIndex);

      const synth = (synthSource as any).synth;
      expect(synth.triggerAttackRelease).toHaveBeenCalledWith(
        ["C4"],
        "4n",
        0,
        expect.any(Number)
      );
    });
  });

  describe("connect", () => {
    it("should connect synth to node", () => {
      const mockNode = {} as Tone.InputNode;
      synthSource.connect(mockNode);

      const synth = (synthSource as any).synth;
      expect(synth.connect).toHaveBeenCalledWith(mockNode);
    });
  });

  describe("disconnect", () => {
    it("should disconnect synth from pipeline", () => {
      synthSource.disconnect();

      const synth = (synthSource as any).synth;
      expect(synth.disconnect).toHaveBeenCalled();
    });
  });

  describe("setParam", () => {
    it("should update duration when key is _duration", () => {
      synthSource.setParam("_duration", "4n");
      expect(synthSource.getDuration()).toBe("4n");
    });

    it("should update nested oscillator type", () => {
      synthSource.setParam("oscillator.type", "square");

      const synth = (synthSource as any).synth;
      expect(synth.set).toHaveBeenCalledWith({
        oscillator: { type: "square" },
      });
    });

    it("should update envelope attack", () => {
      synthSource.setParam("envelope.attack", 0.05);

      const synth = (synthSource as any).synth;
      expect(synth.set).toHaveBeenCalledWith({
        envelope: { attack: 0.05 },
      });
    });

    it("should update detune value", () => {
      synthSource.setParam("detune", 100);

      const synth = (synthSource as any).synth;
      expect(synth.set).toHaveBeenCalledWith({
        detune: 100,
      });
    });
  });

  describe("getParams", () => {
    it("should return current parameters including duration", () => {
      const mockSynthValues = {
        oscillator: { type: "sine" },
        envelope: { attack: 0.01, decay: 0.1, sustain: 0.5, release: 1 },
        detune: 0,
      };

      const synth = (synthSource as any).synth;
      synth.get.mockReturnValue(mockSynthValues);

      const params = synthSource.getParams();

      expect(params._duration).toBe("8n");
      expect(params["oscillator.type"]).toBe("sine");
      expect(params["envelope.attack"]).toBe(0.01);
      expect(params["envelope.decay"]).toBe(0.1);
      expect(params["envelope.sustain"]).toBe(0.5);
      expect(params["envelope.release"]).toBe(1);
      expect(params["detune"]).toBe(0);
    });

    it("should handle missing nested properties gracefully", () => {
      const synth = (synthSource as any).synth;
      synth.get.mockReturnValue({});

      const params = synthSource.getParams();

      expect(params["oscillator.type"]).toBeUndefined();
    });
  });

  describe("getDuration", () => {
    it("should return current duration", () => {
      expect(synthSource.getDuration()).toBe("8n");

      synthSource.setParam("_duration", "4n");
      expect(synthSource.getDuration()).toBe("4n");
    });
  });

  describe("dispose", () => {
    it("should dispose synth and clear edge notes", () => {
      synthSource.setEdgeNotes(0, ["C4"]);
      synthSource.setEdgeNotes(1, ["D4"]);

      expect(synthSource.getEdgeNotes().size).toBe(2);

      synthSource.dispose();

      const synth = (synthSource as any).synth;
      expect(synth.dispose).toHaveBeenCalled();
      expect(synthSource.getEdgeNotes().size).toBe(0);
    });
  });

  describe("volume scaling", () => {
    it("should scale volume inversely with number of notes", () => {
      const singleNote = ["C4"];
      const chord3 = ["C4", "E4", "G4"];
      const chord6 = ["C4", "E4", "G4", "B4", "D5", "F5"];

      synthSource.setEdgeNotes(0, singleNote);
      synthSource.setEdgeNotes(1, chord3);
      synthSource.setEdgeNotes(2, chord6);

      const edge0 = synthSource.getEdgeNotes().get(0);
      const edge1 = synthSource.getEdgeNotes().get(1);
      const edge2 = synthSource.getEdgeNotes().get(2);

      expect(edge0?.v).toBeCloseTo(0.8, 3);
      expect(edge1?.v).toBeCloseTo(0.8 / Math.sqrt(3), 3);
      expect(edge2?.v).toBeCloseTo(0.8 / Math.sqrt(6), 3);
    });
  });

  describe("multiple edges", () => {
    it("should handle multiple edges independently", () => {
      synthSource.setEdgeNotes(0, ["C4"]);
      synthSource.setEdgeNotes(1, ["D4", "F4"]);
      synthSource.setEdgeNotes(2, ["E4", "G4", "B4"]);

      const edgeNotes = synthSource.getEdgeNotes();
      expect(edgeNotes.size).toBe(3);

      synthSource.removeEdgeNotes(1);
      expect(edgeNotes.size).toBe(2);
      expect(edgeNotes.has(1)).toBe(false);
      expect(edgeNotes.has(0)).toBe(true);
      expect(edgeNotes.has(2)).toBe(true);
    });
  });
});