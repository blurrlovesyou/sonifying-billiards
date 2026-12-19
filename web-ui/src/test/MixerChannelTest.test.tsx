import { describe, it, expect, beforeEach, vi } from "vitest";

// --------------------
// Mock Tone.js
// --------------------
vi.mock("tone", () => {
  const mockGain = {
    connect: vi.fn(),
    disconnect: vi.fn(),
    dispose: vi.fn(),
  };

  const mockVolume = {
    volume: { value: 0 },
    mute: false,
    connect: vi.fn(),
    disconnect: vi.fn(),
    dispose: vi.fn(),
  };

  const mockSolo = {
    solo: false,
    connect: vi.fn(),
    disconnect: vi.fn(),
    dispose: vi.fn(),
  };

  return {
    getContext: vi.fn(() => ({
      rawContext: {
        createStereoPanner: vi.fn(() => ({
          pan: { value: 0 },
          connect: vi.fn(),
          disconnect: vi.fn(),
        })),
        createAnalyser: vi.fn(() => ({
          fftSize: 256,
          smoothingTimeConstant: 0.5,
          frequencyBinCount: 128,
          getFloatTimeDomainData: vi.fn((arr: Float64Array) => {
            for (let i = 0; i < arr.length; i++) arr[i] = 0.5;
          }),
          connect: vi.fn(),
          disconnect: vi.fn(),
        })),
      },
    })),
    // constructor-style mocks so `new Tone.Gain()` works in tests
    Gain: vi.fn().mockImplementation(function (this: any, _initial?: any) {
      this.connect = mockGain.connect;
      this.disconnect = mockGain.disconnect;
      this.dispose = mockGain.dispose;
    }),
    Volume: vi.fn().mockImplementation(function (this: any, _opts?: any) {
      this.volume = mockVolume.volume;
      this.mute = mockVolume.mute;
      this.connect = mockVolume.connect;
      this.disconnect = mockVolume.disconnect;
      this.dispose = mockVolume.dispose;
    }),
    Solo: vi.fn().mockImplementation(function (this: any, _opts?: any) {
      this.solo = mockSolo.solo;
      this.connect = mockSolo.connect;
      this.disconnect = mockSolo.disconnect;
      this.dispose = mockSolo.dispose;
    }),
    // minimal PolySynth/Synth mocks so constructing `SynthSource` works
    PolySynth: vi.fn().mockImplementation(function (this: any, _synthCtor?: any, _opts?: any) {
      this.triggerAttackRelease = vi.fn();
      this.connect = vi.fn();
      this.disconnect = vi.fn();
      this.set = vi.fn();
      this.get = vi.fn().mockReturnValue({});
      this.dispose = vi.fn();
    }),
    Synth: class MockSynth {},
    connect: vi.fn(),
  };
});

// --------------------
// Mock SoundSource
// --------------------
vi.mock("../audio/sources/SoundSource", () => ({
  SoundSource: vi.fn().mockImplementation(function (this: any) {
    this.connect = vi.fn();
    this.disconnect = vi.fn();
  }),
}));

// --------------------
// Mock EffectNode
// --------------------
const createEffectNode = (id: string) => ({
  id,
  node: {
    connect: vi.fn(),
    disconnect: vi.fn(),
    dispose: vi.fn(),
  },
  setParam: vi.fn(),
  getParams: vi.fn(() => ({ gain: 1 })),
});

// --------------------
// Import after mocks
// --------------------
import { MixerChannel } from "../audio/MixerChannel";
import * as Tone from "tone";
import { SynthSource } from "../audio/sources/SynthSource";

