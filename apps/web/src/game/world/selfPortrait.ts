import * as THREE from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { LayerContext } from "./PlanetWorld";
import type { PlayerLayer } from "./playerLayer";

type Motion = { gazeX: number; gazeY: number; speak: number; step: number };

/** One local virtual camera. Nothing here moves, recolours or lends the
 * traveller to another user. The copies borrow only immutable surface data. */
function sitter(original: THREE.Object3D, echo: boolean, distant: boolean) {
  const body = clone(original);
  body.visible = true;
  body.position.set(0, 0, 0);
  body.rotation.set(0, 0, 0);
  const materials: THREE.Material[] = [];
  const skins: THREE.Skeleton[] = [];
  body.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    node.castShadow = node.receiveShadow = false;
    if ((node as THREE.SkinnedMesh).isSkinnedMesh) skins.push((node as THREE.SkinnedMesh).skeleton);
    const local = (mat: THREE.Material) => {
      if (distant) {
        const shade = new THREE.MeshBasicMaterial({ color: 0x091320 });
        materials.push(shade);
        return shade;
      }
      const copy = mat.clone();
      // Reuse the resident shader's shirt dye and hand-painted textures.
      copy.onBeforeCompile = mat.onBeforeCompile;
      materials.push(copy);
      return copy;
    };
    node.material = Array.isArray(node.material) ? node.material.map(local) : local(node.material);
  });
  body.updateMatrixWorld(true);
  const head = body.getObjectByName("Head") ?? body.getObjectByName("neck");
  const shoulder = body.getObjectByName("Spine02");
  const qHead = head?.quaternion.clone();
  const qBody = shoulder?.quaternion.clone();
  const eye = THREE.MathUtils.clamp((head?.getWorldPosition(new THREE.Vector3()).y ?? 1.5) + 0.085, 1.25, 1.86);
  return {
    body,
    eye,
    update(t: number, m: Motion, pitch = 0) {
      const breath = Math.sin(t * 1.85 + (echo ? 0 : 2));
      if (shoulder && qBody) {
        shoulder.quaternion.copy(qBody);
        shoulder.rotateX(0.016 * breath);
        shoulder.rotateY(0.022 * Math.sin(t * 1.16));
        shoulder.rotateZ(-0.015 * Math.cos(t * 0.83));
      }
      if (head && qHead) {
        const nod = m.speak * Math.sin(7.2 * m.step) * Math.exp(-0.9 * m.step);
        head.quaternion.copy(qHead);
        head.rotateX(pitch + 0.019 * breath + (echo ? 0.088 * nod - 0.053 * m.gazeY : 0));
        head.rotateY(0.034 * Math.sin(t * 0.82) + (echo ? 0.095 * m.gazeX : 0));
        head.rotateZ(0.017 * Math.cos(t * 1.25) + (echo ? 0.046 * nod : 0));
      }
    },
    dispose() {
      skins.forEach((s) => s.dispose());
      materials.forEach((m) => m.dispose());
      body.removeFromParent();
    },
  };
}

/** A defocused plate of the village at the exact place and hour of the
 * encounter. Draw once without the player to avoid a third figure. */
function view(ctx: LayerContext, player: THREE.Object3D) {
  const r = ctx.renderer;
  const target = new THREE.WebGLRenderTarget(
    384,
    Math.max(128, Math.round(384 / Math.max(0.45, ctx.camera.aspect))),
  );
  const previous = r.getRenderTarget();
  const visible = player.visible;
  const prop = ctx.scene.getObjectByName("player");
  const propVisible = prop?.visible;
  try {
    player.visible = false;
    if (prop) prop.visible = false;
    r.setRenderTarget(target);
    r.render(ctx.scene, ctx.camera);
  } catch (err) {
    target.dispose();
    throw err;
  } finally {
    r.setRenderTarget(previous);
    player.visible = visible;
    if (prop) prop.visible = !!propVisible;
  }
  // Small bokeh prepass. No per-frame filter cost on high-DPR devices.
  const blur = new THREE.WebGLRenderTarget(target.width, target.height, { depthBuffer: false });
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: { image: { value: target.texture }, aspect: { value: ctx.camera.aspect } },
      vertexShader: `varying vec2 coord;
      void main(){ coord=uv;gl_Position=vec4(position.xy,0.,1.); }`,
      fragmentShader: `varying vec2 coord;
      uniform sampler2D image;
      uniform float aspect;
      void main(){
        vec3 c=vec3(0.);
        for (int i=0;i<24;i++){
          float a=float(i)*2.39996;
          vec2 d=vec2(cos(a)/aspect,sin(a))*sqrt(float(i)/24.)*.017;
          c+=texture2D(image,coord+d).rgb;
        }
        c=c/24.;
        vec3 cool=vec3(.010,.031,.056);
        c=mix(cool,c*vec3(.59,.72,.86),.42);
        c*=1.-.71*length(coord-.5);
        gl_FragColor=vec4(c,1.);
      }`,
    }),
  );
  try {
    r.setRenderTarget(blur);
    r.render(quad, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1));
  } catch (err) {
    blur.dispose();
    throw err;
  } finally {
    r.setRenderTarget(previous);
    target.dispose();
    quad.material.dispose();
    quad.geometry.dispose();
  }
  return blur;
}

