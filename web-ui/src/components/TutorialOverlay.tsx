import React, {useEffect, useState} from "react";
import {createPortal} from "react-dom";

export type TutorialStep = {
  key: string;           // unique key
  title?: string;
  text: string;
  selector?: string;     // optional CSS selector for element to highlight
  revealSelector?: string; //to open closed sections duringtutorial
};

export const polygonEditorModuleSteps: TutorialStep[] = [
  { key: "modules", title: "Module Selection", text: "Click the different modules to access different functionality. (To see the tutorials for the other modules finish this one and switch modules).", selector: '.tab-group' },
  { key: "recorder", title: "Audio Recorder", text: "Records the master output in .webm", selector: '#recorder' },
  { key: "volume", title: "Master Volume Slider", text: "Adjust global volume with this slider", selector: '.topVolumeSlider' },
  { key: "themes", title: "Theme Buttons", text: "Switch between themes in both light and dark and high and low contrast versions.", selector: '.theme-btns' },
  { key: "ballBtn", title: "Ball Placement", text: "Use this to insert a ball", selector: "#ball-btn" },
  { key: "vertexBtn", title: "Vertex Placement", text: "Use this to place a vertex", selector: "#vertex-button" },
  { key: "preset-triangle", title: "Add Triangle", text: "Use this to insert a triangle preset.", selector: '#trianglePreset' },
  { key: "preset-square", title: "Add Square", text: "Use this to insert a square preset.", selector: '#squarePreset' },
  { key: "preset-ngon", title: "Add Custom N-gon", text: "Use this to insert a regular polygon. Use the numeric input field next to it to set how many sides (3 to 20) it should have.", selector: '#ngonPreset' },
  { key: "sidebar", title: "Polygon Selection", text: "Use this list to select a polygon to edit or add a ball to", selector: ".project-layer", revealSelector: "#open-sidebar-btn" },
  { key: "sidebar", title: "Polygon Addition", text: "Use this to create a new polygon with no vertices", selector: "#addPolygonBtn" },
  { key: "sidebar", title: "Launch All Balls", text: "Use this to launch all balls after setting a direction for multiple balls", selector:"#allBallButton"},
  { key: "sidebar", title: "Polygon Settings", text: "Use the sliders to alter the edge and vertex size", selector: "#polygonSettings", revealSelector: "#poly-settings-header" },
  { key: "sidebar", title: "Vertex Addition", text: "Use these input fields to add a vertex at the desired coordinates", selector: "#xyVertexAddition", revealSelector: "#vertex-settings" },
  { key: "sidebar", title: "Vertex Addition", text: "Use these input fields to add a new vertex relative to the last available vertex at a length L and angle alpha", selector: "#vectorAddition"},
  { key: "sidebar", title: "Ball Placement", text: "Use this section to accurately place a ball within the selected polygon. Note that polygons cannot be edited when there are any balls inside them." , selector: "#ballSettings", revealSelector: "#ball-settings1" },
  { key: "sidebar", title: "Ball Vector Placement", text: "Use this section to place a ball using vector coordinates" , selector: "#ballVectorSettings"},
  { key: "sidebar", title: "Ball Selection", text: "Use this dropdown menu to select the ball you want to alter within the selected polygon", selector: "#ballSelector"},
  { key: "sidebar", title: "Ball Direction", text: "Use these fields to set the starting trajectory for the ball. You cannot launch a ball with direction (0,0) or empty input field(s).", selector: "#ballDirectioner"},
  { key: "sidebar", title: "Start Ball", text: "Use this button to start/stop the movement of the ball", selector: "#startStopBtn"},
  { key: "sidebar", title: "Reset Ball", text: "Use this button to reset the ball to its original position" , selector: "#ballResetBtn"},
  { key: "sidebar", title: "Ball Settings", text: "Use this section to alter ball settings" , selector: "#ballSliders"},
];

