"use client";

import { useEffect, useSyncExternalStore } from "react";

const defaultColor = "#2f70c8";
const storageKey = "secure-home-rental.theme-color";
const themeChange = "secure-home-rental:theme-change";
const palettes = [
  { name: "Ocean", color: defaultColor },
  { name: "Teal", color: "#08766b" },
  { name: "Forest", color: "#38663f" },
  { name: "Plum", color: "#7952a6" },
  { name: "Clay", color: "#a74e39" },
  { name: "Slate", color: "#516479" },
];
let temporaryColor: string | undefined;

function getColor() {
  if (temporaryColor) return temporaryColor;
  try {
    const saved = localStorage.getItem(storageKey);
    return saved && /^#[\da-f]{6}$/.test(saved) ? saved : defaultColor;
  } catch {
    return defaultColor;
  }
}

function subscribe(listener: () => void) {
  window.addEventListener(themeChange, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(themeChange, listener);
    window.removeEventListener("storage", listener);
  };
}

function chooseColor(color: string) {
  try {
    if (color === defaultColor) localStorage.removeItem(storageKey);
    else localStorage.setItem(storageKey, color);
    temporaryColor = undefined;
  } catch {
    temporaryColor = color;
  }
  window.dispatchEvent(new Event(themeChange));
}

function linearChannel(channel: number) {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function luminance([red, green, blue]: number[]) {
  return 0.2126 * linearChannel(red) + 0.7152 * linearChannel(green) + 0.0722 * linearChannel(blue);
}

function readableAccent(color: string) {
  let rgb = [1, 3, 5].map((index) => Number.parseInt(color.slice(index, index + 2), 16));
  // Keep white text legible even when the selected seed color is very light.
  while (luminance(rgb) > 0.17) {
    rgb = rgb.map((channel) => Math.floor(channel * 0.94));
  }
  return `rgb(${rgb.join(" ")})`;
}

export function ThemePicker() {
  const color = useSyncExternalStore(subscribe, getColor, () => defaultColor);

  useEffect(() => {
    const root = document.documentElement;
    root.toggleAttribute("data-custom-theme", color !== defaultColor);
    if (color === defaultColor) {
      root.style.removeProperty("--theme-seed");
      root.style.removeProperty("--theme-accent");
    } else {
      root.style.setProperty("--theme-seed", color);
      root.style.setProperty("--theme-accent", readableAccent(color));
    }
  }, [color]);

  return (
    <>
      <button type="button" className="theme-trigger" popoverTarget="site-theme-panel">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3a9 9 0 1 0 0 18h1.5a1.5 1.5 0 0 0 1.1-2.5 1.5 1.5 0 0 1 1.1-2.5H18a3 3 0 0 0 3-3 10 10 0 0 0-9-10Z" />
          <circle cx="7.5" cy="11.5" r=".8" /><circle cx="10.5" cy="7.5" r=".8" /><circle cx="15.5" cy="8" r=".8" />
        </svg>
        Theme
      </button>
      <aside className="theme-panel" id="site-theme-panel" popover="auto" aria-labelledby="site-theme-title">
        <div className="theme-panel-heading">
          <h2 id="site-theme-title">Site colors</h2>
          <button type="button" className="theme-close" popoverTarget="site-theme-panel" popoverTargetAction="hide" aria-label="Close theme picker">×</button>
        </div>
        <p>Try a palette or pick your own color. Your choice is saved in this browser.</p>
        <div className="theme-swatches" role="group" aria-label="Preset palettes">
          {palettes.map((palette) => (
            <button key={palette.name} type="button" aria-pressed={palette.color === color} onClick={() => chooseColor(palette.color)}>
              <span className="theme-swatch" style={{ backgroundColor: palette.color }} aria-hidden="true" />
              {palette.name}
            </button>
          ))}
        </div>
        <div className="theme-custom-row">
          <label>
            <input type="color" value={color} onChange={(event) => chooseColor(event.currentTarget.value)} />
            <span>Custom color <small>{color.toUpperCase()}</small></span>
          </label>
          <button type="button" className="theme-reset" onClick={() => chooseColor(defaultColor)} disabled={color === defaultColor}>Reset</button>
        </div>
      </aside>
    </>
  );
}
