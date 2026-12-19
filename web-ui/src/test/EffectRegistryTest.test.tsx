import { describe, it, expect, beforeEach, vi } from "vitest";

// --------------------
// Mock nanoid (stable ids for testing)
// --------------------
vi.mock("nanoid", () => ({
  nanoid: () => "test_id",
}));

// --------------------
// Mock Tone.js
// --------------------
vi.mock("tone", () => {
  return {
    Reverb: vi.fn().mockImplementation(function (this: any, config: any) {
      this.decay = config.decay;
      this.preDelay = config.preDelay;
      this.wet = { value: config.wet };
    }),

    FeedbackDelay: vi.fn().mockImplementation(function (this: any, config: any) {
      this.delayTime = { value: config.delayTime };
      this.feedback = { value: config.feedback };
      this.wet = { value: config.wet };
    }),

    Distortion: vi.fn().mockImplementation(function (this: any, config: any) {
      this.distortion = config.distortion;
      this.wet = { value: config.wet };
      this.oversample = config.oversample;
    }),

    Chorus: vi.fn().mockImplementation(function (this: any, config: any) {
      this.frequency = { value: config.frequency };
      this.delayTime = config.delayTime;
      this.depth = config.depth;
      this.spread = config.spread;
      this.wet = { value: config.wet };
      this.start = vi.fn();
    }),

    Phaser: vi.fn().mockImplementation(function (this: any, config: any) {
      this.frequency = { value: config.frequency };
      this.octaves = config.octaves;
      this.Q = { value: config.Q ?? 0 };
      this.baseFrequency = config.baseFrequency;
      this.wet = { value: config.wet };
    }),

    EQ3: vi.fn().mockImplementation(function (this: any, config: any) {
      this.low = { value: config.low };
      this.mid = { value: config.mid };
      this.high = { value: config.high };
      this.lowFrequency = { value: config.lowFrequency };
      this.highFrequency = { value: config.highFrequency };
    }),

    AutoFilter: vi.fn().mockImplementation(function (this: any, config: any) {
      this.frequency = { value: config.frequency };
      this.baseFrequency = { value: config.baseFrequency };
      this.octaves = config.octaves;
      this.depth = { value: config.depth };
      this.wet = { value: config.wet };
      this.type = config.type;
      this.filter = { type: "lowpass" };
      this.start = vi.fn();
    }),
  };
});

// --------------------
// Import after mocks
// --------------------
import {
  ReverbEffect,
  DelayEffect,
  DistortionEffect,
  ChorusEffect,
  PhaserEffect,
  EQ3Effect,
  AutoFilterEffect,
  createEffect,
  EFFECT_DEFINITIONS,
} from "../audio/EffectRegistry";

