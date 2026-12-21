import * as T from 'three'

// The book and lid move independently of the heavy, rigid lower castings.
// Store just their fixed backdrop's shadow depths. Never bake the colour pass.
// Fall back to drawing every caster if any GPU transform or projection differs.
export class BodyDepth {
 private layers=new T.Layers()
 private target?:T.WebGLRenderTarget
 private matrices=new Map<T.Mesh,Float32Array>()
 private projection=new T.Matrix4()
 private view=new T.Matrix4()
 private source?:T.WebGLRenderTarget
 private dynamic={mask:1,omit:this.matrices}
 private light:T.DirectionalLight
 private renderer:T.WebGLRenderer
 constructor(r:T.WebGLRenderer,light:T.DirectionalLight,private layer=2){
   this.renderer=r;this.light=light;this.layers.set(layer)
 }
 reset(root?:T.Object3D,lid?:T.Object3D){
   this.target?.dispose();this.target=undefined;this.source=undefined
   this.matrices.clear()
   for(const group of [root,lid])group?.traverseVisible(o=>{
     if(o instanceof T.Mesh&&o.castShadow&&!(o instanceof T.SkinnedMesh)&&!(o instanceof T.InstancedMesh)&&
       !o.morphTargetInfluences&&o.geometry.attributes.position.count>=12000){
       o.layers.enable(this.layer)
       this.matrices.set(o,new Float32Array(16))
     }
   })
 }
 draw=(light:T.Light,camera:T.Camera,draw:(layers:T.Layers|{mask:number})=>void)=>{
   if(light!==this.light||!this.matrices.size)return false
   const map=this.light.shadow.map as T.WebGLRenderTarget|null
   if(!map?.depthTexture||map.width>1024||map.height>1024)return false
   const first=!this.target||this.source!==map
   if(!first&&!camera.projectionMatrix.equals(this.projection))return false
   for(const [m,values] of this.matrices){
     for(let o:T.Object3D|null=m;o;o=o.parent)if(!o.visible)return false
     const next=this.view.multiplyMatrices(camera.matrixWorldInverse,m.matrixWorld).elements
     if(first)values.set(next)
     else for(let j=0;j<16;j++)if(Math.fround(next[j])!==values[j])return false
   }
   const r=this.renderer
   if(first){
     this.projection.copy(camera.projectionMatrix)
     this.target?.dispose()
     const depth=new T.DepthTexture(map.width,map.height,T.UnsignedIntType)
     this.target=new T.WebGLRenderTarget(map.width,map.height,{depthTexture:depth})
     this.source=map
     r.setRenderTarget(this.target)
     r.clear(false,true,false)
     draw(this.layers)
   }
   // WebGL2 depth-to-depth blit, same format and size. Restore the atlas'
   // viewport/scissor before rendering all other shadow casters normally.
   r.setRenderTarget(null)
   r.copyTextureToTexture(this.target!.depthTexture!,map.depthTexture)
   r.setRenderTarget(map)
   draw(this.dynamic)
   return true
 }
}
