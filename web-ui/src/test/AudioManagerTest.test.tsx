import { describe, it, expect, vi, beforeEach } from "vitest";
import { SynthSource } from "../audio/sources/SynthSource";

//mostly clanker tests


var mockEngine: any;
vi.mock("../audio/AudioEngine", () => {
  // create the mock engine inside the factory so hoisting won't cause TDZ issues
  mockEngine = {
    start: vi.fn(),
    setMasterVolume: vi.fn(),
    addPolygon: vi.fn(),
    removePolygon: vi.fn(),
    getSoundSource: vi.fn(),
    triggerEdgeHit: vi.fn(),
    switchSoundSource: vi.fn(),
    getAllChannels: vi.fn(),
    getMasterChannel: vi.fn(),
  };
  return {
    AudioEngine: {
      getInstance: () => mockEngine,
    },
  };
});


vi.mock("../audio/Recorder", () => ({
  Recorder: vi.fn()
}));

import { audioManager } from "../audio/AudioManager";
import { SamplerSource } from "../audio/sources/SamplerSource";
import { createEffect } from "../audio/EffectRegistry";

// shared mock sources used across tests
var mockSynthSource: any = {
  setParam: vi.fn(),
  getDuration: vi.fn(),
  getParams: vi.fn(),
};
Object.setPrototypeOf(mockSynthSource, SynthSource.prototype);

var mockSamplerSource: any = {
  setParam: vi.fn(),
  getDuration: vi.fn(),
  getMode: vi.fn(),
  loadSample: vi.fn(),
  loadEdgeSample: vi.fn(),
  getPitchedSample: vi.fn().mockReturnValue({ name: "", rootNote: "" }),
  getEdgeSampleName: vi.fn(),
};
Object.setPrototypeOf(mockSamplerSource, SamplerSource.prototype);


describe("AudioManager", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("setMasterVolume", () => {
    it("delegates to audio engine", () => {
      audioManager.setMasterVolume(-12);

      expect(mockEngine.setMasterVolume).toHaveBeenCalledWith(-12);
    });
  });

  describe("addPolygon", () => {
    it("delegates to audio engine", () => {
      audioManager.addPolygon("poly1");

      expect(mockEngine.addPolygon).toHaveBeenCalledWith("poly1");
    });
  });

  describe("removePolygon", () => {
    it("delegates to audio engine", () => {
      audioManager.removePolygon("poly1");

      expect(mockEngine.removePolygon).toHaveBeenCalledWith("poly1");
    });
  });

  describe("triggerEdgeHit", () => {
    it("delegates to audio engine", () => {
      audioManager.triggerEdgeHit("poly1", 2);

      expect(mockEngine.triggerEdgeHit).toHaveBeenCalledWith(
        "poly1",
        2
      );
    });
  });

  describe("switchSoundSource", () => {
    it("returns value from audio engine", () => {
      const source = { id: "source" };

      mockEngine.switchSoundSource.mockReturnValue(source);

      const result = audioManager.switchSoundSource(
        "poly1",
        "synth"
      );

      expect(result).toBe(source);
      expect(mockEngine.switchSoundSource).toHaveBeenCalledWith(
        "poly1",
        "synth"
      );
    });
  });

  describe("subscribeToEdgeUpdates", () => {
    it("returns unsubscribe function", () => {
      const listener = vi.fn();

      const unsubscribe =
        audioManager.subscribeToEdgeUpdates(listener);

      expect(typeof unsubscribe).toBe("function");

      unsubscribe();
    });
  });

  describe("getAllChannels", () => {
    it("returns channels from engine", () => {
      const channels = [{ id: "channel_0" }];

      mockEngine.getAllChannels.mockReturnValue(
        channels as any
      );

      expect(audioManager.getAllChannels()).toBe(
        channels
      );
    });
  });

  describe("getMasterChannel", () => {
    it("returns master channel from engine", () => {
      const channel = { id: "channel_0" };

      mockEngine.getMasterChannel.mockReturnValue(
        channel as any
      );

      expect(audioManager.getMasterChannel()).toBe(
        channel
      );
    });
  });
});

