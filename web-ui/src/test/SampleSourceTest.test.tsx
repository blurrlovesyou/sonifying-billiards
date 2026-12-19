import { describe, it, expect, beforeEach, vi } from "vitest";
// Mock Tone.js to avoid creating real audio nodes during tests
vi.mock("tone", () => {
  const mockSampler = function (this: any) {
    this.set = vi.fn();
    this.connect = vi.fn();
    this.disconnect = vi.fn();
    this.dispose = vi.fn();
    this.triggerAttackRelease = vi.fn();
  };
  const mockPlayer = function (this: any) {
    this.connect = vi.fn();
    this.disconnect = vi.fn();
    this.dispose = vi.fn();
    this.start = vi.fn();
    this.set = vi.fn();
  };
  return {
    loaded: vi.fn().mockResolvedValue(undefined),
    now: vi.fn(() => 0),
    Sampler: vi.fn().mockImplementation(mockSampler),
    Player: vi.fn().mockImplementation(mockPlayer),
  };
});

import { SamplerSource } from "../audio/sources/SamplerSource.ts";
describe("constructor", () => {
  it("initializes with default values", () => {
    const source = new SamplerSource();

    expect(source.type).toBe("sampler");
    expect(source.label).toBe("Sampler");
    expect(source.getMode()).toBe("pitched");
    expect(source.getDuration()).toBe("8n");
    expect(source.getMixerChannelId()).toBe("channel_0");
  });

  it("loads default piano sample", () => {
    const spy = vi.spyOn(
      SamplerSource.prototype,
      "loadSample"
    );

    new SamplerSource();

    expect(spy).toHaveBeenCalledWith(
      "../samples/piano-c4.mp3",
      "C4",
      "piano-c4.mp3"
    );
  });
});

describe("mixer channel id", () => {
  it("sets and gets mixer channel id", () => {
    const source = new SamplerSource();

    source.setMixerChannelId("channel_5");

    expect(
      source.getMixerChannelId()
    ).toBe("channel_5");
  });
});

describe("edge notes", () => {
  let source: SamplerSource;

  beforeEach(() => {
    source = new SamplerSource();
  });

  it("stores edge notes", () => {
    source.setEdgeNotes(0, ["C4"]);

    expect(
      source.getEdgeNotes().get(0)?.notes
    ).toEqual(["C4"]);
  });

  it("removes edge notes", () => {
    source.setEdgeNotes(0, ["C4"]);

    source.removeEdgeNotes(0);

    expect(
      source.getEdgeNotes().has(0)
    ).toBe(false);
  });

  it("replaces all edge notes", () => {
    const map = new Map();

    map.set(2, {
      notes: ["E4"],
      v: 1,
    });

    source.setAllEdgeNotes(map);

    expect(
      source.getEdgeNotes()
    ).toBe(map);
  });

  it("calculates velocity from note count", () => {
    source.setEdgeNotes(0, [
      "C4",
      "E4",
      "G4",
      "B4",
    ]);

    const edge =
      source.getEdgeNotes().get(0);

    expect(edge?.v).toBeCloseTo(
      1 / Math.sqrt(4)
    );
  });
});

describe("loadSample", () => {

  it("updates pitched sample metadata", async () => {
    const source = new SamplerSource();

    await source.loadSample(
      "sample.wav",
      "D4",
      "sample.wav"
    );

    expect(
      source.getPitchedSample()
    ).toEqual({
      name: "sample.wav",
      rootNote: "D4",
    });
  });
});

describe("setParam _mode", () => {
  it("switches to perEdge", () => {
    const source = new SamplerSource();

    source.setParam(
      "_mode",
      "perEdge"
    );

    expect(
      source.getMode()
    ).toBe("perEdge");
  });

  it("switches back to pitched", () => {
    const source = new SamplerSource();

    source.setParam(
      "_mode",
      "perEdge"
    );

    source.setParam(
      "_mode",
      "pitched"
    );

    expect(
      source.getMode()
    ).toBe("pitched");
  });
});

describe("nested parameter setting", () => {
  it("builds nested object for sampler", () => {
    const source = new SamplerSource();

    const sampler =
      (source as any).sampler;

    source.setParam(
      "envelope.attack",
      0.5
    );

    expect(
      sampler.set
    ).toHaveBeenCalledWith({
      envelope: {
        attack: 0.5,
      },
    });
  });

  it("applies parameters to all players", async () => {
    const source = new SamplerSource();

    await source.loadEdgeSample(
      0,
      "kick.wav",
      "kick.wav"
    );

    const player =
      (source as any)
        .edgePlayers.get(0);

    source.setParam(
      "playbackRate",
      2
    );

    expect(
      player.set
    ).toHaveBeenCalled();
  });
});

