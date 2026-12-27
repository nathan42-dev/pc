// Moteur de rendu des caméras (WebGL 2). Rendu différé : matériaux en relief, ombres portées, occlusion ambiante, reflets, brume, halo.
const Rendu = (() => {
  const MAT = { enduit: 0, pierre: 1, brique: 2, bois: 3, tuile: 4, ardoise: 5, chaume: 6, gravier: 7, herbe: 8, pave: 9, bitume: 10, ecorce: 11, tissu: 12, lisse: 13, verre: 20, eau: 21, trou: 22, lampe: 23, feuille: 24, sol: 25, peau: 26, jour: 27, vitre: 28, ecran: 29 };
  let gl = null, cv = null, ok = false, P = {}, T = {}, vide, F = {}, taille = '', etat = {}, info = '';
  const BRUIT = `float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h2(vec2 p){return vec2(h1(p),h1(p+17.7));}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+11.3;a*=.5;}return s;}`;
  const PLEIN = `#version 300 es
out vec2 u;void main(){u=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(u*2.-1.,0,1);}`;
  // --- Fabrication des matériaux : couleur relative et hauteur, puis normales ---
  const FT = `#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform int k;
float hp(vec2 p,float n){return fract(sin(dot(mod(p,n),vec2(127.1,311.7))+n)*43758.5453);}
float np(vec2 p,float n){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hp(i,n),hp(i+vec2(1,0),n),f.x),mix(hp(i+vec2(0,1),n),hp(i+1.,n),f.x),f.y);}
float fp(vec2 p,float n){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*np(p*n,n);n*=2.;a*=.5;p+=.137;}return s;}
vec3 vor(vec2 p,vec2 n,float j){vec2 i=floor(p*n),f=fract(p*n);float a=9.,b=9.,id=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),c=mod(i+g,n);vec2 r=vec2(fract(sin(dot(c,vec2(12.98,78.23)))*43758.5),fract(sin(dot(c,vec2(39.34,11.13)))*24634.6));vec2 d=g+.5+(r-.5)*j-f;float l=max(abs(d.x),abs(d.y))*.55+length(d)*.45;if(l<a){b=a;a=l;id=r.x*.7+r.y*.3;}else if(l<b)b=l;}return vec3(a,b-a,id);}
void main(){vec2 p=u;vec3 c=vec3(1);float h=.5;float f1=fp(p,8.),f2=fp(p+.3,32.);
if(k==0){h=.5+(f2-.5)*.35+(fp(p+.7,4.)-.5)*.3;c*=.9+.2*f1;float cr=abs(np(p*6.+vec2(f1,f2)*1.5,6.)-.5);c*=mix(.86,1.,smoothstep(0.,.012,cr));}
else if(k==1){vec3 v=vor(p+vec2(f1,f2)*.03,vec2(6,10),.72);float m=smoothstep(.03,.17,v.y);h=m*(.62+.3*v.z)+(f2-.5)*.22;c=mix(vec3(1.06,1.03,.97)*.92,vec3(.74+.5*v.z)*mix(vec3(1.05,.99,.9),vec3(.93,.97,1.02),fract(v.z*7.)),m)*(.82+.36*f2);}
else if(k==2){vec2 q=p*vec2(8,26);float r=floor(q.y);q.x+=mod(r,2.)*.5;vec2 i=vec2(mod(floor(q.x),8.),r),f=fract(q);float m=smoothstep(.0,.05,f.x)*smoothstep(1.,.95,f.x)*smoothstep(0.,.16,f.y)*smoothstep(1.,.84,f.y);float d=hp(i,97.);h=m*(.7+.2*d)+(f2-.5)*.18;c=mix(vec3(1.25,1.2,1.12)*.95,vec3(.72+.52*d)*mix(vec3(1.06,.96,.92),vec3(.92,.95,1.),hp(i+3.,97.)),m)*(.85+.3*f2);}
else if(k==3){float x=p.x*8.,b=floor(x),f=fract(x),d=hp(vec2(b,1),31.);float g=fp(vec2(p.x*3.+d,p.y*.12+d),16.);float m=smoothstep(0.,.05,f)*smoothstep(1.,.95,f);h=m*(.65+.2*d)+(g-.5)*.4;c=vec3(.7+.45*d)*(.72+.56*g)*mix(.42,1.,m);}
else if(k==4||k==5){vec2 n=k==4?vec2(10,14):vec2(9,16);vec2 q=p*n;float r=floor(q.y);q.x+=mod(r,2.)*.5;vec2 i=vec2(mod(floor(q.x),n.x),r),f=fract(q);float d=hp(i,89.);float g=smoothstep(0.,.05,f.x)*smoothstep(1.,.95,f.x);float bas=k==4?.10*pow(abs(f.x-.5)*2.,3.):.015;float m=smoothstep(bas,bas+.07,f.y);h=(1.-f.y*.72)*(.72+.22*d)*mix(.55,1.,g);h=mix(.12,h,m)+(k==4?.12*(1.-pow(abs(f.x-.5)*2.,2.)):0.)+(f2-.5)*.1;c=vec3(.76+.36*d)*mix(vec3(1.08,.95,.86),vec3(.9,.97,1.),hp(i+7.,89.)*(k==4?.7:1.))*mix(.36,1.,m*g)*(.8+.4*f2);}
else if(k==6){float g=fp(vec2(p.x*4.,p.y*.35),24.),r=fract(p.y*4.);h=g*.8+.25*(1.-r);c=vec3(.6+.85*g)*mix(.7,1.,smoothstep(0.,.18,r));}
else if(k==7){vec3 a=vor(p,vec2(46),.95),b=vor(p+.4,vec2(110),.95);float m=smoothstep(.02,.22,a.y)*step(.52,a.z);h=.35+m*.4+b.z*.18+(f1-.5)*.5;c=vec3(.86+.2*f1)*(.86+.28*b.z);c=mix(c,vec3(.72+.6*fract(a.z*9.)),m*.7);}
else if(k==8){float g=fp(p*1.,64.),q=fp(p+.21,128.);h=g*.6+q*.5;c=vec3(.62+.75*g)*mix(vec3(1.08,1.,.82),vec3(.92,1.02,.9),f1)*(.7+.6*q);}
else if(k==9){vec3 v=vor(p,vec2(13,15),.42);float m=smoothstep(.02,.2,v.y);h=m*(.6+.3*v.z)+(f2-.5)*.18;c=mix(vec3(.62,.57,.48),vec3(.76+.42*v.z),m)*(.84+.32*f2);}
else if(k==10){vec3 a=vor(p,vec2(120),.95);h=.5+a.z*.25+(f1-.5)*.2;c=vec3(.8+.35*a.z)*(.86+.28*f1);}
else if(k==11){float g=fp(vec2(p.x*2.2+f1*.12,p.y*.22),20.);h=smoothstep(.25,.75,g);c=vec3(.5+.9*g)*(.85+.3*f2);}
else if(k==12){vec2 q=p*96.;h=.5+.3*sin(q.x*6.2832)*sin(q.y*6.2832)+(f1-.5)*.3;c=vec3(.92+.16*f1);}
else{h=.5+(f1-.5)*.1;c=vec3(.97+.06*f1);}
o=vec4(clamp(c*.5,0.,1.),clamp(h,0.,1.));}`;
  const FN = `#version 300 es
precision highp float;precision highp sampler2DArray;in vec2 u;out vec4 o;uniform sampler2DArray a;uniform int k;uniform float f,n;
void main(){float e=1./n;vec3 q=vec3(u,k);float h=texture(a,q).a;float x=texture(a,q+vec3(e,0,0)).a-texture(a,q-vec3(e,0,0)).a,y=texture(a,q+vec3(0,e,0)).a-texture(a,q-vec3(0,e,0)).a;float s=0.;for(int i=0;i<12;i++){float t=float(i)*2.4,r=e*(2.+float(i));s+=max(0.,texture(a,q+vec3(cos(t)*r,sin(t)*r,0)).a-h);}
vec3 m=normalize(vec3(-x*f,-y*f,1.));o=vec4(m.xy*.5+.5,clamp(1.-s*.32,0.,1.),h);}`;
  // --- Géométrie vers les tampons ---
  const COM = `layout(std140) uniform Vue{mat4 VP;vec4 R0,R1,R2;vec4 cam;vec4 proj;vec4 soleil;vec4 csol;vec4 cciel;vec4 meteo;vec4 divers;mat4 OS;mat4 OD;};`;
  const VG = `#version 300 es
precision highp float;precision highp sampler2D;${COM}
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec2 t;layout(location=3) in vec4 c;
layout(location=4) in vec4 i0;layout(location=5) in vec4 i1;layout(location=6) in vec4 i2;
uniform int genre;uniform mat4 VPO;uniform bool ombre;uniform sampler2D os;uniform sampler2D carte;
out vec3 wp;out vec3 wn;out vec2 uv;out vec3 col;flat out int mat;flat out vec3 graine;
void main(){vec3 q=p,m=n;col=c.rgb;mat=int(c.a*255.+.5);uv=t;graine=vec3(0);float T=divers.x;
if(genre==1){float a=i0.w,s=sin(a),k=cos(a);vec3 e=vec3(i1.x,i1.y,i1.x);q=q*e;q=vec3(q.x*k-q.z*s,q.y,q.x*s+q.z*k);m=normalize(vec3(m.x*k-m.z*s,m.y,m.x*s+m.z*k));
 float w=divers.y*(q.y*.012+(mat==24?.03:0.));q.x+=sin(T*1.3+i0.x*.7+q.y*.3)*w+sin(T*3.1+q.z*2.+i0.z)*w*.35;q.z+=cos(T*1.1+i0.z*.6)*w*.6;q+=i0.xyz;if(i2.w>.5||mat==24)col*=i2.rgb*(mat==24?1.:1.);graine=vec3(i0.x,i0.z,i1.z);}
else if(genre==2){int b=int(t.x+.5),z=int(t.y+.5),l=int(i0.x+.5);vec4 a0=texelFetch(os,ivec2(b*3,l),0),a1=texelFetch(os,ivec2(b*3+1,l),0),a2=texelFetch(os,ivec2(b*3+2,l),0);q=vec3(dot(a0,vec4(p,1)),dot(a1,vec4(p,1)),dot(a2,vec4(p,1)));m=normalize(vec3(dot(a0.xyz,n),dot(a1.xyz,n),dot(a2.xyz,n)));vec3 ch=vec3(.1,.085,.075)*(1.+3.*fract(i0.y*7.3)*fract(i0.y*3.1));col=z==0?mix(vec3(.80,.60,.48),vec3(.38,.25,.18),step(.82,fract(i0.y*13.7))):z==1?ch:z==2?i1.rgb:z==3?i2.rgb:z==4?vec3(.07):z==7?ch:z==5?(i1.a>.5?vec3(.86,.88,.8):i1.rgb):i1.rgb*.6+.08;mat=z==0?26:z==5&&i1.a>.5?13:12;uv=p.xy*1.5;graine=vec3(i0.y);if(b==1&&z==0){uv=vec2(p.x,p.y+(p.z>-.02?10.:0.));graine.z=9.;}if(z==7){if(fract(i0.y*5.7)<.52)q=a0.www*vec3(1,0,0)+a1.www*vec3(0,1,0)+a2.www*vec3(0,0,1);col=ch;mat=12;}}
else if(genre==3){float a=i0.w,s=sin(a),k=cos(a);q=vec3(q.x*k-q.z*s,q.y,q.x*s+q.z*k)+i0.xyz;m=vec3(m.x*k-m.z*s,m.y,m.x*s+m.z*k);}
else if(genre==4){vec4 g=textureLod(carte,vec2((q.x+64.)/128.,(q.z+18.)/128.),0.);}
wp=q;wn=m;gl_Position=(ombre?VPO:VP)*vec4(q,1);}`;
  const FG = `#version 300 es
precision highp float;precision highp int;precision highp sampler2DArray;${COM}
in vec3 wp;in vec3 wn;in vec2 uv;in vec3 col;flat in int mat;flat in vec3 graine;
layout(location=0) out vec4 g0;layout(location=1) out vec4 g1;layout(location=2) out vec4 g2;
uniform sampler2DArray ta,tn;uniform sampler2D feu,carte,masque,ecr;
${BRUIT}
const float ECH[14]=float[14](3.,3.,2.,2.,2.2,2.2,2.,2.,2.,2.,3.,1.4,.5,2.);
const float REL[14]=float[14](.004,.055,.016,.018,.05,.022,.05,.014,.03,.045,.004,.05,.0,.0);
const float RUG[14]=float[14](.93,.9,.88,.8,.82,.55,.96,.95,.95,.8,.86,.95,.95,.5);
void main(){vec3 N=normalize(wn),V=normalize(cam.xyz-wp);float D=length(cam.xyz-wp);if(mat!=24&&dot(N,V)<0.)N=-N;vec3 A=col*col;float ru=.8,cav=1.,em=0.,tr=0.;int m=mat;vec3 NG=N;
if(m==24){vec4 f=texture(feu,uv);float s=f.a*(1.+max(0.,D-14.)*.02);if(s<.42)discard;A*=f.rgb*f.rgb*2.1;A=mix(vec3(dot(A,vec3(.33))),A,.82);if(uv.x>.5&&uv.y<.5)A*=mix(.45,1.35,uv.y*2.);else if(uv.y<.5)A*=mix(.6,1.25,uv.y*2.);A*=.8+.4*h1(floor(graine.xy*3.)+floor(uv*4.));ru=.62;tr=1.;if(dot(N,V)<-.25)N=normalize(N+V*.6);}
else if(m<14||m==25){int L=m;vec2 q=uv;float pw=0.;
 if(m==25){vec2 g=(wp.xz+vec2(64,18))/128.;vec2 w=vec2(fb(wp.xz*1.7),fb(wp.zx*1.7+9.))-.5;g+=w*.0085+(vec2(vn(wp.xz*9.),vn(wp.zx*9.))-.5)*.002;vec4 K=texture(carte,g),Q=texture(masque,g);A=K.rgb*K.rgb;float he=Q.r+(vn(wp.xz*6.)-.5)*.35;L=he>.5?8:Q.b>.5?10:Q.b>.2?9:7;q=wp.xz;pw=1.-Q.g;if(Q.g>.4){A*=.35;}if(L==8){A=mix(vec3(dot(A,vec3(.33))),A,.72);A*=mix(vec3(1.12,1.,.8),vec3(.84,.96,.86),fb(wp.xz*.35))*(.75+.5*fb(wp.xz*1.3+4.));}else{A*=.62+.72*fb(wp.xz*.22);A*=.82+.36*fb(wp.zx*.9+3.);float ea=smoothstep(.36,.5,he);A*=1.-ea*.25;}}
 float e=ECH[L],rl=REL[L]*(m==25&&L==8?1.:1.);vec2 st=q/e;
 vec3 dp1=dFdx(wp),dp2=dFdy(wp);vec2 du1=dFdx(st),du2=dFdy(st);vec3 p2=cross(dp2,N),p1=cross(N,dp1);vec3 Tg=p2*du1.x+p1*du2.x,Bt=p2*du1.y+p1*du2.y;float iv=inversesqrt(max(max(dot(Tg,Tg),dot(Bt,Bt)),1e-12));mat3 TB=mat3(Tg*iv,Bt*iv,N);
 vec2 gx=du1,gy=du2;float lod=smoothstep(34.,12.,D);
 if(rl>.01&&lod>0.){vec3 v=transpose(TB)*V;vec2 pas=-v.xy/max(.22,v.z)*rl/e*lod/12.;float h=1.,H=textureGrad(tn,vec3(st,L),gx,gy).a,pH=H;for(int i=0;i<12;i++){if(H>=h)break;h-=1./12.;st+=pas;pH=H;H=textureGrad(tn,vec3(st,L),gx,gy).a;}float a=H-h,b=h+1./12.-pH;st-=pas*(a/max(.0001,a+b));}
 vec4 a=textureGrad(ta,vec3(st,L),gx,gy),n=textureGrad(tn,vec3(st,L),gx,gy);vec2 nx=n.xy*2.-1.;N=normalize(TB*vec3(nx,sqrt(max(.05,1.-dot(nx,nx)))));cav=n.z;A*=a.rgb*a.rgb*4.;ru=RUG[L];if(m==8){A=mix(vec3(dot(A,vec3(.33))),A,.72)*(.7+.6*fb(wp.xz*.6));}
 if(m<13){float s=fb(vec2(uv.x*.5+wp.z*.13,wp.y*.4)+3.);A*=.82+.36*s;if(m!=12){float b=smoothstep(1.1,0.,wp.y+s*.7-.2);A=mix(A,A*vec3(.52,.5,.43),b*.7);float co=smoothstep(.55,.8,fb(vec2(uv.x*2.4,uv.y*.16)+7.));A*=1.-co*.2*step(abs(NG.y),.5);if(m==1||m==5||m==4){float mo=smoothstep(.62,.82,fb(uv*.8+31.)+NG.y*.05);A=mix(A,vec3(.075,.095,.035)*(.6+a.a),mo*.5);}}}
 float mouille=meteo.x*(m==12?.3:1.);if(m==25)mouille=max(mouille,smoothstep(.3,.9,1.-pw)*.9);if(mouille>0.){float fl=m==25&&L!=8?smoothstep(.5,.66,fb(wp.xz*.42+5.)+.12*meteo.x-.05*a.a):0.;A*=mix(1.,.55,mouille*.8);ru=mix(ru,.38,mouille*.7);if(fl>0.){ru=mix(ru,.04,fl*mouille);N=normalize(mix(N,vec3(0,1,0),fl*mouille*.96));cav=mix(cav,1.,fl);A*=1.-fl*mouille*.35;}}}
else if(m==20||m==28){float r=m==28?0.:h1(floor(uv*.37)+floor(wp.xz*.21));A=vec3(.012,.016,.018);vec3 rv=refract(-V,N,.8);float d=uv.y-rv.y*2.;A+=vec3(.05,.042,.032)*smoothstep(.2,.0,abs(fract(uv.x*.9+rv.x)-.5)-.18)*r;ru=.06;em=m==28?0.:.3+.45*r;N=normalize(N+(vec3(vn(wp.xy*1.7),vn(wp.yz*1.7),vn(wp.zx*1.7))-.5)*.035);}
else if(m==21){A=vec3(.016,.028,.022);float T=divers.x;vec2 w=wp.xz;vec2 g=vec2(0);for(int i=0;i<4;i++){float k=float(i),f=1.1*pow(1.9,k);vec2 d=vec2(cos(k*2.1+.4),sin(k*2.1+.4));float c=cos(dot(w,d)*f+T*(1.+k*.6)+vn(w*.3+k)*5.);g+=d*c*.018/(1.+k*.35);}g+=(vec2(vn(w*3.+T*.4),vn(w*3.-T*.35+5.))-.5)*.05;N=normalize(vec3(g.x,1,g.y));ru=.03;}
else if(m==27){em=1.;}
else if(m==29){A=texture(ecr,uv,-.8).rgb;A*=A;ru=.35;em=1.;}
else if(m==22){A*=.16;ru=.95;em=.22;}
else if(m==23){A=clamp(A,0.,1.);em=1.;ru=.3;}
else if(m==26){ru=.62;tr=.25;if(graine.z>8.){vec2 e=vec2(abs(uv.x)-.031,uv.y-.148);float o=smoothstep(.013,.008,length(e*vec2(1.,1.7)));float s=smoothstep(.006,.003,abs(e.y-.022))*smoothstep(.02,.014,abs(e.x));float b=smoothstep(.005,.002,abs(uv.y-.068))*smoothstep(.026,.018,abs(uv.x));A*=1.-.72*max(o,s*.8);A=mix(A,A*vec3(.75,.42,.42),b);if(fract(graine.x*9.1)>.78)A*=mix(1.,.45,smoothstep(.1,.075,uv.y)*step(uv.y,.12));}}
float ng=meteo.y;if(ng>0.&&m!=21&&m!=20&&m!=23&&m!=26&&m!=27&&m!=28&&m!=29){float s=smoothstep(.35,.75,NG.y+(N.y-NG.y)*.4+(fb(wp.xz*1.3)-.5)*.5)*ng;if(m==25)s=ng*smoothstep(.12,.4,fb(wp.xz*.5+2.)+.25*ng)*(1.-.0);if(m==24)s=smoothstep(.1,.8,N.y)*ng*.8;if(m==12)s*=.25;A=mix(A,vec3(.8,.84,.9),s);ru=mix(ru,.75,s);N=normalize(mix(N,normalize(NG+(vec3(vn(wp.xz*5.),0,vn(wp.zx*5.))-.5)*.25),s*.7));cav=mix(cav,1.,s*.7);tr*=1.-s;}
g0=vec4(sqrt(clamp(A,0.,1.)),float(m)/255.);g1=vec4(N*.5+.5,0);g2=vec4(ru,cav,em,tr);}`;
  const FO = `#version 300 es
precision highp float;precision highp int;in vec3 wp;in vec3 wn;in vec2 uv;in vec3 col;flat in int mat;flat in vec3 graine;uniform sampler2D feu;void main(){if(mat==24&&texture(feu,uv).a<.42)discard;if(mat==21)discard;}`;
  const REC = `uniform sampler2D prof;float lz(float d){float n=proj.z,f=proj.w;return 2.*f*n/((f+n)-(d*2.-1.)*(f-n));}
vec3 vpos(vec2 u,float z){return vec3((u.x*2.-1.)*z*proj.x,(u.y*2.-1.-cam.w)*z*proj.y,z);}
vec3 monde(vec3 v){return cam.xyz+R0.xyz*v.x+R1.xyz*v.y+R2.xyz*v.z;}
vec3 vue(vec3 w){w-=cam.xyz;return vec3(dot(w,R0.xyz),dot(w,R1.xyz),dot(w,R2.xyz));}
vec2 ecr(vec3 v){return vec2(v.x/(v.z*proj.x),v.y/(v.z*proj.y)+cam.w)*.5+.5;}`;
  const FA = `#version 300 es
precision highp float;precision highp int;${COM}
in vec2 u;out vec4 o;uniform sampler2D nor;uniform vec2 px;${REC}
void main(){float d=textureLod(prof,u,0.).r;if(d>=1.){o=vec4(1,1,0,0);return;}float z=lz(d);vec3 p=vpos(u,z);vec3 w=textureLod(nor,u,0.).xyz*2.-1.;vec3 n=normalize(vec3(dot(w,R0.xyz),dot(w,R1.xyz),dot(w,R2.xyz)));p+=n*z*.0016;
float r=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,s=0.,b=0.;
for(int i=0;i<18;i++){float k=(float(i)+.5)/18.,a=r+float(i)*2.39996;bool G=(i&1)==1;float R=G?2.6:.62;vec2 q=vec2(cos(a),sin(a))*sqrt(k)*R/z;vec2 e=u+q*.5/proj.xy;if(e.x<0.||e.x>1.||e.y<0.||e.y>1.)continue;float zz=lz(textureLod(prof,e,0.).r);vec3 v=vpos(e,zz)-p;float l=length(v)+1e-4;float c=max(0.,dot(n,v/l)-.09)*smoothstep(R*1.6,R*.35,l);if(G)b+=c;else s+=c;}
o=vec4(clamp(1.-s*.25,0.,1.),clamp(1.-b*.2,0.,1.),0,0);}`;
  const FB = `#version 300 es
precision highp float;precision highp int;${COM}
in vec2 u;out vec4 o;uniform sampler2D t;uniform vec2 d;${REC}
void main(){float z=lz(textureLod(prof,u,0.).r);vec2 s=vec2(0);float w=0.;for(int i=-4;i<=4;i++){vec2 e=u+d*float(i);float k=exp(-float(i*i)*.09)*exp(-abs(lz(textureLod(prof,e,0.).r)-z)*9./(1.+z*.06));s+=textureLod(t,e,0.).rg*k;w+=k;}o=vec4(s/w,0,0);}`;
  const CIEL = `vec3 ciel(vec3 d){float h=max(d.y,0.),cv=meteo.w,nu=divers.z;float s=max(0.,dot(d,soleil.xyz));vec3 z=mix(vec3(.13,.27,.55),vec3(.42,.46,.5),cv),b=mix(vec3(.62,.72,.80),vec3(.60,.63,.65),cv);float bas=smoothstep(.34,.02,soleil.y);b=mix(b,vec3(1.,.56,.30),bas*.62*(1.-cv*.75));z=mix(z,vec3(.16,.20,.38),bas*.5);vec3 c=mix(b,z,pow(h,.42));
vec2 q=d.xz/(d.y+.12)*1.15+divers.x*.004;float n=fb(q),n2=fb(q*2.3+n*1.4);float cl=smoothstep(mix(.54,.2,cv),mix(.82,.62,cv),n*.62+n2*.42)*smoothstep(.0,.16,d.y);vec3 cc=mix(vec3(.95,.95,.94),vec3(.5,.53,.56),clamp(cv*.65+(n2-.35)*.6,0.,1.));cc=mix(cc,vec3(1.,.66,.45),bas*.5*(1.-cv));c=mix(c,cc,cl*.85);
c+=csol.rgb*(pow(s,900.)*6.+pow(s,40.)*.10+pow(s,6.)*.05)*(1.-cv*.9)*(1.-cl*.8)*(1.-nu);c*=mix(1.,.012,nu);c+=nu*mix(vec3(.010,.013,.024),vec3(.03,.024,.018),pow(1.-h,5.));return c;}`;
  const FL = `#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;${COM}
in vec2 u;out vec4 o;uniform sampler2D alb,nor,mr,ao;uniform sampler2DShadow ombS,ombD;uniform sampler2D prec;uniform vec4 lum[24];uniform vec4 lco[24];uniform int nl;uniform int reflets;${REC}
${BRUIT}
${CIEL}
float omb(sampler2DShadow s,vec4 c,float r,float biais){vec3 q=c.xyz*.5+.5;if(q.x<.002||q.x>.998||q.y<.002||q.y>.998||q.z>1.)return 1.;float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,v=0.;for(int i=0;i<12;i++){float k=sqrt((float(i)+.5)/12.),t=a+float(i)*2.39996;v+=textureLod(s,vec3(q.xy+vec2(cos(t),sin(t))*k*r,q.z-biais),0.);}return v/12.;}
float ggx(float nh,float r){float a=r*r;a*=a;float d=nh*nh*(a-1.)+1.;return a/(3.1416*d*d);}
void main(){float d=textureLod(prof,u,0.).r;vec3 v1=vpos(u,1.);vec3 dir=normalize(R0.xyz*v1.x+R1.xyz*v1.y+R2.xyz*v1.z);if(d>=1.){o=vec4(mix(ciel(dir),cciel.rgb,clamp(meteo.z*9.*(1.-max(0.,dir.y)*1.6),0.,.97)),1);return;}
float z=lz(d);vec3 P=monde(vpos(u,z));vec4 g=textureLod(alb,u,0.);vec3 A=g.rgb*g.rgb;int m=int(g.a*255.+.5);vec3 N=normalize(textureLod(nor,u,0.).xyz*2.-1.);vec4 M=textureLod(mr,u,0.);vec2 oc=textureLod(ao,u,0.).rg;vec3 V=-dir;float ru=max(.045,M.r),nu=divers.z;
float AO=oc.x*oc.y;float cav=M.g;vec3 L=soleil.xyz;float nl0=dot(N,L);float lam=M.a>.5?mix(max(0.,nl0),.5+.5*nl0,.45):max(0.,nl0);float s=0.;if(csol.a>0.&&(lam>0.||M.a>.5)){vec3 Q=P+N*(.03+z*.0009);s=omb(ombS,OS*vec4(Q,1),.0011+cciel.a*.004,.0007)*omb(ombD,OD*vec4(P+N*.02,1),.0016,.0012);}
vec3 H=normalize(L+V);float nv=clamp(dot(N,V),.05,1.),nh=max(0.,dot(N,H)),vh=max(0.,dot(V,H));float F0=m==21?.02:.04,Fr=F0+(1.-F0)*pow(max(0.,1.-vh),5.);float sp=ggx(nh,max(ru,.12))*Fr/(4.*mix(1.,nv,.6)+.2);
vec3 sol=csol.rgb*csol.a*s;vec3 c=A*sol*lam*mix(1.,cav,.5)+sol*sp*max(0.,nl0)*cav;if(M.a>.5)c+=A*vec3(1.25,1.15,.45)*sol*pow(max(0.,-nl0)*.5+max(0.,dot(-V,L))*.5,2.)*.8;
// lumière du ciel, rebond du sol, occlusion teintée par la couleur de la surface
float ha=N.y*.5+.5;vec3 cu=cciel.rgb;vec3 so=cu*vec3(.40,.35,.27)+csol.rgb*csol.a*max(0.,L.y)*vec3(.12,.10,.07);vec3 am=mix(so,cu*vec3(.92,1.,1.12),ha);float a2=AO*cav;vec3 aoc=max(vec3(a2),((a2*(2.0404*A-.3324)+(-4.7951*A+.6417))*a2+(2.7552*A+.6903))*a2);c+=A*am*aoc;
// lampadaires, fenêtres, projecteurs
for(int i=0;i<nl;i++){vec3 q=lum[i].xyz-P;float r=lum[i].w,l=length(q);if(l>r)continue;vec3 D=q/l;float at=pow(max(0.,1.-pow(l/r,2.)),2.)/(1.+l*l*.22);float nd=max(0.,dot(N,D)*.85+.15);vec3 hh=normalize(D+V);c+=lco[i].rgb*lco[i].a*at*(A*nd+ggx(max(0.,dot(N,hh)),max(ru,.2))*.03*nd)*mix(1.,AO,.7);}
if(m==29){c=A*1.25/divers.w+c*.12;}else if(m==27){c=ciel(normalize(dir+vec3(0,.15,0)));}else if(m==20){c+=vec3(1.,.68,.34)*M.b*nu*.42;}else if(m==22)c+=vec3(1.,.6,.28)*M.b*nu*.22;else if(m==23){float bl=step(A.r+.2,A.b);c+=mix(mix(A*.3,A*vec3(1.,.8,.55)*6.,nu),A*9.,bl);}
// reflets : eau, vitres, sol mouillé
if(ru<.5&&reflets>0){float f=F0+(1.-F0)*pow(max(0.,1.-nv),5.);if(m==20||m==28)f=max(f,.12);f*=smoothstep(.5,.12,ru);if(f>.012){vec3 Rf=reflect(dir,N);Rf.y=abs(Rf.y)*step(.5,float(m==21))+Rf.y*(1.-step(.5,float(m==21)));vec3 rc=ciel(normalize(vec3(Rf.x,max(.02,Rf.y),Rf.z)));rc=mix(rc,cciel.rgb,clamp(meteo.z*5.,0.,.9));if(m!=20&&m!=28){vec3 a=vue(P+N*.05),b=vec3(dot(Rf,R0.xyz),dot(Rf,R1.xyz),dot(Rf,R2.xyz));float t=.25,jj=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.2)))*43758.5);t*=1.+jj*.4;for(int i=0;i<34;i++){vec3 q=a+b*t;if(q.z<.5)break;vec2 e=ecr(q);if(e.x<0.||e.x>1.||e.y<0.||e.y>1.)break;float dz=q.z-lz(textureLod(prof,e,0.).r);if(dz>0.&&dz<.6+t*.12){vec4 k=textureLod(prec,e,0.);if(k.a>.5){float bo=smoothstep(0.,.1,min(min(e.x,1.-e.x),min(e.y,1.-e.y)));rc=mix(rc,k.rgb,bo);}break;}t*=1.17;}}c=mix(c,rc,f*(m==21?1.:mix(1.,cav,.5)));}}
float br=1.-exp(-z*meteo.z*(1.+.6*exp(-max(0.,P.y)*.25)));vec3 cb=mix(cciel.rgb*1.05,ciel(normalize(vec3(dir.x,.03,dir.z))),.35);cb+=csol.rgb*csol.a*pow(max(0.,dot(dir,L)),8.)*.12;c=mix(c,cb,br);o=vec4(min(max(c,vec3(0)),vec3(60)),1);}`;
  const VP_ = `#version 300 es
precision highp float;${COM}
uniform int gp;uniform vec4 par[40];out vec2 q;out vec4 k;
float h(float n){return fract(sin(n*12.9898)*43758.5453);}
void main(){int i=gl_VertexID/6,j=gl_VertexID%6;vec2 c=vec2(j==1||j==2||j==4?1.:-1.,j==2||j==4||j==5?1.:-1.);q=c;float n=float(i),T=divers.x;vec3 w,ax,ay;
if(gp==0){vec3 b=vec3(h(n)*46.-23.,0,h(n+.3)*42.);float v=19.+h(n+.7)*5.;b.y=mod(h(n+.5)*17.-T*v,17.);w=b+vec3(0,-1,cam.z+1.5);ax=R0.xyz*.0065*(1.+b.z*.05);ay=vec3(.05,.42,0);k=vec4(vec3(.62,.67,.72)*(cciel.rgb+.02)*1.3,.30);}
else if(gp==1){vec3 b=vec3(h(n)*44.-22.,0,h(n+.3)*44.);b.y=mod(h(n+.5)*15.-T*(.9+h(n+.9)*.7),15.);b.x+=sin(T*.7+n)*.5;b.z+=cos(T*.5+n*2.)*.4;w=b+vec3(0,-1,cam.z+1.2);float r=.012+h(n+.2)*.016;ax=R0.xyz*r;ay=R1.xyz*r;k=vec4(vec3(1.5)*(cciel.rgb+.03),.85);}
else{int s=i/90;vec4 a=par[s*2],b=par[s*2+1];float m=float(i%90),v=fract(h(m+.1)+T*(.9+h(m)*.5)/max(.6,a.w*.32));float y=a.w*(1.-pow(v*2.-1.,2.));float an=h(m+.4)*6.28;w=vec3(a.x,a.y,a.z)+vec3(cos(an),0,sin(an))*v*(.12+a.w*.09)*b.w+vec3(0,y,0);float r=(.05+.10*v)*(b.w>1.5?2.2:1.);ax=R0.xyz*r;ay=R1.xyz*r*1.6;k=vec4(b.rgb*(b.w>1.5?vec3(1.):(cciel.rgb*1.4+csol.rgb*csol.a*.25)),a.w<.1?0.:.34*(1.-v*.5));}
gl_Position=VP*vec4(w+ax*c.x+ay*c.y,1);}`;
  const FP = `#version 300 es
precision highp float;precision highp int;in vec2 q;in vec4 k;out vec4 o;void main(){float a=smoothstep(1.,.2,length(q));o=vec4(k.rgb,k.a*a);}`;
  const FH = `#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform sampler2D t;uniform vec2 d;uniform float s;void main(){vec3 c=vec3(0);float w=0.;for(int i=-6;i<=6;i++){float k=exp(-float(i*i)*.07);vec3 a=texture(t,u+d*float(i)).rgb;if(s>0.){a=min(a,vec3(12));a*=smoothstep(s*.7,s*1.6,max(a.r,max(a.g,a.b)));}c+=a*k;w+=k;}o=vec4(c/w,1);}`;
  const FF = `#version 300 es
precision highp float;precision highp int;${COM}
in vec2 u;out vec4 o;uniform sampler2D t,h1_,h2_;uniform vec2 px;uniform float expo;
vec3 tm(vec3 c){c*=expo;float L=dot(c,vec3(.25,.65,.1));c=max(vec3(0),mix(vec3(L),c,1.12));c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
vec3 g(vec2 e){return tm(texture(t,e).rgb);}float l(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){vec3 m=g(u);float a=l(g(u+px*vec2(-1,-1))),b=l(g(u+px*vec2(1,-1))),c=l(g(u+px*vec2(-1,1))),d=l(g(u+px*vec2(1,1))),e=l(m);float mn=min(e,min(min(a,b),min(c,d))),mx=max(e,max(max(a,b),max(c,d)));vec3 r=m;
if(mx-mn>.055){vec2 q=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float k=1./(min(abs(q.x),abs(q.y))+max((a+b+c+d)*.03,.008));q=clamp(q*k,-7.,7.)*px;vec3 A=.5*(g(u-q*.1667)+g(u+q*.1667)),B=A*.5+.25*(g(u-q*.5)+g(u+q*.5));float lb=l(B);r=lb<mn||lb>mx?A:B;}else{vec3 s=(g(u+vec2(px.x,0))+g(u-vec2(px.x,0))+g(u+vec2(0,px.y))+g(u-vec2(0,px.y)))*.25;r=m+(m-s)*.35;}
vec3 hb=texture(h1_,u).rgb*.6+texture(h2_,u).rgb*.55;r=1.-(1.-r)*(1.-clamp(hb*expo*.22,0.,.8));float L=l(r);r=mix(vec3(L),r,.94-.32*divers.z);r=(r-.5)*1.045+.5;vec2 v=u-.5;r*=1.-dot(v,v)*.48;float n=fract(sin(dot(gl_FragCoord.xy+fract(divers.x*7.)*91.,vec2(12.9898,78.233)))*43758.5453)-.5;r+=n*(.018+.055*divers.z)*(1.-L*.6);o=vec4(r,1);}`;
  const FCP = `#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform sampler2D t;void main(){o=texture(t,u);}`;

  function prog(v, f) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h) + s.slice(0, 80)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), m = a.name.replace('[0]', ''); u[m] = gl.getUniformLocation(p, a.name); } const b = gl.getUniformBlockIndex(p, 'Vue'); if (b < 1e6) gl.uniformBlockBinding(p, b, 0); return { p, u }; }
  function tex(w, h, f, o = {}) { const t = gl.createTexture(), c = o.cible || gl.TEXTURE_2D; gl.bindTexture(c, t); if (o.n) gl.texStorage3D(c, o.niv || 1, f, w, h, o.n); else gl.texStorage2D(c, o.niv || 1, f, w, h); const l = o.lin === 0 ? gl.NEAREST : gl.LINEAR; gl.texParameteri(c, gl.TEXTURE_MAG_FILTER, l); gl.texParameteri(c, gl.TEXTURE_MIN_FILTER, o.niv > 1 ? gl.LINEAR_MIPMAP_LINEAR : l); const r = o.rep ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(c, gl.TEXTURE_WRAP_S, r); gl.texParameteri(c, gl.TEXTURE_WRAP_T, r); return t; }
  function fbo(cs, d) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); cs.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); if (d) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0); gl.drawBuffers(cs.length ? cs.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('tampon incomplet'); return f; }
  const lie = (p, n, t, i, c = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(c, t); if (p.u[n]) gl.uniform1i(p.u[n], i); };
  const plein = () => { gl.bindVertexArray(vide); gl.drawArrays(gl.TRIANGLES, 0, 3); };

  function materiaux() {
    const N = 512, n = 14, niv = 10, A = gl.TEXTURE_2D_ARRAY, f = gl.createFramebuffer(); T.ta = tex(N, N, gl.RGBA8, { cible: A, n, niv, rep: 1 }); T.tn = tex(N, N, gl.RGBA8, { cible: A, n, niv, rep: 1 }); const an = gl.getExtension('EXT_texture_filter_anisotropic'); gl.viewport(0, 0, N, N); gl.disable(gl.DEPTH_TEST);
    for (let pas = 0; pas < 2; pas++) { const p = pas ? P.tn : P.ta; gl.useProgram(p.p); for (let k = 0; k < n; k++) { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, pas ? T.tn : T.ta, 0, k); gl.uniform1i(p.u.k, k); if (pas) { lie(p, 'a', T.ta, 0, A); gl.uniform1f(p.u.f, [1.2, 5, 3, 3, 6, 3.4, 4, 2.4, 3, 5, 1.2, 5, .5, .3][k]); gl.uniform1f(p.u.n, N); } plein(); } gl.bindTexture(A, pas ? T.tn : T.ta); gl.generateMipmap(A); if (an) gl.texParameterf(A, an.TEXTURE_MAX_ANISOTROPY_EXT, 8); }
    gl.deleteFramebuffer(f);
    // Feuillages : quatre vignettes (feuilles d'été, feuilles sèches, aiguilles, herbe)
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); let s = 5; const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; const f1 = (x, y, a, l, w, col) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(w, l * .4, 0, l); g.quadraticCurveTo(-w, l * .4, 0, 0); g.fill(); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, l); g.stroke(); g.restore(); };
    const zone = (x, y, d) => { g.save(); g.beginPath(); g.rect(x, y, 256, 256); g.clip(); g.translate(x, y); d(); g.restore(); };
    zone(0, 0, () => { g.strokeStyle = '#6b5a45'; g.lineWidth = 3; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(128, 250); g.quadraticCurveTo(128 + (r() - .5) * 60, 150, 20 + r() * 216, 20 + r() * 150); g.stroke(); } for (let i = 0; i < 120; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 100, v = 150 + r() * 90; f1(128 + Math.cos(a) * d, 122 + Math.sin(a) * d, r() * 6.28, 20 + r() * 14, 9 + r() * 5, `rgb(${v * .93},${v},${v * .85})`); } });
    zone(256, 0, () => { g.strokeStyle = '#7a6a58'; for (let i = 0; i < 16; i++) { g.lineWidth = 1.5 + r() * 2; g.beginPath(); g.moveTo(128, 252); g.quadraticCurveTo(128 + (r() - .5) * 120, 140, 10 + r() * 236, 8 + r() * 180); g.stroke(); } for (let i = 0; i < 26; i++) { const v = 150 + r() * 90; f1(20 + r() * 216, 20 + r() * 180, r() * 6.28, 17 + r() * 10, 8 + r() * 4, `rgb(${v},${v * .9},${v * .75})`); } });
    zone(0, 256, () => { g.strokeStyle = '#5b4a38'; g.lineWidth = 5; g.beginPath(); g.moveTo(128, 252); g.lineTo(128, 12); g.stroke(); const br = (x, y, a, l) => { g.lineWidth = 2.4; g.strokeStyle = '#5b4a38'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); for (let t = 4; t < l; t += 2.6) for (const q of [-1, 1]) { const v = 140 + r() * 90; g.strokeStyle = `rgb(${v * .86},${v},${v * .86})`; g.lineWidth = 2; const X = x + Math.cos(a) * t, Y = y + Math.sin(a) * t, b = a + q * (.7 + r() * .3), e = 11 + r() * 5; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.cos(b) * e, Y + Math.sin(b) * e); g.stroke(); } }; for (let i = 0; i < 9; i++) for (const q of [-1, 1]) br(128, 236 - i * 25, -1.57 + q * 1.0, 100 - i * 9.6); });
    zone(256, 256, () => { for (let i = 0; i < 54; i++) { const v = 130 + r() * 110, x = 30 + r() * 196, h = 90 + r() * 150, b = (r() - .5) * 90; g.fillStyle = `rgb(${v * .96},${v},${v * .72})`; g.beginPath(); g.moveTo(x - 4, 256); g.quadraticCurveTo(x + b * .3, 256 - h * .6, x + b, 256 - h); g.quadraticCurveTo(x + b * .3 + 6, 256 - h * .6, x + 5, 256); g.fill(); } });
    T.feu = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, T.feu); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); const im = g.getImageData(0, 0, 512, 512), D = im.data; for (let i = 0; i < D.length; i += 4) if (D[i + 3] < 8) { D[i] = 150; D[i + 1] = 155; D[i + 2] = 130; } gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 5);
  }
  function init() {
    if (gl !== null) return ok; try {
      cv = document.createElement('canvas'); gl = cv.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); if (!gl || !gl.getExtension('EXT_color_buffer_float')) throw Error('WebGL 2 indisponible'); gl.getExtension('OES_texture_float_linear'); const d = gl.getExtension('WEBGL_debug_renderer_info'); info = d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); if (/swiftshader|llvmpipe|basic render/i.test(info) && !Rendu.force) throw Error('pas de carte graphique');
      vide = gl.createVertexArray(); P = { ta: prog(PLEIN, FT), tn: prog(PLEIN, FN), g: prog(VG, FG), o: prog(VG, FO), a: prog(PLEIN, FA), b: prog(PLEIN, FB), l: prog(PLEIN, FL), p: prog(VP_, FP), h: prog(PLEIN, FH), f: prog(PLEIN, FF), c: prog(PLEIN, FCP) }; materiaux();
      T.ub = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, T.ub); gl.bufferData(gl.UNIFORM_BUFFER, 64 * 3 + 16 * 10, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, T.ub);
      for (const [k, n] of [['S', 2048], ['D', 1024]]) { const t = tex(n, n, gl.DEPTH_COMPONENT24, {}); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); T['o' + k] = { t, n, f: fbo([], t) }; }
      T.os = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, T.os); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 30, 1024); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; Rendu.raison = 'carte graphique interrompue'; }); ok = true;
    } catch (e) { ok = false; gl = gl || 0; Rendu.raison = e.message; if (!/indisponible|carte graphique/.test(e.message)) console.error(e); } return ok;
  }
  function tampons(W, H) {
    const k = W + 'x' + H; if (F[k]) return F[k]; const cles = Object.keys(F); if (cles.length > 5) { const v = F[cles[0]]; for (const t of v.tt) gl.deleteTexture(t); for (const f of v.ff) gl.deleteFramebuffer(f); delete F[cles[0]]; }
    const tt = [], ff = [], t = (w, h, f, o) => { const x = tex(w, h, f, o); tt.push(x); return x; }, b = (c, d) => { const x = fbo(c, d); ff.push(x); return x; }, w2 = W >> 1, h2 = H >> 1, w4 = W >> 2, h4 = H >> 2, w8 = W >> 4, h8 = H >> 4, N = { lin: 0 }, o = { W, H, tt, ff };
    for (const s of ['s', 'd']) { const a = t(W, H, gl.RGBA8, N), n = t(W, H, gl.RGB10_A2, N), m = t(W, H, gl.RGBA8, N), p = t(W, H, gl.DEPTH_COMPONENT24, N); o[s] = { a, n, m, p, f: b([a, n, m], p) }; }
    o.ao = [0, 1].map(() => { const x = t(w2, h2, gl.RG8); return { t: x, f: b([x]) }; }); o.w2 = w2; o.h2 = h2; o.l = [0, 1].map(() => { const x = t(W, H, gl.RGBA16F); return { t: x, f: b([x]) }; }); o.lp = b([o.l[0].t], o.d.p); o.lp2 = b([o.l[1].t], o.d.p); o.h = [[w4, h4], [w4, h4], [w8, h8], [w8, h8]].map(([a, c]) => { a = Math.max(2, a); c = Math.max(2, c); const x = t(a, c, gl.RGBA16F); return { t: x, f: b([x]), w: a, h: c }; }); o.n = 0; return F[k] = o;
  }
  // --- Maillages ---
  function maille(v, i) { // v : ArrayBuffer (36 octets par sommet : position, normale, uv, couleur + matière)
    const a = gl.createVertexArray(); gl.bindVertexArray(a); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); [[3, 0], [3, 12], [2, 24]].forEach(([n, o], k) => { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, n, gl.FLOAT, false, 36, o); }); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 36, 32); const e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.STATIC_DRAW); gl.bindVertexArray(null); return { a, n: i.length, v: b, e };
  }
  function lot(m, dyn) { const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, m.v); [[3, 0], [3, 12], [2, 24]].forEach(([n, o], k) => { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, n, gl.FLOAT, false, 36, o); }); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 36, 32); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.e); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); for (let k = 0; k < 3; k++) { gl.enableVertexAttribArray(4 + k); gl.vertexAttribPointer(4 + k, 4, gl.FLOAT, false, 48, k * 16); gl.vertexAttribDivisor(4 + k, 1); } gl.bindVertexArray(null); return { a, m, b, n: 0, dyn }; }
  function remplir(l, d) { gl.bindBuffer(gl.ARRAY_BUFFER, l.b); gl.bufferData(gl.ARRAY_BUFFER, d, l.dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); l.n = d.length / 12; }
  function majTexture(t, c) { if (!t) { t = textureDe(c); } gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t; }
  function textureDe(c, o = {}) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }

  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
  const nor = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, vec = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sca = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function ombreMat(L, c, r) { const z = nor(L), x = nor(vec(Math.abs(z[1]) > .99 ? [1, 0, 0] : [0, 1, 0], z)), y = vec(z, x), n = r > 30 ? 2048 : 1024, pas = 2 * r / n, a = Math.round(sca(x, c) / pas) * pas, b = Math.round(sca(y, c) / pas) * pas, e = sca(z, c), q = 90; return new Float32Array([x[0] / r, y[0] / r, -z[0] / q, 0, x[1] / r, y[1] / r, -z[1] / q, 0, x[2] / r, y[2] / r, -z[2] / q, 0, -a / r, -b / r, e / q, 1]); }

  function dessiner(sc, p, genre, VPO) { // sc : { maillages, lots } ; genre : 'fixe' ou 'mobile'
    gl.useProgram(p.p); const om = !!VPO; gl.uniform1i(p.u.ombre, om ? 1 : 0); if (om) gl.uniformMatrix4fv(p.u.VPO, false, VPO); lie(p, 'feu', T.feu, 0); lie(p, 'os', T.os, 4); if (!om) { lie(p, 'ta', T.ta, 1, gl.TEXTURE_2D_ARRAY); lie(p, 'tn', T.tn, 2, gl.TEXTURE_2D_ARRAY); lie(p, 'carte', sc.carte, 3); lie(p, 'masque', sc.masque, 5); lie(p, 'ecr', sc.ecran || T.feu, 6); } else if (p.u.carte) lie(p, 'carte', sc.carte, 3);
    if (genre === 'fixe') { gl.uniform1i(p.u.genre, 0); for (const m of sc.mailles) { if (om && m.sansOmbre) continue; gl.bindVertexArray(m.a); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); } for (const l of sc.lots) { if (!l.n || om && l.sansOmbre) continue; if (l.os) lie(p, 'os', l.os, 4); gl.uniform1i(p.u.genre, l.genre); gl.bindVertexArray(l.a); gl.drawElementsInstanced(gl.TRIANGLES, l.m.n, gl.UNSIGNED_INT, 0, l.n); } }
    else for (const l of sc.mobiles) { if (l.genre === 2) lie(p, 'os', T.os, 4); if (!l.n) continue; gl.uniform1i(p.u.genre, l.genre); gl.bindVertexArray(l.a); gl.drawElementsInstanced(gl.TRIANGLES, l.m.n, gl.UNSIGNED_INT, 0, l.n); }
  }
  // v : { W, H, cam, yaw, zoom, f }  a : ambiance { L, sol, solI, ciel, doux, mouille, neige, brume, couvert, vent, nuit, T, expo }
  function image(sc, v, a, q) {
    const { W, H } = v, B = tampons(W, H), f = v.f, cy = Math.cos(v.yaw), sy = Math.sin(v.yaw), cp = Math.cos(v.cam.ph), sp = Math.sin(v.cam.ph), n = .45, far = 260, C = [0, v.cam.cy, v.cam.cz], R = [[cy, 0, -sy], [sy * sp, cp, cy * sp], [sy * cp, -sp, cy * cp]], dec = 1 - 2 * v.cam.h, px = W / (2 * f), py = H / (2 * f);
    const Vm = new Float32Array([R[0][0], R[1][0], R[2][0], 0, R[0][1], R[1][1], R[2][1], 0, R[0][2], R[1][2], R[2][2], 0, -sca(R[0], C), -sca(R[1], C), -sca(R[2], C), 1]), Pm = new Float32Array([1 / px, 0, 0, 0, 0, 1 / py, 0, 0, 0, dec, (far + n) / (far - n), 1, 0, 0, -2 * far * n / (far - n), 0]), VPm = mul(Pm, Vm), OS = ombreMat(a.L, [0, 4, 26], 62), OD = ombreMat(a.L, [0, 1, C[2] + 17], 19);
    const u = new Float32Array(88); u.set(VPm, 0); u.set([...R[0], 0], 16); u.set([...R[1], 0], 20); u.set([...R[2], 0], 24); u.set([...C, dec], 28); u.set([px, py, n, far], 32); u.set([...a.L, 0], 36); u.set([...a.sol, a.solI], 40); u.set([...a.ciel, a.doux], 44); u.set([a.mouille, a.neige, a.brume, a.couvert], 48); u.set([a.T, q.vent ? a.vent : 0, a.nuit, a.expo], 52); u.set(OS, 56); u.set(OD, 72); gl.bindBuffer(gl.UNIFORM_BUFFER, T.ub); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, u);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    // ombres : le décor n'est recalculé que si le soleil a bougé
    const co = sc.id + a.L.map(x => x.toFixed(3)).join(); if (a.solI > 0 && T.oS.cle !== co) { T.oS.cle = co; gl.bindFramebuffer(gl.FRAMEBUFFER, T.oS.f); gl.viewport(0, 0, T.oS.n, T.oS.n); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); dessiner(sc, P.o, 'fixe', OS); gl.disable(gl.POLYGON_OFFSET_FILL); }
    if (a.solI > 0) { gl.bindFramebuffer(gl.FRAMEBUFFER, T.oD.f); gl.viewport(0, 0, T.oD.n, T.oD.n); gl.clear(gl.DEPTH_BUFFER_BIT); dessiner(sc, P.o, 'mobile', OD); }
    gl.viewport(0, 0, W, H); const cle = [sc.id, sc.pub, sc.ev, v.yaw, v.zoom, a.mouille.toFixed(2), a.neige.toFixed(2)].join(); if (q.vent || B.cle !== cle) { B.cle = cle; gl.bindFramebuffer(gl.FRAMEBUFFER, B.s.f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); dessiner(sc, P.g, 'fixe'); }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, B.s.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, B.d.f); for (let i = 0; i < 3; i++) { gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); gl.drawBuffers([0, 1, 2].map(j => i === j ? gl.COLOR_ATTACHMENT0 + j : gl.NONE)); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT | (i ? 0 : gl.DEPTH_BUFFER_BIT), gl.NEAREST); } gl.drawBuffers([0, 1, 2].map(j => gl.COLOR_ATTACHMENT0 + j)); gl.bindFramebuffer(gl.FRAMEBUFFER, B.d.f); dessiner(sc, P.g, 'mobile');
    gl.disable(gl.DEPTH_TEST); gl.viewport(0, 0, B.w2, B.h2); gl.bindFramebuffer(gl.FRAMEBUFFER, B.ao[0].f); gl.useProgram(P.a.p); lie(P.a, 'prof', B.d.p, 0); lie(P.a, 'nor', B.d.n, 1); plein(); gl.useProgram(P.b.p); lie(P.b, 'prof', B.d.p, 0); for (let i = 0; i < 2; i++) { gl.bindFramebuffer(gl.FRAMEBUFFER, B.ao[1 - i].f); lie(P.b, 't', B.ao[i].t, 1); gl.uniform2f(P.b.u.d, i ? 0 : 1 / B.w2, i ? 1 / B.h2 : 0); plein(); }
    const i = B.n ^= 1, l = P.l; gl.viewport(0, 0, W, H); gl.bindFramebuffer(gl.FRAMEBUFFER, B.l[i].f); gl.useProgram(l.p); lie(l, 'prof', B.d.p, 0); lie(l, 'alb', B.d.a, 1); lie(l, 'nor', B.d.n, 2); lie(l, 'mr', B.d.m, 3); lie(l, 'ao', B.ao[0].t, 4); lie(l, 'ombS', T.oS.t, 5); lie(l, 'ombD', T.oD.t, 6); lie(l, 'prec', B.l[1 - i].t, 7); const nl = Math.min(24, a.lum.length); if (nl) { gl.uniform4fv(l.u.lum, new Float32Array(a.lum.slice(0, nl).flatMap(x => x.slice(0, 4)))); gl.uniform4fv(l.u.lco, new Float32Array(a.lum.slice(0, nl).flatMap(x => x.slice(4, 8)))); } gl.uniform1i(l.u.nl, nl); gl.uniform1i(l.u.reflets, B.vu === sc.id + v.yaw + v.zoom ? 1 : 1); if (B.vu !== sc.id + v.yaw + v.zoom) { gl.bindFramebuffer(gl.FRAMEBUFFER, B.l[1 - i].f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, B.l[i].f); B.vu = sc.id + v.yaw + v.zoom; } plein();
    // pluie, neige, jets
    if (a.part || a.jets?.length) { gl.bindFramebuffer(gl.FRAMEBUFFER, i ? B.lp2 : B.lp); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(P.p.p); gl.bindVertexArray(vide); for (let k = 0; k < 8; k++) { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, null); } if (a.jets?.length) { const j = a.jets.slice(0, 20); gl.uniform1i(P.p.u.gp, 2); gl.uniform4fv(P.p.u.par, new Float32Array(j.flat())); if (j[0][7] > 1.5) gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.drawArrays(gl.TRIANGLES, 0, j.length * 540); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); } if (a.part) { gl.uniform1i(P.p.u.gp, a.part === 'neige' ? 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, (a.part === 'neige' ? 5200 : 3800) * 6); } gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST); }
    gl.useProgram(P.h.p); const flou = (s, d, x, y, se) => { gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); gl.viewport(0, 0, d.w, d.h); lie(P.h, 't', s, 0); gl.uniform2f(P.h.u.d, x, y); gl.uniform1f(P.h.u.s, se); plein(); }; const h = B.h; flou(B.l[i].t, h[1], 1.2 / h[1].w, 0, 1.35 / a.expo); flou(h[1].t, h[0], 0, 1.2 / h[0].h, 0); flou(h[0].t, h[3], 1.4 / h[3].w, 0, 0); flou(h[3].t, h[2], 0, 1.4 / h[2].h, 0);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.useProgram(P.f.p); lie(P.f, 't', B.l[i].t, 0); lie(P.f, 'h1_', h[0].t, 1); lie(P.f, 'h2_', h[2].t, 2); gl.uniform2f(P.f.u.px, 1 / W, 1 / H); gl.uniform1f(P.f.u.expo, a.expo); plein(); return cv;
  }
  function osFixe(d, n) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 30, Math.max(1, n)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); if (n) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 30, n, gl.RGBA, gl.FLOAT, d); return t; }
  function os(d, n) { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, T.os); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 30, n, gl.RGBA, gl.FLOAT, d); }
  function liberer(sc) { for (const m of sc.mailles) { gl.deleteVertexArray(m.a); gl.deleteBuffer(m.v); gl.deleteBuffer(m.e); } for (const l of [...sc.lots, ...sc.mobiles]) { gl.deleteVertexArray(l.a); gl.deleteBuffer(l.b); } gl.deleteTexture(sc.carte); gl.deleteTexture(sc.masque); if (sc.ecran) gl.deleteTexture(sc.ecran); }
  return { MAT, init, image, maille, lot, remplir, textureDe, majTexture, os, osFixe, liberer, retirer(l) { gl.deleteVertexArray(l.a); gl.deleteBuffer(l.b); gl.deleteTexture(l.os); }, durer() { const d = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, d); }, force: /[?&]3d\b/.test(location.search), raison: '', get ok() { return ok; }, get info() { return info; }, attendre() { gl.finish(); } };
})();
