"use client";

import { useEffect, useState } from "react";

export function Mark({ size = 44 }: { size?: number }) {
  const width = Math.round(size * (541 / 243));
  return <img className="mark" src="/logo-mark.png" alt="" width={width} height={size} style={{ width, height: size }} />;
}

export function Logo({ width = 220 }: { width?: number }) {
  const height = Math.round(width * (361 / 557));
  return <img className="logo" src="/logo.png" alt="Modo Nutri" width={width} height={height} style={{ width, height }} />;
}

export function Icon({ name }: { name: "sun" | "plan" | "search" | "cal" | "home" | "people" }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      {name === "sun" && <circle cx="12" cy="12" r="4" {...common} />}
      {name === "sun" && <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" {...common} />}
      {name === "plan" && <path d="M12 3c2 3.4 6 5.2 6 9.5A6 6 0 1 1 6 12.5C6 8.2 10 6.4 12 3z" {...common} />}
      {name === "search" && <><circle cx="11" cy="11" r="6" {...common} /><path d="m16 16 4 4" {...common} /></>}
      {name === "cal" && <><rect x="4" y="5" width="16" height="15" rx="2" {...common} /><path d="M8 3v4M16 3v4M4 10h16" {...common} /></>}
      {name === "home" && <path d="M4 11.5 12 5l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z" {...common} />}
      {name === "people" && <><circle cx="9" cy="9" r="3" {...common} /><path d="M4 19c.6-2.6 2.5-4 5-4s4.4 1.4 5 4M16 11a2.5 2.5 0 1 0 0-5M17 15c1.8.3 3 1.5 3.4 4" {...common} /></>}
    </svg>
  );
}

export function Splash() {
  return (
    <div className="splash">
      <Logo width={240} />
    </div>
  );
}

export function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="empty card">
      <Logo width={180} />
      <h2>{title}</h2>
      <p>{text}</p>
    </div>
  );
}

export function Toast({ text, tone = "ok" }: { text: string | null; tone?: "ok" | "bad" }) {
  if (!text) return null;
  return (
    <div className={tone === "bad" ? "toast bad" : "toast"} role="status">
      {text}
    </div>
  );
}

export function Bar({ value }: { value: number }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setOn(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const width = on ? `${Math.max(0, Math.min(value, 1)) * 100}%` : "0%";
  return (
    <div className="gbar" aria-hidden="true">
      <span style={{ width }} />
    </div>
  );
}
