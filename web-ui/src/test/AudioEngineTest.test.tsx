import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

// Mock Tone.js before importing AudioEngine
vi.mock("tone", () => {
  const mockGainNode = {
    gain: {
      value: 0.25,
      rampTo: vi.fn(),
    },
    connect: vi.fn(),
    dispose: vi.fn(),
  };

  const mockLimiter = {
    connect: vi.fn(),
    dispose: vi.fn(),
  };

  const mockCompressor = {
    connect: vi.fn(),
  };

  const mockWaveShaper = {
    connect: vi.fn(),
    toDestination: vi.fn(),
    dispose: vi.fn(),
    _fn: undefined as any,
  };

  return {
    // expose helpers at top-level so imports like `Tone.start` work
    start: vi.fn().mockResolvedValue(undefined),
    dbToGain: vi.fn((db: number) => Math.pow(10, db / 20)),
    gainToDb: vi.fn((gain: number) => 20 * Math.log10(gain)),
    Gain: vi.fn().mockImplementation(function () {
      return mockGainNode;
    }),
    Limiter: vi.fn().mockImplementation(function () {
      return mockLimiter;
    }),
    Compressor: vi.fn().mockImplementation(function () {
      return mockCompressor;
    }),
    WaveShaper: vi.fn().mockImplementation(function (fn: any) {
      mockWaveShaper._fn = fn;
      return mockWaveShaper;
    }),
  };
});

// Mock MixerChannel
vi.mock("../audio/MixerChannel", () => {
  const mockMixerChannel = {
    addSource: vi.fn(),
    removeSource: vi.fn(),
    dispose: vi.fn(),
  };

  return {
    MixerChannel: vi.fn().mockImplementation(function (this: any, id: string, input: any) {
      return {
        ...mockMixerChannel,
        id,
        input,
      };
    }),
  };
});

// Mock Recorder
vi.mock("../audio/Recorder", () => ({
  Recorder: vi.fn().mockImplementation(function () {
    return {
      dispose: vi.fn(),
    };
  }),
}));

// Mock SoundSource
vi.mock("../audio/sources/SoundSource", () => ({
  SoundSource: vi.fn().mockImplementation(function (this: any) {
    this.trigger = vi.fn();
    this.dispose = vi.fn();
    this.getMixerChannelId = vi.fn().mockReturnValue("channel_0");
    this.getEdgeNotes = vi.fn().mockReturnValue(new Map());
    this.getDuration = vi.fn().mockReturnValue("8n");
    this.setMixerChannelId = vi.fn();
    this.setAllEdgeNotes = vi.fn();
    this.setParam = vi.fn();
  }),
}));

// Mock SynthSource
vi.mock("../audio/sources/SynthSource", () => ({
  SynthSource: vi.fn().mockImplementation(function (this: any) {
    this.trigger = vi.fn();
    this.dispose = vi.fn();
    this.getMixerChannelId = vi.fn().mockReturnValue("channel_0");
    this.getEdgeNotes = vi.fn().mockReturnValue(new Map());
    this.getDuration = vi.fn().mockReturnValue("8n");
    this.setMixerChannelId = vi.fn();
    this.setAllEdgeNotes = vi.fn();
    this.setParam = vi.fn();
    this.type = "synth";
  }),
}));

// Mock SamplerSource
vi.mock("../audio/sources/SamplerSource", () => ({
  SamplerSource: vi.fn().mockImplementation(function (this: any) {
    this.trigger = vi.fn();
    this.dispose = vi.fn();
    this.getMixerChannelId = vi.fn().mockReturnValue("channel_0");
    this.getEdgeNotes = vi.fn().mockReturnValue(new Map());
    this.getDuration = vi.fn().mockReturnValue("8n");
    this.setMixerChannelId = vi.fn();
    this.setAllEdgeNotes = vi.fn();
    this.setParam = vi.fn();
    this.type = "sampler";
  }),
}));

// Import after mocks
import { AudioEngine, type PolygonId } from "../audio/AudioEngine";
import { SynthSource } from "../audio/sources/SynthSource";
import { SamplerSource } from "../audio/sources/SamplerSource";
import * as Tone from "tone";

