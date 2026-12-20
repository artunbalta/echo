import * as THREE from "three";
import type { Landscape } from "./landscape";
import type { SkyState } from "./skyLayer";
import { landMaps } from "./surfaces";
import { patchGroundGrain } from "./groundGrain";

export function surfacePaint({ ground, print }: Landscape, pigment: THREE.DataTexture, sky: SkyState) {
  const uniforms = {
    uPigment: { value: pigment },
    uPlan: { value: print.texture },
    uBounds: { value: print.uv },
    uBed: { value: ground.texture },
    uGrid: { value: new THREE.Vector2(ground.step, ground.half) },
    uAir: { value: sky.horizon },
    uBlue: { value: sky.zenith },
    uSolar: { value: sky.sun },
    uRain: { value: 0 },
    uTime: { value: 0 },
    uPrints: { value: Array.from({ length: 11 }, () => new THREE.Vector3(0, -1000, 0)) },
    uResidents: { value: 0 },
    uWalker: { value: new THREE.Vector3(0, -1000, 0) },
    uNight: { value: 0 },
    uLamp: { value: new THREE.Vector3(0, -1000, 0) },
    uSignal: { value: new THREE.Vector4(0, 0, 0, 0) },
  };
  const common = /*glsl*/ `
    uniform sampler2D uPigment;
    uniform vec3 uSolar, uWalker, uAir, uBlue;
    uniform vec4 uSignal; uniform vec3 uLamp;
    uniform float uTime, uNight, uRain;
    float swell(vec2 p){
      return texture2D(uPigment,p*.054+vec2(.016,.019)*uTime).r
        +.43*texture2D(uPigment,p*.196-vec2(.047,.02)*uTime).r;
    }
    float ring(vec2 p) {
      float d=length(p-uSignal.xy);
      float age=uSignal.z;
      return uSignal.w*(1.-smoothstep(0.,2.4,age))*(1.-smoothstep(.0,.36+age*.6,abs(d-age*11.)));
    }
  `;
  const maps = landMaps();
  const groundMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
  patchGroundGrain(groundMaterial);
  const grain = groundMaterial.onBeforeCompile;
  groundMaterial.onBeforeCompile = (shader, renderer) => {
    grain.call(groundMaterial, shader, renderer);
    Object.assign(shader.uniforms, uniforms, maps.uniforms);
    shader.fragmentShader =
      common +
      `
      uniform vec3 uPrints[11];
      uniform int uResidents;
      uniform sampler2D uPlan;
      uniform sampler2D uSand,uSandN,uPath,uPathN,uWild,uWildN,uStone;
      uniform float sandReady,pathReady,wildReady,gravelReady;
      uniform vec3 uBounds;
    ` +
      shader.fragmentShader
        .replace(
          "#include <normal_fragment_begin>",
          /*glsl*/ `
      vec2 p=vGrainWorld.xz;
      vec4 pigment=texture2D(uPigment,p*.118);
      vec4 sand=texture2D(uPigment,p*.67);
      vec4 grainDetail=texture2D(uPigment,p*1.76);
      vec2 offset=vec2(pigment.r-.5,sand.r-.5);
      vec4 plan=texture2D(uPlan,(p-uBounds.xy+offset*.67)*uBounds.z);
      float path=smoothstep(.18,.92,plan.r+offset.y*.4);
      float stone=texture2D(uPigment,p*.226+offset*.017).g;
      vec3 clay=mix(vec3(.238,.131,.061),vec3(.53,.365,.198),.37+offset.x*.62+stone*.23);
      vec3 base=diffuseColor.rgb;
      float beach=smoothstep(.14,.48,base.r)*(1.-smoothstep(.39,.65,base.b));

      float vegetation=smoothstep(.013,.09,base.g-base.r);
      vec2 grainUV=p*.25+offset*.032;
      vec2 pathUV=mat2(.81,.586,-.586,.81)*p*.38+offset*.013;
      vec3 fines=texture2D(uSand,grainUV).rgb;
      vec3 gravel=texture2D(uStone,p*.44).rgb;
      vec3 field=texture2D(uWild,p*.28).rgb;
      vec3 cobbles=texture2D(uPath,pathUV).rgb;
      float bands=sin(p.x*7.+p.y*13.+pigment.r*11.+sand.r*1.8)*.5+.5;
      float fleck=smoothstep(.56,.89,sand.g)*smoothstep(.40,.72,pigment.r);
      base*=mix(vec3(.75,.69,.66),vec3(1.11,1.09,1.08),pigment.r);
      base*=1.+beach*((bands-.5)*.06*(1.-smoothstep(12.,23.,length(vViewPosition)))+fleck*.11);
      float hills=.5+sin(p.x*.38+sin(p.y*.257)*1.7)*.23+sin(p.y*.41+p.x*.19)*.27;
      float scrub=smoothstep(.18,.72,.4*pigment.r+.48*hills+.15*sand.r)*smoothstep(.09,1.,vGrainWorld.y);
      vec3 dune=mix(fines*.61+base*.087,field*vec3(.79,1.07,.71),scrub*.94*wildReady);
      base=mix(base,dune,beach*sandReady);
      base=mix(base,field*vec3(.87,1.,.74),vegetation*wildReady*.79);
      float litter=(1.-beach)*(1.-vegetation)*(1.-smoothstep(.08,.27,base.r+base.b));
      vec3 humus=mix(gravel*vec3(.43,.32,.18),field*vec3(.71,.84,.39),scrub*.9);
      base=mix(base,humus,litter*wildReady*gravelReady*.82);
      base*=1.+gravelReady*(gravel.r-.23)*(.74+.55*(1.-beach));
      vec3 track=mix(clay,mix(cobbles*.95+clay*.095,gravel*.75,smoothstep(.28,.69,pigment.r)*.66*gravelReady),pathReady);
      base=mix(base,track,path);
      base*=.85+.16*sand.r+.14*grainDetail.b+.14*(grainDetail.g-.45);
      float wash=swell(p);
      float wet=1.-smoothstep(.08,.48,vGrainWorld.y-.14*wash);
      float soak=max(wet,uRain*(.64+.36*path));
      base*=mix(vec3(1.),vec3(.49,.57,.64),soak);
      float puddle=smoothstep(.46,.66,pigment.g+.16*offset.y)*soak*(.48+.52*path);
      vec3 relative=vGrainWorld-uWalker;
      float contact=exp(-dot(relative.xz,relative.xz)*4.2-abs(relative.y)*2.9);
      // Bone positions include the ankle height. The wider patches for
      // residents use their foot plane, capped by the close character pool.
      if(length(vViewPosition)<24.){
        float ao=0.;
        for(int i=0;i<11;i++){
          if(i>=uResidents+2) break;
          vec3 d=vGrainWorld-uPrints[i];
          if(i<2)d.y+=.09;
          float r2=dot(d,d)*(i<2?21.:2.9);
          ao=max(ao,max(0.,1.-r2));
        }
        contact=max(contact*.89,ao*ao*(1.-smoothstep(17.,24.,length(vViewPosition))));
      }
      float movingCloud=texture2D(uPigment,p*.009+vec2(.004*uTime,0.)).r;
      diffuseColor.rgb=base*(1.-.67*plan.g)*(1.-.69*contact)*(.74+.33*smoothstep(.29,.67,movingCloud));
      #include <normal_fragment_begin>
      vec2 slopeSand=texture2D(uSandN,grainUV).rg*2.-1.;
      vec2 slopeWild=texture2D(uWildN,p*.28).rg*2.-1.;
      vec2 slopePath=texture2D(uPathN,pathUV).rg*2.-1.;
      vec2 slopes=mix(mix(slopeSand,slopeWild,max(litter,max(vegetation,scrub))),slopePath,path);
      float relief=(1.-smoothstep(12.,42.,length(vViewPosition)))*min(sandReady,min(wildReady,pathReady));
      normal=normalize(normal+mat3(viewMatrix)*vec3(slopes.x,0.,-slopes.y)*.88*relief*(1.-puddle*.77));

    `,
        )
        .replace(
          "#include <opaque_fragment>",
          /*glsl*/ `
      vec3 viewDir=normalize(vViewPosition);
      float fresnel=pow(1.-max(0.,dot(viewDir,normal)),3.);
      vec3 sunView=normalize(mat3(viewMatrix)*uSolar);
      float shine=pow(max(0.,dot(reflect(-viewDir,normal),sunView)),36.);
      outgoingLight+=puddle*(1.-uNight)*(.31*fresnel*uAir+.29*shine*max(0.,sunView.y));
      outgoingLight+=vec3(1.,.38,.072)*plan.b*plan.b*uNight*(.19+base.r);
      vec3 toFlame=uLamp-vGrainWorld;
      outgoingLight+=vec3(1.,.375,.084)*(.26+base)*(1.-.7*contact)*2.6*exp(-.56*dot(toFlame,toFlame));
      outgoingLight+=vec3(.08,.75,.61)*ring(p);
      #include <opaque_fragment>
    `,
        );
  };
  groundMaterial.customProgramCacheKey = () => "echo-coast-earth-1";

  // Interpolate the same two triangles as relief.surface. No reflection pass,
  // depth buffer copy or time-dependent displacement of the collision surface.
  const waterMaterial = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  waterMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader =
      "varying vec3 vSea;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n vSea=(modelMatrix*vec4(transformed,1.)).xyz;",
      );
    shader.fragmentShader =
      common +
      /*glsl*/ `
      varying vec3 vSea;
      uniform highp sampler2D uBed;
      uniform vec2 uGrid;
      float depthAt(vec2 p){
        vec2 q=p/uGrid.x+uGrid.y;
        ivec2 i=ivec2(clamp(floor(q),vec2(0.),vec2(uGrid.y*2.-1.)));
        vec2 f=fract(q);
        float h10=texelFetch(uBed,i+ivec2(1,0),0).r;
        float h01=texelFetch(uBed,i+ivec2(0,1),0).r;
        if(f.x+f.y<1.) return -dot(vec3(texelFetch(uBed,i,0).r,h10,h01),vec3(1.-f.x-f.y,f));
        return -dot(vec3(texelFetch(uBed,i+ivec2(1),0).r,h10,h01),vec3(f.x+f.y-1.,1.-f.yx));
      }
    ` +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        /*glsl*/ `
      vec2 p=vSea.xz;
      float depth=max(0.,depthAt(p));
      float wave=swell(p);
      vec4 ripples=texture2D(uPigment,p*vec2(.075,.24)+vec2(.008,.056)*uTime);
      vec4 chop=texture2D(uPigment,p.yx*vec2(.48,.14)-vec2(.08,.021)*uTime);
      vec2 slope=vec2(ripples.a+chop.r,ripples.r+chop.a)-1.;
      vec2 detail=texture2D(uPigment,mat2(.88,.47,-.47,.88)*p*vec2(.66,1.12)-vec2(.13,.088)*uTime).rb-.5;
      slope+=.82*detail*(1.-smoothstep(16.,71.,length(vViewPosition)));
      float crest=p.x*1.4+p.y*7.3+7.*ripples.r+uTime*2.3;
      float filterWave=1.-smoothstep(.74,3.12,fwidth(crest));
      slope.y+=.175*sin(crest)*filterWave;
      slope*=1.-smoothstep(65.,215.,length(vViewPosition));
      vec3 N=normalize(vec3(slope.x*.32,1.,slope.y*.37));
      vec3 V=normalize(cameraPosition-vSea);
      vec3 R=reflect(-V,N);
      vec3 lamp=uSolar.y<0.?-uSolar:uSolar;
      float glint=pow(max(dot(R,lamp),0.),380.);
      float fresnel=.065+.85*pow(1.-clamp(dot(V,N),0.,1.),5.);
      float day=smoothstep(-.2,.37,uSolar.y);
      vec3 reflected=mix(uAir,uBlue,sqrt(clamp(R.y,0.,1.)));
      vec3 lagoon=mix(vec3(.071,.392,.325),vec3(.009,.136,.186),smoothstep(.0,1.9,depth));
      vec3 water=mix(lagoon,vec3(.007,.047,.118),smoothstep(1.5,13.,depth));
      water*=.70+wave*.42+ripples.r*.14;
      float shore=depth+(wave-.68)*.19+.026*sin(uTime*1.7+p.y);
      float foam=1.-smoothstep(.018,.128,shore);
      foam+=.79*(1.-smoothstep(.018,.069,abs(shore-.29-.098*sin(.8*uTime+p.x*.21))))*(1.-chop.g);
      float wake=abs(length(p-uWalker.xz)-1.4-.26*sin(uTime*2.3));
      foam+=.68*(1.-smoothstep(.08,.49,wake))*(1.-smoothstep(.1,1.,abs(uWalker.y)))*ripples.g;
      foam+=smoothstep(.92,1.13,wave)*smoothstep(.58,.83,chop.g);
      water=mix(water,vec3(.86,1.,.95),clamp(foam,0.,1.));
      outgoingLight=mix(water*(.052+.78*day)*(.48+.52*clamp(outgoingLight,0.,1.)),reflected,fresnel*.84);
      outgoingLight+=mix(vec3(.53,.79,1.),vec3(1.,.79,.41),day)*glint*(.58+3.*day);
      outgoingLight+=vec3(.03,.62,.58)*ring(p);
      outgoingLight+=reflected*pow(max(0.,1.-abs(R.y)),8.)*.086;
      #include <opaque_fragment>
    `,
      );
  };
  return { uniforms, groundMaterial, waterMaterial, dispose: maps.dispose };
}
