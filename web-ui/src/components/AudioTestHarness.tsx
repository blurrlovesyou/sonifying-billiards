//!This test harness is generated using Claude Sonnet 4.6
//!Chat log is in the chat log folder

/**
 * AudioTestHarness.tsx
 *
 * Full test harness for AudioEngine, MixerChannel, SoundSource (SynthSource / SamplerSource),
 * EffectRegistry, and Recorder.
 *
 * Drop this file anywhere inside your src/ tree.
 * Import it and render <AudioTestHarness /> from a route or your App root.
 *
 * Depends on:
 *   tone
 *   nanoid  (already used by EffectRegistry)
 *   React ≥ 18
 *
 * File paths below assume the harness lives at  src/test/AudioTestHarness.tsx
 * and the audio engine lives at                 src/audio/
 * Adjust the relative imports if your layout differs.


import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

// ── engine imports ─────────────────────────────────────────────────────────────
import { AudioEngine, type PolygonId } from "../audio/AudioEngine";
import { MixerChannel } from "../audio/MixerChannel";
import {
  EFFECT_DEFINITIONS,
  createEffect,
  type EffectType,
  type EffectNode,
} from "../audio/EffectRegistry";
import { SynthSource } from "../audio/sources/SynthSource";
import { SamplerSource, type SamplerMode } from "../audio/sources/SamplerSource";
import { Recorder, type Recording, type RecorderState } from "../audio/Recorder";

// ── note helpers ────────────────────────────────────────────────────────────────
const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"] as const;
const ALL_NOTES: string[] = [];
for (let oct = 1; oct <= 8; oct++) {
  for (const n of NOTE_NAMES) ALL_NOTES.push(`${n}${oct}`);
}

// ── tiny colour palette (CSS-var-safe) ─────────────────────────────────────────
const C = {
  bg: "var(--color-background-primary)",
  bg2: "var(--color-background-secondary)",
  bg3: "var(--color-background-tertiary)",
  border: "var(--color-border-tertiary)",
  border2: "var(--color-border-secondary)",
  text: "var(--color-text-primary)",
  muted: "var(--color-text-secondary)",
  hint: "var(--color-text-tertiary)",
  info: "var(--color-background-info)",
  infoText: "var(--color-text-info)",
  danger: "var(--color-background-danger)",
  dangerText: "var(--color-text-danger)",
  success: "var(--color-background-success)",
  successText: "var(--color-text-success)",
  warn: "var(--color-background-warning)",
  warnText: "var(--color-text-warning)",
} as const;

// ── shared style helpers ────────────────────────────────────────────────────────
const card: React.CSSProperties = {
  background: C.bg,
  border: `0.5px solid ${C.border}`,
  borderRadius: 12,
  padding: "1rem 1.25rem",
  marginBottom: 12,
};

const section: React.CSSProperties = {
  background: C.bg2,
  border: `0.5px solid ${C.border}`,
  borderRadius: 8,
  padding: "0.75rem 1rem",
  marginBottom: 10,
};

const label: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 500,
  color: C.muted,
  textTransform: "uppercase" as const,
  letterSpacing: "0.06em",
  display: "block",
  marginBottom: 4,
};

const btn = (variant: "default" | "danger" | "success" | "warn" | "info" = "default"): React.CSSProperties => ({
  fontSize: 13,
  padding: "5px 12px",
  borderRadius: 6,
  border: `0.5px solid ${C.border2}`,
  cursor: "pointer",
  background: variant === "default" ? "transparent"
    : variant === "danger" ? C.danger
    : variant === "success" ? C.success
    : variant === "warn" ? C.warn
    : C.info,
  color: variant === "default" ? C.text
    : variant === "danger" ? C.dangerText
    : variant === "success" ? C.successText
    : variant === "warn" ? C.warnText
    : C.infoText,
  fontWeight: 400,
});

const row: React.CSSProperties = { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" as const };
const col: React.CSSProperties = { display: "flex", flexDirection: "column" as const, gap: 6 };

// ── reusable slider ─────────────────────────────────────────────────────────────
function Slider({
  paramKey, label: lbl, value, min = 0, max = 1, step = 0.01, unit = "",
  onChange,
}: {
  paramKey: string; label: string; value: number;
  min?: number; max?: number; step?: number; unit?: string;
  onChange: (key: string, v: number) => void;
}) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "110px 1fr 56px", gap: 8, alignItems: "center", marginBottom: 6 }}>
      <span style={{ fontSize: 13, color: C.muted }}>{lbl}</span>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(paramKey, parseFloat(e.target.value))} style={{ width: "100%" }} />
      <span style={{ fontSize: 13, textAlign: "right", color: C.text, fontFamily: "var(--font-mono)", minWidth: 48 }}>
        {value.toFixed(step < 0.01 ? 3 : step < 0.1 ? 2 : step < 1 ? 1 : 0)}{unit}
      </span>
    </div>
  );
}

// ── select ──────────────────────────────────────────────────────────────────────
function Select({
  paramKey, label: lbl, value, options, onChange,
}: {
  paramKey: string; label: string; value: string; options: string[];
  onChange: (key: string, v: string) => void;
}) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "110px 1fr", gap: 8, alignItems: "center", marginBottom: 6 }}>
      <span style={{ fontSize: 13, color: C.muted }}>{lbl}</span>
      <select value={value} onChange={e => onChange(paramKey, e.target.value)}
        style={{ fontSize: 13, padding: "3px 6px" }}>
        {options.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  );
}

// ── NoteChip ────────────────────────────────────────────────────────────────────
function NoteChip({ note, active, onClick }: { note: string; active: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} style={{
      fontSize: 11, padding: "2px 6px", borderRadius: 4, cursor: "pointer",
      border: `0.5px solid ${active ? C.border2 : C.border}`,
      background: active ? C.info : "transparent",
      color: active ? C.infoText : C.hint,
      fontFamily: "var(--font-mono)",
    }}>
      {note}
    </button>
  );
}

// ── EFFECT PANEL ────────────────────────────────────────────────────────────────
function EffectPanel({
  fx, index, total,
  onRemove, onMoveUp, onMoveDown, onParamChange,
}: {
  fx: EffectNode; index: number; total: number;
  onRemove: (id: string) => void;
  onMoveUp: (i: number) => void;
  onMoveDown: (i: number) => void;
  onParamChange: (fxId: string, key: string, value: number | string | boolean) => void;
}) {
  const params = fx.getParams();
  return (
    <div style={{ ...section, position: "relative" }}>
      <div style={{ ...row, marginBottom: 8, justifyContent: "space-between" }}>
        <span style={{ fontSize: 13, fontWeight: 500 }}>{fx.label}</span>
        <div style={row}>
          <button disabled={index === 0} style={btn()} onClick={() => onMoveUp(index)}>↑</button>
          <button disabled={index === total - 1} style={btn()} onClick={() => onMoveDown(index)}>↓</button>
          <button style={btn("danger")} onClick={() => onRemove(fx.id)}>remove</button>
        </div>
      </div>

      {fx.paramDefs.map(def => {
        const val = params[def.key];
        if (def.type === "number") {
          return (
            <Slider key={def.key} paramKey={def.key} label={def.label}
              value={typeof val === "number" ? val : Number(val)}
              min={def.min} max={def.max} step={def.step} unit={def.unit}
              onChange={(k, v) => onParamChange(fx.id, k, v)} />
          );
        }
        if (def.type === "select") {
          return (
            <Select key={def.key} paramKey={def.key} label={def.label}
              value={String(val)} options={def.options ?? []}
              onChange={(k, v) => onParamChange(fx.id, k, v)} />
          );
        }
        return null;
      })}
    </div>
  );
}

// ── SYNTH SOURCE PANEL ──────────────────────────────────────────────────────────
function SynthPanel({
  source, edgeCount,
  onParamChange, onEdgeNotesChange, onTrigger,
}: {
  source: SynthSource; edgeCount: number;
  onParamChange: (key: string, v: number | string | boolean) => void;
  onEdgeNotesChange: (edgeIndex: number, notes: string[]) => void;
  onTrigger: (edgeIndex: number) => void;
}) {
  const params = source.getParams();
  const [edgeNotes, setEdgeNotes] = useState<Map<number, string[]>>(() => {
    const m = new Map<number, string[]>();
    for (let i = 0; i < edgeCount; i++) m.set(i, ["C4"]);
    return m;
  });

  const toggleNote = (edgeIndex: number, note: string) => {
    const cur = edgeNotes.get(edgeIndex) ?? [];
    const next = cur.includes(note) ? cur.filter(n => n !== note) : [...cur, note];
    const updated = new Map(edgeNotes);
    updated.set(edgeIndex, next);
    setEdgeNotes(updated);
    source.setEdgeNotes(edgeIndex, next);
    onEdgeNotesChange(edgeIndex, next);
  };

  const octaves = [1, 2, 3, 4, 5, 6, 7, 8];

  return (
    <div>
      <div style={{ marginBottom: 10 }}>
        <span style={label}>Synth parameters</span>
        {source.paramDefs.map(def => {
          const v = params[def.key];
          if (def.type === "number") {
            return <Slider key={def.key} paramKey={def.key} label={def.label}
              value={typeof v === "number" ? v : Number(v)}
              min={def.min} max={def.max} step={def.step} unit={def.unit}
              onChange={(k, val) => { source.setParam(k, val); onParamChange(k, val); }} />;
          }
          if (def.type === "select") {
            return <Select key={def.key} paramKey={def.key} label={def.label}
              value={String(v)} options={def.options ?? []}
              onChange={(k, val) => { source.setParam(k, val); onParamChange(k, val); }} />;
          }
          return null;
        })}
      </div>

      <span style={label}>Edge notes (C1–B8)</span>
      {Array.from({ length: edgeCount }, (_, i) => {
        const notes = edgeNotes.get(i) ?? [];
        return (
          <div key={i} style={{ ...section, marginBottom: 6 }}>
            <div style={{ ...row, marginBottom: 6, justifyContent: "space-between" }}>
              <span style={{ fontSize: 13, fontWeight: 500 }}>Edge {i}</span>
              <button style={btn("info")} onClick={() => onTrigger(i)}>
                ▶ trigger
              </button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {octaves.map(oct => (
                <div key={oct} style={{ ...row, gap: 3 }}>
                  <span style={{ fontSize: 11, color: C.hint, width: 16, textAlign: "right" }}>{oct}</span>
                  {NOTE_NAMES.map(n => {
                    const full = `${n}${oct}`;
                    return <NoteChip key={full} note={n} active={notes.includes(full)}
                      onClick={() => toggleNote(i, full)} />;
                  })}
                </div>
              ))}
            </div>
            {notes.length > 0 && (
              <div style={{ marginTop: 6, fontSize: 12, color: C.infoText, fontFamily: "var(--font-mono)" }}>
                {notes.join(", ")}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── SAMPLER SOURCE PANEL ────────────────────────────────────────────────────────
function SamplerPanel({
  source, edgeCount,
  onParamChange, onTrigger,
}: {
  source: SamplerSource; edgeCount: number;
  onParamChange: (key: string, v: number | string | boolean) => void;
  onTrigger: (edgeIndex: number) => void;
}) {
  const params = source.getParams();
  const mode = String(params["mode"] ?? "pitched") as SamplerMode;

  const [, setPitchedUrl] = useState("");
  const [edgeUrls, setEdgeUrls] = useState<string[]>(Array(edgeCount).fill(""));
  const [edgeNotes, setEdgeNotes] = useState<Map<number, string[]>>(() => {
    const m = new Map<number, string[]>();
    for (let i = 0; i < edgeCount; i++) m.set(i, ["C4"]);
    return m;
  });
  const [loadMsg, setLoadMsg] = useState("");

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>, edgeIndex?: number,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    if (edgeIndex === undefined) {
      setPitchedUrl(url);
      const root = String(params["_rootNote"] ?? "C4");
      await source.loadSample(url, root);
      setLoadMsg(`Loaded: ${file.name}`);
    } else {
      const updated = [...edgeUrls];
      updated[edgeIndex] = url;
      setEdgeUrls(updated);
      await source.loadEdgeSample(edgeIndex, url);
      setLoadMsg(`Edge ${edgeIndex}: ${file.name}`);
    }
  };

  const toggleNote = (edgeIndex: number, note: string) => {
    const cur = edgeNotes.get(edgeIndex) ?? [];
    const next = cur.includes(note) ? cur.filter(n => n !== note) : [...cur, note];
    const updated = new Map(edgeNotes);
    updated.set(edgeIndex, next);
    setEdgeNotes(updated);
    source.setEdgeNotes(edgeIndex, next);
  };

  const octaves = [1, 2, 3, 4, 5, 6, 7, 8];

  return (
    <div>
      <span style={label}>Sampler parameters</span>
      {source.paramDefs.map(def => {
        const v = params[def.key.replace("_", "")] ?? params[def.key] ?? def.default;
        if (def.type === "number") {
          return <Slider key={def.key} paramKey={def.key} label={def.label}
            value={typeof v === "number" ? v : Number(v)}
            min={def.min} max={def.max} step={def.step} unit={def.unit}
            onChange={(k, val) => { source.setParam(k, val); onParamChange(k, val); }} />;
        }
        if (def.type === "select") {
          return <Select key={def.key} paramKey={def.key} label={def.label}
            value={String(v)} options={def.options ?? []}
            onChange={(k, val) => { source.setParam(k, val); onParamChange(k, val); }} />;
        }
        return null;
      })}

      {loadMsg && (
        <div style={{ fontSize: 12, color: C.successText, background: C.success,
          borderRadius: 6, padding: "3px 8px", marginBottom: 8 }}>
          ✓ {loadMsg}
        </div>
      )}

      {mode === "pitched" && (
        <div style={section}>
          <span style={label}>Global sample (pitched mode)</span>
          <input type="file" accept="audio/*"
            onChange={e => handleFileUpload(e)}
            style={{ fontSize: 13, marginBottom: 8 }} />
          <span style={label}>Edge notes</span>
          {Array.from({ length: edgeCount }, (_, i) => {
            const notes = edgeNotes.get(i) ?? [];
            return (
              <div key={i} style={{ ...section, marginBottom: 6 }}>
                <div style={{ ...row, marginBottom: 6, justifyContent: "space-between" }}>
                  <span style={{ fontSize: 13, fontWeight: 500 }}>Edge {i}</span>
                  <button style={btn("info")} onClick={() => onTrigger(i)}>▶ trigger</button>
                </div>
                {octaves.map(oct => (
                  <div key={oct} style={{ ...row, gap: 3, marginBottom: 2 }}>
                    <span style={{ fontSize: 11, color: C.hint, width: 16, textAlign: "right" }}>{oct}</span>
                    {NOTE_NAMES.map(n => {
                      const full = `${n}${oct}`;
                      return <NoteChip key={full} note={n} active={notes.includes(full)}
                        onClick={() => toggleNote(i, full)} />;
                    })}
                  </div>
                ))}
                {notes.length > 0 && (
                  <div style={{ marginTop: 4, fontSize: 12, color: C.infoText, fontFamily: "var(--font-mono)" }}>
                    {notes.join(", ")}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {mode === "perEdge" && (
        <div style={section}>
          <span style={label}>Per-edge samples</span>
          {Array.from({ length: edgeCount }, (_, i) => (
            <div key={i} style={{ ...row, marginBottom: 6 }}>
              <span style={{ fontSize: 13, color: C.muted, minWidth: 50 }}>Edge {i}</span>
              <input type="file" accept="audio/*"
                onChange={e => handleFileUpload(e, i)}
                style={{ fontSize: 13, flex: 1 }} />
              <button style={btn("info")} onClick={() => onTrigger(i)}>▶</button>
              {edgeUrls[i] && (
                <span style={{ fontSize: 11, color: C.successText }}>✓</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── RECORDER PANEL ──────────────────────────────────────────────────────────────
function RecorderPanel({ recorder }: { recorder: Recorder }) {
  const [state, setState] = useState<RecorderState>("idle");
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [recName, setRecName] = useState("my-recording");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState("");

  const refresh = () => {
    setState(recorder.getState());
    setRecordings(recorder.getRecordings());
  };

  const handleStart = async () => {
    await recorder.start();
    refresh();
  };

  const handleStop = async () => {
    await recorder.stop(recName);
    refresh();
  };

  const startRename = (rec: Recording) => {
    setRenamingId(rec.id);
    setRenameVal(rec.name);
  };

  const commitRename = (id: string) => {
    recorder.rename(id, renameVal);
    setRenamingId(null);
    refresh();
  };

  return (
    <div style={card}>
      <span style={{ ...label, fontSize: 13, marginBottom: 10 }}>Recorder — master output</span>

      <div style={{ ...row, marginBottom: 10 }}>
        <div style={{ ...col, flex: 1 }}>
          <span style={label}>Recording name</span>
          <input value={recName} onChange={e => setRecName(e.target.value)}
            style={{ fontSize: 13, padding: "4px 8px", borderRadius: 6,
              border: `0.5px solid ${C.border2}`, background: C.bg, color: C.text }} />
        </div>
        <div style={{ ...row, marginTop: 18 }}>
          <button style={btn(state === "recording" ? "danger" : "success")}
            onClick={state === "idle" ? handleStart : handleStop}>
            {state === "idle" ? "⏺ record" : "⏹ stop"}
          </button>
          {state === "recording" && (
            <span style={{ fontSize: 12, color: C.dangerText, animation: "pulse 1s infinite" }}>
              ● recording…
            </span>
          )}
        </div>
      </div>

      {recordings.length > 0 && (
        <div>
          <span style={label}>Saved recordings</span>
          {recordings.map(rec => (
            <div key={rec.id} style={{ ...section, marginBottom: 6 }}>
              <div style={{ ...row, justifyContent: "space-between", flexWrap: "wrap" }}>
                <div style={col}>
                  {renamingId === rec.id ? (
                    <div style={row}>
                      <input value={renameVal}
                        onChange={e => setRenameVal(e.target.value)}
                        style={{ fontSize: 13, padding: "3px 6px", borderRadius: 4,
                          border: `0.5px solid ${C.border2}`, background: C.bg, color: C.text }} />
                      <button style={btn("success")} onClick={() => commitRename(rec.id)}>✓</button>
                      <button style={btn()} onClick={() => setRenamingId(null)}>✕</button>
                    </div>
                  ) : (
                    <span style={{ fontSize: 13, fontWeight: 500 }}>{rec.name}</span>
                  )}
                  <span style={{ fontSize: 12, color: C.hint, fontFamily: "var(--font-mono)" }}>
                    {rec.duration.toFixed(1)}s · {rec.filetype}
                  </span>
                  <audio controls src={rec.url} style={{ height: 28, marginTop: 4 }} />
                </div>
                <div style={{ ...row, alignSelf: "flex-start" }}>
                  <button style={btn()} onClick={() => startRename(rec)}>rename</button>
                  <button style={btn("info")} onClick={() => recorder.download(rec)}>⬇ download</button>
                  <button style={btn("danger")} onClick={() => { recorder.delete(rec.id); refresh(); }}>delete</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── CHANNEL CARD ────────────────────────────────────────────────────────────────
type SourceType = "synth" | "sampler";

interface ChannelState {
  polygonId: PolygonId;
  edgeCount: number;
  sourceType: SourceType;
  source: SynthSource | SamplerSource | null;
  effects: EffectNode[];
  volume: number;
  pan: number;
  mute: boolean;
  solo: boolean;
}

function ChannelCard({
  ch, channel, onRemove, onTick,
}: {
  ch: ChannelState;
  channel: MixerChannel;
  onRemove: (id: PolygonId) => void;
  onTick: () => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const [sourceTab, setSourceTab] = useState<"source" | "effects" | "fader">("source");
  const [addEffectType, setAddEffectType] = useState<EffectType>("reverb");
  const [localState, setLocalState] = useState(ch);

  // keep local state fresh
  const refresh = () => {
    setLocalState({
      ...ch,
      effects: channel.getEffects(),
      volume: channel.getVolume(),
      pan: channel.getPan(),
      mute: channel.isMuted(),
      solo: channel.isSolo(),
    });
  };

  // source type change
  const switchSource = (type: SourceType) => {
    if (type === "synth") {
      const src = new SynthSource();
      // set default notes for all edges
      for (let i = 0; i < ch.edgeCount; i++) src.setEdgeNotes(i, ["C4"]);
      channel.setSource(src);
      localState.source = src;
    } else {
      const src = new SamplerSource();
      channel.setSource(src);
      localState.source = src;
    }
    localState.sourceType = type;
    setLocalState({ ...localState });
    onTick();
  };

  // trigger
  const trigger = (edgeIndex: number) => channel.triggerEdge(edgeIndex);

  // effects
  const addFx = () => {
    channel.addEffect(createEffect(addEffectType));
    refresh(); onTick();
  };
  const removeFx = (id: string) => { channel.removeEffect(id); refresh(); onTick(); };
  const moveFxUp = (i: number) => { channel.reorderEffects(i, i - 1); refresh(); onTick(); };
  const moveFxDown = (i: number) => { channel.reorderEffects(i, i + 1); refresh(); onTick(); };
  const setFxParam = (fxId: string, k: string, v: number | string | boolean) => {
    channel.setEffectParam(fxId, k, v);
  };

  // fader
  const setVol = (v: number) => { channel.setVolume(v); setLocalState(s => ({ ...s, volume: v })); };
  const setPan = (v: number) => { channel.setPan(v); setLocalState(s => ({ ...s, pan: v })); };
  const toggleMute = () => { const m = !localState.mute; channel.setMute(m); setLocalState(s => ({ ...s, mute: m })); onTick(); };
  const toggleSolo = () => { const s2 = !localState.solo; channel.setSolo(s2); setLocalState(s => ({ ...s, solo: s2 })); onTick(); };

  const effects = channel.getEffects();

  return (
    <div style={card}>

      <div style={{ ...row, justifyContent: "space-between", marginBottom: 8 }}>
        <div style={row}>
          <button style={{ ...btn(), fontSize: 16, padding: "2px 6px" }} onClick={() => setExpanded(e => !e)}>
            {expanded ? "▾" : "▸"}
          </button>
          <span style={{ fontSize: 14, fontWeight: 500, fontFamily: "var(--font-mono)" }}>
            {ch.polygonId}
          </span>
          <span style={{ fontSize: 11, color: C.hint }}>
            {ch.edgeCount} edges · {localState.sourceType}
          </span>
          {localState.mute && (
            <span style={{ fontSize: 11, background: C.warn, color: C.warnText, borderRadius: 4, padding: "1px 6px" }}>muted</span>
          )}
          {localState.solo && (
            <span style={{ fontSize: 11, background: C.info, color: C.infoText, borderRadius: 4, padding: "1px 6px" }}>solo</span>
          )}
        </div>
        <div style={row}>
          <button style={btn(localState.mute ? "warn" : "default")} onClick={toggleMute}>
            {localState.mute ? "unmute" : "mute"}
          </button>
          <button style={btn(localState.solo ? "info" : "default")} onClick={toggleSolo}>
            {localState.solo ? "unsolo" : "solo"}
          </button>
          <button style={btn("danger")} onClick={() => onRemove(ch.polygonId)}>remove</button>
        </div>
      </div>

      {expanded && (
        <>

          <div style={{ ...row, gap: 0, marginBottom: 10, borderBottom: `0.5px solid ${C.border}` }}>
            {(["source", "effects", "fader"] as const).map(t => (
              <button key={t} onClick={() => setSourceTab(t)} style={{
                fontSize: 13, padding: "5px 14px", cursor: "pointer",
                background: "transparent", border: "none",
                borderBottom: sourceTab === t ? `2px solid ${C.infoText}` : "2px solid transparent",
                color: sourceTab === t ? C.text : C.muted,
                fontWeight: sourceTab === t ? 500 : 400,
              }}>
                {t}
                {t === "effects" && effects.length > 0 && (
                  <span style={{ marginLeft: 4, fontSize: 11, background: C.info, color: C.infoText,
                    borderRadius: 10, padding: "0 5px" }}>{effects.length}</span>
                )}
              </button>
            ))}
          </div>

          {sourceTab === "source" && (
            <div>
              <div style={{ ...row, marginBottom: 12 }}>
                <span style={{ fontSize: 13, color: C.muted }}>Source type</span>
                {(["synth", "sampler"] as SourceType[]).map(t => (
                  <button key={t} onClick={() => switchSource(t)} style={{
                    ...btn(localState.sourceType === t ? "info" : "default"),
                  }}>
                    {t}
                  </button>
                ))}
              </div>

              {localState.sourceType === "synth" && localState.source instanceof SynthSource && (
                <SynthPanel
                  source={localState.source}
                  edgeCount={ch.edgeCount}
                  onParamChange={() => onTick()}
                  onEdgeNotesChange={() => onTick()}
                  onTrigger={trigger}
                />
              )}

              {localState.sourceType === "sampler" && localState.source instanceof SamplerSource && (
                <SamplerPanel
                  source={localState.source}
                  edgeCount={ch.edgeCount}
                  onParamChange={() => onTick()}
                  onTrigger={trigger}
                />
              )}

              {!localState.source && (
                <div style={{ fontSize: 13, color: C.muted, padding: "1rem 0" }}>
                  No source assigned. Pick a type above.
                </div>
              )}
            </div>
          )}


          {sourceTab === "effects" && (
            <div>
              <div style={{ ...row, marginBottom: 10 }}>
                <select value={addEffectType}
                  onChange={e => setAddEffectType(e.target.value as EffectType)}
                  style={{ fontSize: 13, padding: "4px 8px" }}>
                  {(Object.keys(EFFECT_DEFINITIONS) as EffectType[]).map(t => (
                    <option key={t} value={t}>{EFFECT_DEFINITIONS[t].label}</option>
                  ))}
                </select>
                <button style={btn("success")} onClick={addFx}>+ add effect</button>
              </div>

              {effects.length === 0 && (
                <div style={{ fontSize: 13, color: C.hint, padding: "8px 0" }}>
                  No effects in chain. Add one above.
                </div>
              )}

              {effects.map((fx, i) => (
                <EffectPanel key={fx.id} fx={fx} index={i} total={effects.length}
                  onRemove={removeFx}
                  onMoveUp={moveFxUp}
                  onMoveDown={moveFxDown}
                  onParamChange={setFxParam}
                />
              ))}
            </div>
          )}

          {sourceTab === "fader" && (
            <div>
              <Slider paramKey="volume" label="Volume" value={localState.volume}
                min={-60} max={12} step={1} unit=" dB"
                onChange={(_, v) => setVol(v)} />
              <Slider paramKey="pan" label="Pan" value={localState.pan}
                min={-1} max={1} step={0.01}
                onChange={(_, v) => setPan(v)} />

              <div style={{ ...row, marginTop: 10 }}>
                <span style={{ fontSize: 13, color: C.muted, minWidth: 80 }}>Quick trigger</span>
                <div style={{ ...row, flexWrap: "wrap" }}>
                  {Array.from({ length: ch.edgeCount }, (_, i) => (
                    <button key={i} style={btn("info")} onClick={() => trigger(i)}>
                      edge {i}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

//! HERE
// ── MAIN HARNESS ────────────────────────────────────────────────────────────────
export default function AudioTestHarness() {
  const engineRef = useRef(AudioEngine.getInstance());
  const recorderRef = useRef<Recorder | null>(null);
  const [started, setStarted] = useState(false);
  const [channels, setChannels] = useState<ChannelState[]>([]);
  const [masterVol, setMasterVol] = useState(engineRef.current.getMasterVolume());

  // new polygon form state
  const [newId, setNewId] = useState("poly-1");
  const [newEdges, setNewEdges] = useState(3);
  const [newSourceType, setNewSourceType] = useState<SourceType>("synth");

  const [, tick] = useState(0);
  const invalidate = useCallback(() => tick(t => t + 1), []);

  // boot
  const handleStart = async () => {
    await engineRef.current.start();
    // wire up recorder to masterGain via a fresh Recorder that grabs the gain node
    // Recorder constructor expects a ToneAudioNode — we reach into engine private via casting
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const masterGain = (engineRef.current as any).masterGain;
    if (masterGain && !recorderRef.current) {
      recorderRef.current = new Recorder(masterGain);
    }
    setStarted(true);
  };

  const addPolygon = () => {
    const id = newId.trim() || `poly-${Date.now()}`;
    if (engineRef.current.getChannel(id)) return;
    const ch = engineRef.current.addPolygon(id);
    const src = new SynthSource();
    for (let i = 0; i < newEdges; i++) src.setEdgeNotes(i, ["C4"]);
    ch.setSource(src);
    setChannels(prev => [
      ...prev,
      { polygonId: id, edgeCount: newEdges, sourceType: newSourceType,
        source: src, effects: [], volume: 0, pan: 0, mute: false, solo: false },
    ]);
    setNewId(`poly-${Date.now()}`);
  };

  const removePolygon = (id: PolygonId) => {
    engineRef.current.removePolygon(id);
    setChannels(prev => prev.filter(c => c.polygonId !== id));
  };

  const handleMasterVol = (v: number) => {
    engineRef.current.setMasterVolume(v);
    setMasterVol(v);
  };

  // cleanup on unmount
  useEffect(() => {
    return () => {
      recorderRef.current?.dispose();
    };
  }, []);

  if (!started) {
    return (
      <div style={{
        display: "flex", flexDirection: "column", alignItems: "center",
        justifyContent: "center", minHeight: "60vh", gap: 16,
      }}>
        <div style={{ fontSize: 22, fontWeight: 500, color: C.text }}>Audio engine test harness</div>
        <div style={{ fontSize: 14, color: C.muted, maxWidth: 420, textAlign: "center" }}>
          The Web Audio API requires a user gesture to start. Click below to initialise Tone.js
          and unlock the audio context.
        </div>
        <button
          onClick={handleStart}
          style={{
            fontSize: 15, padding: "10px 28px", borderRadius: 8, cursor: "pointer",
            background: C.info, color: C.infoText,
            border: `0.5px solid ${C.border2}`, fontWeight: 500,
          }}>
          ▶ start audio context
        </button>
      </div>
    );
  }

  return (
    <div style={{ padding: "1.5rem", maxWidth: 900, margin: "0 auto", fontFamily: "var(--font-sans)" }}>

      {/* ── master controls ──
      <div style={{ ...card, marginBottom: 20 }}>
        <div style={{ ...row, justifyContent: "space-between", marginBottom: 10 }}>
          <span style={{ fontSize: 16, fontWeight: 500 }}>Master</span>
          <span style={{ fontSize: 12, color: C.successText, background: C.success, borderRadius: 4, padding: "1px 8px" }}>
            audio context running
          </span>
        </div>
        <Slider paramKey="master" label="Master vol" value={masterVol}
          min={-60} max={6} step={1} unit=" dB"
          onChange={(_, v) => handleMasterVol(v)} />
      </div>

      {/* ── recorder ──
      {recorderRef.current && <RecorderPanel recorder={recorderRef.current} />}

      {/* ── add polygon ──
      <div style={{ ...card, marginBottom: 20 }}>
        <span style={{ fontSize: 14, fontWeight: 500, display: "block", marginBottom: 10 }}>
          Add polygon (mixer channel)
        </span>
        <div style={{ ...row, flexWrap: "wrap" }}>
          <div style={col}>
            <span style={label}>ID</span>
            <input value={newId} onChange={e => setNewId(e.target.value)}
              style={{ fontSize: 13, padding: "4px 8px", borderRadius: 6,
                border: `0.5px solid ${C.border2}`, background: C.bg, color: C.text, width: 140 }} />
          </div>
          <div style={col}>
            <span style={label}>Edges</span>
            <input type="number" min={1} max={16} value={newEdges}
              onChange={e => setNewEdges(parseInt(e.target.value) || 1)}
              style={{ fontSize: 13, padding: "4px 8px", borderRadius: 6,
                border: `0.5px solid ${C.border2}`, background: C.bg, color: C.text, width: 80 }} />
          </div>
          <div style={col}>
            <span style={label}>Default source</span>
            <div style={row}>
              {(["synth", "sampler"] as SourceType[]).map(t => (
                <button key={t} onClick={() => setNewSourceType(t)}
                  style={btn(newSourceType === t ? "info" : "default")}>
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div style={{ alignSelf: "flex-end" }}>
            <button style={{ ...btn("success"), padding: "6px 18px", fontSize: 14 }} onClick={addPolygon}>
              + add polygon
            </button>
          </div>
        </div>
        {channels.length > 0 && (
          <div style={{ marginTop: 8, fontSize: 12, color: C.hint }}>
            Active polygons: {channels.map(c => c.polygonId).join(", ")}
          </div>
        )}
      </div>


      {channels.length === 0 && (
        <div style={{ fontSize: 14, color: C.hint, textAlign: "center", padding: "2rem 0" }}>
          No polygons yet — add one above to test the audio engine.
        </div>
      )}

      {channels.map(ch => {
        const channel = engineRef.current.getChannel(ch.polygonId);
        if (!channel) return null;
        return (
          <ChannelCard
            key={ch.polygonId}
            ch={ch}
            channel={channel}
            onRemove={removePolygon}
            onTick={invalidate}
          />
        );
      })}


      {channels.length > 0 && (
        <details style={{ marginTop: 20 }}>
          <summary style={{ fontSize: 13, color: C.muted, cursor: "pointer", padding: "6px 0" }}>
            Engine state snapshot
          </summary>
          <pre style={{
            fontSize: 11, background: C.bg2, border: `0.5px solid ${C.border}`,
            borderRadius: 8, padding: "1rem", overflow: "auto", maxHeight: 400,
            color: C.text, fontFamily: "var(--font-mono)",
          }}>
            {JSON.stringify(
              channels.map(ch => {
                const channel = engineRef.current.getChannel(ch.polygonId);
                if (!channel) return null;
                const state = channel.getState();
                return {
                  ...state,
                  effects: state.effects.map(fx => ({ id: fx.id, type: fx.type, params: fx.getParams() })),
                  source: channel.getSource()
                    ? { type: channel.getSource()!.type, params: channel.getSource()!.getParams() }
                    : null,
                };
              }),
              null,
              2,
            )}
          </pre>
        </details>
      )}

      <style>{`
        @keyframes pulse { 0%,100% { opacity:1; } 50% { opacity:0.3; } }
        input[type=range] { accent-color: var(--color-text-info); }
        select { background: var(--color-background-primary); color: var(--color-text-primary);
          border: 0.5px solid var(--color-border-secondary); border-radius: 6px; }
        input[type=file] { color: var(--color-text-secondary); }
        details > summary::marker { color: var(--color-text-secondary); }
      `}</style>
    </div>
  );
}
 */