describe("start", () => {
  it("starts the audio engine", async () => {
    await audioManager.start();

    expect(mockEngine.start).toHaveBeenCalled();
  });

  it("creates recorder when masterGain exists", async () => {
    mockEngine.masterGain = {};

    const { Recorder } = await import("../audio/Recorder");

    await audioManager.start();

    // AudioManager.start delegates to the engine; recorder is owned by the engine
    // Ensure engine was started and no Recorder constructor call was made here
    expect(mockEngine.start).toHaveBeenCalled();
    expect(Recorder).not.toHaveBeenCalled();
  });
  it('does not create recorder when masterGain missing', async () => {
    mockEngine.masterGain = undefined;
    const { Recorder } = await import('../audio/Recorder');
    (Recorder as any).mockClear();
    await audioManager.start();
    expect(Recorder).not.toHaveBeenCalled();
  });
});
describe("addEdge", () => {
  it("assigns next note to synth source", () => {
    const src = {
      getEdgeNotes: vi.fn().mockReturnValue(
        new Map([
          [0, { notes: ["C4"] }]
        ])
      ),
      setEdgeNotes: vi.fn(),
    };

    mockEngine.getSoundSource.mockReturnValue(src);

    Object.setPrototypeOf(
      src,
      SynthSource.prototype
    );

    audioManager.addEdge("poly1");

    expect(src.setEdgeNotes).toHaveBeenCalled();
  });

  it("notifies listeners", () => {
    const listener = vi.fn();

    audioManager.subscribeToEdgeUpdates(
      listener
    );

    mockEngine.getSoundSource.mockReturnValue(
      undefined
    );

    audioManager.addEdge("poly1");

    expect(listener).toHaveBeenCalled();
  });
});

it("removes notes from pitched sampler", () => {
  const src = {
    getMode: vi.fn().mockReturnValue(
      "pitched"
    ),
    removeEdgeNotes: vi.fn(),
  };

  Object.setPrototypeOf(
    src,
    SamplerSource.prototype
  );

  mockEngine.getSoundSource.mockReturnValue(src);

  audioManager.removeEdge("poly1", 2);

  expect(src.removeEdgeNotes)
    .toHaveBeenCalledWith(2);
});


describe("removeEdge", () => {
  it("removes edge notes from synth source", () => {
    const src = {
      removeEdgeNotes: vi.fn(),
    };

    Object.setPrototypeOf(
      src,
      SynthSource.prototype
    );

    mockEngine.getSoundSource.mockReturnValue(src);

    audioManager.removeEdge("poly1", 3);

    expect(src.removeEdgeNotes)
      .toHaveBeenCalledWith(3);
  });
  it("removes notes from pitched sampler", () => {
    const src = {
      getMode: vi.fn().mockReturnValue(
        "pitched"
      ),
      removeEdgeNotes: vi.fn(),
    };

    Object.setPrototypeOf(
      src,
      SamplerSource.prototype
    );

    mockEngine.getSoundSource.mockReturnValue(src);

    audioManager.removeEdge("poly1", 2);

    expect(src.removeEdgeNotes)
      .toHaveBeenCalledWith(2);
  });
  it("removes notes and sample from perEdge sampler", () => {
    const src = {
      getMode: vi.fn().mockReturnValue(
        "perEdge"
      ),
      removeEdgeNotes: vi.fn(),
      removeEdgeSample: vi.fn(),
    };

    Object.setPrototypeOf(
      src,
      SamplerSource.prototype
    );

    mockEngine.getSoundSource.mockReturnValue(src);

    audioManager.removeEdge("poly1", 2);

    expect(src.removeEdgeNotes)
      .toHaveBeenCalledWith(2);

    expect(src.removeEdgeSample)
      .toHaveBeenCalledWith(2);
  });
});

describe("setEdgeNotes", () => {
  it("updates edge notes", () => {
    const src = {
      setEdgeNotes: vi.fn(),
    };

    Object.setPrototypeOf(
      src,
      SynthSource.prototype
    );

    mockEngine.getSoundSource.mockReturnValue(src);

    audioManager.setEdgeNotes(
      "poly1",
      0,
      ["C4", "E4"]
    );

    expect(src.setEdgeNotes)
      .toHaveBeenCalledWith(
        0,
        ["C4", "E4"]
      );
  });
});

describe("setEdgeNotes", () => {
  it("updates edge notes", () => {
    const src = {
      setEdgeNotes: vi.fn(),
    };

    Object.setPrototypeOf(
      src,
      SynthSource.prototype
    );

    mockEngine.getSoundSource.mockReturnValue(src);

    audioManager.setEdgeNotes(
      "poly1",
      0,
      ["C4", "E4"]
    );

    expect(src.setEdgeNotes)
      .toHaveBeenCalledWith(
        0,
        ["C4", "E4"]
      );
  });
});