describe("MixerChannel", () => {
  let channel: MixerChannel;
  let masterBus: any;

  beforeEach(() => {
    vi.clearAllMocks();

    masterBus = {
      connect: vi.fn(),
    };

    channel = new MixerChannel("channel_1", masterBus);
  });

  // --------------------
  // Construction
  // --------------------
  it("should create channel and connect audio chain", () => {
    expect(channel.id).toBe("channel_1");
    expect(channel.label).toBe("Insert 1");
    expect(Tone.Gain).toHaveBeenCalled();
    expect(Tone.Volume).toHaveBeenCalled();
    expect(Tone.Solo).toHaveBeenCalled();
  });

  // --------------------
  // Sources
  // --------------------
  it("should add a source and connect it", () => {
    const source = new SynthSource();

    channel.addSource(source);

    expect(channel.getSources().length).toBe(1);
    expect(source.connect).toHaveBeenCalled();
  });

  it("should not duplicate sources", () => {
    const source = new SynthSource();

    channel.addSource(source);
    channel.addSource(source);

    expect(channel.getSources().length).toBe(1);
  });

  it("should remove a source", () => {
    const source = new SynthSource();

    channel.addSource(source);
    channel.removeSource(source);

    expect(source.disconnect).toHaveBeenCalled();
    expect(channel.getSources().length).toBe(0);
  });

  it("should disconnect all sources", () => {
    const s1 = new SynthSource();
    const s2 = new SynthSource();

    channel.addSource(s1);
    channel.addSource(s2);

    channel.disconnectAllSources();

    expect(s1.disconnect).toHaveBeenCalled();
    expect(s2.disconnect).toHaveBeenCalled();
    expect(channel.getSources().length).toBe(0);
  });

  // --------------------
  // Effects
  // --------------------
  it("should add effect and rewire chain", () => {
    const fx1 = createEffectNode("fx1");

    channel.addEffect(fx1 as any);

    expect(channel.getEffects().length).toBe(1);
    expect(Tone.connect).toHaveBeenCalled();
  });

  it("should remove effect and dispose it", () => {
    const fx1 = createEffectNode("fx1");

    channel.addEffect(fx1 as any);
    channel.removeEffect("fx1");

    expect(fx1.node.dispose).toHaveBeenCalled();
    expect(channel.getEffects().length).toBe(0);
  });

  it("should reorder effects", () => {
    const fx1 = createEffectNode("fx1");
    const fx2 = createEffectNode("fx2");

    channel.addEffect(fx1 as any);
    channel.addEffect(fx2 as any);

    channel.reorderEffects(0, 1);

    const effects = channel.getEffects();
    expect(effects[0].id).toBe("fx2");
  });

  it("should set effect params", () => {
    const fx1 = createEffectNode("fx1");

    channel.addEffect(fx1 as any);
    channel.setEffectParam("fx1", "gain", 0.5);

    expect(fx1.setParam).toHaveBeenCalledWith("gain", 0.5);
  });

  it("should get effect params", () => {
    const fx1 = createEffectNode("fx1");

    channel.addEffect(fx1 as any);

    const params = channel.getEffectParams("fx1");

    expect(params).toEqual({ gain: 1 });
  });

  // --------------------
  // Fader controls
  // --------------------
  it("should set and get volume", () => {
    channel.setVolume(-6);
    expect(channel.getVolume()).toBeDefined();
  });

  it("should set and get pan", () => {
    channel.setPan(0.5);
    expect(channel.getPan()).toBeDefined();
  });

  it("should mute and unmute", () => {
    channel.setMute(true);
    expect(channel.isMuted()).toBe(true);
  });

  it("should solo and unsolo", () => {
    channel.setSolo(true);
    expect(channel.isSolo()).toBe(true);
  });

  // --------------------
  // Analyser
  // --------------------
  it("should return level between 0 and 1", () => {
    const level = channel.getLevel();
    expect(level).toBeGreaterThanOrEqual(0);
    expect(level).toBeLessThanOrEqual(1);
  });

  // --------------------
  // State
  // --------------------
  it("should return full state object", () => {
    const state = channel.getState();

    expect(state).toHaveProperty("id");
    expect(state).toHaveProperty("volume");
    expect(state).toHaveProperty("pan");
    expect(state).toHaveProperty("mute");
    expect(state).toHaveProperty("solo");
    expect(state).toHaveProperty("effects");
  });

  // --------------------
  // Dispose
  // --------------------
  it("should dispose safely", () => {
    const fx1 = createEffectNode("fx1");

    channel.addEffect(fx1 as any);

    expect(() => channel.dispose()).not.toThrow();
  });

  // --------------------
  // Master channel label
  // --------------------
  it("should label master channel correctly", () => {
    const master = new MixerChannel("channel_0", masterBus);

    expect(master.label).toBe("Master Channel");
  });

  it('removeEffect is a no-op when id missing', () => {
    expect(() => channel.removeEffect('nope')).not.toThrow();
    expect(channel.getEffects().length).toBe(0);
  });

  it('reorderEffects is a no-op when fromIndex equals toIndex', () => {
    const fx1 = createEffectNode('fx1');
    channel.addEffect(fx1 as any);
    channel.reorderEffects(0, 0);
    const effects = channel.getEffects();
    expect(effects[0].id).toBe('fx1');
  });

  it('setEffectParam and getEffectParams return gracefully for missing ids', () => {
    expect(() => channel.setEffectParam('missing', 'gain', 0.1)).not.toThrow();
    expect(channel.getEffectParams('missing')).toEqual({});
  });

  it('addEffect inserts at given index', () => {
    const fx1 = createEffectNode('fx1');
    const fx2 = createEffectNode('fx2');
    channel.addEffect(fx1 as any);
    channel.addEffect(fx2 as any, 0);
    const effects = channel.getEffects();
    expect(effects[0].id).toBe('fx2');
    expect(effects[1].id).toBe('fx1');
  });
});
