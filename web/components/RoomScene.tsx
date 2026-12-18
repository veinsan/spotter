"use client";

import { useEffect, useRef, useState } from "react";

/*
 * A 3D exam hall seen from a front corner camera, as in the ExamCheat rooms. Every seated person gets a
 * 2D box and a tag drawn the same way as the real video overlay. One person looks under the desk; the
 * score rises and the box turns red only after 2 seconds at or above the threshold (the calm display).
 */

const THR = 0.32;
const LOOP_S = 12;
const FLAGGED = 6; // track number of the person who looks down
const ROWS = [
  { z: 2.0, y: 0.0 },
  { z: -0.1, y: 0.36 },
  { z: -2.2, y: 0.72 },
];
const SEATS = [-2.55, -0.85, 0.85, 2.55];
const SHIRTS = ["#c9d2e8", "#8a97c0", "#e6dccb", "#5e6b95", "#d8c7b0", "#a9b6d6", "#6f7ca6", "#e3e7f2", "#b7a58c", "#93a1c9", "#cfd6e6", "#7d6f5b"];
const SKIN = ["#e0b899", "#c99a77", "#a8775a", "#d9ad8c"];

type Person = { id: number; head: unknown; arm: unknown; group: unknown; base: number; phase: number };

/** Score of a person at loop time t (seconds). */
function score(id: number, base: number, phase: number, t: number): number {
  if (id === FLAGGED) {
    const down = t > 2 && t < 7.2;
    const ramp = down ? Math.min(1, (t - 2) / 0.8) : t >= 7.2 ? Math.max(0, 1 - (t - 7.2) / 0.8) : 0;
    return 0.09 + ramp * 0.62 + Math.sin(t * 3.1) * 0.015;
  }
  return Math.max(0.02, base + Math.sin(t * 0.9 + phase) * 0.035);
}

// The flagged person's score is at or above the threshold from about 2.3 s to 7.7 s of the loop.
const ABOVE_FROM = 2.3;
const ABOVE_TO = 7.7;

/** Calm display: flagged after 2 s at or above the threshold, normal again after 3 s below it. */
function calmFlag(id: number, t: number): boolean {
  return id === FLAGGED && t >= ABOVE_FROM + 2 && t < ABOVE_TO + 3;
}