// If the hiker couldn't load, the older avatar is suited to a wide shot.
// Mirror the two rings on the door over the village, with the same pair
// of players in silhouette beneath them. No extra artwork or network fetch.
const eclipse = `varying vec2 coord;
  uniform float pulse, time;
  void main(){
    vec2 p=coord;
    float r=length(p);
    float pix=max(.0005,fwidth(r));
    vec3 sky=vec3(.039,.087,.129);
    vec3 light=vec3(.98,.65,.34);
    float dawn=exp(-8.*length((p+vec2(0.,.15))*vec2(.35,1.)));
    sky+=light*dawn*.93;
    vec2 grid=p*28.;
    float seed=fract(43758.5453*sin(dot(floor(grid),vec2(12.9,78.2))));
    vec2 star=fract(grid)-vec2(.22+.56*seed,.4+.32*cos(seed*131.));
    sky+=.84*exp(-(154.+170.*seed)*dot(star,star))
      *step(.77,seed)*(.6+.4*sin(seed*77.+time*1.7));
    float d=.088+.011*sin(.43*time)+.034*(1.-pulse);
    for(int i=0;i<2;i++){
      vec2 q=p-vec2(i==0?-d:d,.055);
      float edge=length(q)-.146;
      vec3 flare=i==0?vec3(.52,.79,1.):light;
      sky=mix(sky,vec3(.03,.069,.13)+.048*flare*pow(1.-smoothstep(-.14,0.,edge),3.),.83*(1.-smoothstep(-pix,pix,edge)));
      sky+=flare*(.53*exp(-38.*abs(edge))+1.38*exp(-249.*abs(edge)));
    }
    float stone=.002*sin(271.*p.x)+.001*sin(610.*p.x)+.003*sin(131.*p.x);
    float shore=p.y+.25+.6*p.x*p.x+.006*sin(29.*p.x)+.5*stone;
    float ridges=p.y+.15-.016*sin(p.x*21.)+.016*cos(59.*p.x)-.19*abs(p.x)+stone;
    sky=mix(vec3(.16,.20,.26),sky,smoothstep(-pix,pix,ridges));
    float foothills=p.y+.22-.16*abs(p.x)+.033*sin(p.x*26.)-.011*cos(p.x*50.)-stone;
    sky=mix(vec3(.07,.11,.15),sky,smoothstep(-pix,pix,foothills));
    sky=mix(vec3(.035,.074,.125),sky,smoothstep(-pix,pix,shore));
    gl_FragColor=vec4(sky,1.-smoothstep(.24,.49,r));
  }`;

