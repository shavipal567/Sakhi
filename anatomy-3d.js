import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const MODEL_URL = "./public/models/reproductive.glb";
const META_URL = "./public/models/structures.json";
const CONFIG_URL = "./public/models/model-config.json";
const STAGE_TONE = new THREE.Color("#e4e3dc");
const FRAME_FILL = 0.8;
const FADE_MS = 450;
const DEFAULT_XRAY = 22; // ghost opacity, percent

// Sakhi learning content layered on top of the OrganUI model.
// Description fix: the mesh behind "tubal-ostia" is the *abdominal* ostium (the open outer end of each tube).
const OVERRIDES = {
  "tubal-ostia": { label: "Tubal openings (abdominal)", description: "The opening at the outer end of each uterine tube, next to the ovary, where a released egg enters the tube." }
};
const WHY = {
  body: "Fibroids and adenomyosis are common, treatable causes of heavy or painful periods. Worth raising with a clinician if periods disrupt daily life.",
  cervix: "Cervical screening (Pap or HPV test) checks cells of the cervix. Ask a clinician when it is due for you.",
  ampulla: "Most ectopic pregnancies happen in a uterine tube. One-sided severe pain with a missed period needs urgent care (call 112).",
  "left-ovary": "Cysts are common and often harmless. Very irregular cycles or persistent pelvic pain are worth discussing with a clinician (PCOS is one possibility they may check).",
  "right-ovary": "Cysts are common and often harmless. Very irregular cycles or persistent pelvic pain are worth discussing with a clinician (PCOS is one possibility they may check).",
  "round-ligaments": "Stretching of these ligaments can cause brief, sharp groin or lower-belly pain, especially in pregnancy.",
  "uterine-arteries": "A rich blood supply is why uterine bleeding can be heavy. Soaking a pad or tampon every hour for several hours needs urgent care.",
  fimbriae: "Scarring around the tubes, for example after pelvic infection or endometriosis, can affect how well an egg is picked up. A clinician can advise if you are concerned."
};
const LINKS = [
  ["fundus","body"],["body","lower-segment"],["lower-segment","cervix"],["cervix","vagina"],["body","cornua"],["cornua","isthmus"],["isthmus","ampulla"],
  ["ampulla","infundibulum"],["infundibulum","fimbriae"],["infundibulum","tubal-ostia"],["fimbriae","left-ovary"],["fimbriae","right-ovary"],
  ["ovarian-ligaments","left-ovary"],["ovarian-ligaments","right-ovary"],["ovarian-ligaments","body"],["cervix","internal-os"],["cervix","external-os"],
  ["cervix","cervicovaginal-junction"],["vagina","cervicovaginal-junction"],["uterine-arteries","cervix"],["uterine-veins","uterine-arteries"],
  ["round-ligaments","cornua"],["cardinal-ligaments","cervix"],["uterosacral-ligaments","cervix"],["suspensory-ligaments","left-ovary"],
  ["suspensory-ligaments","right-ovary"],["mesosalpinx","ampulla"],["mesovarium","left-ovary"],["mesovarium","right-ovary"]
];
const PHASES = {
  "Menstrual": { ids: ["fundus","body","cervix"], text: "The uterine lining sheds and leaves through the cervix and vagina. This is a period, usually lasting around 3 to 7 days." },
  "Follicular": { ids: ["left-ovary","right-ovary","body","fundus"], text: "Follicles in the ovaries mature and oestrogen rises. The uterine lining rebuilds and thickens." },
  "Ovulation window": { ids: ["left-ovary","right-ovary","fimbriae","infundibulum","ampulla"], text: "One ovary usually releases an egg. The fimbriae sweep it into the tube, where fertilisation can happen. This is an estimate and not a method of contraception." },
  "Luteal": { ids: ["left-ovary","right-ovary","body","fundus"], text: "The empty follicle makes progesterone, which keeps the lining ready. If there is no pregnancy, hormones fall and the next period begins. PMS symptoms often appear in this phase." }
};

const host = document.querySelector("#sakhiAnatomyCanvas");
if (host) initOrganViewer(host);

