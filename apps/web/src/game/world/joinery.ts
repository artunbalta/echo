import * as THREE from "three";
import { buildingMaps } from "./surfaces";
import type { TerrainLayer } from "./terrainChunks";
import type { LayerContext } from "./PlanetWorld";
import type { VillageForms } from "./villageGeometry";

/** Paint the merged mesh in each plot's coordinate system. Compose with
 * the interior cutaway, including the same doorway on both sides. */
export function finishHouses(ctx: LayerContext, forms: VillageForms, material: THREE.MeshLambertMaterial) {
  const terrain = ctx.layer<TerrainLayer>("terrain");
  const print = terrain?.landscape?.print;
  const paint = terrain?.paint;
  if (!print || !paint) return;
  for (const f of forms.footprints) {
    const h = f.house;
    if (!h) continue;
    print.house(f.x, f.y, f.heading, h.depthM, h.widthM);
  }
  const positions = forms.glow.getAttribute("position");
  // Every glazed box is thirty-six vertices. Stamp its centre, not the
  // corner of the plot, and keep the upper windows off the ground.
  for (let i = 0; i < positions.count; i += 36) {
    let x = 0,
      y = 0,
      z = 0;
    for (let j = i; j < i + 36; j++) {
      x += positions.getX(j);
      y += positions.getY(j);
      z += positions.getZ(j);
    }
    x /= 36;
    y /= 36;
    z /= 36;
    if (y - terrain.landscape!.ground.surface(x, z) < 3.2) print.lamp(x, z);
  }
  print.texture.needsUpdate = true;
  const maps = buildingMaps();
  material.addEventListener("dispose", maps.dispose);
  const cut = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    cut.call(material, shader, renderer);
    Object.assign(shader.uniforms, paint.uniforms, maps.uniforms);
    shader.vertexShader =
      "attribute vec4 surface; varying vec4 vBoard;\n" +
      shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vBoard=surface;");
    shader.fragmentShader =
      /*glsl*/ `
      varying vec4 vBoard;
      uniform sampler2D uPigment, uPlan;
      uniform float uNight, uRain;
      uniform vec3 uAir,uBlue,uLamp;
      uniform sampler2D uBoard,uBoardN,uWall,uWallN,uRoof,uRoofN;
      uniform float boardReady,wallReady,roofReady;
      uniform vec3 uBounds;
    ` +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          /*glsl*/ `
      #include <color_fragment>
      vec3 p=vBoard.xyz;
      vec2 plane=vBoard.w>3.5?p.zx:vec2(p.x+p.z,p.y);
      float grain=texture2D(uPigment,plane*vec2(.31,2.6)).r;
      vec4 brush=texture2D(uPigment,plane*.39);
      float finish=floor(vBoard.w+.001);
      float wallHeight=100.*(vBoard.w-finish);
      vec2 tiles=plane*vec2(1.63,3.93);
      if(finish>2.5&&finish<3.5) tiles=vec2(3.88*p.z,abs(p.x)*3.54);
      if(finish>1.5&&finish<2.5)tiles=plane*vec2(.34,4.1);
      tiles.x+=.5*mod(floor(tiles.y),2.);
      vec2 tc=fract(tiles);
      vec2 aa=max(fwidth(tiles),vec2(.002));
      vec2 edge=smoothstep(vec2(0.),vec2(.037)+aa*.44,min(tc,1.-tc));
      float randomTile=fract(sin(dot(floor(tiles),vec2(12.5913,34.109)))*9437.335);
      float lip=1.-smoothstep(.0,.165,tc.y);
      vec3 shade=vec3(.93+.22*grain+.11*(brush.b-.5));
      if(finish>.5){
        float joints=1.-edge.x*edge.y;
        float detail=1.-smoothstep(.08,.66,max(aa.x,aa.y));
        float tone=.77+.39*randomTile+.32*(brush.r-.45);
        if(finish>2.5&&finish<3.5) tone*=.84+.24*tc.y-.2*lip;
        else if(finish>1.5) tone*=.93+.14*tc.y+.08*lip;
        else tone*=.8+.33*brush.g;
        shade*=mix(1.,tone*(1.-.57*joints),detail);
      }
      if(finish<2.5) shade*=.53+.47*smoothstep(.12,.89,p.y+brush.r*.32);
      vec2 uvStone=plane*vec2(.29,.44);
      vec2 uvWood=vec2(plane.x*.23,plane.y*.25);
      vec2 uvRoof=vec2(p.z*.31,-abs(p.x)*.35);
      vec3 surfaceN=vec3(0.);
      if(finish>5.5) {
        // Local lime plaster, chipped most at the foot and under leaks.
        vec4 freckle=texture2D(uPigment,plane*1.78);
        float marks=texture2D(uPigment,plane*vec2(.76,.093)).r;
        vec3 stone=texture2D(uWall,uvStone).rgb;
        float exposed=1.-smoothstep(.17,.32,brush.r+.13*freckle.r+.15*marks-.22*exp(-max(p.y,.0)*2.));
        diffuseColor.rgb=mix(diffuseColor.rgb*.83,stone,exposed*wallReady);
        shade=vec3(.64+.39*freckle.g+.33*marks-.17*(1.-smoothstep(.18,.86,p.y)));
        surfaceN=vec3((freckle.gb-.5)*.43,0.);
      }else if(finish>4.5){
        vec3 ray=reflect(normalize(vCutWorld-cameraPosition),normalize(cross(dFdx(vCutWorld),dFdy(vCutWorld))));
        float sash=p.z+p.x;
        float sheer=pow(.5+.5*sin(sash*46.+2.*sin(p.y*2.)),2.);
        float drape=smoothstep(.3,.5,abs(fract(sash*.79+.09*sin(2.1*p.y))-.5));
        vec3 room=mix(vec3(.009,.014,.014),vec3(.24,.181,.104)*(.54+.46*sheer),drape);
        float rim=pow(1.-abs(dot(normalize(cross(dFdx(vCutWorld),dFdy(vCutWorld))),normalize(vCutWorld-cameraPosition))),3.);
        vec3 sky=mix(uAir,uBlue,smoothstep(-.08,.72,ray.y));
        diffuseColor.rgb=room+sky*(.074+.16*smoothstep(-.18,.12,ray.y)+.29*rim)*(1.-uNight);
        shade=vec3(1.);
      }else if(finish>2.5&&finish<3.5){
        vec3 ts=texture2D(uRoof,uvRoof).rgb;
        diffuseColor.rgb=mix(diffuseColor.rgb,ts*(.48+.33*brush.r+diffuseColor.r*1.04)+.027*diffuseColor.rgb,roofReady);
        surfaceN=(texture2D(uRoofN,uvRoof).rgb*2.-1.)*roofReady;
      }else if(finish>1.5){
        diffuseColor.rgb*=mix(vec3(1.),texture2D(uBoard,uvWood).rgb*2.43+.15,boardReady);
        surfaceN=(texture2D(uBoardN,uvWood).rgb*2.-1.)*boardReady;
      }else if(finish>.5){
        diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(uWall,uvStone).rgb*.91,wallReady);
        surfaceN=(texture2D(uWallN,uvStone).rgb*2.-1.)*wallReady;
      }else diffuseColor.rgb*=.73+brush.r*.32+grain*.22;
      diffuseColor.rgb*=mix(shade,vec3(1.),finish>.5?.46:.2);
      if(wallHeight>1.) {
        float soot=smoothstep(.04,.99,wallHeight-p.y+brush.r*.11);
        diffuseColor.rgb*=(.34+.66*soot)*(.58+.42*smoothstep(.07,.52,p.y+.23*brush.g));
      }
    `,
        )
        .replace(
          "#include <normal_fragment_begin>",
          /*glsl*/ `
      #include <normal_fragment_begin>
      vec3 across=cross(normal,mat3(viewMatrix)*vec3(0.,1.,0.));
      normal=normalize(normal+.83*(across*surfaceN.x+cross(across,normal)*surfaceN.y));
    `,
        )
        .replace(
          "#include <opaque_fragment>",
          /*glsl*/ `
      vec2 planUV=(vCutWorld.xz-uBounds.xy)*uBounds.z;
      float light=texture2D(uPlan,planUV).b;
      float spill=pow(light,3.)*exp(-1.42*abs(vBoard.y-1.42));
      if(finish==5.)outgoingLight+=diffuseColor.rgb*.17;
      if(finish>2.5&&finish<3.5){
        float glint=pow(1.-abs(dot(normal,normalize(vViewPosition))),4.);
        outgoingLight+=uRain*.28*glint*(1.-uNight)*uAir;
      }
      outgoingLight+=diffuseColor.rgb*(.026+.05*(1.-uNight));
      vec3 lampDelta=uLamp-vCutWorld;
      outgoingLight+=vec3(1.,.38,.08)*exp(-1.14*dot(lampDelta,lampDelta))*(.32+diffuseColor.rgb);
      outgoingLight+=vec3(1.,.31,.064)*uNight*spill*(.2+.34*diffuseColor.r);
      #include <opaque_fragment>
    `,
        );
  };
  material.customProgramCacheKey = () => "joinery-cutaway-1";
}