export const sonificationModuleSteps: TutorialStep[] = [
  { key: "sidebar", title: "Polygon Selection", text: "Similar to the Polygon Editor Module, use this list to select a polygon", selector: ".project-layer", revealSelector: "#open-sidebar-btn" },
  { key: "sidebar", title: "Sound Source Routing", text: "Use this to route the source to a mixer channel", selector: "#routeInput" },
  { key: "sidebar", title: "Select Sound Source", text: "Use this to switch between sound sources", selector: "#selectSoundSource" },
  { key: "sidebar", title: "Sound Source Settings", text: "Use these to adjust simple settings of the selected Sound Source", selector: "#soundSourceSettings" },
  { key: "sidebar", title: "Advanced Settings", text: "Expand this section to edit advanced parameters such as the envelope and detune", selector: "#advancedSoundSourceSettings" },
  { key: "sidebar", title: "Edge Sound List", text: "Use this to assign notes or sounds to each edge depending on the Sound Source", selector: "#edgeNotesList" },
  { key: "main", title: "Mixing Rack", text: "Use this to change Mixing Channel states or to add effects", selector: "#mixingRack", revealSelector: "#close-sidebar-btn" },
  { key: "main", title: "Mixing Channels", text: "Use these to adjust the volume, panning, solo/mute or effects of all Sound Sources routed to the selected Mixing Channel", selector: "#mixingChannels" },
  { key: "main", title: "Effects Rack", text: "Use this to add/adjust effects on the selected Mixing Channel", selector: "#effectsRack" },
  { key: "main", title: "Add Effect", text: "Use this to add an effect", selector: "#addEffect" },
];

const MOBILE_QUERY = "(max-width: 767px) and (orientation: portrait), (max-width: 1024px) and (orientation: landscape)"; //to check if its mobiles
const MOBILE_HIDDEN_STEP_KEYS = ["recorder", "volume"]; //skip elements which are not on mobile version

/**
 *
 * @param root0
 * @param root0.steps
 * @param root0.onFinish
 */