describe("EffectRegistry", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // --------------------
  // Registry
  // --------------------
  it("should contain all effect definitions", () => {
    expect(EFFECT_DEFINITIONS.reverb.label).toBe("Reverb");
    expect(EFFECT_DEFINITIONS.delay.label).toBe("Delay");
    expect(EFFECT_DEFINITIONS.distortion.label).toBe("Distortion");
  });

  it("should create effects via factory", () => {
    const reverb = createEffect("reverb");
    const delay = createEffect("delay");
    const distortion = createEffect("distortion");

    expect(reverb).toBeInstanceOf(ReverbEffect);
    expect(delay).toBeInstanceOf(DelayEffect);
    expect(distortion).toBeInstanceOf(DistortionEffect);
  });

  // --------------------
  // Base behavior
  // --------------------
  it("should assign deterministic id", () => {
    const fx = new ReverbEffect();
    expect(fx.id).toBe("test_id");
  });

  // --------------------
  // Reverb
  // --------------------
  it("should update reverb parameters", () => {
    const fx = new ReverbEffect();

    fx.setParam("decay", 5);
    fx.setParam("preDelay", 0.2);
    fx.setParam("wet", 0.8);

    const params = fx.getParams();

    expect(params.decay).toBe(5);
    expect(params.preDelay).toBe(0.2);
    expect(params.wet).toBe(0.8);
  });

  it("should ignore invalid reverb params safely", () => {
    const fx = new ReverbEffect();

    fx.setParam("unknown", 123);

    expect(() => fx.getParams()).not.toThrow();
  });

  // --------------------
  // Delay
  // --------------------
  it("should update delay parameters", () => {
    const fx = new DelayEffect();

    fx.setParam("delayTime", 0.5);
    fx.setParam("feedback", 0.6);
    fx.setParam("wet", 0.9);

    const params = fx.getParams();

    expect(params.delayTime).toBe(0.5);
    expect(params.feedback).toBe(0.6);
    expect(params.wet).toBe(0.9);
  });

  it("should ignore invalid delay params safely", () => {
    const fx = new DelayEffect();

    fx.setParam("bad", 1);

    expect(fx.getParams()).toBeDefined();
  });

  // --------------------
  // Distortion
  // --------------------
  it("should update distortion parameters", () => {
    const fx = new DistortionEffect();

    fx.setParam("distortion", 0.7);
    fx.setParam("wet", 0.4);
    fx.setParam("oversample", "4x");

    const params = fx.getParams();

    expect(params.distortion).toBe(0.7);
    expect(params.wet).toBe(0.4);
    expect(params.oversample).toBe("4x");
  });

  it("should handle oversample type safely", () => {
    const fx = new DistortionEffect();

    fx.setParam("oversample", "2x");

    expect(fx.getParams().oversample).toBe("2x");
  });

  // --------------------
  // Factory safety
  // --------------------
  it("should throw if invalid effect type is accessed", () => {
    expect(() => {
      // @ts-expect-error testing invalid access
      createEffect("invalid");
    }).toThrow();
  });

  // --------------------
  // Param definitions exist
  // --------------------
  it("should expose param definitions", () => {
    const fx = new ReverbEffect();

    expect(fx.paramDefs.length).toBeGreaterThan(0);
    expect(fx.paramDefs[0]).toHaveProperty("key");
  });

  // --------------------
  // Chorus
  // --------------------
  it("should create and update chorus parameters", () => {
    const fx = new ChorusEffect();
    fx.setParam("frequency", 2.2);
    fx.setParam("delayTime", 1.1);
    fx.setParam("depth", 0.3);
    fx.setParam("spread", 90);
    fx.setParam("wet", 0.6);

    const params = fx.getParams();
    expect(params.frequency).toBe(2.2);
    expect(params.delayTime).toBe(1.1);
    expect(params.depth).toBe(0.3);
    expect(params.spread).toBe(90);
    expect(params.wet).toBe(0.6);
    expect(createEffect("chorus")).toBeInstanceOf(ChorusEffect);
  });

  // --------------------
  // Phaser
  // --------------------
  it("should create and update phaser parameters", () => {
    const fx = new PhaserEffect();
    fx.setParam("frequency", 0.7);
    fx.setParam("octaves", 4);
    fx.setParam("Q", 5);
    fx.setParam("baseFrequency", 440);
    fx.setParam("wet", 0.2);

    const params = fx.getParams();
    expect(params.frequency).toBe(0.7);
    expect(params.octaves).toBe(4);
    expect(params.Q).toBe(5);
    expect(params.baseFrequency).toBe(440);
    expect(params.wet).toBe(0.2);
    expect(createEffect("phaser")).toBeInstanceOf(PhaserEffect);
  });

  // --------------------
  // EQ3
  // --------------------
  it("should create and update eq3 parameters", () => {
    const fx = new EQ3Effect();
    fx.setParam("low", -5);
    fx.setParam("mid", 3);
    fx.setParam("high", 2);
    fx.setParam("lowFrequency", 300);
    fx.setParam("highFrequency", 6000);

    const params = fx.getParams();
    expect(params.low).toBe(-5);
    expect(params.mid).toBe(3);
    expect(params.high).toBe(2);
    expect(params.lowFrequency).toBe(300);
    expect(params.highFrequency).toBe(6000);
    expect(createEffect("eq3")).toBeInstanceOf(EQ3Effect);
  });

  // --------------------
  // AutoFilter
  // --------------------
  it("should create and update autofilter parameters", () => {
    const fx = new AutoFilterEffect();
    fx.setParam("frequency", 3.3);
    fx.setParam("baseFrequency", 220);
    fx.setParam("octaves", 2);
    fx.setParam("depth", 0.5);
    fx.setParam("wet", 0.7);
    fx.setParam("type", "square");
    fx.setParam("filterType", "highpass");

    const params = fx.getParams();
    expect(params.frequency).toBe(3.3);
    expect(params.baseFrequency).toBe(220);
    expect(params.octaves).toBe(2);
    expect(params.depth).toBe(0.5);
    expect(params.wet).toBe(0.7);
    expect(params.type).toBe("square");
    expect(params.filterType).toBe("highpass");
    expect(createEffect("autofilter")).toBeInstanceOf(AutoFilterEffect);
  });
});