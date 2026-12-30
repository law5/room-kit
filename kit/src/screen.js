// モニターに映る海
import * as THREE from 'three';
import { sky, GN } from './shared.js';
/* ---------- モニターの海 ---------- */
const sea = { uT: sky.uT };
export const seaMat = new THREE.ShaderMaterial({
  uniforms: sea, vertexShader: `varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `varying vec2 v; uniform float uT; ${GN}
   void main(){ vec3 sk=mix(vec3(.80,.80,.72),vec3(.42,.60,.70),smoothstep(.56,1.,v.y));
    float dp=(.56-v.y); vec3 s=mix(vec3(.16,.40,.50),vec3(.30,.58,.62),smoothstep(0.,.36,dp));
    float w=vn(vec2(v.x*9.+uT*.12,dp*90./(.25+dp*2.)-uT*.5)); s+=smoothstep(.62,.95,w)*.16;
    float sh=.2+.03*sin(uT*.45)+.022*sin(v.x*7.+uT*.2)+.012*vn(vec2(v.x*22.,uT*.3));
    vec3 sand=mix(vec3(.74,.64,.49),vec3(.58,.50,.40),smoothstep(sh-.09,sh,v.y));
    vec3 c=mix(sand,s,smoothstep(sh-.006,sh+.012,v.y)); c=mix(c,vec3(.93,.94,.90),smoothstep(.026,.004,abs(v.y-sh))*.85);
    c=mix(c,sk,smoothstep(.558,.563,v.y)); gl_FragColor=vec4(c*.9,1.);
    #include <colorspace_fragment>
   }`,
});