export default function TutorialOverlay({ steps, onFinish }: {
  steps: TutorialStep[];
  onFinish: () => void;
}) {

  const [isMobile, setIsMobile] = useState(() => window.matchMedia(MOBILE_QUERY).matches);

  useEffect(() => {
    const update = () => setIsMobile(window.matchMedia(MOBILE_QUERY).matches);
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, []);

  const visibleSteps = isMobile ? steps.filter(s => !MOBILE_HIDDEN_STEP_KEYS.includes(s.key)) : steps;

  const [index, setIndex] = useState(0);
  const step = visibleSteps[index];

  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
  const [isNearRightEdge, setIsNearRightEdge] = useState(false);

  useEffect(() => {
    let alive = true;
    const computeRect = async () => {
      if (!step?.selector) { setTargetRect(null); setIsNearRightEdge(false); return; }
      let el = document.querySelector(step.selector) as HTMLElement | null;
      const isHidden = el ? (el.offsetWidth === 0 && el.offsetHeight === 0) : true;

      if (isHidden && step.revealSelector) {
        const revealEl = document.querySelector(step.revealSelector) as HTMLElement | null;
        revealEl?.click();
        await new Promise(r => setTimeout(r, 50)); //set delay so element can be loaded
        if (!alive) return;
        el = document.querySelector(step.selector) as HTMLElement | null;
      }
 
      if (!el) {
        setTargetRect(null);
        setIsNearRightEdge(false);
        return;
      }
      // scroll target to center of view 
      el.scrollIntoView({ block: "center", inline: "center" });
      await new Promise(r => setTimeout(r, 10));

      if (!alive) return;
      const rect = el.getBoundingClientRect();
      setTargetRect(rect);

      //check if the highlighted element is near the right boundary of the window
      const fitsOnRight = window.innerWidth - rect.right > 380;
      setIsNearRightEdge(!fitsOnRight);
    };
    computeRect();
    return () => { alive = false; };
  }, [step]);

  useEffect(() => {
    // block scrolling while tutorial is active
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  if (!step) return null;

  const handleOk = () => {
    if (index + 1 < visibleSteps.length) setIndex(i => i + 1);
    else onFinish();
  };

  // tooltip position: if we have a targetRect, position near it; otherwise center
  let tooltipStyle: React.CSSProperties = {
    position: "fixed",
    maxWidth: 360,
    zIndex: 10001,
    fontFamily: "var(--font-body)",
  };

  if (targetRect) {
    if (isMobile) {
      //on mobile put the tooltip bellow the ellement
      //or above if the element is near the bottom
      const margin = 12;
      const minHeight = 80;
      const spaceBelow = window.innerHeight - targetRect.bottom;
      const spaceAbove = targetRect.top;

      tooltipStyle.left = "50%";
      tooltipStyle.transform = "translateX(-50%)";
      tooltipStyle.width = "calc(100vw - 24px)";
      tooltipStyle.maxWidth = "calc(100vw - 24px)";
      tooltipStyle.overflowY = "auto";

      if (spaceBelow >= spaceAbove) {
        tooltipStyle.top = targetRect.bottom + margin;
        tooltipStyle.maxHeight = Math.max(minHeight, spaceBelow - margin - 8);
      } else {
        tooltipStyle.bottom = window.innerHeight - targetRect.top + margin;
        tooltipStyle.maxHeight = Math.max(minHeight, spaceAbove - margin - 8);
      }
    } else if (isNearRightEdge) {
      //place on the left if to close to the right
      tooltipStyle.left = Math.max(8, targetRect.left - 372);
      tooltipStyle.top = Math.max(8, targetRect.bottom - 150);
    } else {
      tooltipStyle.left = Math.max(8, targetRect.right + 12); //default
      tooltipStyle.top = Math.max(8, targetRect.bottom - 150);
    }
  } else {
    //center of screen fallback (when no selector is present)
    tooltipStyle = {
      ...tooltipStyle,
      left: "50%",
      top: "50%",
      transform: "translate(-50%, -50%)",
      maxWidth: 520,
    };
  }

  const overlay = (
    <div style={{
      position: "fixed",
      inset: 0,
      background: "rgba(0,0,0,0.2)",
      zIndex: 10000,
      display: "flex",
      alignItems: "stretch",
      justifyContent: "center",
      pointerEvents: "auto"
    }}
    onMouseDown={(e) => e.stopPropagation()}
    >
      {/* highlight ring */}
      {targetRect && (
        <div style={{
          position: "fixed",
          left: targetRect.left - 8,
          top: targetRect.top - 8,
          width: targetRect.width + 16,
          height: targetRect.height + 16,
          borderRadius: "var(--r3)",
          boxShadow: "0 0 0 3px var(--global-focus-color), 0 0 15px rgba(0,0,0,0.5)",
          zIndex: 10001,
          pointerEvents: "none"
        }} />
      )}

      <div style={tooltipStyle}>
        <div style={{
          background: "var(--bg-standard)",
          color: "var(--text-primary)",
          border: "1px solid var(--border-color)",
          padding: "var(--s4)",
          borderRadius: "var(--r3)",
          boxShadow: "0 8px 24px rgba(0,0,0,0.3)",
        }}>
          {step.title && (
            <h4 style={{
              margin: "0 0 var(--s2)",
              fontSize: "0.85rem",
              fontWeight: 600,
              color: "var(--text-primary)",
              textTransform: "uppercase",
              letterSpacing: "0.04em"
            }}>
              {step.title}
            </h4>
          )}
          <div style={{
            marginBottom: "var(--s4)",
            fontSize: "0.8rem",
            color: "var(--text-secondary)",
            lineHeight: 1.5
          }}>
            {step.text}
          </div>
          <div style={{textAlign: "right"}}>
            <button
              autoFocus
              onClick={handleOk}
              style={{
                background: "var(--accent-color)",
                color: "#fff",
                border: "none",
                padding: "6px var(--s3)",
                borderRadius: "var(--r1)",
                cursor: "pointer",
                fontFamily: "var(--font-body)",
                fontSize: "0.75rem",
                fontWeight: 500,
                transition: "opacity var(--t-fast)"
              }}
              onMouseEnter={(e) => e.currentTarget.style.opacity = "0.85"}
              onMouseLeave={(e) => e.currentTarget.style.opacity = "1"}
            >
              OK
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(overlay, document.body);
}