describe("trigger", () => {
  it("triggers sampler in pitched mode", () => {
    const source = new SamplerSource();

    (source as any).isReady = true;

    source.setEdgeNotes(0, ["C4"]);

    source.trigger(0);

    expect(
      (source as any).sampler
        .triggerAttackRelease
    ).toHaveBeenCalled();
  });

  it("does nothing when not ready", () => {
    const source = new SamplerSource();

    source.trigger(0);

    expect(
      (source as any).sampler
        .triggerAttackRelease
    ).not.toHaveBeenCalled();
  });

  it("starts player in perEdge mode", async () => {
    const source = new SamplerSource();

    await source.loadEdgeSample(
      0,
      "kick.wav",
      "kick.wav"
    );

    (source as any).isReady = true;

    source.setParam(
      "_mode",
      "perEdge"
    );

    const player =
      (source as any)
        .edgePlayers.get(0);

    source.trigger(0);

    expect(
      player.start
    ).toHaveBeenCalled();
  });
});

describe("connect/disconnect", () => {
  it("connects sampler to node", () => {
    const source = new SamplerSource();

    const node = {} as any;

    source.connect(node);

    expect(
      (source as any).sampler.connect
    ).toHaveBeenCalledWith(node);
  });

  it("disconnects sampler", () => {
    const source = new SamplerSource();

    source.disconnect();

    expect(
      (source as any).sampler.disconnect
    ).toHaveBeenCalled();
  });
});

describe("dispose", () => {
  it("cleans up sampler and players", async () => {
    const source = new SamplerSource();

    await source.loadEdgeSample(
      0,
      "kick.wav",
      "kick.wav"
    );

    const player =
      (source as any)
        .edgePlayers.get(0);

    source.dispose();

    expect(
      (source as any).sampler.dispose
    ).toHaveBeenCalled();

    expect(
      player.dispose
    ).toHaveBeenCalled();

    expect(
      source.getEdgeNotes().size
    ).toBe(0);
  });
});

describe('SamplerSource additional branches', () => {
  it('disposes previous player when loading edge sample twice', async () => {
    const source = new SamplerSource();

    await source.loadEdgeSample(0, 'kick1.wav', 'kick1.wav');
    const oldPlayer = (source as any).edgePlayers.get(0);
    // ensure old player exists
    expect(oldPlayer).toBeDefined();

    await source.loadEdgeSample(0, 'kick2.wav', 'kick2.wav');
    expect(oldPlayer.dispose).toHaveBeenCalled();
  });

  it('calls loadSample when setting _rootNote and pitchedSampleUrl exists', async () => {
    const source = new SamplerSource();
    // ensure pitchedSampleUrl set by initial load
    await source.loadSample('sample.wav', 'C4', 'sample.wav');
    const spy = vi.spyOn(source as any, 'loadSample');
    source.setParam('_rootNote', 'D4');
    expect(spy).toHaveBeenCalled();
  });

  it('removeEdgeSample returns gracefully when player missing', () => {
    const source = new SamplerSource();
    expect(() => source.removeEdgeSample(99)).not.toThrow();
  });

  it('does nothing in trigger when edge notes absent', () => {
    const source = new SamplerSource();
    (source as any).isReady = true;
    // ensure no notes set for edge 5
    source.trigger(5);
    expect((source as any).sampler.triggerAttackRelease).not.toHaveBeenCalled();
  });

  it('connects sampler in loadSample when channelNode already set', async () => {
    const source = new SamplerSource();
    const node = {} as any;
    source.connect(node);
    // calling loadSample should reassign sampler and connect to channelNode
    await source.loadSample('another.wav', 'C4', 'another.wav');
    expect((source as any).sampler.connect).toHaveBeenCalledWith(node);
  });

  it('connects player in loadEdgeSample when channelNode already set', async () => {
    const source = new SamplerSource();
    const node = {} as any;
    source.connect(node);
    await source.loadEdgeSample(7, 'edge.wav', 'edge.wav');
    const player = (source as any).edgePlayers.get(7);
    expect(player.connect).toHaveBeenCalledWith(node);
  });

  it('set/get mixerChannelId, edge notes and params', () => {
    const source = new SamplerSource();
    expect(source.getMixerChannelId()).toBe('channel_0');
    source.setMixerChannelId('channel_5');
    expect(source.getMixerChannelId()).toBe('channel_5');

    source.setEdgeNotes(1, ['C4','E4']);
    const edge = source.getEdgeNotes().get(1);
    expect(edge?.notes).toEqual(['C4','E4']);

    const map = new Map();
    map.set(2, { notes: ['A4'], v: 1 });
    source.setAllEdgeNotes(map);
    expect(source.getEdgeNotes()).toBe(map);

    source.removeEdgeNotes(2);
    expect(source.getEdgeNotes().has(2)).toBe(false);

    const params = source.getParams();
    expect(params).toHaveProperty('mode');
    expect(source.getMode()).toBe(params.mode as string);
    expect(source.getDuration()).toBe(params.duration as string);
  });

  it('perEdge trigger returns early when player missing and set duration via setParam', () => {
    const source = new SamplerSource();
    source.setParam('_mode', 'perEdge');
    (source as any).isReady = true;
    // no players exist, should return without throwing
    expect(() => source.trigger(3)).not.toThrow();
    source.setParam('_duration', '4n');
    expect(source.getDuration()).toBe('4n');
  });

  it('getEdgeSampleName returns empty string when missing', () => {
    const source = new SamplerSource();
    expect(source.getEdgeSampleName(999)).toBe('');
  });
});