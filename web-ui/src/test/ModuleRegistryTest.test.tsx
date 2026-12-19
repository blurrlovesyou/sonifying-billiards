import { describe, it, expect, vi } from "vitest";
import React from "react";

// --------------------
// Mock module imports
// (we isolate registry so we don't depend on real UI modules)
// --------------------
// Prevent real AudioManager / AudioEngine initialization
vi.mock("../audio/AudioManager", () => {
  const noop = () => {};
  return {
    audioManager: {
      subscribeToEdgeUpdates: () => noop,
      getPitchedSample: () => ({ name: "", rootNote: "" }),
      getWaveShape: () => "sine",
      getNoteDuration: () => "8n",
      getCurrentParams: () => ({}),
      getEdgeNotes: () => [],
      getRoutingChannel: () => "channel_0",
      getSoundSourceType: () => "synth",
      getChannelInstance: () => ({ getVolume: () => -12, getPan: () => 0, isMuted: () => false, isSolo: () => false }),
    },
  };
});
vi.mock("../modules/SonificationModule", () => ({
  default: {
    Sidebar: () => React.createElement("div", null, "Sonification Sidebar"),
    Main: () => React.createElement("div", null, "Sonification Main"),
  },
}));

vi.mock("../ui/modules/PolygonEditorModule", () => ({
  default: {
    Sidebar: () => React.createElement("div", null, "Polygon Sidebar"),
    Main: () => React.createElement("div", null, "Polygon Main"),
  },
}));

// --------------------
// Import after mocks
// --------------------
import { MODULE_LIST } from "../ModuleRegistry";

describe("ModuleRegistry", () => {
  // --------------------
  // Structure
  // --------------------
  it("should export a module list", () => {
    expect(MODULE_LIST).toBeDefined();
    expect(Array.isArray(MODULE_LIST)).toBe(true);
    expect(MODULE_LIST.length).toBeGreaterThan(0);
  });

  // --------------------
  // Required fields
  // --------------------
  it("should have valid module structure", () => {
    MODULE_LIST.forEach((mod) => {
      expect(mod).toHaveProperty("id");
      expect(mod).toHaveProperty("label");
      expect(mod).toHaveProperty("Sidebar");
      expect(mod).toHaveProperty("Main");

      expect(typeof mod.id).toBe("string");
      expect(typeof mod.label).toBe("string");
      expect(typeof mod.Sidebar).toBe("function");
      expect(typeof mod.Main).toBe("function");
    });
  });

  // --------------------
  // Known modules exist
  // --------------------
  it("should include Polygon Editor module", () => {
    const poly = MODULE_LIST.find((m) => m.id === "PolyEdit");

    expect(poly).toBeDefined();
    expect(poly?.label).toBe("Polygon Editor Module");
  });

  it("should include Sonification module", () => {
    const son = MODULE_LIST.find((m) => m.id === "Sonification");

    expect(son).toBeDefined();
    expect(son?.label).toBe("Sonification Module");
  });

  // --------------------
  // Unique IDs
  // --------------------
  it("should have unique module ids", () => {
    const ids = MODULE_LIST.map((m) => m.id);
    const unique = new Set(ids);

    expect(unique.size).toBe(ids.length);
  });

  // --------------------
  // Component sanity check
  // --------------------
  it("should allow rendering Sidebar and Main as components", () => {
    const mod = MODULE_LIST[0];

    expect(() => {
      React.createElement(mod.Sidebar);
      React.createElement(mod.Main);
    }).not.toThrow();
  });
});