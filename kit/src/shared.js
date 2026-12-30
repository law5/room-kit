// 空・雨・時間など、複数のシェーダーで共有する値とノイズ関数
import * as THREE from 'three';

export const sky = { uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uBot: { value: new THREE.Color() }, uCloud: { value: new THREE.Color() }, uCA: { value: 1 }, uNight: { value: 0 }, uT: { value: 0 }, uRain: { value: 0 } };
export const GN = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
 float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
 float fb(vec2 p){float a=.5,r=0.;for(int i=0;i<5;i++){r+=a*vn(p);p=p*2.03+vec2(7.1,3.7);a*=.5;}return r/.97;}`;
