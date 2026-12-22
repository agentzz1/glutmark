import * as THREE from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
const VS='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const q=(fs,u)=>new FullScreenQuad(new THREE.ShaderMaterial({uniforms:u,vertexShader:VS,fragmentShader:fs,depthTest:false,depthWrite:false}));
export class Post{
 constructor(r,Q){this.r=r;this.Q=Q;const H=THREE.HalfFloatType;this.main=new THREE.WebGLRenderTarget(4,4,{type:H,samples:Q.msaa});this.main.depthTexture=new THREE.DepthTexture(4,4,THREE.UnsignedIntType);this.a=new THREE.WebGLRenderTarget(4,4,{type:H,depthBuffer:false});this.ao=new THREE.WebGLRenderTarget(4,4,{depthBuffer:false});
  this.bloom=new UnrealBloomPass(new THREE.Vector2(4,4),.42,.62,1.05);
  this.uA={d:{value:this.main.depthTexture},px:{value:new THREE.Vector2()},ip:{value:new THREE.Matrix4()},pr:{value:new THREE.Matrix4()}};
  // Umgebungsverdeckung nur aus der Tiefe: Normale wird aus Nachbarpixeln rekonstruiert
  this.qA=q(`precision highp float;varying vec2 v;uniform sampler2D d;uniform vec2 px;uniform mat4 ip,pr;vec3 P(vec2 u){vec4 c=ip*vec4(vec3(u,texture2D(d,u).r)*2.-1.,1.);return c.xyz/c.w;}
void main(){vec3 p=P(v);if(p.z<-150.){gl_FragColor=vec4(1.);return;}vec3 r=P(v+vec2(px.x,0.))-p,l=p-P(v-vec2(px.x,0.)),t=P(v+vec2(0.,px.y))-p,b=p-P(v-vec2(0.,px.y));vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
 float a=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*6.283,o=0.;vec2 R=vec2(pr[0][0],pr[1][1])*.5*1.25/-p.z;for(int i=0;i<14;i++){float f=(float(i)+.5)/14.;float an=a+float(i)*2.4;vec3 s=P(v+vec2(cos(an),sin(an))*R*sqrt(f))-p;float L=length(s);o+=max(0.,dot(n,s)/(L+.001)-.12)*smoothstep(2.2,.5,L);}gl_FragColor=vec4(clamp(1.-o/14.*2.6,0.,1.));}`,this.uA);
  this.uC={t:{value:this.main.texture},a:{value:this.ao.texture},px:this.uA.px,on:{value:Q.ao?1:0}};
  this.qC=q('varying vec2 v;uniform sampler2D t,a;uniform vec2 px;uniform float on;void main(){vec3 c=texture2D(t,v).rgb;float o=0.;for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++)o+=texture2D(a,v+(vec2(x,y)-.5)*px*2.).r;o/=16.;gl_FragColor=vec4(min(c*mix(1.,mix(.28,1.,o),on),vec3(40.)),1.);}',this.uC);
  this.uF={t:{value:this.a.texture},px:this.uA.px,time:{value:0},hurt:{value:0},grey:{value:0},ex:{value:1.02}};
  this.qF=q(`varying vec2 v;uniform sampler2D t;uniform vec2 px;uniform float time,hurt,grey,ex;vec3 aces(vec3 x){mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=A*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081);return clamp(B*x,0.,1.);}
void main(){vec2 c=v-.5;float r=dot(c,c);vec2 k=c*r*.006;vec3 x=vec3(texture2D(t,v+k).r,texture2D(t,v).g,texture2D(t,v-k).b);vec3 b=(texture2D(t,v+vec2(px.x,0.)).rgb+texture2D(t,v-vec2(px.x,0.)).rgb+texture2D(t,v+vec2(0.,px.y)).rgb+texture2D(t,v-vec2(0.,px.y)).rgb)*.25;x=max(x+clamp(x-b,-.25,.25)*.35,0.);x=aces(x*ex*1.35);
 float l=dot(x,vec3(.25,.65,.1));x=mix(x*vec3(.95,1.,1.07),x*vec3(1.05,1.01,.94),smoothstep(.05,.6,l));x=mix(vec3(l),x,.8);x=mix(x,x*x*(3.-2.*x),.35);x=mix(x,vec3(l*.8),grey);x*=1.-r*.72;x=mix(x,vec3(.5,.02,.01),hurt*smoothstep(.12,.55,r));x=mix(x*12.92,1.055*pow(max(x,0.),vec3(1./2.4))-.055,step(.0031308,x));x+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.98,78.23)))*43758.5)-.5)*.018;gl_FragColor=vec4(x,1.);}`,this.uF);}
 size(w,h,dpr){const W=Math.floor(w*dpr),H=Math.floor(h*dpr);this.main.setSize(W,H);this.a.setSize(W,H);this.ao.setSize(W>>1,H>>1);this.bloom.setSize(W,H);this.uA.px.value.set(1/W,1/H);}
 render(s,c){const r=this.r;r.setRenderTarget(this.main);r.clear();r.render(s,c);if(this.Q.ao){this.uA.ip.value.copy(c.projectionMatrixInverse);this.uA.pr.value.copy(c.projectionMatrix);r.setRenderTarget(this.ao);this.qA.render(r);}
  r.setRenderTarget(this.a);this.qC.render(r);if(this.Q.bloom)this.bloom.render(r,null,this.a,0,false);r.setRenderTarget(null);this.qF.render(r);}
}
