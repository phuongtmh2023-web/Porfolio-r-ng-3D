import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Keep the original WebP bytes in one cacheable, content-addressed file.
// A broken catalogue must fail the build, not a visitor's first request.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import albums from './src/portfolio/albums.json'
const pieces:Buffer[]=[]
let offset=0
const ranges:Record<string,[number,number]>={}
for(const photo of Object.values(albums).flat()){
  for(const name of [photo.thumb,photo.full]){
    if(!/^albums\/[a-z0-9-]+\/\d+(?:-thumb)?\.webp$/.test(name))throw Error('Unexpected album path '+name)
    const bytes=readFileSync(path.resolve(__dirname,'public',name))
    if(bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WEBP'||bytes.readUInt32LE(4)+8!==bytes.length)
      throw Error('Missing or incomplete WebP '+name)
    if(name===photo.thumb){
      pieces.push(bytes)
      ranges[name]=[offset,offset+=bytes.length]
    }
  }
}
const packed=Buffer.concat(pieces)
const digest=createHash('sha256').update(packed).digest('hex')
const fileName='assets/gallery-'+digest.slice(0,16)+'.bin'

export default defineConfig({
  define:{__ALBUM_PACK__:JSON.stringify({fileName,ranges,size:packed.length,digest})},
  plugins: [react(),tailwindcss(),{
    name:'album-thumbnails',
    generateBundle(){this.emitFile({type:'asset',fileName,source:packed})},
    configureServer(server){
      server.middlewares.use('/'+fileName,(_req,res)=>{
        res.setHeader('Content-Type','application/octet-stream')
        res.end(packed)
      })
    }
  },{
    name:'physical-gem-viewport',
    enforce:'pre',
    transform(code,id){
      if(!id.endsWith('/three/build/three.module.js'))return
      // The alternate element buffers share all vertex streams. Geometry
      // groups address the original index, so always retain it for groups.
      // PCF samples only the depth texture. Skip the unused color writes.
      const startPCF=code.indexOf('function WebGLShadowMap(')
      const endPCF=code.indexOf('function VSMPass(',startPCF)
      if(startPCF<0||endPCF<0)throw Error('Review PCF shadow targets')
      const shadow=code.slice(startPCF,endPCF).split('renderer.clear();')
      if(shadow.length!==3)throw Error('Review shadow clear calls')
      code=code.slice(0,startPCF)+shadow.join('renderer.clear( this.type !== PCFShadowMap, true, false );')+
        code.slice(endPCF).replace('result.visible = material.visible;',
          'result.visible = material.visible;result.colorWrite=type!==PCFShadowMap;')
      code=code.replace('renderer.setRenderTarget( currentRenderTarget, activeCubeFace, activeMipmapLevel );',
        '_state.buffers.color.setMask( true );renderer.setRenderTarget( currentRenderTarget, activeCubeFace, activeMipmapLevel );')
      const caster='renderObject( scene, camera, shadowCamera, light, layers, this.type );'
      const allowed='const visible = object.layers.test( layers );'
      if(!code.includes(caster)||!code.includes(allowed))throw Error('Review mobile depth cache')
      code=code.replace(caster,
        'if(!scene.userData.bodyDepth?.(light,shadowCamera,mask=>renderObject(scene,camera,shadowCamera,light,mask,this.type))) '+caster)
       .replace(allowed,'const visible = object.layers.test( layers ) && !layers.omit?.has(object);')
      // compileAsync links programs but doesn't upload a mesh. Expose one
      // attribute at a time, using the ordinary Three.js disposal registry.
      // Index writes must never mutate the VAO of the previous draw.
      const objectInit='objects = new WebGLObjects( _gl, geometries, attributes, bindingStates, info );'
      if(!code.includes(objectInit))throw Error('Review Three.js attribute warm-up')
      code=code.replace(objectInit,objectInit+`
        _this.warmAttribute = ( geometry, attribute, element ) => {
          geometries.get( null, geometry );
          if ( element ) bindingStates.reset();
          attributes.update( attribute, element ? _gl.ELEMENT_ARRAY_BUFFER : _gl.ARRAY_BUFFER );
        };
      `)
      const original='let index = geometry.index;'
      const release='attributes.remove( geometry.index );'
      if(!code.includes(original)||!code.includes(release))throw Error('Review the Three.js element buffer binding')
      code=code.replace(original,'let index = group===null&&geometry.userData.facing ? geometry.userData.facing.select(camera,material,object) : geometry.index;')
       .replace(release,release+'const v=geometry.userData.facing;if(v?.eye)attributes.remove(v.eye);if(v?.sun)attributes.remove(v.sun);if(v?.raised)attributes.remove(v.raised);if(v?.raisedSun)attributes.remove(v.raisedSun);')
      // A point shadow has six separate frusta. Let dense rigid casters
      // submit only the index spans that intersect the current cube face.
      const lampDraw='renderer.renderBufferDirect( shadowCamera, null, geometry, depthMaterial, object, null );'
      if(!code.includes(lampDraw))throw Error('Review cube shadow rendering for this Three.js version')
      code=code.replace(lampDraw,'if(!light.isPointLight||!geometry.userData.lampFace?.(renderer,shadowCamera,depthMaterial,object)) '+lampDraw)
      const opaque='if ( opaqueObjects.length > 0 ) renderObjects( opaqueObjects, scene, camera );'
      if(!code.includes(opaque))throw Error('Review opaque pass for this Three.js version')
      code=code.replace(opaque,'scene.userData.occlusion?.draw(opaqueObjects,scene,camera);'+opaque)
      const start=code.indexOf('function renderTransmissionPass( opaqueObjects, transmissiveObjects, scene, camera )')
      const size=code.indexOf('transmissionRenderTarget.setSize( activeViewport.z',start)
      const draw=code.indexOf('renderObjects( opaqueObjects, scene, camera );',size)
      if(start<0||size<0||draw<0)throw Error('Review the Three.js transmission hook for this release')
      return code.slice(0,size)+
        'const tile = scene.userData.refractionTile?.(camera,opaqueObjects,transmissiveObjects,activeViewport); if(tile)transmissionRenderTarget.setSize(tile.w,tile.h);else '+
        code.slice(size,draw)+
        'try{renderObjects( tile?.objects ?? opaqueObjects, scene, camera );}finally{tile?.restore()}'+
        code.slice(code.indexOf(';',draw)+1)
    }
  }],
  build:{outDir:'dist/client',rollupOptions:{output:{manualChunks:{three:['three']}}}},
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
