// Kleine DOM-Helfer und Symbole. Keine style-Attribute (CSP), nur CSSOM. EPL-2.0, Link-Suite.
type Kid = Node | string | number | null | undefined | false;
type Props = { class?: string; vars?: Record<string, string | number>; on?: Record<string, (e: any) => void>; [k: string]: unknown };

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Props | null, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") e.className = String(v);
    else if (k === "vars") for (const [n, x] of Object.entries(v as object)) e.style.setProperty(n, String(x));
    else if (k === "on") for (const [n, f] of Object.entries(v as object)) e.addEventListener(n, f as EventListener);
    else if (k in e && k !== "list" && typeof v !== "string") (e as unknown as Record<string, unknown>)[k] = v;
    else e.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of kids) if (c !== null && c !== undefined && c !== false) e.append(c instanceof Node ? c : String(c));
  return e;
}
export const btn = (label: Kid, cls: string, click: () => void, props: Props = {}): HTMLButtonElement =>
  h("button", { type: "button", class: `btn ${cls}`, on: { click }, ...props }, label);

// Eigene Symbole, 24er-Raster, nur Linien.
const ICONS: Record<string, string> = {
  tap: "M12 3v3M5.6 5.6l2.1 2.1M3 12h3M18.4 5.6l-2.1 2.1M18 12h3M12 10v7M9 14l3 3 3-3M7 21h10",
  silence: "M4 9v6h4l5 4V5L8 9H4M17 9l4 6M21 9l-4 6",
  one: "M9 7l4-3v16M8 20h10",
  bpm: "M4 18a8.5 8.5 0 1 1 16 0M12 15l4-6M12 15h.01",
  faster: "M4 6l6 6-6 6M13 6l6 6-6 6",
  match: "M3 8h4l2-4 3 8 2-4h7M3 18h4l2-4 3 6 2-2h7",
  phrase: "M3 6h8v5H3zM13 6h8v5h-8zM3 14h8v5H3zM13 14h8v5h-8z",
  drop: "M7 5l11 7-11 7zM3 5v14",
  bass: "M6 4v16M12 4v16M18 4v16M4 15h4M10 8h4M16 12h4",
  light: "M12 3l4 5H8zM8 8L4 20M16 8l4 12M12 8v12",
  pads: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  fade: "M3 5v14M8 7v10M13 9v6M18 11v2M21.500 12h.01",
  clap: "M8 21c-3-2-4-5-3-8l1-4 2 .5V13M8 12V5a1.500 1.500 0 0 1 3 0v6M11 11V4a1.500 1.500 0 0 1 3 0v7M14 11V6a1.500 1.500 0 0 1 3 0v8c0 4-2 7-5 7H8M19 3l2-1M20 7h2",
  echo: "M4 12h.01M8 8c2 2 2 6 0 8M12 5c4 4 4 10 0 14M16 3c5 5 5 13 0 18",
  split: "M3 6h18M3 12h7M14 12h7M3 18h2M8 18h3M14 18h2M19 18h2",
  fit: "M12 3v5M12 16v5M3 12h5M16 12h5M12 12h.01M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8",
  poly: "M4 7h.01M10 7h.01M16 7h.01M4 17h.01M13 17h.01M4 7v10M20 5v14",
  mix: "M5 4v16M3 9h4M12 4v16M10 15h4M19 13l-3 4h4l-3 4M17 4l2 3 2-3",
  which: "M7 10a5 5 0 0 1 10 0c0 4-4 4-4 7a3 3 0 0 1-5 2M10 10a2 2 0 0 1 4 0M20 4v5M20 12h.01",
  wave: "M3 11v2M6 8v8M9 4v16M12 9v6M15 6v12M18 3v18M21 10v4",
  next: "M4 6v12M8 8v8M12 5v14M17 8a2 2 0 1 1 3 1.700c-1 .6-1.500 1.100-1.500 2.300M18.500 16h.01",
  parts: "M3 5h7v5H3zM3 14h7v5H3zM15 5v14M12 16l3 3 3-3M19 5h2M19 9h2",
  sort: "M3 4h4v7H3zM10 4h4v7h-4zM17 4h4v7h-4zM5 20h14M16 17l3 3-3 3",
  count: "M3 19l4-3 4-4 4-5M15 7h6v12h-6zM18 3v.01",
  drive: "M3 5h18v14H3zM12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7M6 16h.01",
  mic: "M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3M6 11a6 6 0 0 0 12 0M12 17v4",
  lesson: "M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v13",
  star: "M12 3l2.7 5.8 6.3.7-4.700 4.300 1.300 6.200L12 16.900 6.400 20l1.300-6.200L3 9.500l6.300-.7z",
  flame: "M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-5 1-9z",
  gear: "M10.29 5.62L10.56 2.91L13.44 2.91L13.71 5.62L15.30 6.28L17.41 4.56L19.44 6.59L17.72 8.70L18.38 10.29L21.09 10.56L21.09 13.44L18.38 13.71L17.72 15.30L19.44 17.41L17.41 19.44L15.30 17.72L13.71 18.38L13.44 21.09L10.56 21.09L10.29 18.38L8.70 17.72L6.59 19.44L4.56 17.41L6.28 15.30L5.62 13.71L2.91 13.44L2.91 10.56L5.62 10.29L6.28 8.70L4.56 6.59L6.59 4.56L8.70 6.28zM12 9.1a2.9 2.9 0 1 0 0 5.8 2.9 2.9 0 0 0 0-5.8",
  lock: "M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3",
  keyboard: "M3 6h18v12H3zM7 10h.01M11 10h.01M15 10h.01M17 14h.01M7 14h6",
  touch: "M9 12V5a1.500 1.500 0 0 1 3 0v6l4.500 1.200a2 2 0 0 1 1.400 2.400L16.500 20H10l-4-5.500a1.400 1.400 0 0 1 2.200-1.700zM6 5a4.500 4.500 0 0 1 9 0",
  play: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M10 8.500v7l6-3.500z",
  globe: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18",
  moon: "M20 14.500A8 8 0 0 1 9.500 4a8 8 0 1 0 10.500 10.500z",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v2M12 20v2M2 12h2M20 12h2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M4.900 19.100l1.400-1.400M17.700 6.300l1.400-1.400",
  sound: "M4 9v6h4l5 4V5L8 9H4M16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11",
  review: "M8 4H6v17h12V4h-2M9 3h6v3H9zM9 13l2 2 4-4",
  repeat: "M4 11a8 8 0 0 1 14-4l2 2M20 4v5h-5M20 13a8 8 0 0 1-14 4l-2-2M4 20v-5h5",
  check: "M5 12l5 5L19 7", close: "M6 6l12 12M18 6L6 18", usb: "M12 21V4M9 7l3-4 3 4M12 17l5-3v-4M12 14l-5-3V8",
  ear: "M7 10a5 5 0 0 1 10 0c0 4-4 4-4 7a3 3 0 0 1-5 2M10 10a2 2 0 0 1 4 0",
  music: "M9 18V6l10-2v12M9 18a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0M19 16a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0",
};
export function icon(name: string, cls = ""): SVGSVGElement {
  const ns = "http://www.w3.org/2000/svg", s = document.createElementNS(ns, "svg"), p = document.createElementNS(ns, "path");
  s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("class", `i ${cls}`); s.setAttribute("aria-hidden", "true");
  p.setAttribute("d", ICONS[name] ?? ""); s.append(p);
  return s;
}
export const stars = (n: number): HTMLElement => h("span", { class: "stars", role: "img", "aria-label": `${n}/3` }, ...[1, 2, 3].map(i => icon("star", i <= n ? "on" : "")));
