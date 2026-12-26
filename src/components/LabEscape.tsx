"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { CreditCard, KeyRound, Lightbulb, RotateCcw, Sparkles } from "lucide-react";

type LabTarget =
  | "POD"
  | "TERMINAL"
  | "LOCKER"
  | "WHITEBOARD"
  | "PERIODIC"
  | "MICROSCOPE"
  | "FRIDGE"
  | "VENT"
  | "ALARM"
  | "DOOR"
  | "NOTES";
type LabItem = "LOCKER_KEY" | "KEYCARD";
type ControlMode = "PC" | "MOBILE";

const ITEM_INFO: Record<LabItem, { name: string; desc: string }> = {
  LOCKER_KEY: { name: "사물함 열쇠", desc: "연구원 사물함을 여는 열쇠" },
  KEYCARD: { name: "보안 키카드", desc: "보안문 카드 리더기용 카드" },
};

const DOOR_CODE = "1117"; // Na(11) + Cl(17)
const SUBJECT_CODE = "0719";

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

export default function LabEscape({ onExit }: { onExit?: () => void }) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [hovered, setHovered] = useState<{ id: LabTarget; label: string } | null>(null);
  const [modal, setModal] = useState<LabTarget | null>(null);

  const [inventory, setInventory] = useState<LabItem[]>([]);
  const [equipped, setEquipped] = useState<LabItem | null>(null);
  const [terminalUnlocked, setTerminalUnlocked] = useState(false);
  const [terminalInput, setTerminalInput] = useState("");
  const [lockerOpen, setLockerOpen] = useState(false);
  const [doorInput, setDoorInput] = useState("");
  const [escaped, setEscaped] = useState(false);
  const [clues, setClues] = useState<string[]>([]);
  const [showIntro, setShowIntro] = useState(true);

  const [controlMode, setControlMode] = useState<ControlMode>("PC");
  const [sensitivity, setSensitivity] = useState(0.0018);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const [draggingJoy, setDraggingJoy] = useState(false);
  const [message, setMessage] = useState(
    "마우스 드래그로 둘러보고 WASD로 이동하세요. 조준점(+)을 물건에 대고 조사!"
  );

  const modalRef = useRef(modal);
  modalRef.current = modal;
  const introRef = useRef(showIntro);
  introRef.current = showIntro;
  const sensRef = useRef(sensitivity);
  sensRef.current = sensitivity;
  const joyRef = useRef({ dx: 0, dy: 0 });

  useEffect(() => {
    const isTouch = window.innerWidth < 768 || navigator.maxTouchPoints > 0;
    if (isTouch) {
      setControlMode("MOBILE");
      setMessage("왼쪽 조이스틱으로 이동, 화면 드래그로 시점 회전! 물건을 조준하고 조사하세요.");
    }
  }, []);

  const addClue = (text: string) =>
    setClues((prev) => (prev.includes(text) ? prev : [...prev, text]));
  const addItem = (id: LabItem) =>
    setInventory((prev) => (prev.includes(id) ? prev : [...prev, id]));

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a1118);
    scene.fog = new THREE.FogExp2(0x0a1118, 0.025);

    const camera = new THREE.PerspectiveCamera(
      72,
      container.clientWidth / container.clientHeight,
      0.1,
      100
    );
    camera.position.set(0, 1.65, 1.6);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    /* ---------- 조명 ---------- */
    const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x2a3a44, 1.0);
    scene.add(hemi);

    const fluoA = new THREE.PointLight(0xe0f2fe, 45, 0, 2);
    fluoA.position.set(-1.8, 3.3, -0.5);
    fluoA.castShadow = true;
    fluoA.shadow.mapSize.set(1024, 1024);
    fluoA.shadow.bias = -0.002;
    scene.add(fluoA);

    const fluoB = new THREE.PointLight(0xe0f2fe, 40, 0, 2);
    fluoB.position.set(1.8, 3.3, 1.5);
    scene.add(fluoB);

    const alarmLight = new THREE.PointLight(0xff2d2d, 18, 9, 2);
    alarmLight.position.set(3.6, 3.2, -3.6);
    scene.add(alarmLight);

    const podGlow = new THREE.PointLight(0x38bdf8, 14, 6, 2);
    podGlow.position.set(-3.4, 1.4, -1.5);
    scene.add(podGlow);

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
      cast = true
    ) => {
      const mat =
        typeof color === "number"
          ? new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.2 })
          : color;
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = cast;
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
      emissive = 0x000000,
      opacity = 1
    ) => {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(rt, rb, h, 24),
        new THREE.MeshStandardMaterial({
          color,
          emissive,
          roughness: 0.4,
          metalness: 0.2,
          transparent: opacity < 1,
          opacity,
        })
      );
      m.position.set(x, y, z);
      m.castShadow = opacity >= 1;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };

    const interactables: THREE.Object3D[] = [];
    const register = (obj: THREE.Object3D, id: LabTarget, label: string) => {
      obj.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          c.userData = { id, label };
          interactables.push(c);
        }
      });
    };

    /* ---------- 방 구조 ---------- */
    const W = 9;
    const D = 9;
    const H = 3.6;

    const floorTex = makeCanvasTexture(
      256,
      256,
      (ctx) => {
        ctx.fillStyle = "#cbd5e1";
        ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 3;
        for (let i = 0; i <= 256; i += 64) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i, 256);
          ctx.moveTo(0, i);
          ctx.lineTo(256, i);
          ctx.stroke();
        }
      },
      [4.5, 4.5]
    );
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.35, metalness: 0.1 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const wallMat = new THREE.MeshStandardMaterial({ color: 0xd1dce5, roughness: 0.9 });
    const mkWall = (rotY: number, x: number, z: number) => {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(W, H), wallMat);
      w.rotation.y = rotY;
      w.position.set(x, H / 2, z);
      w.receiveShadow = true;
      scene.add(w);
    };
    mkWall(0, 0, -D / 2);
    mkWall(Math.PI, 0, D / 2);
    mkWall(Math.PI / 2, -W / 2, 0);
    mkWall(-Math.PI / 2, W / 2, 0);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 1 })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = H;
    scene.add(ceiling);

    // 벽 하단 띠 (위험 표시 노랑/검정 느낌)
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15 });
    box(W, 0.1, 0.03, stripeMat, 0, 0.9, -D / 2 + 0.02, scene, false);
    box(0.03, 0.1, D, stripeMat, -W / 2 + 0.02, 0.9, 0, scene, false);
    box(0.03, 0.1, D, stripeMat, W / 2 - 0.02, 0.9, 0, scene, false);

    // 천장 형광등 패널
    const panelMat = new THREE.MeshBasicMaterial({ color: 0xf0f9ff });
    const panels: THREE.Mesh[] = [];
    [
      [-1.8, -0.5],
      [1.8, 1.5],
      [1.8, -2.5],
      [-1.8, 2.5],
    ].forEach(([px, pz]) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.05, 0.4), panelMat.clone());
      p.position.set(px, H - 0.03, pz);
      scene.add(p);
      panels.push(p);
    });

    // 경보등
    const alarmMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xff2d2d, emissive: 0xff0000, emissiveIntensity: 1.5 })
    );
    alarmMesh.position.set(3.6, 3.25, -3.6);
    scene.add(alarmMesh);
    register(alarmMesh, "ALARM", "깜박이는 경보등");

    /* ---------- 냉동 캡슐 (왼쪽 벽) ---------- */
    const pod = new THREE.Group();
    box(1.3, 0.3, 1.3, 0x334155, 0, 0.15, 0, pod);
    cyl(0.55, 0.55, 0.06, 0x0ea5e9, 0, 0.32, 0, pod, 0x0284c7);
    cyl(0.6, 0.6, 2.0, 0x7dd3fc, 0, 1.3, 0, pod, 0x0c4a6e, 0.22);
    cyl(0.64, 0.64, 0.12, 0x475569, 0, 2.35, 0, pod);
    for (let i = 0; i < 3; i++) cyl(0.62, 0.62, 0.04, 0x38bdf8, 0, 0.6 + i * 0.7, 0, pod, 0x0ea5e9);
    box(0.5, 0.35, 0.05, 0x0f172a, 0.0, 0.8, 0.68, pod); // 패널
    box(0.4, 0.06, 0.02, 0x22c55e, 0.0, 0.9, 0.71, pod, false);
    pod.position.set(-3.6, 0, -1.7);
    scene.add(pod);
    register(pod, "POD", "내가 있던 냉동 캡슐");

    // 바닥 흩어진 케이블 / 뒤집힌 의자
    box(1.6, 0.03, 0.06, 0x111827, -2.6, 0.02, -0.8, scene, false).rotation.y = 0.4;
    box(0.5, 0.05, 0.5, 0x1f2937, -2.3, 0.3, 0.9).rotation.set(0.3, 0.6, 0.2);

    /* ---------- 터미널 책상 (왼쪽 벽, 앞쪽) ---------- */
    box(1.5, 0.08, 0.8, 0x475569, -3.9, 0.85, 2.0);
    box(0.08, 0.85, 0.7, 0x334155, -4.55, 0.42, 2.0);
    box(0.08, 0.85, 0.7, 0x334155, -3.25, 0.42, 2.0);
    const terminal = new THREE.Group();
    box(0.7, 0.5, 0.05, 0x111827, 0, 0.3, 0, terminal);
    const termTex = makeCanvasTexture(256, 160, (ctx) => {
      ctx.fillStyle = "#001a0d";
      ctx.fillRect(0, 0, 256, 160);
      ctx.fillStyle = "#4ade80";
      ctx.font = "bold 14px monospace";
      ctx.fillText("PROJECT EVE // LAB-07", 12, 28);
      ctx.fillText("BACKUP POWER  23%", 12, 52);
      ctx.fillText("USER AUTH REQUIRED", 12, 76);
      ctx.fillText("SUBJECT ID: ____", 12, 100);
    });
    const termScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.62, 0.4),
      new THREE.MeshBasicMaterial({ map: termTex })
    );
    termScreen.position.set(0, 0.3, 0.03);
    terminal.add(termScreen);
    box(0.5, 0.03, 0.2, 0x1f2937, 0, -0.05, 0.3, terminal);
    cyl(0.04, 0.05, 0.2, 0x1f2937, 0, 0.0, -0.05, terminal);
    terminal.position.set(-4.2, 0.9, 2.0);
    terminal.rotation.y = Math.PI / 2;
    scene.add(terminal);
    register(terminal, "TERMINAL", "연구용 터미널");

    /* ---------- 가운데 실험대 + 현미경 + 플라스크 ---------- */
    box(3.2, 0.1, 1.0, 0x64748b, 0.2, 0.9, -1.2);
    box(3.0, 0.8, 0.9, 0x334155, 0.2, 0.45, -1.2);
    const microscope = new THREE.Group();
    box(0.3, 0.05, 0.35, 0x111827, 0, 0, 0, microscope);
    cyl(0.04, 0.04, 0.5, 0x1f2937, 0, 0.27, -0.1, microscope);
    const tube = cyl(0.06, 0.06, 0.35, 0x0f172a, 0, 0.45, 0.05, microscope);
    tube.rotation.x = 0.5;
    microscope.position.set(-0.4, 0.97, -1.2);
    scene.add(microscope);
    register(microscope, "MICROSCOPE", "현미경");

    const flaskColors = [0x22c55e, 0xf97316, 0xa855f7, 0x38bdf8];
    flaskColors.forEach((fc, i) => {
      cyl(0.09, 0.14, 0.26, fc, 0.5 + i * 0.35, 1.08, -1.3, scene, fc, 0.7);
      cyl(0.03, 0.03, 0.14, 0xe2e8f0, 0.5 + i * 0.35, 1.28, -1.3, scene, 0x000000, 0.7);
    });
    box(0.5, 0.02, 0.35, 0xf8fafc, 1.6, 0.97, -1.0, scene, false); // 서류

    /* ---------- 화이트보드 (뒷벽 중앙) ---------- */
    const wbTex = makeCanvasTexture(512, 256, (ctx) => {
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(0, 0, 512, 256);
      ctx.fillStyle = "#1d4ed8";
      ctx.font = "bold 34px sans-serif";
      ctx.fillText("EVE 보안코드 공식", 20, 50);
      ctx.fillStyle = "#111827";
      ctx.font = "28px sans-serif";
      ctx.fillText("소금  NaCl", 20, 110);
      ctx.fillText("= (Na 원자번호) + (Cl 원자번호)", 20, 155);
      ctx.fillStyle = "#dc2626";
      ctx.fillText("두 수를 순서대로 이어 붙여라  → ????", 20, 215);
    });
    const whiteboard = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 1.3),
      new THREE.MeshStandardMaterial({ map: wbTex, roughness: 0.4 })
    );
    whiteboard.position.set(0, 2.0, -D / 2 + 0.03);
    scene.add(whiteboard);
    box(2.7, 0.08, 0.06, 0x94a3b8, 0, 1.33, -D / 2 + 0.05, scene, false);
    box(2.7, 0.08, 0.06, 0x94a3b8, 0, 2.67, -D / 2 + 0.05, scene, false);
    register(whiteboard, "WHITEBOARD", "화이트보드");

    /* ---------- 원소 주기율표 포스터 ---------- */
    const ptTex = makeCanvasTexture(512, 256, (ctx) => {
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, 512, 256);
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "bold 26px sans-serif";
      ctx.fillText("PERIODIC TABLE · 제3주기", 20, 38);
      const row = [
        ["Na", 11],
        ["Mg", 12],
        ["Al", 13],
        ["Si", 14],
        ["P", 15],
        ["S", 16],
        ["Cl", 17],
        ["Ar", 18],
      ] as [string, number][];
      row.forEach(([sym, no], i) => {
        const x = 16 + i * 60;
        ctx.fillStyle = sym === "Na" || sym === "Cl" ? "#f59e0b" : "#334155";
        ctx.fillRect(x, 80, 54, 90);
        ctx.fillStyle = "#fff";
        ctx.font = "bold 26px sans-serif";
        ctx.fillText(sym, x + 10, 128);
        ctx.font = "16px sans-serif";
        ctx.fillText(String(no), x + 6, 105);
      });
      ctx.fillStyle = "#94a3b8";
      ctx.font = "16px sans-serif";
      ctx.fillText("위 숫자 = 원자번호", 20, 215);
    });
    const periodic = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 0.85),
      new THREE.MeshStandardMaterial({ map: ptTex })
    );
    periodic.position.set(3.0, 2.0, -D / 2 + 0.03);
    scene.add(periodic);
    register(periodic, "PERIODIC", "원소 주기율표 포스터");

    /* ---------- 환기구 ---------- */
    const vent = new THREE.Group();
    box(0.9, 0.6, 0.06, 0x64748b, 0, 0, 0, vent);
    for (let i = 0; i < 5; i++) box(0.8, 0.03, 0.02, 0x1f2937, 0, -0.2 + i * 0.1, 0.04, vent, false);
    vent.position.set(-2.9, 2.8, -D / 2 + 0.05);
    scene.add(vent);
    register(vent, "VENT", "환기구");

    /* ---------- 오른쪽 벽: 사물함 + 냉장고 ---------- */
    const lockers = new THREE.Group();
    const lockerColors = [0x475569, 0x475569, 0x1d4ed8];
    lockerColors.forEach((lc, i) => {
      box(0.55, 2.0, 0.55, lc, 0, 1.0, i * 0.58, lockers);
      box(0.02, 0.5, 0.04, 0x0f172a, -0.28, 1.4, i * 0.58 - 0.1, lockers, false);
      box(0.02, 0.1, 0.06, 0xfacc15, -0.29, 1.1, i * 0.58 + 0.1, lockers, false);
    });
    lockers.position.set(W / 2 - 0.4, 0, -3.0);
    scene.add(lockers);
    register(lockers, "LOCKER", "연구원 사물함");

    const fridge = new THREE.Group();
    box(0.8, 1.9, 0.8, 0xe2e8f0, 0, 0.95, 0, fridge);
    box(0.02, 0.9, 0.05, 0x64748b, -0.41, 1.4, 0.25, fridge, false);
    const hazardTex = makeCanvasTexture(128, 128, (ctx) => {
      ctx.fillStyle = "#facc15";
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = "#111827";
      ctx.font = "bold 70px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("☣", 64, 90);
    });
    const hazard = new THREE.Mesh(
      new THREE.PlaneGeometry(0.3, 0.3),
      new THREE.MeshBasicMaterial({ map: hazardTex })
    );
    hazard.position.set(-0.411, 1.1, 0);
    hazard.rotation.y = -Math.PI / 2;
    fridge.add(hazard);
    fridge.position.set(W / 2 - 0.5, 0, 1.6);
    scene.add(fridge);
    register(fridge, "FRIDGE", "생물 시료 냉장고");

    /* ---------- 보안문 (앞벽) ---------- */
    const door = new THREE.Group();
    box(1.5, 2.5, 0.12, 0x475569, 0, 1.25, 0, door);
    box(0.04, 2.3, 0.14, 0x1e293b, 0, 1.25, 0, door, false);
    const reader = box(0.28, 0.4, 0.06, 0x0f172a, 1.0, 1.3, -0.08, door);
    const readerLed = box(0.08, 0.04, 0.02, 0xef4444, 1.0, 1.42, -0.12, door, false);
    (readerLed.material as THREE.MeshStandardMaterial).emissive = new THREE.Color(0xff0000);
    box(0.2, 0.08, 0.02, 0x22d3ee, 1.0, 1.28, -0.12, door, false);
    void reader;
    door.position.set(0, 0, D / 2 - 0.1);
    scene.add(door);
    register(door, "DOOR", "보안문 (키카드 + 4자리 코드)");

    /* ---------- 컨트롤 ---------- */
    let yaw = 0;
    let pitch = 0;
    let isDragging = false;
    let prevX = 0;
    let prevY = 0;

    const onPointerDown = (e: PointerEvent) => {
      if (modalRef.current || introRef.current) return;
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
    let t = 0;

    const animate = () => {
      animId = requestAnimationFrame(animate);
      t += 0.016;

      // 형광등 깜빡임 + 경보등 맥동
      const flicker = Math.sin(t * 23) > 0.92 || Math.sin(t * 7.3) > 0.97 ? 0.25 : 1;
      fluoA.intensity = 45 * flicker;
      fluoB.intensity = 40 * (Math.sin(t * 11) > 0.96 ? 0.3 : 1);
      panels.forEach((p, i) => {
        (p.material as THREE.MeshBasicMaterial).color.setScalar(
          i % 2 === 0 ? 0.55 + 0.45 * flicker : 0.95
        );
      });
      const pulse = 0.5 + 0.5 * Math.sin(t * 4);
      alarmLight.intensity = 4 + 22 * pulse;
      (alarmMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.4 + 1.6 * pulse;
      podGlow.intensity = 11 + 4 * Math.sin(t * 2);

      if (!modalRef.current && !introRef.current) {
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
        if (Math.abs(joyRef.current.dy) > 0.08)
          camera.position.addScaledVector(forward, -joyRef.current.dy * speed);
        if (Math.abs(joyRef.current.dx) > 0.08)
          camera.position.addScaledVector(right, joyRef.current.dx * speed);

        camera.position.x = Math.max(-3.4, Math.min(3.6, camera.position.x));
        camera.position.z = Math.max(-3.5, Math.min(3.9, camera.position.z));

        raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
        const hits = raycaster.intersectObjects(interactables, false);
        if (hits.length > 0 && hits[0].distance < 6) {
          const ud = hits[0].object.userData as { id: LabTarget; label: string };
          setHovered((prev) => (prev?.id === ud.id ? prev : ud));
        } else {
          setHovered((prev) => (prev ? null : prev));
        }
      }

      renderer.render(scene, camera);
    };
    animId = requestAnimationFrame(animate);

    const onResize = () => {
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
    if (!hovered) return;
    const id = hovered.id;
    setModal(id);

    if (id === "POD") addClue("캡슐 손목밴드: SUBJECT-0719 (내 피험자 번호)");
    if (id === "WHITEBOARD")
      addClue("보안코드 = 소금(NaCl)의 Na·Cl 원자번호를 순서대로 이어 붙인 4자리");
    if (id === "PERIODIC") addClue("주기율표: Na = 11, Cl = 17");
    if (id === "MICROSCOPE") addClue("슬라이드 라벨: 'EVE-07 냉동 해제 성공'");
    if (id === "FRIDGE") addClue("냉장고 시료 라벨: '0719 — 생존 확률 3%'");

    if (id === "LOCKER" && equipped === "LOCKER_KEY" && !lockerOpen) {
      setLockerOpen(true);
      addItem("KEYCARD");
      addClue("사물함에서 [보안 키카드]를 획득했다");
      setMessage("🔑 사물함이 열렸다! [보안 키카드] 획득!");
    }
  };

  const hint = () => {
    if (!clues.some((c) => c.includes("0719")))
      setMessage("💡 힌트: 내가 깨어난 냉동 캡슐을 먼저 조사해 보세요.");
    else if (!terminalUnlocked)
      setMessage("💡 힌트: 왼쪽 앞 책상의 터미널에 피험자 번호 0719를 입력하세요.");
    else if (!lockerOpen)
      setMessage("💡 힌트: 사물함 열쇠를 장착하고 오른쪽 벽 사물함을 조사하세요.");
    else if (!clues.some((c) => c.includes("Na = 11")))
      setMessage("💡 힌트: 뒷벽 화이트보드와 주기율표 포스터를 확인하세요.");
    else setMessage("💡 힌트: 키카드를 장착하고 보안문에 Na(11)+Cl(17) = 1117 입력!");
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0a1118] select-none">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {!modal && !escaped && !showIntro && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
          <div
            className={`w-3 h-3 rounded-full border-2 transition ${
              hovered ? "border-sky-400 scale-150 bg-sky-400/30" : "border-white/60"
            }`}
          />
        </div>
      )}

      <div className="absolute top-4 left-4 right-4 flex justify-between items-start pointer-events-none">
        <div className="bg-slate-950/80 backdrop-blur-md border border-slate-700 rounded-2xl px-4 py-2.5 max-w-md pointer-events-auto">
          <div className="text-xs font-bold text-sky-400">EP.2 · 냉동 캡슐, 연구실에서 깨어나다</div>
          <div className="text-xs text-zinc-200 mt-0.5">{message}</div>
        </div>

        <div className="flex flex-wrap gap-2 pointer-events-auto justify-end">
          <div className="flex bg-slate-900/90 border border-slate-700 rounded-xl p-0.5 text-xs font-bold">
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
            📓 단서 {clues.length}
          </button>
          <button
            onClick={() =>
              setSensitivity((s) => (s <= 0.0014 ? 0.0022 : s <= 0.0022 ? 0.0032 : 0.0012))
            }
            className="px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-700 text-zinc-200 text-xs font-bold"
          >
            🎯 감도: {sensitivity <= 0.0014 ? "매우 느림" : sensitivity <= 0.0022 ? "부드러움" : "빠름"}
          </button>
          <button
            onClick={hint}
            className="px-3 py-2 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-bold flex items-center gap-1"
          >
            <Lightbulb className="w-4 h-4" />
            힌트
          </button>
          {onExit && (
            <button
              onClick={onExit}
              className="px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-700 text-zinc-200 text-xs font-bold"
            >
              🎬 에피소드 선택
            </button>
          )}
          <button
            onClick={() => window.location.reload()}
            className="p-2 rounded-xl bg-slate-900/90 border border-slate-700 text-zinc-300"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {hovered && !modal && !escaped && !showIntro && (
        <div className="absolute bottom-28 inset-x-0 flex justify-center pointer-events-none">
          <button
            onClick={handleInteract}
            className="pointer-events-auto px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-xs shadow-2xl"
          >
            [{hovered.label}] 조사하기
          </button>
        </div>
      )}

      {controlMode === "MOBILE" && !modal && !escaped && !showIntro && (
        <div
          className="absolute bottom-20 left-5 w-28 h-28 rounded-full bg-slate-900/65 border-2 border-slate-500/60 backdrop-blur-sm flex items-center justify-center touch-none z-20"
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
            className="w-11 h-11 rounded-full bg-sky-400/90 border-2 border-white shadow-lg"
            style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
          />
        </div>
      )}

      {controlMode === "PC" && !modal && !escaped && !showIntro && (
        <div className="hidden sm:block absolute bottom-4 left-4 bg-slate-950/75 border border-slate-700 rounded-xl px-3 py-2 text-[11px] text-zinc-400 pointer-events-none">
          이동: <strong className="text-zinc-200">WASD / 방향키</strong> · 시점: <strong className="text-zinc-200">마우스 드래그</strong>
        </div>
      )}

      <div className="absolute bottom-4 inset-x-4 flex justify-center pointer-events-none">
        <div className="bg-slate-950/85 backdrop-blur-md border border-slate-700 rounded-2xl p-2.5 flex items-center gap-2 pointer-events-auto">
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
                    ? "bg-sky-500/25 border-sky-400 text-sky-100"
                    : "bg-slate-900 border-slate-700 text-zinc-300"
                }`}
              >
                {id === "LOCKER_KEY" ? (
                  <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  <CreditCard className="w-3.5 h-3.5 text-sky-300" />
                )}
                {ITEM_INFO[id].name}
              </button>
            ))
          )}
        </div>
      </div>

      {showIntro && (
        <div className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 max-w-md w-full space-y-4">
            <div className="text-xs font-bold text-sky-400 tracking-widest">PROLOGUE</div>
            <h2 className="text-xl font-extrabold text-white">차가운 캡슐 속에서</h2>
            <p className="text-sm text-zinc-300 leading-relaxed">
              눈을 떠 보니 차가운 냉동 캡슐 안이었다. 기억은 흐릿하고, 천장의 형광등은 깜박이며 붉은 경보등이 벽을 훑고 지나간다.
              연구동은 비상 전원으로 겨우 버티고 있고, 어디에도 사람의 기척이 없다.
            </p>
            <p className="text-xs text-zinc-400 leading-relaxed">
              나는 누구인가? 이곳에서 무슨 일이 있었나? 단서를 모아 보안문을 열고 연구실을 탈출하세요.
            </p>
            <button
              onClick={() => setShowIntro(false)}
              className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-sm font-extrabold"
            >
              눈을 뜬다
            </button>
          </div>
        </div>
      )}

      {modal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 max-w-md w-full space-y-4">
            {modal === "NOTES" && (
              <>
                <h3 className="text-lg font-bold text-white">📓 단서 노트</h3>
                {clues.length === 0 ? (
                  <p className="text-sm text-zinc-400">아직 모은 단서가 없습니다.</p>
                ) : (
                  <ul className="text-xs text-zinc-200 space-y-2 max-h-72 overflow-y-auto">
                    {clues.map((c, i) => (
                      <li key={i} className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                        • {c}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}

            {modal === "POD" && (
              <>
                <h3 className="text-lg font-bold text-white">내가 있던 냉동 캡슐</h3>
                <p className="text-sm text-zinc-300 bg-slate-950 p-4 rounded-xl border border-slate-800">
                  김이 서린 유리 안쪽에 손목밴드가 걸려 있다:{" "}
                  <strong className="text-sky-300">&quot;SUBJECT-{SUBJECT_CODE}&quot;</strong>
                  <br />
                  패널에는 <span className="text-emerald-300">&quot;냉동 해제 완료 · 잔여 인원 1&quot;</span>이라고 떠 있다.
                </p>
              </>
            )}

            {modal === "TERMINAL" && (
              <>
                <h3 className="text-lg font-bold text-white">연구용 터미널</h3>
                {terminalUnlocked ? (
                  <div className="space-y-2">
                    <p className="text-sm text-emerald-300">로그인 완료 · [사물함 열쇠] 위치 정보를 얻었다.</p>
                    <p className="text-xs text-zinc-200 bg-slate-950 p-4 rounded-xl border border-slate-800 font-mono leading-relaxed">
                      LOG 03:47 — 전원 이상 발생, 전 직원 대피.
                      <br />
                      LOG 03:51 — 냉동 피험자 1명 잔류 (SUBJECT-0719).
                      <br />
                      LOG 03:52 — 보안문 코드는 &apos;소금(NaCl)&apos;의 원소 번호로 설정.
                    </p>
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (terminalInput.trim() === SUBJECT_CODE) {
                        setTerminalUnlocked(true);
                        addItem("LOCKER_KEY");
                        addClue("터미널 로그: 보안문 코드는 소금(NaCl)의 원소 번호로 설정됨");
                        setMessage("💻 로그인 성공! 책상 서랍에서 [사물함 열쇠]를 얻었다.");
                      } else {
                        setMessage("❌ 피험자 번호가 틀렸습니다.");
                      }
                    }}
                    className="space-y-3"
                  >
                    <p className="text-xs text-zinc-400">피험자 번호 4자리를 입력하세요.</p>
                    <input
                      type="text"
                      maxLength={4}
                      value={terminalInput}
                      onChange={(e) => setTerminalInput(e.target.value)}
                      placeholder="SUBJECT ID"
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 p-3 text-center text-lg font-mono text-white"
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

            {modal === "LOCKER" && (
              <>
                <h3 className="text-lg font-bold text-white">연구원 사물함</h3>
                {lockerOpen ? (
                  <p className="text-sm text-emerald-300 bg-emerald-950/40 p-4 rounded-xl border border-emerald-500/40">
                    사물함 안에 [보안 키카드]가 들어 있었다. 인벤토리에서 장착해 보안문에 사용하세요.
                  </p>
                ) : (
                  <p className="text-sm text-zinc-400">
                    잠겨 있다. 사물함 열쇠를 인벤토리에서 장착한 뒤 다시 조사해 보세요.
                  </p>
                )}
              </>
            )}

            {modal === "WHITEBOARD" && (
              <>
                <h3 className="text-lg font-bold text-white">화이트보드</h3>
                <p className="text-sm text-zinc-200 bg-slate-950 p-4 rounded-xl border border-slate-800 leading-relaxed">
                  <strong className="text-sky-300">소금 NaCl = (Na 원자번호) + (Cl 원자번호)</strong>
                  <br />
                  두 수를 순서대로 <strong className="text-amber-300">이어 붙여</strong> 4자리 코드를 만든다. 원자번호는 주기율표 포스터에서 확인할 수 있다.
                </p>
              </>
            )}

            {modal === "PERIODIC" && (
              <>
                <h3 className="text-lg font-bold text-white">원소 주기율표 포스터</h3>
                <p className="text-sm text-zinc-200 bg-slate-950 p-4 rounded-xl border border-slate-800">
                  제3주기: Na 11 · Mg 12 · Al 13 · Si 14 · P 15 · S 16 · Cl 17 · Ar 18
                  <br />
                  <span className="text-amber-300">Na와 Cl 칸에 형광펜 자국이 있다.</span>
                </p>
              </>
            )}

            {modal === "MICROSCOPE" && (
              <>
                <h3 className="text-lg font-bold text-white">현미경</h3>
                <p className="text-sm text-zinc-300">
                  렌즈 아래 슬라이드 라벨이 보인다: <strong className="text-emerald-300">&quot;EVE-07 냉동 해제 성공&quot;</strong>.
                  성공한 건… 나뿐이었나 보다.
                </p>
              </>
            )}

            {modal === "FRIDGE" && (
              <>
                <h3 className="text-lg font-bold text-white">생물 시료 냉장고</h3>
                <p className="text-sm text-zinc-300">
                  ☣ 바이오해저드 표시. 시료병 라벨: <strong className="text-rose-300">&quot;0719 — 생존 확률 3%&quot;</strong>. 손이 떨린다.
                </p>
              </>
            )}

            {modal === "VENT" && (
              <>
                <h3 className="text-lg font-bold text-white">환기구</h3>
                <p className="text-sm text-zinc-300">
                  철망 너머로 윙윙거리는 팬 소리와 멀리서 울리는 경보음이 들린다. 사람이 지나갈 만한 크기는 아니다.
                </p>
              </>
            )}

            {modal === "ALARM" && (
              <>
                <h3 className="text-lg font-bold text-white">깜박이는 경보등</h3>
                <p className="text-sm text-zinc-300">
                  붉은 빛이 일정한 간격으로 벽을 훑는다. 비상 전원이 곧 꺼질지도 모른다. 서둘러야 한다.
                </p>
              </>
            )}

            {modal === "DOOR" && (
              <>
                <h3 className="text-lg font-bold text-white">보안문</h3>
                {equipped !== "KEYCARD" ? (
                  <p className="text-sm text-zinc-300">
                    카드 리더기 위의 LED가 붉게 깜박인다. 키카드를 인벤토리에서 장착한 뒤 다시 조사하세요.
                  </p>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (doorInput.trim() === DOOR_CODE) {
                        setEscaped(true);
                        setModal(null);
                      } else {
                        setMessage("🚨 코드가 틀렸습니다! 화이트보드와 주기율표를 다시 확인하세요.");
                      }
                    }}
                    className="space-y-3"
                  >
                    <p className="text-xs text-emerald-300">키카드 인식 완료. 4자리 코드를 입력하세요.</p>
                    <input
                      type="text"
                      maxLength={4}
                      value={doorInput}
                      onChange={(e) => setDoorInput(e.target.value)}
                      placeholder="4자리 코드"
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 p-3 text-center text-xl font-mono text-white"
                    />
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-rose-600 text-white text-sm font-bold"
                    >
                      탈출하기
                    </button>
                  </form>
                )}
              </>
            )}

            <button
              onClick={() => setModal(null)}
              className="w-full py-2 rounded-xl bg-slate-800 text-zinc-300 text-xs font-bold"
            >
              닫기
            </button>
          </div>
        </div>
      )}

      {escaped && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-sky-500/50 rounded-2xl p-8 max-w-md w-full text-center space-y-4">
            <Sparkles className="w-12 h-12 text-sky-400 mx-auto" />
            <h2 className="text-2xl font-extrabold text-white">철컥— 보안문이 열렸다</h2>
            <p className="text-sm text-zinc-200 leading-relaxed">
              복도 끝 창문으로 새벽빛이 스며든다. 프로젝트 EVE에서 냉동 해제에 성공한 단 한 명의 피험자,
              SUBJECT-0719. 당신은 살아서 연구실을 걸어 나왔다.
            </p>
            <p className="text-xs text-zinc-400">…그런데, 나는 무엇을 위해 잠들어 있었던 걸까?</p>
            <div className="flex gap-2">
              {onExit && (
                <button
                  onClick={onExit}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-slate-700 text-white text-xs font-bold"
                >
                  에피소드 선택
                </button>
              )}
              <button
                onClick={() => window.location.reload()}
                className="flex-1 px-4 py-2.5 rounded-xl bg-white text-slate-950 text-xs font-bold"
              >
                다시 플레이
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
