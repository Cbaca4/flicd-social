import React from "react";
import { ROLL_STYLES } from "./rollMotion.js";
import { useRollMotion } from "./useRollMotion.js";
import "./RollMotion.css";

export function RollEchoInset({ url, nestedUrl = null, playing }) {
  if (!url) return null;
  return <div className={`roll-echo-inset${playing ? " is-playing" : ""}`} aria-hidden="true">
    <img src={url} alt="" draggable={false} />
    {nestedUrl && <span className="roll-echo-nested"><img src={nestedUrl} alt="" draggable={false} /></span>}
  </div>;
}

export function RollMotionControls({ playing, onToggle, disabled = false }) {
  return <button type="button" className="btn roll-motion-toggle" data-media-interactive="true"
    aria-pressed={playing} disabled={disabled} onClick={onToggle}>
    {playing ? "Pause motion" : "Play motion"}
  </button>;
}

export function RollStylePicker({ value, onChange }) {
  return <div className="card roll-style-picker">
    <p className="eyebrow">Playback style</p>
    <div role="group" aria-label="Roll playback style" className="roll-style-options">
      {ROLL_STYLES.map(style => (
        <button key={style.id} type="button" className="btn roll-style-option"
          aria-pressed={value === style.id} onClick={() => onChange(style.id)}>
          <strong>{style.label}</strong><span>{style.description}</span>
        </button>
      ))}
    </div>
  </div>;
}

function useLocalPreviewUrls(files) {
  const [snapshot, setSnapshot] = React.useState(null);
  React.useEffect(() => {
    if (typeof URL.createObjectURL !== "function") return undefined;
    const urls = [];
    try {
      for (const file of files) urls.push(URL.createObjectURL(file));
      setSnapshot({ files, urls });
    } catch {
      setSnapshot(null);
    }
    return () => urls.forEach(url => URL.revokeObjectURL(url));
  }, [files]);
  return snapshot?.files === files ? snapshot.urls : [];
}

function LocalRollPlayer({ urls, style }) {
  const [index, setIndex] = React.useState(0);
  const [loadedUrl, setLoadedUrl] = React.useState(null);
  const url = urls[index];
  const enabled = style !== "classic" && Boolean(url);
  const motion = useRollMotion({ enabled, ready: loadedUrl === url, index, count: urls.length, onAdvance: setIndex });
  const move = next => {
    motion.pause();
    setIndex(Math.max(0, Math.min(urls.length - 1, next)));
  };
  return <div className="card roll-preview">
    <p className="eyebrow">Preview</p>
    <div className="roll-preview-stage">
      <img key={url} src={url} alt={`Roll frame ${index + 1}`} className={`roll-motion-photo roll-motion-${style}${motion.playing ? " is-playing" : ""}`}
        onLoad={() => setLoadedUrl(url)} onError={motion.pause} />
      {style === "echo" && <RollEchoInset url={urls[index - 1]} nestedUrl={urls[index - 2]} playing={motion.playing} />}
    </div>
    <div className="roll-preview-controls">
      <button type="button" className="btn" disabled={!index} onClick={() => move(index - 1)}>Previous</button>
      <span aria-live="polite">{index + 1}/{urls.length}</span>
      <button type="button" className="btn" disabled={index === urls.length - 1} onClick={() => move(index + 1)}>Next</button>
    </div>
    {enabled && <RollMotionControls playing={motion.playing} onToggle={motion.toggle} />}
  </div>;
}

export function RollDraftPreview({ files, style }) {
  const urls = useLocalPreviewUrls(files);
  if (!urls.length) return null;
  return <LocalRollPlayer key={JSON.stringify([style, urls])} urls={urls} style={style} />;
}