// Two fine lines of light visible behind the shoulders, with a pulse
// travelling outwards when the next line of the conversation opens.
function rings(distant: boolean) {
  return new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { pulse: { value: 0 }, time: { value: 0 } },
      vertexShader: `varying vec2 coord;
      void main(){ coord=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: distant
        ? eclipse
        : `varying vec2 coord;uniform float pulse;
      void main(){
        float r=length(coord), w=max(.0004,.67*fwidth(r));
        float ring=1.-smoothstep(w*.28,w*1.4,abs(r-.28));
        float ring2=1.-smoothstep(w*.28,w*1.4,abs(r-.305));
        float a=atan(coord.y,coord.x);
        float p=1.-smoothstep(.0,.05,abs(r-.23-pulse*.23));
        float glow=.35*exp(-r*r*14.)+.18*p*(1.-pulse);
        float ticks=smoothstep(.94,1.,cos(144.*a))*smoothstep(.287,.292,r)*(1.-smoothstep(.302,.308,r));
        gl_FragColor=vec4(mix(vec3(.62,.85,1.),vec3(1.,.82,.47),max(0.,sin(a))),
          glow + .28*ring + .14*ring2 + .34*ticks);
      }`,
    }),
  );
}

export function selfPortrait(ctx: LayerContext, reduced: boolean) {
  const player = ctx.layer<PlayerLayer>("player");
  const hiker = player?.people()?.player.root;
  const rig = hiker ?? ctx.scene.getObjectByName("player");
  if (!rig || !player) return null;
  const plate = view(ctx, rig);
  const scene = new THREE.Scene();
  scene.background = plate.texture;
  const camera = new THREE.PerspectiveCamera(40, 1, 0.045, 10);
  const me = sitter(rig, false, !hiker),
    echo = sitter(rig, true, !hiker);
  const circle = rings(!hiker);
  const key = new THREE.DirectionalLight(0xffe5bf, 2.35);
  key.position.set(-1, 1.3, 1.8);
  const rim = new THREE.DirectionalLight(0xffd288, 3.6);
  rim.position.set(0.5, 0.65, -0.85);
  const sky = new THREE.HemisphereLight(0xc7e8ff, 0xb49d8b, 1.26);
  const bounce = new THREE.PointLight(0x9edfff, 1.25, 3);
  scene.add(circle, echo.body, me.body, sky, key, rim, bounce);
  const motion: Motion = { gazeX: 0, gazeY: 0, speak: 0, step: 0 };
  let time = 0,
    lookX = 0,
    lookY = 0;
  return {
    distant: !hiker,
    answer() {
      motion.step = 0;
      motion.speak = 1;
    },
    gaze(x: number, y: number) {
      lookX = x;
      lookY = y;
    },
    draw(dt: number) {
      const step = reduced ? 0 : dt;
      time += step;
      motion.step += step;
      motion.gazeX += (lookX - motion.gazeX) * (1 - Math.exp(-step * 4));
      motion.gazeY += (lookY - motion.gazeY) * (1 - Math.exp(-step * 4));
      const ratio = ctx.camera.aspect;
      if (camera.aspect !== ratio) {
        camera.aspect = ratio;
        camera.updateProjectionMatrix();
      }
      const stacked =
        ratio <= 1 || (ctx.renderer.domElement.clientWidth < 700 && ctx.renderer.domElement.clientHeight > 510);
      const distance =
        (stacked ? 1.94 : 1.51) + (reduced ? 0 : 0.38 * Math.exp(-time * 1.72) + 0.026 * Math.sin(time * 0.4));
      const height = 2 * distance * Math.tan((camera.fov * Math.PI) / 360);
      const width = height * ratio;
      const centre = stacked ? 0.505 : 0.304;
      const x = (centre - 0.5) * width;
      const eyeY = echo.eye - height * (stacked ? 0.265 : 0.137);
      camera.position.set(0.016 * Math.sin(0.42 * time), eyeY, distance);
      circle.material.uniforms.pulse.value = reduced ? 1 : Math.min(1, motion.step * 0.66);
      if (!hiker) {
        const size = Math.min(width * 0.96, height * (stacked ? 0.59 : 1.27));
        const mid = eyeY + height * (stacked ? 0.255 : 0.015);
        circle.scale.setScalar(size);
        circle.position.set(x, mid, -0.045 * size);
        circle.material.uniforms.time.value = time;
        echo.body.scale.setScalar(size * 0.122);
        me.body.scale.copy(echo.body.scale);
        for (const [person, side] of [
          [me, -1],
          [echo, 1],
        ] as const) {
          person.body.position.set(x + side * size * 0.068, mid - size * (0.26 - 0.006 * side), 0);
          person.body.rotation.y = -side * (1.63 + 0.3 * Math.sin(0.83 * time));
          person.update(time + side, motion, -0.15);
        }
        ctx.renderer.render(scene, camera);
        return;
      }
      echo.body.position.x = x;
      echo.body.rotation.y = stacked ? -0.1 : -0.19;
      echo.update(time, motion, stacked ? 0.17 : 0.06);
      const frontZ = distance * 0.56;
      me.body.position.set((stacked ? -0.69 : -0.53) * width * 0.44, eyeY + 0.29 * height * 0.44 - me.eye, frontZ);
      me.body.rotation.y = Math.PI - 0.35;
      me.update(time + 1.5, motion);
      bounce.position.set(x + 0.42, echo.eye + 0.3, 0.65);
      me.body.visible = !stacked || ratio > 0.56;
      circle.scale.setScalar(Math.min(width * 0.91, height * (stacked ? 0.81 : 1.19)));
      circle.position.set(x * 1.12, echo.eye - 0.053, -0.2);
      ctx.renderer.render(scene, camera);
    },
    dispose() {
      plate.dispose();
      echo.dispose();
      me.dispose();
      circle.geometry.dispose();
      circle.material.dispose();
      scene.clear();
    },
  };
}