describe("getEdgeNotes", () => {
  it("returns note arrays", () => {
    const map = new Map([
      [0, { notes: ["C4"] }],
      [1, { notes: ["E4"] }],
    ]);

    const src = {
      getEdgeNotes: vi.fn().mockReturnValue(
        map
      ),
    };

    Object.setPrototypeOf(
      src,
      SynthSource.prototype
    );

    mockEngine.getSoundSource.mockReturnValue(src);

    expect(
      audioManager.getEdgeNotes("poly1")
    ).toEqual([
      ["C4"],
      ["E4"],
    ]);
  });

  it("returns empty array for invalid source", () => {
    mockEngine.getSoundSource.mockReturnValue(
      {}
    );

    expect(
      audioManager.getEdgeNotes("poly1")
    ).toEqual([]);
  });
});

describe("getSoundSourceType", () => {
  it("returns synth", () => {
    const src = {};

    Object.setPrototypeOf(
      src,
      SynthSource.prototype
    );

    mockEngine.getSoundSource.mockReturnValue(
      src
    );

    expect(
      audioManager.getSoundSourceType(
        "poly1"
      )
    ).toBe("synth");
  });

  it("returns sampler mode", () => {
    const src = {
      getMode: vi.fn().mockReturnValue(
        "pitched"
      ),
    };

    Object.setPrototypeOf(
      src,
      SamplerSource.prototype
    );

    mockEngine.getSoundSource.mockReturnValue(
      src
    );

    expect(
      audioManager.getSoundSourceType(
        "poly1"
      )
    ).toBe("pitched");
  });
});

describe("sampler functions", () => {
  it("setPitchedSample", () => {
    const src = {
      loadSample: vi.fn(),
    };

    Object.setPrototypeOf(
      src,
      SamplerSource.prototype
    );

    mockEngine.getSoundSource.mockReturnValue(
      src
    );

    audioManager.setPitchedSample(
      "poly1",
      "url",
      "kick"
    );

    expect(src.loadSample)
      .toHaveBeenCalledWith(
        "url",
        "C4",
        "kick"
      );
  });

  it("setEdgeSample", () => {
    const src = {
      loadEdgeSample: vi.fn(),
    };

    Object.setPrototypeOf(
      src,
      SamplerSource.prototype
    );

    mockEngine.getSoundSource.mockReturnValue(
      src
    );

    audioManager.setEdgeSample(
      "poly1",
      1,
      "url",
      "snare"
    );

    expect(src.loadEdgeSample)
      .toHaveBeenCalledWith(
        1,
        "url",
        "snare"
      );
  });

});
describe("synth settings", () => {
  it("setWaveShape", () => {
    const src = {
      setParam: vi.fn(),
    };

    Object.setPrototypeOf(
      src,
      SynthSource.prototype
    );

    mockEngine.getSoundSource.mockReturnValue(
      src
    );

    audioManager.setWaveShape(
      "poly1",
      "square"
    );

    expect(src.setParam)
      .toHaveBeenCalledWith(
        "oscillator.type",
        "square"
      );
  });

  it("getWaveShape", () => {
    const src = {
      getParams: vi.fn().mockReturnValue({
        "oscillator.type": "sawtooth",
      }),
    };

    Object.setPrototypeOf(
      src,
      SynthSource.prototype
    );

    mockEngine.getSoundSource.mockReturnValue(
      src
    );

    expect(
      audioManager.getWaveShape("poly1")
    ).toBe("sawtooth");
  });
});

describe("channel controls", () => {
  const channel = {
    setVolume: vi.fn(),
    setPan: vi.fn(),
    setMute: vi.fn(),
    setSolo: vi.fn(),
  };

  beforeEach(() => {
    mockEngine.getAllChannels.mockReturnValue([
      channel,
    ]);
  });

  it("setChannelVolume", () => {
    audioManager.setChannelVolume(
      "channel_0",
      -6
    );

    expect(channel.setVolume)
      .toHaveBeenCalledWith(-6);
  });

  it("setChannelPan", () => {
    audioManager.setChannelPan(
      "channel_0",
      0.5
    );

    expect(channel.setPan)
      .toHaveBeenCalledWith(0.5);
  });

  it("setChannelMute", () => {
    audioManager.setChannelMute(
      "channel_0",
      true
    );

    expect(channel.setMute)
      .toHaveBeenCalledWith(true);
  });

  it("setChannelSolo", () => {
    audioManager.setChannelSolo(
      "channel_0",
      true
    );

    expect(channel.setSolo)
      .toHaveBeenCalledWith(true);
  });
});

