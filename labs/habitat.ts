import * as T from 'three'
import {waveCount} from '../src/engine/ocean'

type Uniforms=Record<string,T.IUniform>
// Local aerial perspective, in linear light. Keep the ship and the chest
// out of this shader. Wet skin is evaluated against the swell in metres.
const haze=[0xe0af82,0x87aea0,0xedc588,0xb35740,0x7398c0]
export function habitat(root:T.Object3D,world:number,u:Uniforms,swimming:boolean,reveal:T.IUniform<number>){
 const mist={value:new T.Color(haze[world])}
 const visited=new Set<T.Material>()
 root.traverse(o=>{
   if(!(o instanceof T.Mesh))return
   const m=o.material as T.MeshStandardMaterial
   if(visited.has(m)||!m.isMeshStandardMaterial)return
   visited.add(m)
   m.customProgramCacheKey=()=>swimming?'tidal-hide-v1':'aerial-haze-v1'
   m.onBeforeCompile=s=>{
     s.uniforms.airColor=mist
     s.uniforms.arrivalMix=reveal
     // Screen-door fade only on entry. Opaque depth remains valid across
     // overlapping feathers and water. No second pass or world render.
     s.fragmentShader='uniform vec3 airColor; uniform float arrivalMix;\n'+s.fragmentShader
     s.fragmentShader=s.fragmentShader.replace('#include <clipping_planes_fragment>',`
       #include <clipping_planes_fragment>
       if(arrivalMix<1.){
         float cutoff=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
         if(cutoff>=arrivalMix)discard;
       }`)
     if(swimming){
       s.uniforms.swell=u.waves
       s.vertexShader=`varying float airGap;
         uniform vec4 swell[${waveCount}];\n`+s.vertexShader
       s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`
         #include <project_vertex>
         vec3 place=(modelMatrix*vec4(transformed,1.)).xyz;
         airGap=place.y;
         for(int k=0;k<${waveCount};k++){
           vec4 wi=swell[k];
           airGap-=wi.z*sin(dot(wi.xy,vec2(place.x,-place.z))+wi.w);
         }`)
       s.fragmentShader='varying float airGap;\n'+s.fragmentShader
       s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
         #include <roughnessmap_fragment>
         float wet=1.-smoothstep(.025,.46,airGap);
         roughnessFactor=max(.24,roughnessFactor*(1.-.29*wet));`)
     }
     s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
       ${swimming?`
         float fres=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
         outgoingLight*=1.-.135*wet;
         outgoingLight+=airColor*(.032+.18*pow(fres,3.))*wet;
       `:''}
       float veil=smoothstep(9.,52.,length(vViewPosition));
       outgoingLight=mix(outgoingLight,airColor*.54,veil*.34);
       #include <opaque_fragment>`)
   }
 })
}
