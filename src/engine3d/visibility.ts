import * as T from 'three'

// The depth pass shares the camera, sample positions and vertex transforms of
// the color pass. Never guess the silhouette of a cutout or displaced surface.
type Item={object:T.Mesh,geometry:T.BufferGeometry,material:T.Material,group:T.GeometryGroup}
export function occlusionPass(renderer:T.WebGLRenderer){
 const depths=([T.FrontSide,T.BackSide,T.DoubleSide] as const).map(side=>
    new T.MeshDepthMaterial({side,colorWrite:false,depthTest:true,depthWrite:true}))
 function draw(items:Item[],scene:T.Scene,camera:T.Camera){
  if(scene.overrideMaterial)return
  for(const {object,geometry,material:m,group} of items){
   // Fully opaque leaves write depth themselves. Do not transform the dense
   // two-sided blade mesh twice. The wood still occludes buried roots.
   if(m.name.startsWith('Moss ·')||m.name==='Fissured bark'||m.name==='Protective wrap'&&geometry.attributes.position.count>60000)continue
   if(!object.isMesh||!m.visible||!m.depthWrite||!m.depthTest||m.depthFunc!==T.LessEqualDepth||
      m.transparent||m.alphaTest||m.alphaHash||m.polygonOffset||
      !(m instanceof T.MeshStandardMaterial)||m.wireframe||m.displacementMap||m.clippingPlanes)continue
   object.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse,object.matrixWorld)
   renderer.renderBufferDirect(camera,scene,geometry,depths[m.side],object,group)
  }
 }
 return {draw,dispose(){depths.forEach(m=>m.dispose())}}
}

// Both signals have identical UVs, mipmap filtering and precision. Store
// roughness in A alongside XYZ normals, never in a premultiplied canvas.
export function packedFinish(m:T.Material){
 m.onBeforeCompile=sh=>{
  sh.fragmentShader=sh.fragmentShader
    .replace('#include <roughnessmap_fragment>',
      'vec4 nt = texture2D(normalMap,vNormalMapUv); float roughnessFactor = roughness * nt.a;')
    .replace('#include <normal_fragment_maps>',
      T.ShaderChunk.normal_fragment_maps.split('texture2D( normalMap, vNormalMapUv )').join('nt'))
 }
 m.customProgramCacheKey=()=>'xyz-rough-v1'
}