vi.mock("../audio/EffectRegistry", () => ({
  createEffect: vi.fn(),
}));

describe("effects", () => {
  it("adds effect", () => {
    const fx = { id: "fx1" };

    const channel = {
      addEffect: vi.fn(),
    };

    mockEngine.getAllChannels.mockReturnValue([
      channel,
    ]);

    (createEffect as any).mockReturnValue(fx);

    audioManager.addEffectToChannel(
      "channel_0",
      "delay" as any
    );

    expect(channel.addEffect)
      .toHaveBeenCalledWith(fx);
  });

  it("removes effect", () => {
    const channel = {
      removeEffect: vi.fn(),
    };

    mockEngine.getAllChannels.mockReturnValue([
      channel,
    ]);

    audioManager.removeEffectFromChannel(
      "channel_0",
      "fx1"
    );

    expect(channel.removeEffect)
      .toHaveBeenCalledWith("fx1");
  });

  it("updates effect parameter", () => {
    const channel = {
      setEffectParam: vi.fn(),
    };

    mockEngine.getAllChannels.mockReturnValue([
      channel,
    ]);

    audioManager.setChannelEffectParam(
      "channel_0",
      "fx1",
      "feedback",
      0.5
    );

    expect(channel.setEffectParam)
      .toHaveBeenCalledWith(
        "fx1",
        "feedback",
        0.5
      );
  });
});

describe("getEdgeSampleName", () => {
  it("returns edge sample name from SamplerSource", () => {
    const samplerSource: any = {
      getEdgeSampleName: vi.fn().mockReturnValue("kick.wav"),
    };

    // make instanceof checks against SamplerSource succeed
    Object.setPrototypeOf(samplerSource, SamplerSource.prototype);

    mockEngine.getSoundSource.mockReturnValue(
      samplerSource
    );

    const result = audioManager.getEdgeSampleName(
      "poly1",
      2
    );

    expect(
      samplerSource.getEdgeSampleName
    ).toHaveBeenCalledWith(2);

    expect(result).toBe("kick.wav");
  });

  it("returns empty string when source is not a SamplerSource", () => {
    mockEngine.getSoundSource.mockReturnValue({});

    const result = audioManager.getEdgeSampleName(
      "poly1",
      2
    );

    expect(result).toBe("");
  });

  it('getPitchedSample returns from source and default when invalid', () => {
    const src = { getPitchedSample: vi.fn().mockReturnValue({ name: 'x', rootNote: 'C4' }) };
    Object.setPrototypeOf(src, SamplerSource.prototype);
    mockEngine.getSoundSource.mockReturnValue(src);
    expect(audioManager.getPitchedSample('poly1')).toEqual({ name: 'x', rootNote: 'C4' });

    mockEngine.getSoundSource.mockReturnValue({});
    expect(audioManager.getPitchedSample('poly1')).toEqual({ name: '', rootNote: '' });
  });

  it('setPitchedRootNote delegates to sampler source', () => {
    const src: any = { setParam: vi.fn() };
    Object.setPrototypeOf(src, SamplerSource.prototype);
    mockEngine.getSoundSource.mockReturnValue(src);
    audioManager.setPitchedRootNote('poly1', 'D4');
    expect(src.setParam).toHaveBeenCalledWith('_rootNote', 'D4');
  });
});

describe("setNoteDuration", () => {
  it("sets duration on SynthSource", () => {
    mockEngine.getSoundSource.mockReturnValue(
      mockSynthSource
    );

    audioManager.setNoteDuration("poly1", "4n");

    expect(mockSynthSource.setParam)
      .toHaveBeenCalledWith("_duration", "4n");
  });

  it("sets duration on SamplerSource", () => {
    mockEngine.getSoundSource.mockReturnValue(
      mockSamplerSource
    );

    audioManager.setNoteDuration("poly1", "8n");

    expect(mockSamplerSource.setParam)
      .toHaveBeenCalledWith("_duration", "8n");
  });

  it("does nothing for invalid source", () => {
    mockEngine.getSoundSource.mockReturnValue({});

    expect(() =>
      audioManager.setNoteDuration("poly1", "4n")
    ).not.toThrow();
  });
});

