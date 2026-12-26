"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  Flashlight,
  KeyRound,
  Lightbulb,
  NotebookPen,
  RotateCcw,
  Sparkles,
} from "lucide-react";

type ItemId = "UV_LIGHT" | "SILVER_KEY" | "FINAL_MEMO";
type TargetId =
  | "PC"
  | "BUNK_BED"
  | "BOARDGAME"
  | "GUITAR_SHELF"
  | "DOOR"
  | "MUG"
  | "DESK_DRAWER"
  | "BOOMBOX"
  | "GLOBE"
  | "CONSOLE"
  | "BOOKSHELF"
  | "WARDROBE"
  | "WINDOW"
  | "NOTES"
  | "QUIZ";
type EvidenceKey = "SCHEDULE" | "MESSAGE" | "DATE" | "DOG" | "SILENT";
type ControlMode = "PC" | "MOBILE";

const ITEM_INFO: Record<ItemId, { name: string; desc: string }> = {
  UV_LIGHT: { name: "UV 손전등", desc: "보이지 않는 형광 글씨를 비춥니다." },
  SILVER_KEY: { name: "은 열쇠", desc: "기타 옆 비밀함을 여는 열쇠입니다." },
  FINAL_MEMO: {
    name: "탐정의 마지막 메모",
    desc: "문 비밀번호: [PC 비밀번호 첫자리] + [보드게임 숫자] + [기타 줄 수(6)]",
  },
};

const EVIDENCE_INFO: Record<EvidenceKey, { title: string; text: string; where: string }> = {
  SCHEDULE: {
    title: "엄마의 확인 습관",
    text: "엄마는 매일 밤 10시 정각에 방문 앞에 와서 '공부해!' 하고 확인했다.",
    where: "2층 침대 베개 밑 쪽지",
  },
  MESSAGE: {
    title: "엄마의 마지막 메신저",
    text: "12/24 23:10 — '가슴이 답답하네… 약 먹고 좀 누울게. 강아지 밥은 줬어.' 이후 기록 없음.",
    where: "레트로 PC 로그인 후 가족 메신저",
  },
  DATE: {
    title: "숨겨진 날짜 24",
    text: "UV 빛으로 드러난 숫자 24 — 엄마의 마지막 흔적은 12월 24일이다.",
    where: "UV 손전등으로 바닥 보드게임판 조사",
  },
  DOG: {
    title: "강아지 급여 영수증",
    text: "강아지 사료는 하루 두 번. 마지막 급여 기록은 12/24 밤. 그 뒤로 이틀째 아무도 밥을 주지 않았다.",
    where: "책상 서랍장",
  },
  SILENT: {
    title: "대답 없는 엄마",
    text: "엄마를 세 번 불렀지만 끝내 대답이 없다. 강아지만 더 크게 짖는다.",
    where: "방문 쪽으로 가서 '엄마 부르기' 3번",
  },
};

const CALL_LINES = [
  "“엄마...? 문 좀 열어줘!” — 대답이 없다. 평소라면 ‘공부나 해!’ 하고 소리쳤을 텐데. 강아지만 더 크게 짖는다.",
  "“엄마! 거기 있어?” — 여전히 조용하다. 문 밖에서 강아지가 문을 긁는 소리가 들린다.",
  "“엄마!!” — 아무 대답도 없다. 엄마가 이틀째 방문 앞에 오지 않았다는 사실이 떠오른다.",
  "(대답 없음) 강아지가 낑낑거리며 울기 시작한다.",
];

const QUIZ = [
  {
    q: "Q1. 엄마는 매일 밤 10시마다 방문 앞에 왔는데 이틀째 오지 않습니다. 단서로 볼 때 가장 가능성이 높은 상황은?",
    choices: [
      "나를 벌주려고 일부러 무시하고 있다",
      "갑작스러운 건강 이상으로 쓰러졌을 가능성이 높다",
      "멀리 여행을 떠났다",
      "야근 때문에 집에 못 들어왔다",
    ],
    answer: 1,
    explain: "마지막 메시지(12/24 23:10)에서 가슴이 답답하다고 했고, 이후 모든 기록과 확인이 끊겼습니다.",
  },
  {
    q: "Q2. 강아지가 문 밖에서 계속 짖는 이유로 가장 타당한 것은?",
    choices: [
      "낯선 사람이 현관 앞에 와 있다",
      "그냥 놀아 달라는 것이다",
      "보호자(엄마)에게 문제가 생겼고, 마지막 급여(12/24 밤) 이후 도움을 요청하고 있다",
      "내가 공부하는 소리가 시끄러워서다",
    ],
    answer: 2,
    explain: "급여가 이틀째 끊겼고 엄마도 응답이 없습니다. 강아지는 이상을 알리고 있는 겁니다.",
  },
  {
    q: "Q3. 문이 열리면 가장 먼저 해야 할 행동은?",
    choices: [
      "못 본 척 방으로 돌아와 공부한다",
      "강아지만 데리고 나간다",
      "바로 거실로 가 엄마의 상태를 확인하고 119에 신고한다",
      "친구에게 상황을 자랑한다",
    ],
    answer: 2,
    explain: "생명이 걸린 상황에서는 확인과 119 신고가 최우선입니다.",
  },
];

/* ---------- 캔버스 텍스처 헬퍼 ---------- */
function makeCanvasTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
  repeat?: [number, number]
) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  draw(ctx);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  tex.anisotropy = 4;
  return tex;
}

const floorTexture = () =>
  makeCanvasTexture(
    512,
    512,
    (ctx) => {
      ctx.fillStyle = "#7a5233";
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 8; i++) {
        const shade = 100 + ((i * 37) % 40);
        ctx.fillStyle = `rgb(${shade + 40},${shade},${shade - 40})`;
        ctx.fillRect(0, i * 64, 512, 62);
        ctx.fillStyle = "rgba(0,0,0,0.25)";
        ctx.fillRect(0, i * 64 + 62, 512, 2);
        for (let k = 0; k < 3; k++) {
          const x = ((i * 131 + k * 190) % 480) + 10;
          ctx.fillRect(x, i * 64, 2, 62);
        }
      }
    },
    [4, 4]
  );

const wallTexture = () =>
  makeCanvasTexture(
    256,
    256,
    (ctx) => {
      ctx.fillStyle = "#7c6a8a";
      ctx.fillRect(0, 0, 256, 256);
      for (let x = 0; x < 256; x += 32) {
        ctx.fillStyle = "rgba(255,255,255,0.08)";
        ctx.fillRect(x, 0, 16, 256);
      }
    },
    [4, 1.5]
  );

const posterTexture = (bg: string, title: string, sub: string) =>
  makeCanvasTexture(256, 340, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 340);
    g.addColorStop(0, bg);
    g.addColorStop(1, "#111827");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 340);
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.fillRect(30, 200, 196, 50);
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.ellipse(128, 215, 70, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 34px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(title, 128, 70);
    ctx.font = "18px sans-serif";
    ctx.fillText(sub, 128, 300);
  });