export default function RoomScene({ fallback }: { fallback: string }) {
  const host = useRef<HTMLDivElement | null>(null);
  const tags = useRef<HTMLDivElement | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = host.current;
    const tagLayer = tags.current;
    if (!el || !tagLayer) return;
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      const THREE = await import("three");
      const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js");
      if (disposed) return;

      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
      } catch {
        setFailed(true);
        return;
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.setAttribute("aria-hidden", "true");
      el.prepend(renderer.domElement);

      const scene = new THREE.Scene();
      const pmrem = new THREE.PMREMGenerator(renderer);
      const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = env;
      scene.environmentIntensity = 0.55;
      pmrem.dispose();

      const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
      const look = new THREE.Vector3(0.1, 0.85, -0.25);
      const camBase = new THREE.Vector3(4.3, 4.8, 7.5);
      scene.fog = new THREE.Fog("#f4f6fb", 10, 21); // the hall fades into the page instead of ending at a hard edge

      const mat = (color: string, rough = 0.82) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });
      const box = (w: number, h: number, d: number, m: InstanceType<typeof THREE.Material>) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        return mesh;
      };

      // Hall: floor, tiers, back wall with a clock
      const floorMat = mat("#e9edf6", 0.95);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      scene.add(floor);
      const tierMat = mat("#e2e7f2", 0.92);
      ROWS.forEach((r, i) => {
        if (i === 0) return;
        const tier = box(8.6, r.y, 2.1, tierMat);
        tier.position.set(0, r.y / 2, r.z + 0.05);
        scene.add(tier);
      });
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 12), mat("#eef1f8", 0.95));
      wall.position.set(0, 6, -3.4);
      wall.receiveShadow = true;
      scene.add(wall);
      const clock = new THREE.Group();
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.42, 48), mat("#ffffff", 0.6));
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 12, 48), mat("#293782", 0.5));
      const handMat = mat("#1e2a55", 0.5);
      const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.2, 0.01), handMat);
      hourHand.geometry.translate(0, 0.1, 0);
      const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.32, 0.01), handMat);
      minHand.geometry.translate(0, 0.16, 0);
      hourHand.position.z = minHand.position.z = 0.01;
      clock.add(face, rim, hourHand, minHand);
      clock.position.set(-2.4, 3.4, -3.38);
      scene.add(clock);

      // Desks, chairs, people
      const deskTop = mat("#ffffff", 0.55);
      const deskPanel = mat("#1b2556", 0.8);
      const chairMat = mat("#243066", 0.75);
      const paperMat = mat("#fbfbf8", 0.9);
      const people: Person[] = [];
      let id = 1;
      ROWS.forEach((r, ri) => {
        const top = box(8.0, 0.06, 0.62, deskTop);
        top.position.set(0, r.y + 0.82, r.z + 0.55);
        const panel = box(8.0, 0.78, 0.05, deskPanel);
        panel.position.set(0, r.y + 0.4, r.z + 0.84);
        scene.add(top, panel);
        SEATS.forEach((x, si) => {
          const g = new THREE.Group();
          g.position.set(x + (ri % 2 ? 0.12 : -0.08), r.y, r.z);
          const chair = box(0.56, 0.62, 0.06, chairMat);
          chair.position.set(0, 0.86, -0.3);
          const seat = box(0.56, 0.06, 0.5, chairMat);
          seat.position.set(0, 0.5, -0.05);
          const shirt = mat(SHIRTS[(id - 1) % SHIRTS.length]);
          const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.36, 6, 16), shirt);
          torso.position.set(0, 0.92, -0.04);
          torso.castShadow = true;
          const skin = mat(SKIN[(id * 3) % SKIN.length], 0.7);
          const head = new THREE.Group();
          const skull = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 16), skin);
          skull.castShadow = true;
          const hair = new THREE.Mesh(new THREE.SphereGeometry(0.165, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2.1), mat("#2a2622", 0.9));
          hair.rotation.x = -0.35;
          head.add(skull, hair);
          head.position.set(0, 1.39, -0.02);
          const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.36, 4, 8), shirt);
          armL.position.set(-0.2, 0.92, 0.2);
          armL.rotation.set(Math.PI / 2.4, 0, 0.25);
          const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.36, 4, 8), shirt);
          arm.position.set(0.2, 0.92, 0.2);
          arm.rotation.set(Math.PI / 2.4, 0, -0.25);
          armL.castShadow = arm.castShadow = true;
          const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.4), paperMat);
          paper.rotation.x = -Math.PI / 2;
          paper.position.set(0.05, 0.856, 0.5);
          g.add(chair, seat, torso, head, armL, arm, paper);
          scene.add(g);
          people.push({ id, head, arm, group: g, base: 0.05 + ((id * 37) % 13) / 100, phase: id * 1.7 });
          id++;
        });
      });

      // Light: daylight from the windows on the left, soft fill
      scene.add(new THREE.HemisphereLight("#f4f7ff", "#c9cfdc", 1.1));
      const sun = new THREE.DirectionalLight("#fff6e8", 2.2);
      sun.position.set(-6, 9, 5);
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.camera.left = -7;
      sun.shadow.camera.right = 7;
      sun.shadow.camera.top = 7;
      sun.shadow.camera.bottom = -7;
      sun.shadow.bias = -0.0006;
      sun.shadow.radius = 4;
      scene.add(sun);

      // One box and tag per person, in the page's DOM like the video overlay
      const boxEls = people.map((p) => {
        const b = document.createElement("div");
        b.className = "scene-box";
        const t = document.createElement("div");
        t.className = "scene-tag";
        b.appendChild(t);
        tagLayer.appendChild(b);
        return { b, t, id: p.id };
      });

      const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
      let still = motion.matches;
      const onMotion = (e: MediaQueryListEvent) => {
        still = e.matches;
      };
      motion.addEventListener("change", onMotion);

      let w = 1;
      let h = 1;
      const resize = () => {
        w = Math.max(el.clientWidth, 1);
        h = Math.max(el.clientHeight, 1);
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        // Pull back on narrow frames so all three rows stay in view
        camera.fov = w / h < 1.1 ? 42 : 31;
        camera.updateProjectionMatrix();
      };
      const ro = new ResizeObserver(resize);
      ro.observe(el);
      resize();

      let px = 0;
      let py = 0;
      const onPointer = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        px = ((e.clientX - r.left) / r.width - 0.5) * 2;
        py = ((e.clientY - r.top) / r.height - 0.5) * 2;
      };
      window.addEventListener("pointermove", onPointer, { passive: true });

      let visible = true;
      const io = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
      });
      io.observe(el);

      const tmpBox = new THREE.Box3();
      const corners = Array.from({ length: 8 }, () => new THREE.Vector3());
      const camPos = camBase.clone();
      const clockStart = performance.now();
      let raf = 0;

      const frame = (now: number) => {
        raf = requestAnimationFrame(frame);
        if (!visible || document.hidden) return;
        const t = still ? 5.6 : ((now - clockStart) / 1000) % LOOP_S;

        // Gentle parallax toward the pointer
        const tx = camBase.x + (still ? 0 : px * 0.6);
        const ty = camBase.y + (still ? 0 : -py * 0.3);
        camPos.x += (tx - camPos.x) * 0.04;
        camPos.y += (ty - camPos.y) * 0.04;
        camera.position.copy(camPos);
        camera.lookAt(look);

        const minutes = still ? 18 : 18 + (now - clockStart) / 60000;
        minHand.rotation.z = -(minutes / 60) * Math.PI * 2;
        hourHand.rotation.z = -((10 + minutes / 60) / 12) * Math.PI * 2;

        for (const p of people) {
          const head = p.head as InstanceType<typeof THREE.Group>;
          const arm = p.arm as InstanceType<typeof THREE.Mesh>;
          if (p.id === FLAGGED) {
            const s = score(p.id, p.base, p.phase, t);
            const k = Math.min(1, Math.max(0, (s - 0.09) / 0.62));
            head.rotation.x = k * 0.75;
            head.position.set(0, 1.39 - k * 0.2, -0.02 + k * 0.14);
            arm.rotation.set(Math.PI / 2.4 - k * 1.1, 0, -0.25);
            arm.position.set(0.24, 0.92 - k * 0.22, 0.2 - k * 0.05);
          } else if (!still) {
            head.rotation.y = Math.sin(t * 0.6 + p.phase) * 0.12;
            head.rotation.x = 0.18 + Math.sin(t * 0.4 + p.phase) * 0.05;
          }
        }
        renderer.render(scene, camera);

        // Project each person's bounds to the screen
        for (let i = 0; i < people.length; i++) {
          const p = people[i];
          tmpBox.setFromObject(p.group as InstanceType<typeof THREE.Group>);
          tmpBox.min.y += 0.45; // the box starts at the seat, the desk hides the legs
          const { min, max } = tmpBox;
          let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
          for (let c = 0; c < 8; c++) {
            const v = corners[c].set(c & 1 ? max.x : min.x, c & 2 ? max.y : min.y, c & 4 ? max.z : min.z).project(camera);
            const sx = (v.x * 0.5 + 0.5) * w;
            const sy = (-v.y * 0.5 + 0.5) * h;
            x1 = Math.min(x1, sx); y1 = Math.min(y1, sy); x2 = Math.max(x2, sx); y2 = Math.max(y2, sy);
          }
          const s = score(p.id, p.base, p.phase, t);
          const on = calmFlag(p.id, t);
          const { b, t: tag } = boxEls[i];
          b.style.transform = `translate(${x1.toFixed(1)}px, ${y1.toFixed(1)}px)`;
          b.style.width = `${(x2 - x1).toFixed(1)}px`;
          b.style.height = `${(y2 - y1).toFixed(1)}px`;
          b.classList.toggle("flag", on);
          tag.textContent = on ? `#${p.id} ${s.toFixed(2)} perlu dicek` : `#${p.id} ${s.toFixed(2)}`;
        }
      };
      raf = requestAnimationFrame(frame);

      cleanup = () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        io.disconnect();
        motion.removeEventListener("change", onMotion);
        window.removeEventListener("pointermove", onPointer);
        boxEls.forEach(({ b }) => b.remove());
        scene.traverse((o) => {
          const m = o as InstanceType<typeof THREE.Mesh>;
          m.geometry?.dispose();
          const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
          mats.forEach((x) => x.dispose());
        });
        env.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();

    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  return (
    <div
      className="scene"
      ref={host}
      role="img"
      aria-label={`Ruang ujian tiga dimensi dengan 12 peserta, masing-masing diberi kotak dan skor. Peserta nomor ${FLAGGED} menunduk ke bawah meja, skornya naik melewati ambang ${THR}, dan kotaknya berubah merah setelah 2 detik.`}
    >
      {failed && <img className="scene-fallback" src={fallback} alt="" />}
      <div className="scene-tags" ref={tags} />
      <span className="scene-note">Ilustrasi 3D, skor rekaan</span>
    </div>
  );
}