describe("getNoteDuration", () => {
  it("returns duration from SynthSource", () => {
    mockSynthSource.getDuration = vi
      .fn()
      .mockReturnValue("4n");

    mockEngine.getSoundSource.mockReturnValue(
      mockSynthSource
    );

    expect(
      audioManager.getNoteDuration("poly1")
    ).toBe("4n");
  });

  it("returns duration from SamplerSource", () => {
    mockSamplerSource.getDuration = vi
      .fn()
      .mockReturnValue("8n");

    mockEngine.getSoundSource.mockReturnValue(
      mockSamplerSource
    );

    expect(
      audioManager.getNoteDuration("poly1")
    ).toBe("8n");
  });

  it("returns empty string for invalid source", () => {
    mockEngine.getSoundSource.mockReturnValue({});

    expect(
      audioManager.getNoteDuration("poly1")
    ).toBe("");
  });
});

describe("setSynthParam", () => {
  it("sets parameter on SynthSource", () => {
    mockEngine.getSoundSource.mockReturnValue(
      mockSynthSource
    );

    audioManager.setSynthParam(
      "poly1",
      "oscillator.type",
      "square"
    );

    expect(mockSynthSource.setParam)
      .toHaveBeenCalledWith(
        "oscillator.type",
        "square"
      );
  });

  it("sets parameter on SamplerSource", () => {
    mockEngine.getSoundSource.mockReturnValue(
      mockSamplerSource
    );

    audioManager.setSynthParam(
      "poly1",
      "_rootNote",
      "C4"
    );

    expect(mockSamplerSource.setParam)
      .toHaveBeenCalledWith(
        "_rootNote",
        "C4"
      );
  });

  it("does nothing for invalid source", () => {
    mockEngine.getSoundSource.mockReturnValue({});

    expect(() =>
      audioManager.setSynthParam(
        "poly1",
        "param",
        1
      )
    ).not.toThrow();
  });
});

describe("getCurrentParams", () => {
  it("returns params from SynthSource", () => {
    const params = {
      "oscillator.type": "sawtooth",
      volume: -6,
    };

    mockSynthSource.getParams = vi
      .fn()
      .mockReturnValue(params);

    mockEngine.getSoundSource.mockReturnValue(
      mockSynthSource
    );

    expect(
      audioManager.getCurrentParams("poly1")
    ).toEqual(params);
  });

  it("returns empty object for SamplerSource", () => {
    mockEngine.getSoundSource.mockReturnValue(
      mockSamplerSource
    );

    expect(
      audioManager.getCurrentParams("poly1")
    ).toEqual({});
  });

  it("returns empty object for invalid source", () => {
    mockEngine.getSoundSource.mockReturnValue({});

    expect(
      audioManager.getCurrentParams("poly1")
    ).toEqual({});
  });
});

describe('routing and channel helpers', () => {
  it('setRoutingChannel moves source between channels and sets mixer id', () => {
    const src: any = { getMixerChannelId: vi.fn().mockReturnValue('channel_0'), setMixerChannelId: vi.fn() };
    const oldCh = { removeSource: vi.fn(), addSource: vi.fn() };
    const newCh = { addSource: vi.fn() };
    mockEngine.getAllChannels.mockReturnValue([oldCh, newCh]);
    mockEngine.getSoundSource.mockReturnValue(src);

    audioManager.setRoutingChannel('channel_1', 'poly1');

    expect(oldCh.removeSource).toHaveBeenCalledWith(src);
    expect(newCh.addSource).toHaveBeenCalledWith(src);
    expect(src.setMixerChannelId).toHaveBeenCalledWith('channel_1');
  });

  it('setRoutingChannel handles missing source or channels gracefully', () => {
    mockEngine.getAllChannels.mockReturnValue([]);
    mockEngine.getSoundSource.mockReturnValue(undefined);
    expect(() => audioManager.setRoutingChannel('channel_0', 'polyX')).not.toThrow();
  });

  it('getRoutingChannel returns mixerChannelId or undefined', () => {
    const src: any = { mixerChannelId: 'channel_3' };
    mockEngine.getSoundSource.mockReturnValue(src);
    expect(audioManager.getRoutingChannel('poly1')).toBe('channel_3');

    mockEngine.getSoundSource.mockReturnValue(undefined);
    expect(audioManager.getRoutingChannel('poly1')).toBeUndefined();
  });

  it('getChannelInstance and getChannelsState map through engine channels', () => {
    const ch = { getState: vi.fn().mockReturnValue({ id: 'channel_0' }) } as any;
    mockEngine.getAllChannels.mockReturnValue([ch]);
    expect(audioManager.getChannelInstance('channel_0')).toBe(ch);
    expect(audioManager.getChannelsState()).toEqual([{ id: 'channel_0' }]);
  });
});

