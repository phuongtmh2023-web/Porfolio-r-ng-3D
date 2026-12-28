import * as T from 'three'

// A short exhalation, then detached mist. Launch points stay in world
// coordinates and each puff grows and loses opacity as the wind carries it.
export function breath(scene:T.Scene){
 const count=112
 const geometry=new T.BufferGeometry()
 const seeds=new Float32Array(count*3)
 for(let i=0;i<count;i++){
   seeds[3*i]=i/count*.68
   seeds[3*i+1]=Math.sin(i*71.17)
   seeds[3*i+2]=Math.cos(i*51.3)
 }
 geometry.setAttribute('position',new T.BufferAttribute(seeds,3))
 const age={value:0},source={value:new T.Vector3()}
 const mat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:{age,source},
   vertexShader:`
     uniform float age;
     uniform vec3 source;
     varying float density;
     void main(){
       float a=max(0.,age-position.x);
       float h=a*(4.5+.65*position.z)-2.26*a*a;
       vec3 p=source+vec3(-.9*position.x-a*.59+.56*a*position.y,h,.4*a*position.z);
       vec4 mv=viewMatrix*vec4(p,1.);
       gl_Position=projectionMatrix*mv;
       gl_PointSize=clamp((.22+.94*a)*590./max(1.,-mv.z),1.,62.);
       density=smoothstep(.0,.06,a)*(1.-smoothstep(.22,1.52,a))*.082;
     }`,
   fragmentShader:`
     varying float density;
     void main(){
       vec2 p=gl_PointCoord-.5;
       float vapor=1.-smoothstep(.0,.25,dot(p,p));
       gl_FragColor=vec4(.83,.91,1.,density*vapor*vapor);
     }`
 })
 const mist=new T.Points(geometry,mat)
 mist.visible=false;mist.frustumCulled=false;mist.renderOrder=5
 scene.add(mist)
 return (time:number,point?:T.Vector3)=>{
   const live=!!point&&time>=15&&time<17.25
   if(live&&!mist.visible){
     source.value.copy(point!)
     source.value.y+=.56
     source.value.x+=.95*(time-15)
   }
   age.value=time-15
   mist.visible=live
 }
}
