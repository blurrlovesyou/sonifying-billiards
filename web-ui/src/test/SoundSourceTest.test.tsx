import { describe, it, expect, vi, beforeEach } from "vitest";
import { SoundSource } from "../audio/sources/SoundSource";

// Minimal concrete implementation for testing
/**
 *
 */
class TestSoundSource extends SoundSource {
  readonly type = "test";
  readonly label = "Test Source";

  readonly paramDefs = [
    {
      key: "gain",
      label: "Gain",
      type: "number" as const,
      default: 1,
    },
  ];

  mixerChannelId = "channel_0";

  edgeNotes = new Map([
    [
      0,
      {
        notes: ["C4"],
        v: 1,
      },
    ],
  ]);

  duration = "8n";

  trigger = vi.fn();
  connect = vi.fn();
  disconnect = vi.fn();
  dispose = vi.fn();
  setParam = vi.fn();
  getParams = vi.fn(() => ({
    gain: 1,
  }));
}

describe("SoundSource", () => {
  let source: TestSoundSource;

  beforeEach(() => {
    source = new TestSoundSource();
  });

  describe("default properties", () => {
    it("has expected default values", () => {
      expect(source.type).toBe("test");
      expect(source.label).toBe("Test Source");
      expect(source.duration).toBe("8n");
      expect(source.mixerChannelId).toBe("channel_0");
    });

    it("contains parameter definitions", () => {
      expect(source.paramDefs).toHaveLength(1);

      expect(source.paramDefs[0]).toEqual({
        key: "gain",
        label: "Gain",
        type: "number",
        default: 1,
      });
    });
  });

  describe("mixer channel id", () => {
    it("returns current mixer channel id", () => {
      expect(source.getMixerChannelId()).toBe(
        "channel_0"
      );
    });

    it("updates mixer channel id", () => {
      source.setMixerChannelId("channel_5");

      expect(source.getMixerChannelId()).toBe(
        "channel_5"
      );
    });
  });

  describe("edge notes", () => {
    it("returns edge notes map", () => {
      const notes = source.getEdgeNotes();

      expect(notes).toBe(source.edgeNotes);
    });

    it("contains expected note data", () => {
      expect(
        source.getEdgeNotes().get(0)
      ).toEqual({
        notes: ["C4"],
        v: 1,
      });
    });
  });

  describe("duration", () => {
    it("returns duration", () => {
      expect(source.getDuration()).toBe("8n");
    });

    it("reflects duration changes", () => {
      source.duration = "4n";

      expect(source.getDuration()).toBe("4n");
    });
  });

  describe("abstract method implementations", () => {
    it("calls trigger", () => {
      source.trigger(2);

      expect(source.trigger).toHaveBeenCalledWith(
        2
      );
    });

    it("calls connect", () => {
      const node = {} as any;

      source.connect(node);

      expect(source.connect).toHaveBeenCalledWith(
        node
      );
    });

    it("calls disconnect", () => {
      source.disconnect();

      expect(source.disconnect).toHaveBeenCalled();
    });

    it("calls dispose", () => {
      source.dispose();

      expect(source.dispose).toHaveBeenCalled();
    });

    it("calls setParam", () => {
      source.setParam("gain", 0.5);

      expect(source.setParam).toHaveBeenCalledWith(
        "gain",
        0.5
      );
    });

    it("returns params", () => {
      expect(source.getParams()).toEqual({
        gain: 1,
      });
    });
  });
});