async function initOrganViewer(container) {
  const $ = id => document.getElementById(id);
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const status = $("anatomyLoadStatus"), progress = $("anatomyLoading"), progressText = $("anatomyLoadingText"), pill = $("anatomyReadyPill");
  let renderer = null, selectedId = null, hoverId = null, visibility = {}, structures = [], modelConfig = null;
  let currentView = null, interacted = false, interacting = false, tourIndex = -1, tween = null, selCenter = null, explode = 0, ghostOpacity = DEFAULT_XRAY / 100;
  const meshGroups = new Map(), meshToStructure = new WeakMap(), colorById = new Map(), focusSet = new Set();
  const tours = [
    {id:"body", view:"Anterior", title:"The body of the uterus", text:"The main muscular part of the uterus. Its inner lining changes during the menstrual cycle, and a pregnancy can develop inside its cavity."},
    {id:"cervix", view:"Left lateral", title:"The cervix", text:"The lower, narrow part of the uterus. The cervical canal connects the uterine cavity to the vagina."},
    {id:"ampulla", view:"Anterior", title:"The uterine tube", text:"The ampulla is the wider, curved middle part of the uterine tube. Fertilisation most commonly happens here."},
    {id:"left-ovary", view:"Anterior", title:"The ovary", text:"Ovaries contain follicles and produce hormones including oestrogen and progesterone."},
    {id:"fimbriae", view:"Superior", title:"The fimbriae", text:"These finger-like fringes surround the open end of the uterine tube and help guide a released egg into it."}
  ];
  const escapeHtml = t => String(t).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

  try {
    status.textContent = "Loading OrganUI model definition…";
    const [metaResponse, configResponse, glbResponse] = await Promise.all([fetch(META_URL), fetch(CONFIG_URL), fetch(MODEL_URL)]);
    if (!metaResponse.ok || !configResponse.ok || !glbResponse.ok) throw new Error("A required anatomy file could not be loaded. Check that the project is being served from its folder.");
    structures = (await metaResponse.json()).map(s => ({ ...s, ...(OVERRIDES[s.id] || {}) }));
    structures.forEach(s => colorById.set(s.id, s.color));
    modelConfig = await configResponse.json();
    const data = await glbResponse.arrayBuffer();
    if (data.byteLength < 12 || new DataView(data).getUint32(0, true) !== 0x46546c67) throw new Error("The anatomy file is not a valid GLB model.");
    progressText.textContent = "Decoding 27 named anatomical structures…";
    const gltf = await new GLTFLoader().parseAsync(data, "");
    if (!gltf?.scene) throw new Error("The 3D file did not contain a scene.");
    const root = gltf.scene;

    const known = new Set(structures.map(s => s.id));
    const structureId = object => { for (let n = object; n; n = n.parent) { const id = n.userData?.structureId || n.name; if (known.has(id)) return id; } return null; };
    root.traverse(object => {
      if (!object.isMesh) return;
      const id = structureId(object); if (!id) return;
      meshToStructure.set(object, id);
      if (!meshGroups.has(id)) meshGroups.set(id, []);
      const o = object.material;
      // Physical material gives tissue a soft, slightly moist sheen under the studio environment.
      object.material = new THREE.MeshPhysicalMaterial({ color: o?.color || "#ffffff", roughness: 0.58, metalness: 0, clearcoat: 0.18, clearcoatRoughness: 0.55, side: o?.side ?? THREE.FrontSide });
      meshGroups.get(id).push(object);
    });
    const missing = structures.filter(s => !meshGroups.has(s.id)).map(s => s.id);
    if (missing.length) throw new Error("The model is missing expected structures: " + missing.join(", "));

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.domElement.className = "organui-exact-canvas";
    renderer.domElement.setAttribute("aria-hidden", "true");
    container.prepend(renderer.domElement);
    container.tabIndex = 0;
    container.setAttribute("role", "group");
    container.setAttribute("aria-label", "Interactive 3D female reproductive anatomy. Drag to rotate, scroll or pinch to zoom, click a structure to select it. With the keyboard: arrow keys rotate, plus and minus zoom, 0 resets, Escape clears the selection.");

    const stage = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    stage.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    stage.environmentIntensity = 0.35;
    stage.add(new THREE.AmbientLight("#ffffff", 0.55));
    stage.add(new THREE.HemisphereLight("#fffcf3", "#a49b8f", 1.2));
    for (const [position, intensity, color] of [[[-4,6,6],2.4,"#fff5e6"],[[5,1,-4],1.8,"#e1edff"],[[-3,-3,0],0.45,"#ffffff"],[[0,4,-6],1.1,"#ffe9f0"]]) {
      const l = new THREE.DirectionalLight(color, intensity); l.position.set(...position); stage.add(l);
    }
    stage.add(root);
    root.updateMatrixWorld(true);

    const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 100);
    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.enablePan = false; orbit.rotateSpeed = 0.65; orbit.zoomSpeed = 0.8; orbit.autoRotateSpeed = 1.4;
    orbit.enableDamping = !reduced();

    const allMeshes = [...meshGroups.values()].flat();
    const surfacePoints = (meshes, stride = 16) => {
      const pts = [];
      for (const mesh of meshes) {
        mesh.updateWorldMatrix(true, false);
        const p = mesh.geometry.getAttribute("position");
        for (let i = 0; i < p.count; i += stride) pts.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld));
      }
      return pts;
    };
    const points = surfacePoints(allMeshes);
    const box = new THREE.Box3().setFromObject(root);
    const center = new THREE.Box3().setFromPoints(points).getCenter(new THREE.Vector3());
    const radius = box.getSize(new THREE.Vector3()).length() / 2;
    const framing = new Map(modelConfig.views.map(entry => {
      const subset = entry.structureIds?.flatMap(id => meshGroups.get(id) || []);
      const framed = subset?.length ? surfacePoints(subset) : points;
      const target = subset?.length ? new THREE.Box3().setFromPoints(framed).getCenter(new THREE.Vector3()) : center;
      return [entry.name, { entry, framed, target }];
    }));
    camera.near = radius / 200; camera.far = radius * 20;
    orbit.minDistance = radius * 0.3; // allows close-ups of small structures
    orbit.maxDistance = radius * 6;

    // Soft contact shadow under the model gives depth without a shadow-map pass.
    const sc = document.createElement("canvas"); sc.width = sc.height = 128;
    const sg = sc.getContext("2d"), grad = sg.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(70,40,55,.30)"); grad.addColorStop(1, "rgba(70,40,55,0)");
    sg.fillStyle = grad; sg.fillRect(0, 0, 128, 128);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.2, radius * 2.2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.set(center.x, box.min.y - radius * 0.12, center.z); shadow.renderOrder = -1;
    stage.add(shadow);

    // ---- exploded view: every mesh moves away from the model centre, in proportion to its distance
    for (const m of allMeshes) {
      m.userData.base = m.position.clone();
      m.userData.c = new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3());
      m.userData.inv = new THREE.Matrix3().setFromMatrix4(m.parent.matrixWorld).invert();
    }
    const off = new THREE.Vector3();
    const setExplode = value => {
      explode = value;
      for (const m of allMeshes) {
        off.copy(m.userData.c).sub(center).multiplyScalar(value * 1.1).applyMatrix3(m.userData.inv);
        m.position.copy(m.userData.base).add(off);
      }
      shadow.material.opacity = 1 - value * 0.4;
      updateSelCenter(); render();
    };

    const fades = new Map();
    let dirty = true, frame = 0;
    const render = () => { dirty = true; };
    const pin = Object.assign(document.createElement("div"), { className: "organui-pin", hidden: true });
    const hoverTag = Object.assign(document.createElement("div"), { className: "organui-hover-tag", hidden: true });
    const live = Object.assign(document.createElement("div"), { className: "sr-only" });
    live.setAttribute("aria-live", "polite");
    container.append(pin, hoverTag, live);
    const v3 = new THREE.Vector3(), qTmp = new THREE.Quaternion(), dA = new THREE.Vector3(), dB = new THREE.Vector3(), dC = new THREE.Vector3();

    const placePin = () => {
      if (!selCenter || !selectedId || visibility[selectedId] === false || focusSet.size) { pin.hidden = true; return; }
      v3.copy(selCenter).project(camera);
      pin.style.transform = `translate(${(v3.x * 0.5 + 0.5) * container.clientWidth}px,${(-v3.y * 0.5 + 0.5) * container.clientHeight}px)`;
      pin.hidden = v3.z > 1;
    };
    const tick = now => {
      if (tween) {
        const t = Math.min(1, (now - tween.start) / tween.ms), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        orbit.target.lerpVectors(tween.fromT, tween.toT, e);
        // Rotate around the target instead of cutting a straight line through the model.
        qTmp.identity().slerp(tween.q, e);
        dC.copy(tween.dirFrom).applyQuaternion(qTmp).multiplyScalar(THREE.MathUtils.lerp(tween.lenFrom, tween.lenTo, e));
        camera.position.copy(orbit.target).add(dC);
        if (t === 1) tween = null;
        dirty = true;
      }
      for (const [material, fade] of fades) {
        const t = Math.min(1, (now - fade.start) / FADE_MS);
        material.color.lerpColors(fade.from, fade.to, t * (2 - t));
        if (t === 1) fades.delete(material);
        dirty = true;
      }
      if (orbit.update() || dirty) { renderer.render(stage, camera); placePin(); dirty = false; }
      frame = requestAnimationFrame(tick);
    };

    const fitDistance = (sampled, focus, direction, fov, aspect) => {
      const forward = direction.clone().normalize();
      const right = new THREE.Vector3(0, 1, 0).cross(forward);
      if (right.lengthSq() < 1e-8) right.set(1, 0, 0);
      right.normalize();
      const up = forward.clone().cross(right).normalize();
      const tanV = Math.tan(fov * Math.PI / 360) * FRAME_FILL, tanH = tanV * aspect, o = new THREE.Vector3();
      let distance = 0;
      for (const p of sampled) { o.subVectors(p, focus); distance = Math.max(distance, o.dot(forward) + Math.max(Math.abs(o.dot(right)) / tanH, Math.abs(o.dot(up)) / tanV)); }
      return distance;
    };
    const flyCamera = (pos, target, instant) => {
      if (instant || reduced()) { orbit.target.copy(target); camera.position.copy(pos); camera.lookAt(target); orbit.update(); render(); return; }
      const from = camera.position.clone().sub(orbit.target), to = pos.clone().sub(target);
      dA.copy(from).normalize(); dB.copy(to).normalize();
      tween = { start: performance.now(), ms: 700, fromT: orbit.target.clone(), toT: target.clone(), dirFrom: dA.clone(), lenFrom: from.length(), lenTo: to.length(), q: new THREE.Quaternion().setFromUnitVectors(dA, dB) };
    };
    const VIEW_CAPTION = { "Anterior": "ANTERIOR · FRONT VIEW", "Superior": "SUPERIOR · TOP VIEW", "Left lateral": "LEFT LATERAL · SIDE VIEW" };
    const updateViewButtons = () => {
      document.querySelectorAll("[data-organui-view]").forEach(b => b.classList.toggle("active", b.dataset.organuiView === currentView));
      const cap = document.querySelector(".organui-model-stage-top span"); if (cap) cap.textContent = currentView ? (VIEW_CAPTION[currentView] || currentView.toUpperCase()) : "FREE ROTATION";
    };
    const setView = (name, instant = false) => {
      const t = framing.get(name) || framing.values().next().value; if (!t) return;
      const dir = new THREE.Vector3(...t.entry.direction).normalize();
      const dist = Math.min(orbit.maxDistance, Math.max(orbit.minDistance, fitDistance(t.framed, t.target, dir, camera.fov, camera.aspect)));
      flyCamera(dir.multiplyScalar(dist).add(t.target), t.target, instant);
      currentView = t.entry.name; updateViewButtons(); render();
    };
    // Fly the camera in on one structure, keeping the current viewing direction.
    const focusOn = id => {
      const pts = surfacePoints(meshGroups.get(id) || [], 4); if (!pts.length) return;
      const c = new THREE.Box3().setFromPoints(pts).getCenter(new THREE.Vector3());
      const dir = camera.position.clone().sub(orbit.target).normalize();
      const d = Math.min(orbit.maxDistance, Math.max(orbit.minDistance, fitDistance(pts, c, dir, camera.fov, camera.aspect) * 1.35));
      flyCamera(dir.multiplyScalar(d).add(c), c); currentView = null; updateViewButtons();
    };

    const resize = () => {
      const w = Math.max(1, container.clientWidth), h = Math.max(1, container.clientHeight), aspect = w / h, changed = Math.abs(aspect - camera.aspect) > 1e-6;
      renderer.setSize(w, h, false); camera.aspect = aspect; camera.updateProjectionMatrix();
      if (changed && currentView) setView(currentView, true);
      render();
    };
    const resizeObserver = new ResizeObserver(resize); resizeObserver.observe(container);
    camera.aspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
    renderer.setSize(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight), false);
    camera.updateProjectionMatrix();
    setView(modelConfig.defaultView, true);

    // ---- picking and hover
    const pickVisibleMesh = hits => {
      const visible = hits.map(h => h.object).filter(o => { if (!o.isMesh) return false; for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; });
      return visible.find(m => !m.material.transparent || m.material.opacity >= 1) || visible[0];
    };
    const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2(), down = new THREE.Vector2(), dom = renderer.domElement;
    const pick = event => {
      const r = dom.getBoundingClientRect();
      raycaster.setFromCamera(ndc.set(((event.clientX - r.left) / r.width) * 2 - 1, -((event.clientY - r.top) / r.height) * 2 + 1), camera);
      const m = pickVisibleMesh(raycaster.intersectObjects(allMeshes, false));
      return m && meshToStructure.get(m);
    };
    const dismissHint = () => { if (!interacted) { interacted = true; document.querySelector(".organui-model-hint")?.classList.add("dismissed"); } };
    dom.addEventListener("pointerdown", e => down.set(e.clientX, e.clientY));
    dom.addEventListener("pointerup", e => {
      if (down.distanceTo(new THREE.Vector2(e.clientX, e.clientY)) > 4) return;
      const id = pick(e); if (id) selectStructure(id, false);
      dismissHint();
    });
    const refreshGlow = id => {
      for (const m of meshGroups.get(id) || []) {
        const st = m.material.userData.state, on = st === "selected", hov = id === hoverId && st !== "ghosted";
        m.material.emissive.set(on || hov ? colorById.get(id) : "#000000");
        m.material.emissiveIntensity = on ? 0.35 : hov ? 0.18 : 0;
      }
      render();
    };
    const setHover = id => {
      if (id === hoverId) return;
      const prev = hoverId; hoverId = id;
      if (prev) refreshGlow(prev);
      if (id) refreshGlow(id);
      dom.style.cursor = id ? "pointer" : "";
      if (!id) hoverTag.hidden = true;
    };
    let hoverBusy = false, lastMove = null;
    dom.addEventListener("pointermove", e => {
      if (e.pointerType === "touch" || interacting) return;
      lastMove = e; if (hoverBusy) return; hoverBusy = true;
      setTimeout(() => { // throttled: raycasting a 4 MB mesh on every move would be wasteful
        hoverBusy = false; if (!lastMove || interacting) return;
        const id = pick(lastMove); setHover(id);
        if (id) { const r = dom.getBoundingClientRect(); hoverTag.textContent = structures.find(s => s.id === id)?.label || ""; hoverTag.style.transform = `translate(${lastMove.clientX - r.left + 14}px,${lastMove.clientY - r.top + 14}px)`; hoverTag.hidden = false; }
      }, 50);
    });
    dom.addEventListener("pointerleave", () => { lastMove = null; setHover(null); });
    let lastRotation = camera.quaternion.clone();
    orbit.addEventListener("start", () => { interacting = true; tween = null; if (orbit.autoRotate) setSpin(false); });
    orbit.addEventListener("end", () => interacting = false);
    orbit.addEventListener("change", () => {
      if (interacting) { interacted = true; if (1 - Math.abs(lastRotation.dot(camera.quaternion)) > 1e-10) { currentView = null; updateViewButtons(); } }
      lastRotation.copy(camera.quaternion); dismissHint(); render();
    });
    dom.addEventListener("webglcontextlost", e => { e.preventDefault(); throw new Error("WebGL context was lost. Try reloading the anatomy explorer."); });

    // ---- painting: single selection, or a multi-structure focus set (cycle phases)
    const ghosts = new Map();
    const paint = (id, shown) => {
      const translucent = new Set(modelConfig.translucentIds || []);
      for (const [key, list] of meshGroups) {
        const color = colorById.get(key);
        const state = focusSet.size ? (focusSet.has(key) ? "selected" : "ghosted") : !id ? "normal" : key === id ? "selected" : "ghosted";
        const gk = `${color}/${STAGE_TONE.getHexString()}`;
        let ghost = ghosts.get(gk); if (!ghost) { ghost = new THREE.Color(color).lerp(STAGE_TONE, 0.5); ghosts.set(gk, ghost); }
        for (const mesh of list) {
          const m = mesh.material;
          mesh.visible = shown[key] !== false;
          const target = state === "ghosted" ? ghost : new THREE.Color(color);
          const fade = !reduced() && m.userData.state === state && !m.color.equals(target);
          if (!fade) { fades.delete(m); m.color.copy(target); }
          else if (!fades.get(m)?.to.equals(target)) fades.set(m, { from: m.color.clone(), to: target.clone(), start: performance.now() });
          m.userData.state = state;
          const clear = state === "normal" && translucent.has(key) ? 0.3 : 1;
          m.transparent = state === "ghosted" || clear < 1;
          m.opacity = state === "ghosted" ? ghostOpacity : clear;
          m.depthWrite = state !== "ghosted" && clear === 1;
          m.needsUpdate = true;
        }
        refreshGlow(key);
      }
      updateVisibleCount(); render();
    };

    visibility = Object.fromEntries((modelConfig.hiddenIds || []).map(id => [id, false]));
    const engine = {
      zoom(f) { const o = camera.position.clone().sub(orbit.target); o.setLength(Math.min(orbit.maxDistance, Math.max(orbit.minDistance, o.length() * f))); camera.position.copy(orbit.target).add(o); orbit.update(); render(); },
      rotate(az, polar = 0) { const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(orbit.target)); s.theta += az; s.phi += polar; s.makeSafe(); camera.position.copy(orbit.target).add(new THREE.Vector3().setFromSpherical(s)); orbit.update(); currentView = null; updateViewButtons(); render(); },
      restore() { visibility = {}; paint(selectedId, visibility); },
      isolate() { if (!selectedId) return; visibility = Object.fromEntries(structures.filter(s => s.id !== selectedId).map(s => [s.id, false])); paint(selectedId, visibility); },
      hideSelected() {
        if (!selectedId) return; visibility[selectedId] = false;
        const next = structures.find(s => visibility[s.id] !== false);
        selectedId = next?.id || null; if (next) showSelection(next.id); paint(selectedId, visibility);
      }
    };

    // ---- UI state
    function updateSelCenter() {
      selCenter = null; if (!selectedId) return;
      const pts = surfacePoints(meshGroups.get(selectedId) || [], 6); if (!pts.length) return;
      const c = new THREE.Box3().setFromPoints(pts).getCenter(new THREE.Vector3());
      selCenter = pts.reduce((b, p) => p.distanceToSquared(c) < b.distanceToSquared(c) ? p : b, pts[0]); // nearest surface point, so the pin sits on the tissue
    }
    function updateVisibleCount() {
      const n = structures.filter(s => visibility[s.id] !== false).length;
      $("anatomyVisibleCount").textContent = `${n} / ${structures.length} structures visible`;
      document.querySelectorAll("[data-group]").forEach(b => {
        const ids = structures.filter(s => s.group === b.dataset.group), on = ids.filter(s => visibility[s.id] !== false).length;
        b.setAttribute("aria-pressed", on > 0); b.classList.toggle("partial", on > 0 && on < ids.length);
      });
    }
    const setDetails = (group, name, text, color) => {
      $("anatomySelectedGroup").textContent = group; $("anatomySelectedName").textContent = name; $("anatomySelectedText").textContent = text; $("anatomySelectedColor").style.background = color;
    };
    function renderRelated(id) {
      const rel = $("anatomyRelated"), why = $("anatomyWhy"); if (!rel || !why) return;
      const ids = [...new Set(LINKS.filter(l => l.includes(id)).map(l => l.find(x => x !== id)))];
      rel.hidden = !ids.length;
      rel.innerHTML = ids.length ? `<span class="organui-mini-label">CONNECTED TO</span><div>${ids.map(r => `<button type="button" class="organui-chip" data-related="${r}"><i style="background:${colorById.get(r)}"></i>${escapeHtml(structures.find(s => s.id === r).label)}</button>`).join("")}</div>` : "";
      why.hidden = !WHY[id];
      why.innerHTML = WHY[id] ? `<span class="organui-mini-label">GOOD TO KNOW</span><p>${escapeHtml(WHY[id])}</p><small>Educational information, not a diagnosis.</small>` : "";
    }
    function clearFocus() { focusSet.clear(); const sel = $("anatomyPhase"); if (sel) sel.value = "off"; const n = $("anatomyPhaseNote"); if (n) n.hidden = true; }
    function showSelection(id, fly = false) {
      clearFocus(); selectedId = id;
      const s = structures.find(x => x.id === id); if (!s) return;
      setDetails(s.group.toUpperCase(), s.label, s.description, s.color);
      $("anatomyFloatingLabel").textContent = s.label; $("anatomyFloatingLabel").hidden = false;
      document.querySelectorAll("[data-structure-id]").forEach(b => b.classList.toggle("active", b.dataset.structureId === id));
      renderRelated(id); live.textContent = `${s.label}. ${s.description}`;
      paint(selectedId, visibility); updateSelCenter();
      if (fly) focusOn(id);
    }
    function selectStructure(id, fly = true) { if (visibility[id] === false) visibility[id] = true; showSelection(id, fly); }
    function showDefaultDetails() {
      setDetails("SELECT A PART", "Explore the model", "Click any structure in the 3D model or choose a name from the anatomy index to highlight it and learn its function.", "#c47c86");
      $("anatomyFloatingLabel").hidden = true; $("anatomyRelated").hidden = true; $("anatomyWhy").hidden = true;
      document.querySelectorAll("[data-structure-id]").forEach(b => b.classList.remove("active"));
    }
    function clearSelection() { selectedId = null; selCenter = null; clearFocus(); showDefaultDetails(); paint(null, visibility); }

    // cycle phase highlight, optionally from the user's own Sakhi logs (same rules as Sakhi Insights)
    function myPhase() {
      let s; try { s = JSON.parse(localStorage.getItem("sakhi2_v1") || "{}"); } catch { s = {}; }
      const starts = (s.periods || []).map(p => p.start).filter(Boolean).sort(); if (!starts.length) return null;
      const t = x => new Date(x + "T12:00:00").getTime(), gaps = starts.slice(1).map((x, i) => Math.round((t(x) - t(starts[i])) / 864e5));
      const L = gaps.length ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : 28, day = Math.floor((Date.now() - t(starts.at(-1))) / 864e5) + 1;
      if (day < 1) return null;
      const d = Math.min(day, L);
      return { day, L, name: d <= 5 ? "Menstrual" : d < L - 16 ? "Follicular" : d <= L - 12 ? "Ovulation window" : "Luteal" };
    }
    function applyPhase(value) {
      const note = $("anatomyPhaseNote");
      if (value === "off") { clearSelection(); return; }
      let name = value, extra = "";
      if (value === "current") {
        const m = myPhase();
        if (!m) { clearSelection(); note.hidden = false; note.textContent = "Log a period in Sakhi (or load sample data in Sakhi Insights) to see your own phase here."; $("anatomyPhase").value = "current"; return; }
        name = m.name; extra = `You are on day ${m.day} of a roughly ${m.L}-day cycle (an estimate from your logs).${m.day > m.L ? " Your usual cycle length has passed, so your next period may be due." : ""} `;
      }
      const ph = PHASES[name]; if (!ph) return;
      selectedId = null; selCenter = null; focusSet.clear(); ph.ids.forEach(id => { focusSet.add(id); visibility[id] = true; });
      document.querySelectorAll("[data-structure-id]").forEach(b => b.classList.remove("active"));
      $("anatomyFloatingLabel").hidden = true; $("anatomyRelated").hidden = true; $("anatomyWhy").hidden = true;
      setDetails("CYCLE PHASE", name, extra + ph.text + " Cycles vary from person to person.", "#a95c7b");
      note.hidden = false; note.textContent = "Highlighted: " + ph.ids.map(id => structures.find(s => s.id === id).label).join(", ") + ".";
      live.textContent = `${name} phase. ${ph.text}`;
      paint(null, visibility);
    }

    function setSpin(on) { orbit.autoRotate = on && !reduced(); const b = document.querySelector('[data-organui-action="spin"]'); if (b) { b.setAttribute("aria-pressed", orbit.autoRotate); b.classList.toggle("active", orbit.autoRotate); } if (orbit.autoRotate) { currentView = null; updateViewButtons(); } }
    function snapshot() {
      renderer.render(stage, camera); // render and copy in the same task so the buffer is still valid
      const src = dom, c = document.createElement("canvas"); c.width = src.width; c.height = src.height;
      const g = c.getContext("2d"), pad = Math.round(c.width * 0.025), fs = Math.max(11, Math.round(c.width / 75));
      g.fillStyle = "#f8f5f0"; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0);
      g.fillStyle = "#6b5260"; g.font = `${fs}px sans-serif`;
      const words = `Sakhi anatomy explorer. ${modelConfig.attribution.credit} Educational, not diagnostic.`.split(" "), lines = []; let line = "";
      for (const w of words) { if (g.measureText(line + " " + w).width > c.width - pad * 2) { lines.push(line); line = w; } else line = line ? line + " " + w : w; }
      lines.push(line);
      lines.forEach((l, i) => g.fillText(l, pad, c.height - pad - (lines.length - 1 - i) * fs * 1.35));
      c.toBlob(b => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "sakhi-anatomy.png"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, "image/png");
    }
    function resetAll() {
      setSpin(false); explode = 0; $("anatomyExplode").value = 0; setExplode(0);
      ghostOpacity = DEFAULT_XRAY / 100; $("anatomyXray").value = DEFAULT_XRAY;
      visibility = Object.fromEntries((modelConfig.hiddenIds || []).map(id => [id, false]));
      clearSelection(); setView(modelConfig.defaultView); setTour(-1);
    }
    function setTour(index) {
      if (index < 0 || index >= tours.length) {
        tourIndex = -1;
        $("organuiTourTitle").textContent = "Explore at your own pace";
        $("organuiTourText").textContent = "Choose any structure in the model or the anatomy index. You can rotate, zoom, isolate a part or restore the full view.";
        $("organuiTourCount").textContent = "5 guided stops"; $("organuiTourBack").disabled = true; $("organuiTourNext").textContent = "Start tour →"; return;
      }
      tourIndex = index; const stop = tours[index];
      visibility = {};
      if (stop.id === "left-ovary") visibility = Object.fromEntries(structures.filter(s => s.id !== stop.id).map(s => [s.id, false]));
      selectStructure(stop.id, false); setView(stop.view);
      $("organuiTourTitle").textContent = stop.title; $("organuiTourText").textContent = stop.text;
      $("organuiTourCount").textContent = `STOP ${index + 1} OF ${tours.length}`; $("organuiTourBack").disabled = index === 0;
      $("organuiTourNext").textContent = index === tours.length - 1 ? "Finish tour" : "Next stop →";
      paint(selectedId, visibility);
    }
    function buildIndex() {
      const list = $("anatomyStructureList"), groups = [...new Set(structures.map(s => s.group))];
      list.innerHTML = groups.map(g => `<section class="organui-structure-group"><h4 class="organui-group-heading">${escapeHtml(g)}</h4>${structures.filter(s => s.group === g).map(s =>
        `<button type="button" class="organui-structure-row" data-structure-id="${s.id}"><span class="organui-row-name"><i class="organui-row-dot" style="background:${s.color}"></i>${escapeHtml(s.label)}</span><span class="organui-row-eye">↗</span></button>`).join("")}</section>`).join("");
      list.addEventListener("click", e => { const b = e.target.closest("[data-structure-id]"); if (b) selectStructure(b.dataset.structureId, true); });
      $("anatomySearch").addEventListener("input", e => {
        const q = e.target.value.toLowerCase().trim();
        list.querySelectorAll("[data-structure-id]").forEach(b => b.hidden = !b.textContent.toLowerCase().includes(q));
        list.querySelectorAll(".organui-structure-group").forEach(g => g.hidden = !g.querySelector("[data-structure-id]:not([hidden])"));
      });
      $("anatomyGroupChips").innerHTML = groups.map(g => `<button type="button" class="organui-chip" data-group="${escapeHtml(g)}" aria-pressed="true">${escapeHtml(g)}</button>`).join("");
      $("anatomyGroupChips").addEventListener("click", e => {
        const b = e.target.closest("[data-group]"); if (!b) return;
        const ids = structures.filter(s => s.group === b.dataset.group).map(s => s.id), allOn = ids.every(id => visibility[id] !== false);
        ids.forEach(id => visibility[id] = !allOn); paint(selectedId, visibility);
      });
      $("anatomyRelated").addEventListener("click", e => { const b = e.target.closest("[data-related]"); if (b) selectStructure(b.dataset.related, true); });
    }

    buildIndex(); showDefaultDetails(); updateVisibleCount(); paint(null, visibility);
    status.textContent = "Model ready · 27 selectable structures · 45 mesh parts";
    pill.textContent = "● MODEL READY"; pill.classList.add("ready"); progress.classList.add("done");
    document.querySelectorAll("[data-organui-view],[data-organui-action],#organuiTourBack,#organuiTourNext,.organui-lab input,.organui-lab select").forEach(b => b.disabled = false);
    if (reduced()) document.querySelector('[data-organui-action="spin"]')?.setAttribute("disabled", "");
    document.querySelectorAll("[data-organui-view]").forEach(b => b.addEventListener("click", () => setView(b.dataset.organuiView)));
    document.querySelectorAll("[data-organui-action]").forEach(b => b.addEventListener("click", () => {
      const a = b.dataset.organuiAction;
      if (a === "zoom-in") engine.zoom(0.85); if (a === "zoom-out") engine.zoom(1.18);
      if (a === "reset") resetAll(); if (a === "restore") engine.restore(); if (a === "isolate") engine.isolate(); if (a === "hide") engine.hideSelected();
      if (a === "spin") setSpin(!orbit.autoRotate); if (a === "snapshot") snapshot();
    }));
    $("anatomyExplode").addEventListener("input", e => setExplode(e.target.value / 100));
    $("anatomyXray").addEventListener("input", e => { ghostOpacity = e.target.value / 100; paint(selectedId, visibility); });
    $("anatomyPhase").addEventListener("change", e => applyPhase(e.target.value));
    $("organuiTourBack").addEventListener("click", () => setTour(tourIndex - 1));
    $("organuiTourNext").addEventListener("click", () => setTour(tourIndex < 0 ? 0 : tourIndex + 1));
    container.addEventListener("keydown", e => {
      if (e.target !== container) return;
      const k = e.key, map = { ArrowLeft: () => engine.rotate(-0.2), ArrowRight: () => engine.rotate(0.2), ArrowUp: () => engine.rotate(0, -0.15), ArrowDown: () => engine.rotate(0, 0.15),
        "+": () => engine.zoom(0.85), "=": () => engine.zoom(0.85), "-": () => engine.zoom(1.18), "0": resetAll, Escape: clearSelection };
      if (map[k]) { e.preventDefault(); tween = null; map[k](); }
    });
    const a = modelConfig.attribution;
    $("anatomyCredit").innerHTML = `<a href="${a.source}" target="_blank" rel="noopener noreferrer">${escapeHtml(a.credit)}</a> · <a href="${a.licenseUrl}" target="_blank" rel="noopener noreferrer">${escapeHtml(a.license)}</a>`;
    frame = requestAnimationFrame(tick);
    window.addEventListener("pagehide", () => {
      cancelAnimationFrame(frame); resizeObserver.disconnect(); orbit.dispose(); pmrem.dispose(); renderer.dispose(); renderer.domElement.remove();
    }, { once: true });
  } catch (error) {
    console.error(error);
    status.textContent = error.message || "The 3D anatomy could not be loaded.";
    pill.textContent = "● MODEL UNAVAILABLE"; pill.classList.add("error");
    progress.innerHTML = `<b>3D model unavailable</b><span>${escapeHtml(error.message || "Check the project files and reload.")}</span>`;
  }
}