export default function HomeEscape({ onExit }: { onExit?: () => void }) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [hoveredTarget, setHoveredTarget] = useState<{ id: TargetId; label: string } | null>(null);
  const [modal, setModal] = useState<TargetId | null>(null);

  const [inventory, setInventory] = useState<ItemId[]>([]);
  const [equipped, setEquipped] = useState<ItemId | null>(null);
  const [pcUnlocked, setPcUnlocked] = useState(false);
  const [pcInput, setPcInput] = useState("");
  const [boardRevealed, setBoardRevealed] = useState(false);
  const [shelfUnlocked, setShelfUnlocked] = useState(false);
  const [doorInput, setDoorInput] = useState("");
  const [escaped, setEscaped] = useState(false);
  const [lightsOn, setLightsOn] = useState(true);
  const [controlMode, setControlMode] = useState<ControlMode>("PC");
  const [sensitivity, setSensitivity] = useState(0.0018); // 낮은 기본 감도
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const [draggingJoy, setDraggingJoy] = useState(false);
  const [message, setMessage] = useState(
    "마우스 드래그로 천천히 둘러보고 WASD로 이동하세요. 가운데 조준점(+)을 물건에 대고 클릭!"
  );

  const modalRef = useRef(modal);
  modalRef.current = modal;
  const lightsOnRef = useRef(lightsOn);
  lightsOnRef.current = lightsOn;
  const sensRef = useRef(sensitivity);
  sensRef.current = sensitivity;
  const joyRef = useRef({ dx: 0, dy: 0 });

  /* ---------- 시나리오 상태 ---------- */
  const [showIntro, setShowIntro] = useState(true);
  const [evidence, setEvidence] = useState<EvidenceKey[]>([]);
  const [callCount, setCallCount] = useState(0);
  const [callLine, setCallLine] = useState<string | null>(null);
  const [nearDoor, setNearDoor] = useState(false);
  const [barkFlash, setBarkFlash] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [quizStep, setQuizStep] = useState(0);
  const [quizSolved, setQuizSolved] = useState(false);
  const [quizFeedback, setQuizFeedback] = useState<string | null>(null);

  const audioRef = useRef<AudioContext | null>(null);
  const nearDoorRef = useRef(false);
  const soundOnRef = useRef(true);
  soundOnRef.current = soundOn;
  const escapedRef = useRef(false);
  escapedRef.current = escaped;

  const addEvidence = (k: EvidenceKey) =>
    setEvidence((prev) => (prev.includes(k) ? prev : [...prev, k]));

  // 합성 강아지 짖는 소리 (WebAudio, 외부 파일 없음)
  const playBark = (volume: number) => {
    const ctx = audioRef.current;
    if (!ctx || !soundOnRef.current) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.24;
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(540, t);
      osc.frequency.exponentialRampToValueAtTime(250, t + 0.15);
      const filt = ctx.createBiquadFilter();
      filt.type = "bandpass";
      filt.frequency.value = 950;
      filt.Q.value = 0.9;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(volume, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
      osc.connect(filt);
      filt.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.2);
    }
  };

  // 첫 입력 시 오디오 활성화 (브라우저 자동재생 정책)
  useEffect(() => {
    const init = () => {
      if (!audioRef.current) {
        const Ctor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (Ctor) audioRef.current = new Ctor();
      }
      audioRef.current?.resume();
    };
    window.addEventListener("pointerdown", init);
    window.addEventListener("keydown", init);
    return () => {
      window.removeEventListener("pointerdown", init);
      window.removeEventListener("keydown", init);
    };
  }, []);

  // 문 밖 강아지는 계속 짖는다. 방문 쪽으로 가면 더 크게 들린다.
  useEffect(() => {
    let timer = 0;
    const loop = () => {
      if (!escapedRef.current) {
        const near = nearDoorRef.current;
        playBark(near ? 0.24 : 0.04);
        if (near) {
          setBarkFlash(true);
          window.setTimeout(() => setBarkFlash(false), 700);
        }
      }
      timer = window.setTimeout(loop, 1500 + Math.random() * 1300);
    };
    timer = window.setTimeout(loop, 2500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const isTouch =
      typeof window !== "undefined" &&
      (window.innerWidth < 768 || navigator.maxTouchPoints > 0);
    if (isTouch) {
      setControlMode("MOBILE");
      setMessage("왼쪽 조이스틱으로 이동, 화면 드래그로 시점 회전! 조준점을 물건에 대고 조사하세요.");
    }
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x15121f);

    const camera = new THREE.PerspectiveCamera(
      72,
      container.clientWidth / container.clientHeight,
      0.1,
      100
    );
    camera.position.set(0, 1.65, 2.4);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    /* ---------- 조명 (밝기 단위: 최신 three 물리 기반) ---------- */
    const hemi = new THREE.HemisphereLight(0xc7d2fe, 0x4a3a30, 1.1);
    scene.add(hemi);

    const ceilingLight = new THREE.PointLight(0xffe4bd, 55, 0, 2);
    ceilingLight.position.set(0, 3.45, 0);
    ceilingLight.castShadow = true;
    ceilingLight.shadow.mapSize.set(1024, 1024);
    ceilingLight.shadow.bias = -0.002;
    scene.add(ceilingLight);

    const moonLight = new THREE.PointLight(0x7aa7ff, 14, 10, 2);
    moonLight.position.set(0, 2.4, -3.6);
    scene.add(moonLight);

    const deskLampLight = new THREE.PointLight(0xfb923c, 14, 8, 2);
    deskLampLight.position.set(-1.3, 1.5, -3.5);
    scene.add(deskLampLight);

    const floorLampLight = new THREE.PointLight(0xfde68a, 12, 8, 2);
    floorLampLight.position.set(3.7, 2.0, -3.8);
    scene.add(floorLampLight);

    /* ---------- 헬퍼 ---------- */
    const box = (
      w: number,
      h: number,
      d: number,
      color: number | THREE.Material,
      x: number,
      y: number,
      z: number,
      parent: THREE.Object3D = scene,
      opts: { cast?: boolean; rough?: number } = {}
    ) => {
      const mat =
        typeof color === "number"
          ? new THREE.MeshStandardMaterial({ color, roughness: opts.rough ?? 0.8 })
          : color;
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = opts.cast ?? true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };

    const cyl = (
      rt: number,
      rb: number,
      h: number,
      color: number,
      x: number,
      y: number,
      z: number,
      parent: THREE.Object3D = scene,
      emissive = 0x000000
    ) => {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(rt, rb, h, 20),
        new THREE.MeshStandardMaterial({ color, emissive, roughness: 0.7 })
      );
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };

    const interactables: THREE.Object3D[] = [];
    const register = (obj: THREE.Object3D, id: TargetId, label: string) => {
      obj.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          c.userData = { id, label };
          interactables.push(c);
        }
      });
    };

    /* ---------- 방 구조 (8 x 9 x 3.8) ---------- */
    const ROOM_W = 9;
    const ROOM_D = 9;
    const ROOM_H = 3.8;

    const floorTex = floorTexture();
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(ROOM_W, ROOM_D),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.55 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const wallMat = new THREE.MeshStandardMaterial({ map: wallTexture(), roughness: 0.95 });
    const mkWall = (rotY: number, x: number, z: number) => {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_H), wallMat);
      w.rotation.y = rotY;
      w.position.set(x, ROOM_H / 2, z);
      w.receiveShadow = true;
      scene.add(w);
    };
    mkWall(0, 0, -ROOM_D / 2); // 뒤
    mkWall(Math.PI, 0, ROOM_D / 2); // 앞
    mkWall(Math.PI / 2, -ROOM_W / 2, 0); // 좌
    mkWall(-Math.PI / 2, ROOM_W / 2, 0); // 우

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(ROOM_W, ROOM_D),
      new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 1 })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = ROOM_H;
    scene.add(ceiling);

    // 걸레받이(몰딩)
    const baseMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f4 });
    box(ROOM_W, 0.14, 0.05, baseMat, 0, 0.07, -ROOM_D / 2 + 0.03, scene, { cast: false });
    box(ROOM_W, 0.14, 0.05, baseMat, 0, 0.07, ROOM_D / 2 - 0.03, scene, { cast: false });
    box(0.05, 0.14, ROOM_D, baseMat, -ROOM_W / 2 + 0.03, 0.07, 0, scene, { cast: false });
    box(0.05, 0.14, ROOM_D, baseMat, ROOM_W / 2 - 0.03, 0.07, 0, scene, { cast: false });

    /* ---------- 천장 실링팬 + 전구 ---------- */
    const fanGroup = new THREE.Group();
    fanGroup.position.set(0, ROOM_H - 0.2, 0);
    for (let i = 0; i < 4; i++) {
      const blade = box(1.3, 0.03, 0.22, 0x94a3b8, 0.75, 0, 0, fanGroup, { cast: false });
      const holder = new THREE.Group();
      holder.rotation.y = (i * Math.PI) / 2;
      holder.add(blade);
      fanGroup.add(holder);
    }
    scene.add(fanGroup);
    cyl(0.04, 0.04, 0.2, 0x475569, 0, ROOM_H - 0.1, 0);
    cyl(0.18, 0.12, 0.2, 0xfff7ed, 0, ROOM_H - 0.4, 0, scene, 0xfde68a);

    /* ---------- 창문 + 커튼 ---------- */
    const skyTex = makeCanvasTexture(256, 256, (ctx) => {
      const g = ctx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, "#0b1d4a");
      g.addColorStop(1, "#3b5ea8");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = "#fef9c3";
      ctx.beginPath();
      ctx.arc(190, 60, 20, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = "rgba(255,255,255,0.8)";
        ctx.fillRect((i * 53) % 256, (i * 91) % 160, 2, 2);
      }
      ctx.fillStyle = "#0f172a";
      for (let i = 0; i < 8; i++) {
        ctx.fillRect(i * 34, 200 - ((i * 37) % 50), 30, 120);
      }
    });
    const windowGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 1.7),
      new THREE.MeshBasicMaterial({ map: skyTex })
    );
    windowGlass.position.set(0, 2.2, -ROOM_D / 2 + 0.02);
    scene.add(windowGlass);
    register(windowGlass, "WINDOW", "밤하늘 창문");

    const frameMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9 });
    box(2.55, 0.1, 0.1, frameMat, 0, 3.07, -ROOM_D / 2 + 0.06, scene, { cast: false });
    box(2.55, 0.1, 0.1, frameMat, 0, 1.33, -ROOM_D / 2 + 0.06, scene, { cast: false });
    box(0.1, 1.8, 0.1, frameMat, -1.22, 2.2, -ROOM_D / 2 + 0.06, scene, { cast: false });
    box(0.1, 1.8, 0.1, frameMat, 1.22, 2.2, -ROOM_D / 2 + 0.06, scene, { cast: false });
    box(0.06, 1.7, 0.08, frameMat, 0, 2.2, -ROOM_D / 2 + 0.06, scene, { cast: false });
    box(2.4, 0.05, 0.08, frameMat, 0, 2.2, -ROOM_D / 2 + 0.06, scene, { cast: false });
    box(2.8, 0.06, 0.25, frameMat, 0, 1.28, -ROOM_D / 2 + 0.14, scene, { cast: false });

    const curtainMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 1 });
    box(0.55, 2.2, 0.08, curtainMat, -1.6, 2.15, -ROOM_D / 2 + 0.12, scene, { cast: false });
    box(0.55, 2.2, 0.08, curtainMat, 1.6, 2.15, -ROOM_D / 2 + 0.12, scene, { cast: false });
    cyl(0.03, 0.03, 3.6, 0x78716c, 0, 3.3, -ROOM_D / 2 + 0.14).rotation.z = Math.PI / 2;

    /* ---------- 벽 포스터 ---------- */
    const posters: [string, string, string, number, number, number, number][] = [
      ["#b45309", "MUSTANG", "CLASSIC 1969", -3.0, 2.6, -ROOM_D / 2 + 0.03, 0],
      ["#be123c", "CORVETTE", "STINGRAY", -2.4, 1.6, -ROOM_D / 2 + 0.03, 0],
      ["#0e7490", "CHALLENGER", "R/T 1970", 2.9, 2.5, -ROOM_D / 2 + 0.03, 0],
      ["#4d7c0f", "CAMARO", "Z28", 2.6, 1.55, -ROOM_D / 2 + 0.03, 0],
      ["#6d28d9", "RETRO GAMER", "1UP", -ROOM_W / 2 + 0.03, 2.4, 1.0, Math.PI / 2],
      ["#c2410c", "ROCK NIGHT", "LIVE", ROOM_W / 2 - 0.03, 2.5, -0.5, -Math.PI / 2],
    ];
    posters.forEach(([bg, t, s, px, py, pz, ry]) => {
      const p = new THREE.Mesh(
        new THREE.PlaneGeometry(0.7, 0.93),
        new THREE.MeshStandardMaterial({ map: posterTexture(bg, t, s), roughness: 0.9 })
      );
      p.position.set(px, py, pz);
      p.rotation.y = ry;
      scene.add(p);
    });

    /* ---------- 책상 + 의자 + 책상 위 물건 ---------- */
    const woodDark = 0x5b3a24;
    box(6.6, 0.08, 1.1, woodDark, 0, 0.88, -3.9);
    [-3.2, 3.2].forEach((lx) => {
      box(0.1, 0.84, 1.0, woodDark, lx, 0.42, -3.9);
    });
    box(6.4, 0.5, 0.05, 0x3f2a1a, 0, 0.55, -4.4); // 뒷판
    // 서랍 유닛
    const drawerUnit = box(0.9, 0.75, 0.95, 0x6b4428, 2.5, 0.45, -3.9);
    for (let i = 0; i < 3; i++) box(0.8, 0.2, 0.02, 0x8b5e3c, 2.5, 0.25 + i * 0.24, -3.4, scene, { cast: false });
    register(drawerUnit, "DESK_DRAWER", "책상 서랍장");

    // 의자
    const chair = new THREE.Group();
    box(0.62, 0.1, 0.62, 0x65a30d, 0, 0.55, 0, chair);
    box(0.62, 0.75, 0.08, 0x65a30d, 0, 0.98, 0.3, chair);
    cyl(0.04, 0.04, 0.45, 0x1f2937, 0, 0.3, 0, chair);
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      box(0.32, 0.04, 0.05, 0x1f2937, Math.cos(a) * 0.16, 0.08, Math.sin(a) * 0.16, chair).rotation.y = -a;
      cyl(0.04, 0.04, 0.05, 0x111827, Math.cos(a) * 0.32, 0.04, Math.sin(a) * 0.32, chair);
    }
    chair.position.set(0.5, 0, -2.9);
    chair.rotation.y = 0.35;
    scene.add(chair);

    // 데스크 스탠드
    const lamp = new THREE.Group();
    cyl(0.12, 0.14, 0.04, 0xdc2626, 0, 0, 0, lamp);
    cyl(0.02, 0.02, 0.45, 0x78716c, 0, 0.22, 0, lamp);
    const lampHead = cyl(0.04, 0.14, 0.14, 0xdc2626, 0.1, 0.5, 0, lamp, 0xfb923c);
    lampHead.rotation.z = 0.5;
    lamp.position.set(-1.3, 0.92, -3.9);
    scene.add(lamp);

    // 책상 위 소품 (머그컵, 책더미, 스피커, 흉상)
    const mug = cyl(0.06, 0.06, 0.1, 0x38bdf8, -0.9, 0.97, -3.6);
    register(mug, "MUG", "식은 커피 머그컵");
    box(0.4, 0.14, 0.3, 0x7c2d12, -2.2, 0.99, -3.8);
    box(0.38, 0.06, 0.28, 0x1d4ed8, -2.2, 1.09, -3.8);
    box(0.25, 0.4, 0.2, 0x1f2937, 1.5, 1.12, -4.1);
    cyl(0.12, 0.16, 0.5, 0xe5e7eb, -2.8, 1.17, -4.05);

    // 레트로 CRT PC (인터랙티브)
    const pcGroup = new THREE.Group();
    box(0.78, 0.65, 0.62, 0xd6d3d1, 0, 0.35, 0, pcGroup);
    const screenTex = makeCanvasTexture(256, 192, (ctx) => {
      ctx.fillStyle = "#04170f";
      ctx.fillRect(0, 0, 256, 192);
      ctx.fillStyle = "#4ade80";
      ctx.font = "16px monospace";
      ctx.fillText("ROOM_404 OS v1.0", 16, 36);
      ctx.fillText("LOGIN REQUIRED", 16, 64);
      ctx.fillText("PASSWORD: ___", 16, 92);
      ctx.fillRect(16, 110, 10, 16);
    });
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.44),
      new THREE.MeshBasicMaterial({ map: screenTex })
    );
    screen.position.set(0, 0.38, 0.32);
    pcGroup.add(screen);
    box(0.62, 0.04, 0.22, 0xe7e5e4, 0, -0.02, 0.62, pcGroup);
    box(0.78, 0.12, 0.5, 0xc7c3be, 0, -0.04, 0, pcGroup);
    pcGroup.position.set(0, 0.96, -3.85);
    pcGroup.rotation.y = 0.0;
    scene.add(pcGroup);
    register(pcGroup, "PC", "레트로 PC 모니터");

    /* ---------- 2층 침대 (왼쪽 벽) ---------- */
    const bed = new THREE.Group();
    const metal = 0x1f2937;
    [
      [-0.85, -1.35],
      [0.85, -1.35],
      [-0.85, 1.35],
      [0.85, 1.35],
    ].forEach(([px, pz]) => box(0.08, 2.5, 0.08, metal, px, 1.25, pz, bed));
    box(1.7, 0.08, 2.7, metal, 0, 0.35, 0, bed);
    box(1.7, 0.08, 2.7, metal, 0, 1.75, 0, bed);
    const lowerMattress = box(1.6, 0.25, 2.5, 0x93a4c1, 0, 0.5, 0, bed);
    const upperMattress = box(1.6, 0.25, 2.5, 0x6b7a99, 0, 1.9, 0, bed);
    const pillow = box(0.9, 0.16, 0.45, 0xf8fafc, 0, 0.72, -0.95, bed);
    const blanket = box(1.62, 0.1, 1.5, 0x3b5a98, 0, 0.7, 0.45, bed);
    box(0.9, 0.14, 0.45, 0xe2e8f0, 0, 2.1, -0.95, bed);
    box(1.62, 0.1, 1.4, 0x475569, 0, 2.08, 0.5, bed);
    for (let i = 0; i < 7; i++) box(0.5, 0.04, 0.05, metal, 0.9, 0.3 + i * 0.3, 1.4, bed); // 사다리
    bed.position.set(-3.5, 0, -1.55);
    scene.add(bed);
    register(lowerMattress, "BUNK_BED", "2층 침대 & 베개 밑");
    register(pillow, "BUNK_BED", "2층 침대 & 베개 밑");
    register(blanket, "BUNK_BED", "2층 침대 & 베개 밑");
    register(upperMattress, "BUNK_BED", "2층 침대 & 베개 밑");

    /* ---------- 좌측 벽 옷장 + 오른쪽 책장 ---------- */
    const wardrobe = box(0.7, 2.4, 1.6, 0x57534e, -ROOM_W / 2 + 0.4, 1.2, 2.1);
    box(0.02, 2.2, 0.7, 0x78716c, -ROOM_W / 2 + 0.77, 1.2, 1.75, scene, { cast: false });
    box(0.02, 2.2, 0.7, 0x78716c, -ROOM_W / 2 + 0.77, 1.2, 2.45, scene, { cast: false });
    box(0.04, 0.3, 0.04, 0xfacc15, -ROOM_W / 2 + 0.79, 1.2, 2.05, scene, { cast: false });
    register(wardrobe, "WARDROBE", "탐정의 옷장");

    const bookshelf = new THREE.Group();
    box(0.45, 2.2, 1.8, 0x7c4a2d, 0, 1.1, 0, bookshelf);
    const bookColors = [0xdc2626, 0x2563eb, 0x16a34a, 0xeab308, 0x9333ea, 0xf97316];
    for (let r = 0; r < 4; r++) {
      box(0.5, 0.04, 1.82, 0x5b3a24, 0, 0.35 + r * 0.55, 0, bookshelf);
      for (let b = 0; b < 9; b++) {
        box(0.28, 0.38, 0.1, bookColors[(r + b) % 6], -0.05, 0.57 + r * 0.55, -0.75 + b * 0.18, bookshelf, { cast: false });
      }
    }
    bookshelf.position.set(ROOM_W / 2 - 0.35, 0, 1.9);
    scene.add(bookshelf);
    register(bookshelf, "BOOKSHELF", "추리소설 책장");

    /* ---------- 러그 + 보드게임 (인터랙티브) ---------- */
    const rugTex = makeCanvasTexture(256, 192, (ctx) => {
      ctx.fillStyle = "#7c2d12";
      ctx.fillRect(0, 0, 256, 192);
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 6;
      ctx.strokeRect(12, 12, 232, 168);
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 3;
      for (let i = 0; i < 6; i++) ctx.strokeRect(30 + i * 8, 30 + i * 6, 196 - i * 16, 132 - i * 12);
    });
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 3.0),
      new THREE.MeshStandardMaterial({ map: rugTex, roughness: 1 })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.012, -0.4);
    rug.receiveShadow = true;
    scene.add(rug);

    const boardTex = makeCanvasTexture(256, 256, (ctx) => {
      ctx.fillStyle = "#bbf7d0";
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = "#166534";
      ctx.lineWidth = 3;
      ctx.strokeRect(8, 8, 240, 240);
      ctx.strokeRect(48, 48, 160, 160);
      const cols = ["#ef4444", "#3b82f6", "#eab308", "#a855f7"];
      for (let i = 0; i < 10; i++) {
        ctx.fillStyle = cols[i % 4];
        ctx.fillRect(8 + i * 24, 8, 22, 40);
        ctx.fillRect(8 + i * 24, 208, 22, 40);
        ctx.fillRect(8, 8 + i * 24, 40, 22);
        ctx.fillRect(208, 8 + i * 24, 40, 22);
      }
      ctx.fillStyle = "#166534";
      ctx.font = "bold 28px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("MONOPOLY", 128, 135);
    });
    const boardMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.04, 1.3),
      new THREE.MeshStandardMaterial({ map: boardTex })
    );
    boardMesh.position.set(0.3, 0.05, -0.2);
    boardMesh.rotation.y = 0.2;
    boardMesh.receiveShadow = true;
    scene.add(boardMesh);
    register(boardMesh, "BOARDGAME", "바닥의 보드게임판");

    /* ---------- 바닥 소품 (붐박스, 지구본, 콘솔, 빈백, 장난감차) ---------- */
    const boombox = box(0.8, 0.35, 0.3, 0x44403c, -2.2, 0.2, -0.6); // 붐박스
    register(boombox, "BOOMBOX", "레트로 붐박스");
    cyl(0.1, 0.1, 0.04, 0x1c1917, -2.4, 0.2, -0.44).rotation.x = Math.PI / 2;
    cyl(0.1, 0.1, 0.04, 0x1c1917, -2.0, 0.2, -0.44).rotation.x = Math.PI / 2;
    const globe = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 24, 24),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.4 })
    );
    globe.position.set(-2.5, 0.35, 0.4);
    globe.castShadow = true;
    scene.add(globe);
    register(globe, "GLOBE", "낡은 지구본");
    cyl(0.04, 0.1, 0.1, 0x78716c, -2.5, 0.05, 0.4);
    const consoleBox = box(0.5, 0.06, 0.35, 0x111827, -1.3, 0.05, 1.8); // 게임기
    register(consoleBox, "CONSOLE", "레트로 게임기");
    box(0.14, 0.04, 0.1, 0x111827, -0.9, 0.04, 1.6);
    box(0.2, 0.2, 0.15, 0x78716c, 1.4, 0.12, 0.7); // 카트리지 박스
    const bean = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 20, 16),
      new THREE.MeshStandardMaterial({ color: 0xdb2777, roughness: 1 })
    );
    bean.scale.set(1, 0.6, 1);
    bean.position.set(2.5, 0.33, 1.4);
    bean.castShadow = true;
    scene.add(bean);
    box(0.18, 0.1, 0.1, 0xef4444, 1.0, 0.07, 0.9); // 장난감 차
    box(0.5, 0.04, 0.4, 0xfafaf9, 0.5, 0.04, 1.1).rotation.y = 0.5; // 펼쳐진 책

    /* ---------- 오른쪽 기타 + 비밀함 (인터랙티브) ---------- */
    const guitar = new THREE.Group();
    const gBody = cyl(0.26, 0.26, 0.08, 0xb91c1c, 0, 0.5, 0, guitar);
    gBody.rotation.x = Math.PI / 2;
    const gBody2 = cyl(0.2, 0.2, 0.08, 0xb91c1c, 0, 0.8, 0, guitar);
    gBody2.rotation.x = Math.PI / 2;
    box(0.07, 0.9, 0.04, 0x422006, 0, 1.3, 0, guitar);
    box(0.12, 0.2, 0.04, 0x1c1917, 0, 1.85, 0, guitar);
    for (let i = 0; i < 6; i++) box(0.004, 1.5, 0.004, 0xe5e7eb, -0.025 + i * 0.01, 1.2, 0.03, guitar, { cast: false });
    guitar.position.set(ROOM_W / 2 - 0.5, 0, -2.0);
    guitar.rotation.z = 0.14;
    scene.add(guitar);
    register(guitar, "GUITAR_SHELF", "일렉기타 & 비밀함");

    const cabinet = new THREE.Group();
    box(0.55, 0.7, 0.5, 0x374151, 0, 0.35, 0, cabinet);
    box(0.3, 0.06, 0.02, 0xfacc15, 0, 0.5, 0.26, cabinet, { cast: false });
    box(0.04, 0.04, 0.02, 0xfacc15, 0, 0.42, 0.27, cabinet, { cast: false });
    cabinet.position.set(ROOM_W / 2 - 0.45, 0, -1.2);
    scene.add(cabinet);
    register(cabinet, "GUITAR_SHELF", "일렉기타 & 비밀함");

    // 플로어 램프
    cyl(0.18, 0.2, 0.04, 0x1f2937, 3.8, 0.02, -3.9);
    cyl(0.025, 0.025, 1.9, 0x44403c, 3.8, 0.95, -3.9);
    cyl(0.22, 0.32, 0.4, 0xfde68a, 3.8, 2.05, -3.9, scene, 0xfbbf24);

    /* ---------- 방문 (뒤쪽, 인터랙티브) ---------- */
    const doorGroup = new THREE.Group();
    box(1.25, 2.4, 0.08, 0x92603a, 0, 1.2, 0, doorGroup);
    box(1.0, 0.9, 0.02, 0x7a4d2b, 0, 1.7, -0.05, doorGroup, { cast: false });
    box(1.0, 0.9, 0.02, 0x7a4d2b, 0, 0.6, -0.05, doorGroup, { cast: false });
    cyl(0.04, 0.04, 0.14, 0xfacc15, -0.45, 1.1, -0.1, doorGroup).rotation.x = Math.PI / 2;
    box(0.2, 0.3, 0.05, 0x111827, -0.45, 1.5, -0.06, doorGroup);
    box(0.1, 0.03, 0.02, 0x22c55e, -0.45, 1.6, -0.09, doorGroup, { cast: false });
    doorGroup.position.set(0, 0, ROOM_D / 2 - 0.1);
    scene.add(doorGroup);
    register(doorGroup, "DOOR", "잠긴 방문 (4자리 도어락)");
    box(1.45, 0.1, 0.12, 0xf5f5f4, 0, 2.45, ROOM_D / 2 - 0.1, scene, { cast: false });
    box(0.1, 2.4, 0.12, 0xf5f5f4, -0.7, 1.2, ROOM_D / 2 - 0.1, scene, { cast: false });
    box(0.1, 2.4, 0.12, 0xf5f5f4, 0.7, 1.2, ROOM_D / 2 - 0.1, scene, { cast: false });

    /* ---------- 1인칭 시점 컨트롤 ---------- */
    let yaw = 0;
    let pitch = 0;
    let isDragging = false;
    let prevX = 0;
    let prevY = 0;

    const onPointerDown = (e: PointerEvent) => {
      if (modalRef.current) return;
      isDragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging || modalRef.current) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      prevX = e.clientX;
      prevY = e.clientY;
      const s = sensRef.current;
      yaw -= dx * s;
      pitch = Math.max(-0.85, Math.min(0.85, pitch - dy * s));
    };
    const onPointerUp = () => {
      isDragging = false;
    };

    const dom = renderer.domElement;
    dom.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);

    const keys: Record<string, boolean> = {};
    const onKeyDown = (e: KeyboardEvent) => (keys[e.key.toLowerCase()] = true);
    const onKeyUp = (e: KeyboardEvent) => (keys[e.key.toLowerCase()] = false);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    const raycaster = new THREE.Raycaster();
    let animId = 0;

    const animate = () => {
      animId = requestAnimationFrame(animate);
      fanGroup.rotation.y += 0.03;

      const on = lightsOnRef.current;
      ceilingLight.intensity = on ? 55 : 0;
      hemi.intensity = on ? 1.1 : 0.4;

      if (!modalRef.current) {
        camera.rotation.order = "YXZ";
        camera.rotation.y = yaw;
        camera.rotation.x = pitch;

        const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
        const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
        const speed = 0.042;

        if (keys["w"] || keys["arrowup"]) camera.position.addScaledVector(forward, speed);
        if (keys["s"] || keys["arrowdown"]) camera.position.addScaledVector(forward, -speed);
        if (keys["d"] || keys["arrowright"]) camera.position.addScaledVector(right, speed);
        if (keys["a"] || keys["arrowleft"]) camera.position.addScaledVector(right, -speed);

        if (Math.abs(joyRef.current.dy) > 0.08) {
          camera.position.addScaledVector(forward, -joyRef.current.dy * speed);
        }
        if (Math.abs(joyRef.current.dx) > 0.08) {
          camera.position.addScaledVector(right, joyRef.current.dx * speed);
        }

        camera.position.x = Math.max(-3.3, Math.min(3.8, camera.position.x));
        camera.position.z = Math.max(-2.7, Math.min(3.9, camera.position.z));

        const near = camera.position.z > 1.3;
        if (near !== nearDoorRef.current) {
          nearDoorRef.current = near;
          setNearDoor(near);
        }

        raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
        const hits = raycaster.intersectObjects(interactables, false);
        if (hits.length > 0 && hits[0].distance < 6) {
          const ud = hits[0].object.userData as { id: TargetId; label: string };
          setHoveredTarget((prev) => (prev?.id === ud.id ? prev : ud));
        } else {
          setHoveredTarget((prev) => (prev ? null : prev));
        }
      }

      renderer.render(scene, camera);
    };
    animId = requestAnimationFrame(animate);

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(animId);
      dom.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
      if (container.contains(dom)) container.removeChild(dom);
    };
  }, []);

  const addItem = (id: ItemId) =>
    setInventory((prev) => (prev.includes(id) ? prev : [...prev, id]));

  const updateJoystick = (clientX: number, clientY: number, rect: DOMRect) => {
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width / 2 - 16;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoyKnob({ x: dx, y: dy });
    joyRef.current = { dx: dx / maxR, dy: dy / maxR };
  };

  const resetJoystick = () => {
    setDraggingJoy(false);
    setJoyKnob({ x: 0, y: 0 });
    joyRef.current = { dx: 0, dy: 0 };
  };

  const handleInteract = () => {
    if (!hoveredTarget) return;
    const id = hoveredTarget.id;
    setModal(id);

    if (id === "BUNK_BED") addEvidence("SCHEDULE");
    if (id === "DESK_DRAWER") addEvidence("DOG");

    if (id === "BOARDGAME" && equipped === "UV_LIGHT" && !boardRevealed) {
      setBoardRevealed(true);
      addEvidence("DATE");
      setMessage("🔦 UV 빛으로 보드게임판 숨겨진 숫자 [24]를 발견했습니다!");
    }
    if (id === "GUITAR_SHELF" && equipped === "SILVER_KEY" && !shelfUnlocked) {
      setShelfUnlocked(true);
      addItem("FINAL_MEMO");
      setMessage("🔑 은 열쇠로 비밀함을 열어 [탐정의 마지막 메모]를 얻었습니다!");
    }
  };

  const missingEvidence = (Object.keys(EVIDENCE_INFO) as EvidenceKey[]).filter(
    (k) => !evidence.includes(k)
  );

  const callMom = () => {
    const n = callCount + 1;
    setCallCount(n);
    const line = CALL_LINES[Math.min(n - 1, CALL_LINES.length - 1)];
    setCallLine(line);
    window.setTimeout(() => setCallLine((cur) => (cur === line ? null : cur)), 7000);
    playBark(0.32);
    if (n >= 3) addEvidence("SILENT");
  };

  const answerQuiz = (idx: number) => {
    const q = QUIZ[quizStep];
    if (idx === q.answer) {
      setQuizFeedback("✅ 정답! " + q.explain);
      if (quizStep === QUIZ.length - 1) {
        setQuizSolved(true);
        setMessage("🔓 상황을 모두 파악했습니다. 이제 도어락 번호를 입력해 방문을 여세요.");
      } else {
        setQuizStep((s) => s + 1);
      }
    } else {
      setQuizFeedback("❌ 아닙니다. 수첩의 단서를 다시 떠올려 보세요.");
    }
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0b0a14] select-none">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {!modal && !escaped && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
          <div
            className={`w-3 h-3 rounded-full border-2 transition ${
              hoveredTarget
                ? "border-amber-400 scale-150 bg-amber-400/30"
                : "border-white/60"
            }`}
          />
        </div>
      )}

      <div className="absolute top-4 left-4 right-4 flex justify-between items-start pointer-events-none">
        <div className="bg-zinc-950/80 backdrop-blur-md border border-zinc-800 rounded-2xl px-4 py-2.5 max-w-md pointer-events-auto">
          <div className="text-xs font-bold text-amber-400">1인칭 3D 방탈출 · 우리집 내 방</div>
          <div className="text-xs text-zinc-200 mt-0.5">{message}</div>
        </div>

        <div className="flex flex-wrap gap-2 pointer-events-auto justify-end">
          {/* PC / 모바일 모드 전환 */}
          <div className="flex bg-zinc-900/90 border border-zinc-700 rounded-xl p-0.5 text-xs font-bold">
            <button
              onClick={() => setControlMode("PC")}
              className={`px-2.5 py-1.5 rounded-lg ${
                controlMode === "PC" ? "bg-sky-600 text-white" : "text-zinc-400"
              }`}
            >
              💻 PC
            </button>
            <button
              onClick={() => setControlMode("MOBILE")}
              className={`px-2.5 py-1.5 rounded-lg ${
                controlMode === "MOBILE" ? "bg-emerald-600 text-white" : "text-zinc-400"
              }`}
            >
              📱 휴대폰
            </button>
          </div>

          <button
            onClick={() => setModal("NOTES")}
            className="px-3 py-2 rounded-xl bg-sky-500/20 border border-sky-500/40 text-sky-200 text-xs font-bold"
          >
            📓 단서 {evidence.length}/5
          </button>
          <button
            onClick={() => setSoundOn((v) => !v)}
            className="px-3 py-2 rounded-xl bg-zinc-900/90 border border-zinc-700 text-zinc-200 text-xs font-bold"
          >
            {soundOn ? "🔊 소리" : "🔇 음소거"}
          </button>

          {/* 감도 조절 */}
          <button
            onClick={() =>
              setSensitivity((s) => (s <= 0.0014 ? 0.0022 : s <= 0.0022 ? 0.0032 : 0.0012))
            }
            className="px-3 py-2 rounded-xl bg-zinc-900/90 border border-zinc-700 text-zinc-200 text-xs font-bold"
          >
            🎯 감도: {sensitivity <= 0.0014 ? "매우 느림" : sensitivity <= 0.0022 ? "부드러움" : "빠름"}
          </button>

          <button
            onClick={() => setLightsOn((v) => !v)}
            className={`px-3 py-2 rounded-xl border text-xs font-bold ${
              lightsOn
                ? "bg-yellow-400/20 border-yellow-400/50 text-yellow-200"
                : "bg-zinc-900 border-zinc-700 text-zinc-400"
            }`}
          >
            {lightsOn ? "💡 불 끄기" : "🌑 불 켜기"}
          </button>
          <button
            onClick={() => {
              if (!pcUnlocked) setMessage("💡 힌트: 2층 침대 베개 밑을 조사해 PC 비밀번호를 찾으세요.");
              else if (!boardRevealed) setMessage("💡 힌트: UV 손전등을 장착하고 바닥 보드게임판을 보세요.");
              else if (!shelfUnlocked) setMessage("💡 힌트: 은 열쇠를 장착하고 오른쪽 기타 옆 비밀함을 보세요.");
              else if (missingEvidence.length > 0)
                setMessage(`💡 힌트: 아직 못 찾은 단서 — ${EVIDENCE_INFO[missingEvidence[0]].where}`);
              else if (!quizSolved) setMessage("💡 힌트: 방문에서 '상황 추리'를 시작해 질문에 답하세요.");
              else setMessage("💡 힌트: PC 첫자리(3) + 보드게임(24) + 기타 줄(6) = 3246!");
            }}
            className="px-3 py-2 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-bold flex items-center gap-1"
          >
            <Lightbulb className="w-4 h-4" />
            힌트
          </button>
          {onExit && (
            <button
              onClick={onExit}
              className="px-3 py-2 rounded-xl bg-zinc-900/90 border border-zinc-700 text-zinc-200 text-xs font-bold"
            >
              🎬 에피소드 선택
            </button>
          )}
          <button
            onClick={() => window.location.reload()}
            className="p-2 rounded-xl bg-zinc-900/90 border border-zinc-700 text-zinc-300"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {hoveredTarget && !modal && !escaped && (
        <div className="absolute bottom-28 inset-x-0 flex justify-center pointer-events-none">
          <button
            onClick={handleInteract}
            className="pointer-events-auto px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold text-xs shadow-2xl"
          >
            [{hoveredTarget.label}] 조사하기
          </button>
        </div>
      )}

      {/* 방문 근처: 강아지 소리 + 엄마 부르기 */}
      {nearDoor && !modal && !escaped && !showIntro && (
        <>
          <div className="absolute top-24 inset-x-0 flex justify-center pointer-events-none">
            <div
              className={`px-4 py-2 rounded-full text-sm font-extrabold border backdrop-blur-md transition ${
                barkFlash
                  ? "bg-rose-600/80 border-rose-300 text-white scale-110"
                  : "bg-zinc-950/70 border-zinc-700 text-zinc-300"
              }`}
            >
              🐕 {barkFlash ? "멍! 멍멍!!" : "문 밖에서 강아지가 계속 짖고 있다…"}
            </div>
          </div>
          <button
            onClick={callMom}
            className="absolute bottom-44 right-5 sm:bottom-28 sm:right-8 px-5 py-3 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-sm shadow-2xl z-20"
          >
            📣 엄마 부르기 ({callCount})
          </button>
        </>
      )}

      {callLine && !modal && (
        <div className="absolute bottom-52 inset-x-4 flex justify-center pointer-events-none z-10">
          <div className="max-w-lg bg-zinc-950/90 border border-rose-500/40 rounded-2xl px-4 py-3 text-sm text-rose-100">
            {callLine}
          </div>
        </div>
      )}

      {/* 모바일 전용 좌측 하단 조이스틱 */}
      {controlMode === "MOBILE" && !modal && !escaped && (
        <div
          className="absolute bottom-20 left-5 w-28 h-28 rounded-full bg-zinc-900/65 border-2 border-zinc-500/60 backdrop-blur-sm flex items-center justify-center touch-none z-20"
          onPointerDown={(e) => {
            setDraggingJoy(true);
            e.currentTarget.setPointerCapture(e.pointerId);
            updateJoystick(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
          }}
          onPointerMove={(e) => {
            if (!draggingJoy) return;
            updateJoystick(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
          }}
          onPointerUp={resetJoystick}
          onPointerCancel={resetJoystick}
        >
          <div
            className="w-11 h-11 rounded-full bg-amber-400/90 border-2 border-white shadow-lg"
            style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
          />
        </div>
      )}

      {/* PC 전용 조작 가이드 */}
      {controlMode === "PC" && !modal && !escaped && (
        <div className="hidden sm:block absolute bottom-4 left-4 bg-zinc-950/75 border border-zinc-800 rounded-xl px-3 py-2 text-[11px] text-zinc-400 pointer-events-none">
          이동: <strong className="text-zinc-200">WASD / 방향키</strong> · 시점: <strong className="text-zinc-200">마우스 드래그</strong>
        </div>
      )}

      <div className="absolute bottom-4 inset-x-4 flex justify-center pointer-events-none">
        <div className="bg-zinc-950/85 backdrop-blur-md border border-zinc-800 rounded-2xl p-2.5 flex items-center gap-2 pointer-events-auto">
          <span className="text-[11px] font-bold text-zinc-400 px-2">인벤토리</span>
          {inventory.length === 0 ? (
            <span className="text-xs text-zinc-500 px-2">비어 있음</span>
          ) : (
            inventory.map((id) => (
              <button
                key={id}
                onClick={() => setEquipped(equipped === id ? null : id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 ${
                  equipped === id
                    ? "bg-amber-500/25 border-amber-400 text-amber-200"
                    : "bg-zinc-900 border-zinc-700 text-zinc-300"
                }`}
              >
                {id === "UV_LIGHT" ? (
                  <Flashlight className="w-3.5 h-3.5 text-sky-400" />
                ) : id === "SILVER_KEY" ? (
                  <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  <NotebookPen className="w-3.5 h-3.5 text-emerald-400" />
                )}
                {ITEM_INFO[id].name}
              </button>
            ))
          )}
        </div>
      </div>

      {showIntro && (
        <div className="fixed inset-0 z-[60] bg-black/85 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-700 rounded-2xl p-6 max-w-md w-full space-y-4">
            <div className="text-xs font-bold text-rose-400 tracking-widest">PROLOGUE</div>
            <h2 className="text-xl font-extrabold text-white">잠긴 방, 조용한 집</h2>
            <p className="text-sm text-zinc-300 leading-relaxed">
              엄마는 시험 기간이면 바깥에서 방문을 잠가 두곤 했다. &quot;공부 끝나면 열어 줄게.&quot;
              그런데 어젯밤부터 집이 이상하게 조용하다. 문 밖에서는 강아지가 계속 짖고 있다.
            </p>
            <p className="text-xs text-zinc-400 leading-relaxed">
              방 안의 단서를 모으고, 방문 쪽으로 가서 엄마를 불러 보세요. 지금 무슨 일이 벌어졌는지
              스스로 추리해야 방문이 열립니다. (소리가 납니다 🔊)
            </p>
            <button
              onClick={() => {
                setShowIntro(false);
              }}
              className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-sm font-extrabold"
            >
              시작하기
            </button>
          </div>
        </div>
      )}

      {modal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-700 rounded-2xl p-6 max-w-md w-full space-y-4">
            {modal === "BUNK_BED" && (
              <>
                <h3 className="text-lg font-bold text-white">2층 침대 베개 밑</h3>
                <p className="text-sm text-zinc-300 bg-zinc-950 p-4 rounded-xl border border-zinc-800 space-y-2">
                  <span className="block">
                    구겨진 쪽지 ①: <strong className="text-amber-300">&quot;내 레트로 PC 비번: 372&quot;</strong>
                  </span>
                  <span className="block">
                    쪽지 ②(엄마 글씨): <strong className="text-rose-300">&quot;매일 밤 10시, 문 앞에서 공부 확인. 열쇠는 내 주머니에.&quot;</strong>
                  </span>
                </p>
                <p className="text-[11px] text-sky-300">📓 단서 획득: 엄마의 확인 습관</p>
              </>
            )}

            {modal === "PC" && (
              <>
                <h3 className="text-lg font-bold text-white">레트로 CRT PC</h3>
                {pcUnlocked ? (
                  <div className="space-y-2">
                    <p className="text-sm text-emerald-300">
                      잠금 해제됨! (UV 손전등 & 은 열쇠 획득 완료)
                    </p>
                    <p className="text-sm text-zinc-200 bg-zinc-950 p-4 rounded-xl border border-zinc-800">
                      💬 가족 메신저 — 엄마<br />
                      <span className="text-rose-300">12/24 23:10 &quot;가슴이 답답하네… 약 먹고 좀 누울게. 강아지 밥은 줬어.&quot;</span>
                      <br />
                      <span className="text-zinc-500">(이후 새 메시지 없음)</span>
                    </p>
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (pcInput.trim() === "372") {
                        setPcUnlocked(true);
                        addItem("UV_LIGHT");
                        addItem("SILVER_KEY");
                        addEvidence("MESSAGE");
                        setMessage("💻 PC 잠금 해제! 본체 서랍에서 [UV 손전등]과 [은 열쇠]를 얻었습니다.");
                      } else {
                        setMessage("❌ PC 비밀번호가 틀렸습니다.");
                      }
                    }}
                    className="space-y-3"
                  >
                    <input
                      type="text"
                      maxLength={3}
                      value={pcInput}
                      onChange={(e) => setPcInput(e.target.value)}
                      placeholder="3자리 비밀번호"
                      className="w-full rounded-xl bg-zinc-950 border border-zinc-700 p-3 text-center text-lg font-mono text-white"
                    />
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-sky-600 text-white text-sm font-bold"
                    >
                      로그인
                    </button>
                  </form>
                )}
              </>
            )}

            {modal === "BOARDGAME" && (
              <>
                <h3 className="text-lg font-bold text-white">바닥의 보드게임판</h3>
                {boardRevealed ? (
                  <p className="text-sm text-sky-300 bg-sky-950/40 p-4 rounded-xl border border-sky-500/40">
                    🔦 UV 빛 아래 숨겨진 숫자 <strong className="text-lg">24</strong>가 빛납니다!
                  </p>
                ) : (
                  <p className="text-sm text-zinc-400">
                    평범한 보드게임판입니다. UV 손전등을 장착하고 다시 조사해 보세요.
                  </p>
                )}
              </>
            )}

            {modal === "GUITAR_SHELF" && (
              <>
                <h3 className="text-lg font-bold text-white">일렉기타 (6줄) & 비밀함</h3>
                {shelfUnlocked ? (
                  <p className="text-sm text-emerald-300 bg-emerald-950/40 p-4 rounded-xl border border-emerald-500/40">
                    {ITEM_INFO.FINAL_MEMO.desc}
                  </p>
                ) : (
                  <p className="text-sm text-zinc-400">
                    작은 열쇠 구멍이 있습니다. 은 열쇠를 장착하고 다시 조사해 보세요.
                  </p>
                )}
              </>
            )}

            {modal === "MUG" && (
              <>
                <h3 className="text-lg font-bold text-white">식은 커피 머그컵</h3>
                <p className="text-sm text-zinc-300">
                  엄마가 밤마다 가져다주던 보리차 컵입니다. 그런데 어제부터는 새 컵이 놓여 있지 않았습니다.
                </p>
              </>
            )}

            {modal === "DESK_DRAWER" && (
              <>
                <h3 className="text-lg font-bold text-white">책상 서랍장</h3>
                <p className="text-sm text-zinc-300">
                  강아지 사료 영수증 뭉치가 있습니다. 엄마 글씨: <strong className="text-amber-300">&quot;사료 하루 두 번, 마지막으로 준 날 12/24 밤.&quot;</strong> 그 뒤로 이틀째 아무도 밥을 주지 않았다는 뜻입니다.
                </p>
                <p className="text-[11px] text-sky-300">📓 단서 획득: 강아지 급여 영수증</p>
              </>
            )}

            {modal === "BOOMBOX" && (
              <>
                <h3 className="text-lg font-bold text-white">레트로 붐박스</h3>
                <p className="text-sm text-zinc-300">
                  재생 버튼을 누르자 치지직거리는 카세트 테이프 잡음 사이로 80년대 시티팝이 흘러나옵니다.
                </p>
              </>
            )}

            {modal === "GLOBE" && (
              <>
                <h3 className="text-lg font-bold text-white">낡은 지구본</h3>
                <p className="text-sm text-zinc-300">
                  서울 위치에 빨간 핀이 꽂혀 있고, 적도 부근이 손때로 닳아 있습니다.
                </p>
              </>
            )}

            {modal === "CONSOLE" && (
              <>
                <h3 className="text-lg font-bold text-white">레트로 게임기</h3>
                <p className="text-sm text-zinc-300">
                  8비트 팩이 꽂혀 있습니다. &quot;잠깐, 지금 게임할 때가 아니야! 방문을 열어야 해.&quot;
                </p>
              </>
            )}

            {modal === "BOOKSHELF" && (
              <>
                <h3 className="text-lg font-bold text-white">추리소설 책장</h3>
                <p className="text-sm text-zinc-300">
                  셜록 홈즈와 아가사 크리스티 전집이 빼곡히 꽂혀 있습니다. 오른쪽 끝 기타 옆에 비밀함이 있는 것 같습니다.
                </p>
              </>
            )}

            {modal === "WARDROBE" && (
              <>
                <h3 className="text-lg font-bold text-white">탐정의 옷장</h3>
                <p className="text-sm text-zinc-300">
                  베이지색 트렌치코트와 중절모가 걸려 있습니다. 주머니는 비어 있습니다.
                </p>
              </>
            )}

            {modal === "WINDOW" && (
              <>
                <h3 className="text-lg font-bold text-white">밤하늘 창문</h3>
                <p className="text-sm text-zinc-300">
                  보름달이 뜬 고요한 도시의 밤입니다. 창문은 밖에서 굳게 잠겨 있어 문으로 탈출해야 합니다.
                </p>
              </>
            )}

            {modal === "NOTES" && (
              <>
                <h3 className="text-lg font-bold text-white">📓 추리 수첩 ({evidence.length}/5)</h3>
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {(Object.keys(EVIDENCE_INFO) as EvidenceKey[]).map((k) => {
                    const found = evidence.includes(k);
                    return (
                      <div
                        key={k}
                        className={`p-3 rounded-xl border text-xs ${
                          found
                            ? "bg-zinc-950 border-sky-500/40 text-zinc-200"
                            : "bg-zinc-950/50 border-zinc-800 text-zinc-500"
                        }`}
                      >
                        <div className="font-bold">{found ? EVIDENCE_INFO[k].title : "??? 미발견 단서"}</div>
                        <div className="mt-1">
                          {found ? EVIDENCE_INFO[k].text : `찾는 곳 힌트: ${EVIDENCE_INFO[k].where}`}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {modal === "QUIZ" && (
              <>
                <h3 className="text-lg font-bold text-white">🔎 상황 추리</h3>
                {missingEvidence.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-sm text-zinc-300">
                      아직 단서가 부족해서 지금 벌어진 일을 판단할 수 없습니다. ({evidence.length}/5)
                    </p>
                    <ul className="text-xs text-zinc-400 list-disc pl-5 space-y-1">
                      {missingEvidence.map((k) => (
                        <li key={k}>{EVIDENCE_INFO[k].where}</li>
                      ))}
                    </ul>
                  </div>
                ) : quizSolved ? (
                  <p className="text-sm text-emerald-300 bg-emerald-950/40 p-4 rounded-xl border border-emerald-500/40">
                    모든 질문에 답했습니다. 이제 방문 도어락 번호를 입력하세요.
                  </p>
                ) : (
                  <div className="space-y-3">
                    <p className="text-sm text-zinc-100 font-semibold">{QUIZ[quizStep].q}</p>
                    <div className="space-y-2">
                      {QUIZ[quizStep].choices.map((c, i) => (
                        <button
                          key={i}
                          onClick={() => answerQuiz(i)}
                          className="w-full text-left p-3 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-zinc-700 text-xs text-zinc-200"
                        >
                          {i + 1}. {c}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {quizFeedback && (
                  <p className="text-xs text-amber-200 bg-amber-950/30 border border-amber-500/30 rounded-xl p-3">
                    {quizFeedback}
                  </p>
                )}
              </>
            )}

            {modal === "DOOR" && !quizSolved && (
              <>
                <h3 className="text-lg font-bold text-white">잠긴 방문</h3>
                <p className="text-sm text-zinc-300">
                  엄마가 밖에서 잠가 둔 방문입니다. 도어락은 상황을 제대로 파악하기 전에는 열리지 않습니다.
                  문 밖에서는 강아지가 계속 짖고 있습니다.
                </p>
                <button
                  onClick={() => setModal("QUIZ")}
                  className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-sm font-extrabold"
                >
                  🔎 상황 추리 시작하기
                </button>
              </>
            )}

            {modal === "DOOR" && quizSolved && (
              <>
                <h3 className="text-lg font-bold text-white">잠긴 방문 (4자리 도어락)</h3>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (doorInput.trim() === "3246") {
                      setEscaped(true);
                      setModal(null);
                    } else {
                      setMessage("🚨 비밀번호가 틀렸습니다!");
                    }
                  }}
                  className="space-y-3"
                >
                  <input
                    type="text"
                    maxLength={4}
                    value={doorInput}
                    onChange={(e) => setDoorInput(e.target.value)}
                    placeholder="4자리 숫자"
                    className="w-full rounded-xl bg-zinc-950 border border-zinc-700 p-3 text-center text-xl font-mono text-white"
                  />
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-rose-600 text-white text-sm font-bold"
                  >
                    탈출하기
                  </button>
                </form>
              </>
            )}

            <button
              onClick={() => setModal(null)}
              className="w-full py-2 rounded-xl bg-zinc-800 text-zinc-300 text-xs font-bold"
            >
              닫기
            </button>
          </div>
        </div>
      )}

      {escaped && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-emerald-500/50 rounded-2xl p-8 max-w-md w-full text-center space-y-4">
            <Sparkles className="w-12 h-12 text-emerald-400 mx-auto" />
            <h2 className="text-2xl font-extrabold text-white">철컥— 문이 열렸다</h2>
            <p className="text-sm text-zinc-200 leading-relaxed">
              강아지가 달려와 거실 쪽으로 당신을 끌어당긴다. 소파 옆, 엄마가 쓰러져 있었다.
              당신은 떨리는 손으로 119에 전화를 건다.
            </p>
            <p className="text-xs text-zinc-400 leading-relaxed">
              엄마의 공부 집착은 서운했지만, 엄마의 메모엔 늘 같은 말이 적혀 있었다.
              &quot;네가 잘 지내길 바란다.&quot; 그날 밤 이후, 강아지는 당신 곁을 떠나지 않았다.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-white text-zinc-950 text-xs font-bold"
            >
              다시 플레이
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
