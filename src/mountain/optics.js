import * as T from 'three'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js'
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js'
import {SSAOPass} from 'three/addons/postprocessing/SSAOPass.js'
import {SMAAPass} from 'three/addons/postprocessing/SMAAPass.js'
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js'

class HalfSizeAO extends SSAOPass{
  overrideVisibility(){
    super.overrideVisibility()
    this.scene.traverse(object=>{
      if(object.isSprite||object.material?.transparent||object.material?.depthWrite===false)object.visible=false
    })
  }
  setSize(w,h){super.setSize(Math.max(1,Math.floor(w/2)),Math.max(1,Math.floor(h/2)))}
}

export function optics(renderer,scene,camera,composer,mobile){
  const mask=new EffectComposer(renderer)
  mask.renderToScreen=false
  mask.addPass(new RenderPass(scene,camera))
  const bloom=new UnrealBloomPass(new T.Vector2(1,1),.55,.31,.28)
  mask.addPass(bloom)
  const ao=mobile?null:new HalfSizeAO(scene,camera,1,1,12)
  if(ao){ao.kernelRadius=3;ao.minDistance=.0008;ao.maxDistance=.024;composer.addPass(ao)}
  const mix=new ShaderPass({
    uniforms:{tDiffuse:{value:null},lights:{value:null},depth:{value:ao?.normalRenderTarget.depthTexture||null},
      focus:{value:5},speed:{value:0},pixel:{value:new T.Vector2(1,1)}},
    defines:{CAR_FOCUS:mobile?0:1},
    vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 coord;uniform sampler2D tDiffuse,lights,depth;uniform vec2 pixel;uniform float focus,speed;
    void main(){vec2 shift=(coord-.5)*pixel*speed*1.1;vec3 col=texture2D(tDiffuse,coord).rgb;
    col.r=texture2D(tDiffuse,coord+shift).r;col.b=texture2D(tDiffuse,coord-shift).b;
    #if CAR_FOCUS
    float z=texture2D(depth,coord).r;float dist=.08*1100./max(.08,1100.-z*(1100.-.08));
    vec2 coc=pixel*min(2.1,abs(dist-focus)/max(1.,dist)*2.6);
    col=.48*col+.13*(texture2D(tDiffuse,coord+coc).rgb+texture2D(tDiffuse,coord-coc).rgb+
      texture2D(tDiffuse,coord+vec2(coc.x,-coc.y)).rgb+texture2D(tDiffuse,coord+vec2(-coc.x,coc.y)).rgb);
    #endif
    gl_FragColor=vec4(col+texture2D(lights,coord).rgb*.49,1.);}`
  })
  composer.addPass(mix)
  const blockers=[],depthOnly=new T.MeshBasicMaterial({colorWrite:false})
  return {finish(){if(!mobile)composer.addPass(new SMAAPass())},
    track(model){model.traverse(o=>{if(o.isMesh&&!o.layers.isEnabled(1)){o.layers.enable(1);blockers.push([o,o.material])}})},
    update(focus,speed){
      const saved=camera.layers.mask
      for(const [mesh] of blockers)mesh.material=depthOnly
      camera.layers.set(1);mask.render();camera.layers.mask=saved
      for(const [mesh,material] of blockers)mesh.material=material
      mix.uniforms.lights.value=mask.readBuffer.texture;mix.uniforms.focus.value=focus;mix.uniforms.speed.value=speed
    },resize(w,h){mask.setPixelRatio(mobile?.28:.46);mask.setSize(w,h);mix.uniforms.pixel.value.set(1/w,1/h)},
    dispose(){mask.passes.forEach(p=>p.dispose?.());mask.dispose();ao?.ssaoMaterial.dispose();depthOnly.dispose()}
  }
}
