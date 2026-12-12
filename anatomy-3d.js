import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const MODEL_URL = "./public/models/reproductive.glb";
const META_URL = "./public/models/structures.json";
const CONFIG_URL = "./public/models/model-config.json";
const STAGE_TONE = new THREE.Color("#e4e3dc");
const FRAME_FILL = 0.8;
const FADE_MS = 450;

const host = document.querySelector("#sakhiAnatomyCanvas");
if (host) initOrganViewer(host);

async function initOrganViewer(container) {
  const $ = id => document.getElementById(id);
  const status = $("anatomyLoadStatus");
  const progress = $("anatomyLoading");
  const progressText = $("anatomyLoadingText");
  const pill = $("anatomyReadyPill");
  let sceneModel = null;
  let renderer = null;
  let engine = null;
  let selectedId = null;
  let visibility = {};
  let structures = [];
  let modelConfig = null;
  let meshGroups = new Map();
  let meshToStructure = new WeakMap();
  let currentView = null;
  let interacted = false;
  let tourIndex = -1;

  const tours = [
    {id:"body", view:"Anterior", title:"The body of the uterus", text:"The main muscular part of the uterus. Its inner lining changes during the menstrual cycle, and a pregnancy can develop inside its cavity."},
    {id:"cervix", view:"Left lateral", title:"The cervix", text:"The lower, narrow part of the uterus. The cervical canal connects the uterine cavity to the vagina."},
    {id:"ampulla", view:"Anterior", title:"The uterine tube", text:"The ampulla is the wider, curved middle part of the uterine tube. Fertilisation most commonly happens here."},
    {id:"left-ovary", view:"Anterior", title:"The ovary", text:"Ovaries contain follicles and produce hormones including oestrogen and progesterone."},
    {id:"fimbriae", view:"Superior", title:"The fimbriae", text:"These finger-like fringes surround the open end of the uterine tube and help guide a released egg into it."}
  ];

  try {
    status.textContent = "Loading OrganUI model definition…";
    const [metaResponse, configResponse, glbResponse] = await Promise.all([
      fetch(META_URL), fetch(CONFIG_URL), fetch(MODEL_URL)
    ]);
    if (!metaResponse.ok || !configResponse.ok || !glbResponse.ok) {
      throw new Error("A required anatomy file could not be loaded. Check that the project is being served from its folder.");
    }
    structures = await metaResponse.json();
    modelConfig = await configResponse.json();
    const data = await glbResponse.arrayBuffer();
    if (data.byteLength < 12 || new DataView(data).getUint32(0,true) !== 0x46546c67) {
      throw new Error("The anatomy file is not a valid GLB model.");
    }
    progressText.textContent = "Decoding 27 named anatomical structures…";
    sceneModel = await new GLTFLoader().parseAsync(data, "");
    if (!sceneModel?.scene) throw new Error("The 3D file did not contain a scene.");
    const root = sceneModel.scene;

    const known = new Set(structures.map(s=>s.id));
    const structureId = object => {
      for (let node=object; node; node=node.parent) {
        const id=node.userData?.structureId || node.name;
        if (known.has(id)) return id;
      }
      return null;
    };

    root.traverse(object => {
      if (!object.isMesh) return;
      const id=structureId(object);
      if (!id) return;
      meshToStructure.set(object,id);
      if (!meshGroups.has(id)) meshGroups.set(id,[]);
      const original=object.material;
      object.material = original?.isMeshStandardMaterial
        ? original.clone()
        : new THREE.MeshStandardMaterial();
      meshGroups.get(id).push(object);
    });

    const found=new Set(meshGroups.keys());
    const missing=structures.filter(s=>!found.has(s.id)).map(s=>s.id);
    if (missing.length) throw new Error("The model is missing expected structures: "+missing.join(", "));

    // OrganUI's renderer: transparent stage canvas, soft anatomical lighting.
    renderer = new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:"low-power"});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
    renderer.domElement.className="organui-exact-canvas";
    renderer.domElement.setAttribute("aria-label","Interactive 3D female reproductive anatomy. Drag to rotate, scroll or pinch to zoom, and click a structure to select it.");
    container.prepend(renderer.domElement);

    const stage=new THREE.Scene();
    stage.add(new THREE.AmbientLight("#ffffff",0.8));
    stage.add(new THREE.HemisphereLight("#fffcf3","#a49b8f",1.6));
    const lights=[
      [[-4,6,6],2.6,"#fff5e6"],
      [[5,1,-4],1.8,"#e1edff"],
      [[-3,-3,0],0.45,"#ffffff"]
    ];
    for (const [position,intensity,color] of lights) {
      const light=new THREE.DirectionalLight(color,intensity);
      light.position.set(...position);
      stage.add(light);
    }
    stage.add(root);

    const camera=new THREE.PerspectiveCamera(34,1,0.05,100);
    const orbit=new OrbitControls(camera,renderer.domElement);
    orbit.enablePan=false;
    orbit.rotateSpeed=0.65;
    orbit.zoomSpeed=0.8;
    orbit.enableDamping=!matchMedia("(prefers-reduced-motion: reduce)").matches;

    const allMeshes=[...meshGroups.values()].flat();
    const surfacePoints=(meshes,stride=16)=>{
      const points=[];
      for (const mesh of meshes) {
        mesh.updateWorldMatrix(true,false);
        const position=mesh.geometry.getAttribute("position");
        for(let i=0;i<position.count;i+=stride) {
          points.push(new THREE.Vector3().fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld));
        }
      }
      return points;
    };
    const points=surfacePoints(allMeshes);
    const center=new THREE.Box3().setFromPoints(points).getCenter(new THREE.Vector3());
    const radius=new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3()).length()/2;
    const framing=new Map(modelConfig.views.map(entry=>{
      const subset=entry.structureIds?.flatMap(id=>meshGroups.get(id)||[]);
      const framed=subset?.length?surfacePoints(subset):points;
      const target=subset?.length?new THREE.Box3().setFromPoints(framed).getCenter(new THREE.Vector3()):center;
      return [entry.name,{entry,framed,target}];
    }));
    const closest=Math.min(radius,...[...framing.values()].map(({framed})=>
      new THREE.Box3().setFromPoints(framed).getSize(new THREE.Vector3()).length()/2));
    camera.near=closest/100;
    camera.far=radius*20;
    orbit.minDistance=closest*1.25;
    orbit.maxDistance=radius*6;

    const fades=new Map();
    let dirty=true;
    const render=()=>{dirty=true;};
    let frame=0;
    const tick=now=>{
      for(const [material,fade] of fades) {
        const t=Math.min(1,(now-fade.start)/FADE_MS);
        material.color.lerpColors(fade.from,fade.to,t*(2-t));
        if(t===1) fades.delete(material);
        dirty=true;
      }
      if(orbit.update()||dirty) {
        renderer.render(stage,camera);
        dirty=false;
      }
      frame=requestAnimationFrame(tick);
    };

    const fitDistance=(sampled,focus,direction,fov,aspect)=>{
      const forward=direction.clone().normalize();
      const right=new THREE.Vector3(0,1,0).cross(forward);
      if(right.lengthSq()<1e-8) right.set(1,0,0);
      right.normalize();
      const up=forward.clone().cross(right).normalize();
      const tanV=Math.tan(fov*Math.PI/360)*FRAME_FILL;
      const tanH=tanV*aspect;
      const offset=new THREE.Vector3();
      let distance=0;
      for(const point of sampled) {
        offset.subVectors(point,focus);
        distance=Math.max(distance,offset.dot(forward)+Math.max(
          Math.abs(offset.dot(right))/tanH,Math.abs(offset.dot(up))/tanV
        ));
      }
      return distance;
    };
    const setView=name=>{
      const target=framing.get(name)||framing.values().next().value;
      if(!target)return;
      orbit.reset();
      const direction=new THREE.Vector3(...target.entry.direction).normalize();
      const distance=Math.min(orbit.maxDistance,Math.max(orbit.minDistance,
        fitDistance(target.framed,target.target,direction,camera.fov,camera.aspect)));
      orbit.target.copy(target.target);
      camera.position.copy(direction).multiplyScalar(distance).add(target.target);
      camera.lookAt(target.target);
      orbit.update();
      currentView=target.entry.name;
      updateViewButtons();
      render();
    };

    const resize=()=>{
      // The anatomy tab can be hidden at first page load. Use a safe temporary
      // aspect until its panel becomes visible; ResizeObserver refits it then.
      const width=Math.max(1,container.clientWidth),height=Math.max(1,container.clientHeight);
      const aspect=width/height;
      const changed=Math.abs(aspect-camera.aspect)>1e-6;
      renderer.setSize(width,height,false);
      camera.aspect=aspect;
      camera.updateProjectionMatrix();
      if(changed&&currentView)setView(currentView);
      render();
    };
    const resizeObserver=new ResizeObserver(resize);
    resizeObserver.observe(container);
    camera.aspect=Math.max(1,container.clientWidth)/Math.max(1,container.clientHeight);
    renderer.setSize(Math.max(1,container.clientWidth),Math.max(1,container.clientHeight),false);
    camera.updateProjectionMatrix();
    setView(modelConfig.defaultView);

    const pickVisibleMesh=hits=>{
      const visible=hits.map(hit=>hit.object).filter(object=>{
        if(!object.isMesh)return false;
        for(let parent=object;parent;parent=parent.parent)if(!parent.visible)return false;
        return true;
      });
      return visible.find(mesh=>!mesh.material.transparent||mesh.material.opacity>=1)||visible[0];
    };
    const raycaster=new THREE.Raycaster();
    const down=new THREE.Vector2();
    renderer.domElement.addEventListener("pointerdown",event=>down.set(event.clientX,event.clientY));
    renderer.domElement.addEventListener("pointerup",event=>{
      if(down.distanceTo(new THREE.Vector2(event.clientX,event.clientY))>4)return;
      const rect=renderer.domElement.getBoundingClientRect();
      raycaster.setFromCamera(new THREE.Vector2(
        ((event.clientX-rect.left)/rect.width)*2-1,
        -((event.clientY-rect.top)/rect.height)*2+1
      ),camera);
      const hits=raycaster.intersectObjects(allMeshes,false);
      const mesh=pickVisibleMesh(hits);
      const id=mesh&&meshToStructure.get(mesh);
      if(id)selectStructure(id);
      if(!interacted) {
        interacted=true;
        document.querySelector(".organui-stage-hint")?.classList.add("dismissed");
      }
    });
    let interacting=false;
    const lastRotation=camera.quaternion.clone();
    orbit.addEventListener("start",()=>interacting=true);
    orbit.addEventListener("end",()=>interacting=false);
    orbit.addEventListener("change",()=>{
      if(interacting) {
        interacted=true;
        if(1-Math.abs(lastRotation.dot(camera.quaternion))>1e-10) {
          currentView=null;
          updateViewButtons();
        }
      }
      lastRotation.copy(camera.quaternion);
      if(!interacted) {
        interacted=true;
        document.querySelector(".organui-stage-hint")?.classList.add("dismissed");
      }
      render();
    });
    renderer.domElement.addEventListener("webglcontextlost",event=>{
      event.preventDefault();
      throw new Error("WebGL context was lost. Try reloading the anatomy explorer.");
    });

    const ghosts=new Map();
    const paint=(id,shown)=>{
      const colors=new Map(structures.map(s=>[s.id,s.color]));
      const translucent=new Set(modelConfig.translucentIds||[]);
      for(const [key,list] of meshGroups) {
        const color=colors.get(key);
        const state=!id?"normal":key===id?"selected":"ghosted";
        const ghostKey=`${color}/${STAGE_TONE.getHexString()}`;
        let ghost=ghosts.get(ghostKey);
        if(!ghost) {
          ghost=new THREE.Color(color).lerp(STAGE_TONE,0.5);
          ghosts.set(ghostKey,ghost);
        }
        for(const mesh of list) {
          const material=mesh.material;
          mesh.visible=shown[key]!==false;
          const target=state==="ghosted"?ghost:new THREE.Color(color);
          const fade=!matchMedia("(prefers-reduced-motion: reduce)").matches
            && material.userData.state===state&&!material.color.equals(target);
          if(!fade) {
            fades.delete(material);
            material.color.copy(target);
          } else if(!fades.get(material)?.to.equals(target)) {
            fades.set(material,{from:material.color.clone(),to:target.clone(),start:performance.now()});
          }
          material.userData.state=state;
          material.emissive.set(state==="selected"?color:"#000000");
          material.emissiveIntensity=state==="selected"?0.35:0;
          const clear=state==="normal"&&translucent.has(key)?0.3:1;
          material.transparent=state==="ghosted"||clear<1;
          material.opacity=state==="ghosted"?0.22:clear;
          material.depthWrite=state!=="ghosted"&&clear===1;
          material.roughness=0.58;
          material.metalness=0;
          material.needsUpdate=true;
        }
      }
      updateVisibleCount();
      render();
    };

    visibility=Object.fromEntries((modelConfig.hiddenIds||[]).map(id=>[id,false]));
    engine={setView,reset:()=>setView(modelConfig.defaultView),zoom(factor){
      const offset=camera.position.clone().sub(orbit.target);
      offset.setLength(Math.min(orbit.maxDistance,Math.max(orbit.minDistance,offset.length()*factor)));
      camera.position.copy(orbit.target).add(offset);
      orbit.update();render();
    },rotate(azimuth,polar=0){
      const spherical=new THREE.Spherical().setFromVector3(camera.position.clone().sub(orbit.target));
      spherical.theta+=azimuth;spherical.phi+=polar;spherical.makeSafe();
      camera.position.copy(orbit.target).add(new THREE.Vector3().setFromSpherical(spherical));
      orbit.update();currentView=null;updateViewButtons();render();
    },paint,restore(){
      visibility={};
      paint(selectedId,visibility);
    },isolate(){
      if(!selectedId)return;
      visibility=Object.fromEntries(structures.filter(s=>s.id!==selectedId).map(s=>[s.id,false]));
      paint(selectedId,visibility);
    },hideSelected(){
      if(!selectedId)return;
      visibility[selectedId]=false;
      const next=structures.find(s=>visibility[s.id]!==false);
      selectedId=next?.id||null;
      if(next)showSelection(next.id);
      paint(selectedId,visibility);
    }};
    engine.paint(selectedId,visibility);

    function updateViewButtons() {
      document.querySelectorAll("[data-organui-view]").forEach(button=>{
        button.classList.toggle("active",button.dataset.organuiView===currentView);
      });
    }
    function updateVisibleCount() {
      const visible=structures.filter(s=>visibility[s.id]!==false).length;
      $("anatomyVisibleCount").textContent=`${visible} / ${structures.length} structures visible`;
    }
    function showSelection(id) {
      selectedId=id;
      const structure=structures.find(s=>s.id===id);
      if(!structure)return;
      $("anatomySelectedGroup").textContent=structure.group.toUpperCase();
      $("anatomySelectedName").textContent=structure.label;
      $("anatomySelectedText").textContent=structure.description;
      $("anatomySelectedColor").style.background=structure.color;
      $("anatomyFloatingLabel").textContent=structure.label;
      $("anatomyFloatingLabel").hidden=false;
      document.querySelectorAll("[data-structure-id]").forEach(button=>
        button.classList.toggle("active",button.dataset.structureId===id));
      paint(selectedId,visibility);
    }
    function selectStructure(id) {
      if(visibility[id]===false) visibility[id]=true;
      showSelection(id);
    }
    function buildIndex() {
      const root=$("anatomyStructureList");
      const groups=[...new Set(structures.map(s=>s.group))];
      root.innerHTML=groups.map(group=>{
        const items=structures.filter(s=>s.group===group);
        return `<section class="organui-structure-group"><h4 class="organui-group-heading">${escapeHtml(group)}</h4>${items.map(s=>
          `<button type="button" class="organui-structure-row" data-structure-id="${s.id}"><span class="organui-row-name"><i class="organui-row-dot" style="background:${s.color}"></i>${escapeHtml(s.label)}</span><span class="organui-row-eye">↗</span></button>`
        ).join("")}</section>`;
      }).join("");
      root.addEventListener("click",event=>{
        const button=event.target.closest("[data-structure-id]");
        if(!button)return;
        selectStructure(button.dataset.structureId);
      });
      $("anatomySearch").addEventListener("input",event=>{
        const query=event.target.value.toLowerCase().trim();
        root.querySelectorAll("[data-structure-id]").forEach(button=>{
          button.hidden=!button.textContent.toLowerCase().includes(query);
        });
        root.querySelectorAll(".organui-structure-group").forEach(group=>{
          group.hidden=!group.querySelector("[data-structure-id]:not([hidden])");
        });
      });
    }
    function escapeHtml(text) {
      return String(text).replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
    }
    function setTour(index) {
      if(index<0||index>=tours.length) {
        tourIndex=-1;
        $("organuiTourTitle").textContent="Explore at your own pace";
        $("organuiTourText").textContent="Choose any structure in the model or the anatomy index. You can rotate, zoom, isolate a part or restore the full view.";
        $("organuiTourCount").textContent="5 guided stops";
        $("organuiTourBack").disabled=true;
        $("organuiTourNext").textContent="Start tour →";
        return;
      }
      tourIndex=index;
      const stop=tours[index];
      visibility={};
      if(stop.id==="broad-ligament") visibility["bladder"]=false;
      if(stop.id==="left-ovary") {
        visibility=Object.fromEntries(structures.filter(s=>s.id!==stop.id).map(s=>[s.id,false]));
      }
      selectStructure(stop.id);
      setView(stop.view);
      $("organuiTourTitle").textContent=stop.title;
      $("organuiTourText").textContent=stop.text;
      $("organuiTourCount").textContent=`STOP ${index+1} OF ${tours.length}`;
      $("organuiTourBack").disabled=index===0;
      $("organuiTourNext").textContent=index===tours.length-1?"Finish tour":"Next stop →";
      paint(selectedId,visibility);
    }

    buildIndex();
    $("anatomySelectedGroup").textContent="SELECT A PART";
    $("anatomySelectedName").textContent="Explore the model";
    $("anatomySelectedText").textContent="Click any structure in the 3D model or choose a name from the anatomy index to highlight it and learn its function.";
    $("anatomySelectedColor").style.background="#c47c86";
    $("anatomyFloatingLabel").hidden=true;
    updateVisibleCount();
    status.textContent="Model ready · 27 selectable structures · 45 mesh parts";
    pill.textContent="● MODEL READY";
    pill.classList.add("ready");
    progress.classList.add("done");
    document.querySelectorAll("[data-organui-view],[data-organui-action],#organuiTourBack,#organuiTourNext").forEach(b=>b.disabled=false);

    document.querySelectorAll("[data-organui-view]").forEach(button=>button.addEventListener("click",()=>setView(button.dataset.organuiView)));
    document.querySelectorAll("[data-organui-action]").forEach(button=>button.addEventListener("click",()=>{
      const action=button.dataset.organuiAction;
      if(action==="zoom-in")engine.zoom(0.85);
      if(action==="zoom-out")engine.zoom(1.18);
      if(action==="reset") {
        selectedId=null;
        visibility=Object.fromEntries((modelConfig.hiddenIds||[]).map(id=>[id,false]));
        paint(null,visibility);setView(modelConfig.defaultView);
        $("anatomySelectedGroup").textContent="SELECT A PART";
        $("anatomySelectedName").textContent="Explore the model";
        $("anatomySelectedText").textContent="Click any structure in the 3D model or choose a name from the anatomy index.";
        $("anatomyFloatingLabel").hidden=true;
        setTour(-1);
        document.querySelectorAll("[data-structure-id]").forEach(b=>b.classList.remove("active"));
      }
      if(action==="restore")engine.restore();
      if(action==="isolate")engine.isolate();
      if(action==="hide")engine.hideSelected();
    }));
    $("organuiTourBack").addEventListener("click",()=>setTour(tourIndex-1));
    $("organuiTourNext").addEventListener("click",()=>setTour(tourIndex<0?0:tourIndex+1));

    const attribution=modelConfig.attribution;
    $("anatomyCredit").innerHTML=`<a href="${attribution.source}" target="_blank" rel="noopener noreferrer">${escapeHtml(attribution.credit)}</a> · <a href="${attribution.licenseUrl}" target="_blank" rel="noopener noreferrer">${escapeHtml(attribution.license)}</a>`;
    frame=requestAnimationFrame(tick);
    function cleanup() {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      orbit.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    }
    window.addEventListener("pagehide",cleanup,{once:true});
  } catch(error) {
    console.error(error);
    status.textContent=error.message||"The 3D anatomy could not be loaded.";
    pill.textContent="● MODEL UNAVAILABLE";
    pill.classList.add("error");
    progress.innerHTML=`<b>3D model unavailable</b><span>${String(error.message||"Check the project files and reload.").replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]))}</span>`;
  }
}