describe("AudioEngine", () => {
  let audioEngine: AudioEngine;

  beforeEach(() => {
    vi.clearAllMocks();
    // Reset the singleton instance
    (AudioEngine as any).instance = null;
    audioEngine = AudioEngine.getInstance();
  });

  afterEach(() => {
    if (audioEngine) {
      audioEngine.dispose();
    }
  });

  describe("getInstance", () => {
    it("should return the same instance on multiple calls", () => {
      const instance1 = AudioEngine.getInstance();
      const instance2 = AudioEngine.getInstance();
      expect(instance1).toBe(instance2);
    });

    it("should create a new instance if none exists", () => {
      expect(AudioEngine.getInstance()).toBeInstanceOf(AudioEngine);
    });
  });

  describe("start", () => {
    it("should call Tone.start", async () => {
      await audioEngine.start();
      expect(Tone.start).toHaveBeenCalled();
    });

    it('WaveShaper mapping function returns expected values', () => {
      const fn = (Tone as any).WaveShaper.mock.calls[0][0] as (x: number) => number;
      expect(typeof fn).toBe('function');
      const small = fn(0.5);
      expect(small).toBeCloseTo(0.5);
      const large = fn(1.0);
      expect(typeof large).toBe('number');
      expect(large).not.toBeCloseTo(1.0);
    });
  });

  describe("addPolygon", () => {
    it("should create a new SynthSource for a new polygon", () => {
      const polygonId: PolygonId = "polygon1";
      const source = audioEngine.addPolygon(polygonId);

      expect(source).toBeDefined();
      expect(SynthSource).toHaveBeenCalled();
      expect(audioEngine.getSoundSource(polygonId)).toBe(source);
    });

    it("should return existing source if polygon already exists", () => {
      const polygonId: PolygonId = "polygon1";
      const source1 = audioEngine.addPolygon(polygonId);
      const source2 = audioEngine.addPolygon(polygonId);

      expect(source1).toBe(source2);
      expect(SynthSource).toHaveBeenCalledTimes(1);
    });

    it("should add source to master channel", () => {
      const polygonId: PolygonId = "polygon1";
      const source = audioEngine.addPolygon(polygonId);
      const masterChannel = audioEngine.getMasterChannel();

      expect(masterChannel.addSource).toHaveBeenCalledWith(source);
    });
  });

  describe("switchSoundSource", () => {
    it("should switch to synth source", () => {
      const polygonId: PolygonId = "polygon1";
      audioEngine.addPolygon(polygonId);

      const newSource = audioEngine.switchSoundSource(polygonId, "synth");

      expect(SynthSource).toHaveBeenCalled();
      expect(newSource).toBeDefined();
      expect(audioEngine.getSoundSource(polygonId)).toBe(newSource);
    });

    it("should switch to pitched sampler source", () => {
      const polygonId: PolygonId = "polygon1";
      audioEngine.addPolygon(polygonId);

      const newSource = audioEngine.switchSoundSource(polygonId, "pitched");

      expect(SamplerSource).toHaveBeenCalled();
      expect(newSource).toBeDefined();
    });

    it("should switch to perEdge sampler source", () => {
      const polygonId: PolygonId = "polygon1";
      audioEngine.addPolygon(polygonId);

      const newSource = audioEngine.switchSoundSource(polygonId, "perEdge");

      expect(SamplerSource).toHaveBeenCalled();
      expect(newSource).toBeDefined();
      expect(newSource.setParam).toHaveBeenCalledWith("_mode", "perEdge");
    });

    it("should switch mode on existing SamplerSource to pitched without recreating", () => {
      const polygonId: PolygonId = "polygon1";
      audioEngine.addPolygon(polygonId);
      const samplerSource = audioEngine.switchSoundSource(polygonId, "pitched");
      vi.clearAllMocks();

      const sameSource = audioEngine.switchSoundSource(polygonId, "pitched");

      expect(sameSource).toBe(samplerSource);
      expect(samplerSource.setParam).toHaveBeenCalledWith("_mode", "pitched");
      expect(SamplerSource).not.toHaveBeenCalled();
    });


    it("should switch mode on existing SamplerSource without recreating", () => {
      const polygonId: PolygonId = "polygon1";
      // First create a sampler source
      audioEngine.addPolygon(polygonId);
      const samplerSource = audioEngine.switchSoundSource(polygonId, "pitched");

      // Clear mock calls to verify only the mode switch happens
      vi.clearAllMocks();

      // Switch mode on existing sampler
      const sameSource = audioEngine.switchSoundSource(polygonId, "perEdge");

      expect(sameSource).toBe(samplerSource);
      expect(samplerSource.setParam).toHaveBeenCalledWith("_mode", "perEdge");
      // Should not create a new SamplerSource
      expect(SamplerSource).not.toHaveBeenCalled();
    });
  });

  describe("removePolygon", () => {
    it("should remove existing polygon", () => {
      const polygonId: PolygonId = "polygon1";
      audioEngine.addPolygon(polygonId);

      expect(audioEngine.getSoundSource(polygonId)).toBeDefined();

      audioEngine.removePolygon(polygonId);

      expect(audioEngine.getSoundSource(polygonId)).toBeUndefined();
    });

    it("should not throw when removing non-existent polygon", () => {
      expect(() => audioEngine.removePolygon("nonexistent")).not.toThrow();
    });

    it("should dispose the source when removing", () => {
      const polygonId: PolygonId = "polygon1";
      const source = audioEngine.addPolygon(polygonId);

      audioEngine.removePolygon(polygonId);

      expect(source.dispose).toHaveBeenCalled();
    });
  });

  describe("getSoundSource", () => {
    it("should return undefined for non-existent polygon", () => {
      expect(audioEngine.getSoundSource("nonexistent")).toBeUndefined();
    });

    it("should return the correct source for existing polygon", () => {
      const polygonId: PolygonId = "polygon1";
      const source = audioEngine.addPolygon(polygonId);

      expect(audioEngine.getSoundSource(polygonId)).toBe(source);
    });
  });

  describe("getAllSources", () => {
    it("should return all sources", () => {
      const source1 = audioEngine.addPolygon("polygon1");
      const source2 = audioEngine.addPolygon("polygon2");

      const allSources = audioEngine.getAllSources();

      expect(allSources.size).toBe(2);
      expect(allSources.get("polygon1")).toBe(source1);
      expect(allSources.get("polygon2")).toBe(source2);
    });
  });

  describe("getAllChannels", () => {
    it("should return all mixer channels (master + 16 additional)", () => {
      const channels = audioEngine.getAllChannels();

      expect(channels).toHaveLength(17); // master + 16
      expect(channels[0].id).toBe("channel_0");
      for (let i = 1; i <= 16; i++) {
        expect(channels[i].id).toBe(`channel_${i}`);
      }
    });
  });

  describe("getMasterChannel", () => {
    it("should return the master channel", () => {
      const masterChannel = audioEngine.getMasterChannel();

      expect(masterChannel.id).toBe("channel_0");
    });
  });

  describe("setMasterVolume", () => {


    it("should convert db to gain and set volume", () => {
      audioEngine.setMasterVolume(-12);

      expect(Tone.dbToGain).toHaveBeenCalledWith(-12);
    });

    it('should ramp to 0 when db is -60 (absolute mute)', () => {
      audioEngine.setMasterVolume(-60);
      const mg: any = (audioEngine as any).masterGain;
      expect(mg.gain.rampTo).toHaveBeenCalledWith(0, 0.05);
    });
  });

  describe("getMasterVolume", () => {
    it("should return master volume in db", () => {
      const volume = audioEngine.getMasterVolume();

      expect(Tone.gainToDb).toHaveBeenCalled();
      expect(typeof volume).toBe("number");
    });
  });

  describe("triggerEdgeHit", () => {
    it("should trigger the source for existing polygon", () => {
      const polygonId: PolygonId = "polygon1";
      const source = audioEngine.addPolygon(polygonId);

      audioEngine.triggerEdgeHit(polygonId, 0);

      expect(source.trigger).toHaveBeenCalledWith(0);
    });

    it("should not throw for non-existent polygon", () => {
      expect(() => audioEngine.triggerEdgeHit("nonexistent", 0)).not.toThrow();
    });
  });

  describe("dispose", () => {
    it("should dispose all channels", () => {
      const channels = audioEngine.getAllChannels();

      audioEngine.dispose();

      channels.forEach(channel => {
        expect(channel.dispose).toHaveBeenCalled();
      });
    });

    it("should reset the singleton instance", () => {
      audioEngine.dispose();

      const newInstance = AudioEngine.getInstance();
      expect(newInstance).not.toBe(audioEngine);
    });
  });
});