"use client";

import React, { useState } from "react";
import HomeEscape from "@/components/HomeEscape";
import LabEscape from "@/components/LabEscape";

type Episode = "HOME" | "LAB";

const EPISODES: {
  id: Episode;
  no: string;
  title: string;
  tag: string;
  desc: string;
  accent: string;
}[] = [
  {
    id: "HOME",
    no: "EPISODE 1",
    title: "잠긴 방, 조용한 집",
    tag: "추리 · 감성 · 드라마",
    desc: "엄마가 밖에서 잠가 둔 내 방. 어젯밤부터 집이 이상하게 조용하고, 문 밖에서는 강아지가 계속 짖는다. 단서를 모아 무슨 일이 벌어졌는지 추리하라.",
    accent: "from-amber-500/30 to-rose-600/20 border-amber-500/40",
  },
  {
    id: "LAB",
    no: "EPISODE 2",
    title: "냉동 캡슐, 연구실에서 깨어나다",
    tag: "SF · 미스터리 · 생존",
    desc: "눈을 떠 보니 차가운 냉동 캡슐 안. 기억은 흐릿하고 경보등만 깜박인다. 아무도 없는 연구실에서 보안문을 열고 탈출하라.",
    accent: "from-sky-500/30 to-emerald-600/20 border-sky-500/40",
  },
];

export default function Page() {
  const [episode, setEpisode] = useState<Episode | null>(null);

  if (episode === "HOME") return <HomeEscape onExit={() => setEpisode(null)} />;
  if (episode === "LAB") return <LabEscape onExit={() => setEpisode(null)} />;

  return (
    <div className="min-h-screen bg-[#09080d] text-zinc-100 flex items-center justify-center p-4">
      <div className="max-w-3xl w-full space-y-6">
        <header className="text-center space-y-2">
          <div className="text-xs font-bold text-amber-400 tracking-[0.3em]">1ST PERSON 3D ESCAPE</div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white">에피소드를 선택하세요</h1>
          <p className="text-xs sm:text-sm text-zinc-400">
            PC는 WASD + 마우스 드래그, 휴대폰은 조이스틱 + 화면 드래그로 플레이합니다.
          </p>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {EPISODES.map((ep) => (
            <button
              key={ep.id}
              onClick={() => setEpisode(ep.id)}
              className={`text-left rounded-2xl border bg-gradient-to-br ${ep.accent} p-5 space-y-3 hover:scale-[1.02] transition`}
            >
              <div className="text-[11px] font-bold tracking-widest text-zinc-300">{ep.no}</div>
              <h2 className="text-xl font-extrabold text-white leading-snug">{ep.title}</h2>
              <div className="text-[11px] text-amber-200">{ep.tag}</div>
              <p className="text-xs text-zinc-300 leading-relaxed">{ep.desc}</p>
              <div className="pt-1 text-xs font-bold text-white">▶ 플레이</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
