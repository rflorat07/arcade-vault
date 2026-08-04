"use client";

import { useRef } from "react";
import { useRouter } from "next/navigation";
import type { Game } from "@/lib/data";

const BUTTON_COLOR_CLASS: Record<Game["color"], string> = {
  magenta: "magenta",
  yellow: "yellow",
  cyan: "",
  green: "",
};

export function GameCard({ game }: { game: Game }) {
  const tiltRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const href = `/juegos/${game.id}`;

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = tiltRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `translateY(-6px) rotateX(${-py * 6}deg) rotateY(${px * 8}deg)`;
  };

  const onLeave = () => {
    const el = tiltRef.current;
    if (!el) return;
    el.style.transform = "";
  };

  const goToDetail = () => router.push(href);

  return (
    <div
      ref={tiltRef}
      className="card"
      role="link"
      tabIndex={0}
      aria-label={`Ver ${game.title}`}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      onClick={goToDetail}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          goToDetail();
        }
      }}
    >
      <div className="cover">
        <div className={"cover-bg " + game.cover} />
        <div className="label">{game.cat}</div>
      </div>
      <div className="meta">
        <div className="title">{game.title}</div>
        <div className="desc">{game.short}</div>
        <div className="row">
          <div className="score-badge">
            <span>MEJOR PUNTUACIÓN</span>
            <b>{game.best.toLocaleString("es-ES")}</b>
          </div>
          <button
            className={"btn " + BUTTON_COLOR_CLASS[game.color]}
            onClick={(e) => {
              e.stopPropagation();
              goToDetail();
            }}
          >
            JUGAR
          </button>
        </div>
      </div>
    </div>
  );
}