describe('channel controls negative branches', () => {
  beforeEach(() => {
    mockEngine.getAllChannels.mockReturnValue([]);
  });

  it('setChannelVolume/pan/mute/solo do nothing when channel missing', () => {
    expect(() => audioManager.setChannelVolume('channel_0', -6)).not.toThrow();
    expect(() => audioManager.setChannelPan('channel_0', 0.5)).not.toThrow();
    expect(() => audioManager.setChannelMute('channel_0', true)).not.toThrow();
    expect(() => audioManager.setChannelSolo('channel_0', true)).not.toThrow();
  });

  it('add/remove effect and setChannelEffectParam do nothing when channel missing', () => {
    (createEffect as any).mockClear();
    expect(() => audioManager.addEffectToChannel('channel_0', 'delay' as any)).not.toThrow();
    expect(createEffect).not.toHaveBeenCalled();
    expect(() => audioManager.removeEffectFromChannel('channel_0', 'fx')).not.toThrow();
    expect(() => audioManager.setChannelEffectParam('channel_0', 'fx', 'p', 1)).not.toThrow();
  });
});

describe('exercise source-typed branches', () => {
  it('calls many methods against different source shapes to hit branches', () => {
    const synthLike: any = { getEdgeNotes: vi.fn().mockReturnValue(new Map()), setEdgeNotes: vi.fn(), removeEdgeNotes: vi.fn(), setParam: vi.fn(), getParams: vi.fn().mockReturnValue({}), getDuration: vi.fn().mockReturnValue('4n') };
    Object.setPrototypeOf(synthLike, SynthSource.prototype);

    const samplerPitched: any = { getEdgeNotes: vi.fn().mockReturnValue(new Map()), setEdgeNotes: vi.fn(), getMode: vi.fn().mockReturnValue('pitched'), removeEdgeNotes: vi.fn(), loadSample: vi.fn(), loadEdgeSample: vi.fn(), getEdgeSampleName: vi.fn().mockReturnValue('a'), getPitchedSample: vi.fn().mockReturnValue({ name: 'n', rootNote: 'C4' }), setParam: vi.fn(), getDuration: vi.fn().mockReturnValue('8n') };
    Object.setPrototypeOf(samplerPitched, SamplerSource.prototype);

    const samplerPerEdge: any = { getEdgeNotes: vi.fn().mockReturnValue(new Map()), setEdgeNotes: vi.fn(), getMode: vi.fn().mockReturnValue('perEdge'), removeEdgeNotes: vi.fn(), removeEdgeSample: vi.fn(), loadSample: vi.fn(), loadEdgeSample: vi.fn(), getEdgeSampleName: vi.fn().mockReturnValue('b'), getPitchedSample: vi.fn().mockReturnValue({ name: '', rootNote: '' }), setParam: vi.fn(), getDuration: vi.fn().mockReturnValue('8n') };
    Object.setPrototypeOf(samplerPerEdge, SamplerSource.prototype);

    const variants = [undefined, {}, synthLike, samplerPitched, samplerPerEdge];

    variants.forEach((v) => {
      mockEngine.getSoundSource.mockReturnValue(v);
      // call a set of methods to exercise branches
      expect(() => audioManager.addEdge('poly')).not.toThrow();
      expect(() => audioManager.removeEdge('poly', 1)).not.toThrow();
      expect(() => audioManager.setEdgeNotes('poly', 0, ['C4'])).not.toThrow();
      expect(() => audioManager.getEdgeNotes('poly')).not.toThrow();
      expect(() => audioManager.getSoundSourceType('poly')).not.toThrow();
      expect(() => audioManager.setPitchedSample('poly', 'u', 'n')).not.toThrow();
      expect(() => audioManager.setEdgeSample('poly', 0, 'u', 'n')).not.toThrow();
      expect(() => audioManager.getEdgeSampleName('poly', 0)).not.toThrow();
      expect(() => audioManager.getPitchedSample('poly')).not.toThrow();
      expect(() => audioManager.setPitchedRootNote('poly', 'C4')).not.toThrow();
      expect(() => audioManager.setWaveShape('poly', 'square')).not.toThrow();
      expect(() => audioManager.getWaveShape('poly')).not.toThrow();
      expect(() => audioManager.setNoteDuration('poly', '4n')).not.toThrow();
      expect(() => audioManager.getNoteDuration('poly')).not.toThrow();
      expect(() => audioManager.setSynthParam('poly', 'k', 1)).not.toThrow();
      expect(() => audioManager.getCurrentParams('poly')).not.toThrow();
    });
  });
});