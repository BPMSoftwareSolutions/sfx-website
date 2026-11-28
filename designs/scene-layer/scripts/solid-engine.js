/* The shared 3D layer's next members (designs/scene-layer, DRAFT, the solid layer). Loaded after public/js/spatial-engine.js on a page whose scene holds
 * a solid (scripts/pages.mjs), it stands in for SFXSpatialEngine with the same API and adds what the slides' artwork asks of the Spatial view:
 *   solids    a part whose mesh is solid draws bodies of a SolidCraft model (binary glTF, kept by digest), each body in its own finish (its colour, metal,
 *             roughness, and glass where the model says so), fitted into the box the page stands the part in (scripts/solids.mjs)
 *   light     physically based: a key light and a fill, a sky and a ground in the theme's palette colours, softboxes a glossy surface reflects as soft
 *             bright panels, a rim, and tone mapping; every number is data (settings.lighting.solid: the scene layer's data/layer.json solid.light)
 *   shadows   the key light's soft shadows, from a shadow map of what the frame before drew (a scene that stands still draws once more to settle them)
 *   glass     a body whose finish is glass bends and frosts what is behind it, tints it, and reflects the sky and the key light
 *   joints    a joint that grows (scale: what it carries grows about its pivot across the plane its axis is normal to, its value a size against its
 *             home's) and one that lights (light: it moves nothing, and the runtime shows the parts it carries at its value), as a 2D type's joints move
 *   drawings  a part whose mesh is drawing shows a piece of a Flat drawing (the page hands its pieces over, each cut to its outline: scripts/scene.js
 *             loadDrawing) on the square its box faces, as deep as its box (slices behind its face, a shade darker, where it is solid), casting the
 *             key light's shadow and taking it, and otherwise exactly as the Flat drawing paints it: the light paints no shading of its own on it
 *   finishes  a shape of the grammar that wears a finish (settings.lighting.solid.finishes: the scene layer's data/layer.json solid.finishes) is lit as a
 *             model's body is: its colour (the finish's own, or the part's), metal and roughness, and its grain's normal and finish maps laid over the
 *             part's own surface from its three sides (triplanar), at the finish's scale, so the grain keeps its size on any part and moves with it
 * The grammar's unit shapes are lit the same way (light.parts gives their finish), so the whole view holds one fidelity. Without WebGL it draws as the
 * shared engine does, its solids as flat-shaded triangles. Once the owner approves the design, these members move into public/js/spatial-engine.js
 * itself and this file goes. It reads no page and no selector. */
(function (root) {
'use strict';
const Base = root.SFXSpatialEngine;
if (!Base || Base.solids) return;
const { clamp, add, sub, scale, norm, mul, ident, xform, lookAt, blend, dot } = Base.math;
const meshParameter = Base.parts.meshParameter;

/* ---------------------------------------------------------------- models */
/* A glTF node's own matrix: its matrix, else its translation, rotation (a quaternion) and scale. */
const localOf = (n) => {
	if (n.matrix) return n.matrix.slice();
	const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [sx, sy, sz] = n.scale || [1, 1, 1], [tx, ty, tz] = n.translation || [0, 0, 0];
	return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
		2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
		2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1];
};
/* The matrix that turns a normal as a matrix turns a surface: the inverse transpose of its upper 3x3, column-major. */
const normal3 = (m) => {
	const a = m[0], b = m[1], c = m[2], d = m[4], e = m[5], f = m[6], g = m[8], h = m[9], i = m[10];
	const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C || 1e-12;
	return [A / det, B / det, C / det, -(b * i - c * h) / det, (a * i - c * g) / det, -(a * h - b * g) / det, (b * f - c * e) / det, -(a * f - c * d) / det, (a * e - b * d) / det];
};
const turn3 = (n, v) => [n[0] * v[0] + n[3] * v[1] + n[6] * v[2], n[1] * v[0] + n[4] * v[1] + n[7] * v[2], n[2] * v[0] + n[5] * v[1] + n[8] * v[2]];
/* A glTF material as the engine lights it: its colour (linear), opacity, metal, roughness, and glass (transmission, its index, its thickness). */
const finishOf = (m) => {
	const pbr = (m && m.pbrMetallicRoughness) || {}, x = (m && m.extensions) || {}, c = pbr.baseColorFactor || [1, 1, 1, 1];
	return {
		base: c.slice(0, 3), alpha: m && m.alphaMode === 'BLEND' ? c[3] : 1, metallic: pbr.metallicFactor == null ? 1 : pbr.metallicFactor, roughness: pbr.roughnessFactor == null ? 1 : pbr.roughnessFactor,
		transmission: (x.KHR_materials_transmission && x.KHR_materials_transmission.transmissionFactor) || 0, ior: (x.KHR_materials_ior && x.KHR_materials_ior.ior) || 1.5,
		// Glass is tinted by what its volume absorbs (its attenuation colour), else by its colour.
		tint: (x.KHR_materials_volume && x.KHR_materials_volume.attenuationColor) || null,
		emissive: (m && m.emissiveFactor) || [0, 0, 0],
	};
};
/* A binary glTF's primitives, each with the body (its node's name) it belongs to, its positions in the model's millimetres (the glTF's metres times
 * 1000, its node transforms applied, y up), its normals, its indices and its finish. */
const parseGlb = async (buf) => {
	const dv = new DataView(buf);
	if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('not binary glTF');
	const jlen = dv.getUint32(12, true), doc = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jlen))), bin = 20 + jlen + 8;
	const read = (k) => {
		const a = doc.accessors[k], v = doc.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
		const T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array }[a.componentType], size = T.BYTES_PER_ELEMENT;
		const start = bin + (v.byteOffset || 0) + (a.byteOffset || 0), stride = v.byteStride || n * size, out = new T(a.count * n);
		if (stride === n * size) out.set(new T(buf.slice(start, start + a.count * n * size)));
		else for (let i = 0; i < a.count; i++) out.set(new T(buf.slice(start + i * stride, start + i * stride + n * size)), i * n);
		return out;
	};
	// Image bytes and sampler state belong to the GLB. No network request escapes its verified digest.
	const images = new Map(), textures = new Map();
	const texture = async (info) => {
		if (!info) return null;
		if (!textures.has(info.index)) {
			const t = doc.textures[info.index], image = doc.images[t.source], v = doc.bufferViews[image.bufferView];
			if (!v) throw new Error('a model texture must be embedded in its GLB');
			if (!images.has(t.source)) {
				const start = bin + (v.byteOffset || 0);
				const blob = new Blob([new Uint8Array(buf, start, v.byteLength)], { type: image.mimeType });
				images.set(t.source, createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
			}
			textures.set(info.index, { image: await images.get(t.source), sampler: (doc.samplers || [])[t.sampler] || {} });
		}
		return { texture: textures.get(info.index), uv: 'TEXCOORD_' + (info.texCoord || 0) };
	};
	const finishes = [];
	for (const m of doc.materials || []) {
		const f = finishOf(m), p = m.pbrMetallicRoughness || {};
		f.maps = [await texture(p.baseColorTexture), await texture(m.normalTexture), await texture(p.metallicRoughnessTexture)];
		f.normalScale = m.normalTexture?.scale ?? 1;
		finishes.push(f);
	}
	const plain = finishOf(null), prims = [];
	const visit = (k, parent) => {
		const node = doc.nodes[k], m = mul(parent, localOf(node)), nm = normal3(m);
		if (node.mesh !== undefined) for (const p of doc.meshes[node.mesh].primitives) {
			if ((p.mode == null ? 4 : p.mode) !== 4) continue;
			const pos = read(p.attributes.POSITION), nor = p.attributes.NORMAL !== undefined ? read(p.attributes.NORMAL) : null;
			const positions = new Float32Array(pos.length), normals = new Float32Array(pos.length);
			for (let i = 0; i < pos.length; i += 3) {
				const q = xform(m, [pos[i], pos[i + 1], pos[i + 2]]);
				positions[i] = q[0] * 1000; positions[i + 1] = q[1] * 1000; positions[i + 2] = q[2] * 1000;
				if (nor) { const r = norm(turn3(nm, [nor[i], nor[i + 1], nor[i + 2]])); normals[i] = r[0]; normals[i + 1] = r[1]; normals[i + 2] = r[2]; }
			}
			const indices = p.indices !== undefined ? Uint32Array.from(read(p.indices)) : null;
			const finish = finishes[p.material] || plain, coords = {};
			for (const map of finish.maps || []) {
				if (!map || coords[map.uv]) continue;
				const accessor = doc.accessors[p.attributes[map.uv]];
				if (!accessor) throw new Error('missing texture coordinates ' + map.uv);
				const values = read(p.attributes[map.uv]);
				const unit = accessor.normalized ? (accessor.componentType === 5121 ? 255 : 65535) : 1;
				coords[map.uv] = Float32Array.from(values, (n) => n / unit);
			}
			prims.push({ body: node.name || 'node-' + k, positions, normals, indices, coords, finish });
		}
		for (const c of node.children || []) visit(c, m);
	};
	const roots = (doc.scenes && doc.scenes[doc.scene || 0] && doc.scenes[doc.scene || 0].nodes) || doc.nodes.map((_, k) => k);
	for (const k of roots) visit(k, ident());
	return prims;
};
/* Each model once for the page, however many engines and parts draw it. */
const models = new Map();
const loadModel = (src) => {
	if (!models.has(src)) models.set(src, root.fetch(src).then((r) => { if (!r.ok) throw new Error(src + ': ' + r.status); return r.arrayBuffer(); }).then(parseGlb));
	return models.get(src);
};

/* ---------------------------------------------------------------- shaders */
const mapUV = 'varying vec2 vBaseUV;varying vec2 vNormalUV;varying vec2 vFinishUV;';
const VS = mapUV + 'attribute vec2 aBaseUV;attribute vec2 aNormalUV;attribute vec2 aFinishUV;attribute vec3 aPosition;attribute vec3 aNormal;uniform mat4 uMVP;uniform mat4 uModel;uniform mat3 uNormalMat;uniform mat4 uLightVP;'
	+ 'uniform vec3 uPartScale;varying vec3 vNormal;varying vec3 vWorld;varying vec4 vLight;varying vec3 vLocal;varying vec3 vLocalN;'
	+ 'void main(){vBaseUV=aBaseUV;vNormalUV=aNormalUV;vFinishUV=aFinishUV;vLocal=aPosition*uPartScale;vLocalN=aNormal;vec4 w=uModel*vec4(aPosition,1.0);vWorld=w.xyz;vNormal=uNormalMat*aNormal;vLight=uLightVP*w;gl_Position=uMVP*vec4(aPosition,1.0);}';
/* What every lit surface shares: the light (key, fill, sky, softboxes, rim), the shadow, tone mapping. */
const LIGHT = 'precision highp float;' + mapUV
	+ 'uniform sampler2D uBaseMap,uNormalMap,uFinishMap;uniform vec3 uHasMap;uniform float uNormalScale;uniform float uTri;uniform mat3 uNormalMat;'
	+ 'varying vec3 vNormal;varying vec3 vWorld;varying vec4 vLight;varying vec3 vLocal;varying vec3 vLocalN;'
	+ 'uniform vec3 uEye;uniform vec3 uKeyDir;uniform vec3 uKeyColor;uniform float uKeySpec;uniform vec3 uFillDir;uniform vec3 uFillColor;'
	+ 'uniform vec3 uSkyTop;uniform vec3 uSkyHorizon;uniform vec3 uSkyGround;uniform vec4 uBox[4];uniform vec3 uBoxColor[4];'
	+ 'uniform vec3 uRimColor;uniform float uRim;uniform float uExposure;uniform float uTone;uniform vec3 uFadeTo;uniform float uFade;uniform vec3 uHotColor;uniform float uHot;'
	+ 'uniform sampler2D uShadow;uniform vec4 uShadowParams;uniform float uShadowOn;uniform float uGlassLight;'
	+ 'vec3 lin(vec3 c){return pow(max(c,vec3(0.0)),vec3(2.2));}'
	+ 'vec3 neutral(vec3 c){float x=min(c.r,min(c.g,c.b));c-=x<0.08?x-6.25*x*x:0.04;float pk=max(c.r,max(c.g,c.b));if(pk<0.76)return c;float np=1.0-0.0576/(pk+0.24-0.76);c*=np/pk;return mix(c,vec3(np),1.0-1.0/(0.15*(pk-np)+1.0));}'
	+ 'vec3 screen(vec3 c){c*=uExposure;c=uTone>0.5?neutral(c):(c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14);return pow(clamp(c,0.0,1.0),vec3(1.0/2.2));}'
	+ 'vec3 sky(vec3 d,float rough){float y=d.y;vec3 c=y>0.0?mix(uSkyHorizon,uSkyTop,pow(clamp(y,0.0,1.0),0.55)):mix(uSkyHorizon,uSkyGround,pow(clamp(-y,0.0,1.0),0.45));'
	+ 'for(int i=0;i<4;i++){float w=uBox[i].w+rough*rough*0.85;c+=uBoxColor[i]*(uBox[i].w/w)*smoothstep(1.0-w,1.0-w*0.3,dot(d,uBox[i].xyz));}return c;}'
	+ 'float unpack(vec2 c){return dot(c,vec2(1.0,1.0/255.0));}'
	+ 'float lit(float ndl){if(uShadowOn<0.5)return 1.0;vec3 p=vLight.xyz/vLight.w*0.5+0.5;if(p.x<0.0||p.x>1.0||p.y<0.0||p.y>1.0||p.z>1.0)return 1.0;'
	+ 'float bias=uShadowParams.z*(1.0+3.0*(1.0-ndl));float s=0.0;vec2 r=vec2(uShadowParams.x*uShadowParams.y);'
	+ 'if(uShadowParams.y==0.0){vec4 t=texture2D(uShadow,p.xy);float v=p.z-bias>unpack(t.rg)?0.0:(p.z-bias>unpack(t.ba)?uGlassLight:1.0);return mix(1.0-uShadowParams.w,1.0,v);}'
	+ 'for(int i=0;i<6;i++)for(int j=0;j<6;j++){vec2 o=(vec2(float(i),float(j))-2.5)/2.5*r;vec4 t=texture2D(uShadow,p.xy+o);s+=p.z-bias>unpack(t.rg)?0.0:(p.z-bias>unpack(t.ba)?uGlassLight:1.0);}'
	+ 'return mix(1.0-uShadowParams.w,1.0,s/36.0);}'
	+ `vec3 triWeights(){vec3 w=pow(abs(normalize(vLocalN)),vec3(4.0));return w/(w.x+w.y+w.z);}
	vec3 mappedNormal(){
		vec3 n=normalize(vNormal);
		/* A finish's grain, laid from the part's three sides at its scale and blended where they meet (whiteout), then turned as the part is. */
		if(uTri>0.0){
			if(uHasMap.y<0.5)return n;
			vec3 ln=normalize(vLocalN),w=triWeights(),p=vLocal/uTri;
			vec3 tx=texture2D(uNormalMap,p.zy).xyz*2.0-1.0,ty=texture2D(uNormalMap,p.xz).xyz*2.0-1.0,tz=texture2D(uNormalMap,p.xy).xyz*2.0-1.0;
			tx.xy*=uNormalScale;ty.xy*=uNormalScale;tz.xy*=uNormalScale;
			vec3 nx=vec3(tx.xy+ln.zy,abs(tx.z)*ln.x),ny=vec3(ty.xy+ln.xz,abs(ty.z)*ln.y),nz=vec3(tz.xy+ln.xy,abs(tz.z)*ln.z);
			return normalize(uNormalMat*normalize(nx.zyx*w.x+ny.xzy*w.y+nz.xyz*w.z));
		}
		#ifdef MAP_DERIVATIVES
		if(uHasMap.y>0.5){
			vec3 dx=dFdx(vWorld),dy=dFdy(vWorld);vec2 sx=dFdx(vNormalUV),sy=dFdy(vNormalUV);
			float det=sx.x*sy.y-sx.y*sy.x;
			if(abs(det)>1e-12){
				vec3 t=(dx*sy.y-dy*sx.y)*sign(det),b=(dy*sx.x-dx*sy.x)*sign(det);
				t=normalize(t-n*dot(n,t));b=normalize(cross(n,t))*sign(dot(cross(n,t),b));
				vec3 sampleN=texture2D(uNormalMap,vNormalUV).xyz*2.0-1.0;
				n=normalize(mat3(t,b,n)*vec3(sampleN.xy*uNormalScale,sampleN.z));
			}
		}
		#endif
		return n;
	}
	vec4 baseSample(){return uHasMap.x>0.5?texture2D(uBaseMap,vBaseUV):vec4(1.0);}
	vec2 finishSample(){
		if(uHasMap.z<0.5)return vec2(1.0);
		if(uTri>0.0){vec3 w=triWeights(),p=vLocal/uTri;return texture2D(uFinishMap,p.zy).gb*w.x+texture2D(uFinishMap,p.xz).gb*w.y+texture2D(uFinishMap,p.xy).gb*w.z;}
		return texture2D(uFinishMap,vFinishUV).gb;
	}
	`
	+ 'vec3 shade(vec3 albedo,float metal,float rough,float glow,out float NdV){vec3 N=mappedNormal();vec3 V=normalize(uEye-vWorld);if(dot(N,V)<0.0)N=-N;'
	+ 'rough=clamp(rough,0.045,1.0);float a=rough*rough;vec3 F0=mix(vec3(0.04),albedo,metal);NdV=max(dot(N,V),0.001);'
	+ 'vec3 L=normalize(uKeyDir);vec3 H=normalize(L+V);float NdL=max(dot(N,L),0.0);float NdH=max(dot(N,H),0.0);float VdH=max(dot(V,H),0.0);'
	+ 'float D=a*a/(3.14159*pow(NdH*NdH*(a*a-1.0)+1.0,2.0));float k=(rough+1.0)*(rough+1.0)/8.0;float G=NdL/(NdL*(1.0-k)+k)*NdV/(NdV*(1.0-k)+k);'
	+ 'vec3 F=F0+(1.0-F0)*pow(1.0-VdH,5.0);vec3 kd=(1.0-F)*(1.0-metal);float sh=lit(NdL);'
	+ 'vec3 c=(kd*albedo/3.14159+D*G*F/(4.0*NdL*NdV+0.0001)*uKeySpec)*uKeyColor*NdL*sh;'
	+ 'c+=kd*albedo/3.14159*uFillColor*max(dot(N,normalize(uFillDir)),0.0);'
	+ 'vec3 irr=mix(uSkyGround,uSkyTop,N.y*0.5+0.5);vec3 R=reflect(-V,N);vec3 Fr=F0+(max(vec3(1.0-rough),F0)-F0)*pow(1.0-NdV,5.0);'
	+ 'c+=kd*albedo*irr*(0.55+0.45*sh)+Fr*sky(R,rough)*(0.65+0.35*sh);'
	+ 'c+=uRimColor*uRim*pow(1.0-NdV,3.0)+albedo*glow*1.6+uHotColor*uHot*1.8*pow(1.0-NdV,2.0);return c;}';
const FS = LIGHT + 'uniform vec3 uColor;uniform vec3 uBase;uniform float uMetal;uniform float uRough;uniform float uEmission;uniform float uAlpha;uniform float uUnlit;'
	+ 'void main(){if(uUnlit>0.5){gl_FragColor=vec4(uColor,uAlpha);return;}vec4 base=baseSample();vec2 mr=finishSample();float ndv;vec3 c=shade(lin(uColor*base.rgb)*uBase,uMetal*mr.y,uRough*mr.x,uEmission,ndv);gl_FragColor=vec4(mix(uFadeTo,screen(c),uFade),uAlpha);}';
/* Glass: what is behind it (the frame drawn so far), bent along its surface, frosted by its roughness, tinted by its colour; then the sky and the key
 * light it reflects, as much as its angle reflects (Fresnel). */
const FS_GLASS = LIGHT + 'uniform vec3 uColor;uniform vec3 uBase;uniform float uRough;uniform float uEmission;uniform float uIor;'
	+ 'uniform sampler2D uScene;uniform vec2 uScreen;uniform mat4 uView;uniform float uBend;uniform float uBlur;uniform float uTint;'
	+ 'void main(){vec3 N=mappedNormal();vec3 V=normalize(uEye-vWorld);if(dot(N,V)<0.0)N=-N;vec3 nv=normalize((uView*vec4(N,0.0)).xyz);'
	+ 'vec2 uv=gl_FragCoord.xy/uScreen-nv.xy*uBend*(1.0-1.0/uIor);float r=uBlur*clamp(uRough*finishSample().x,0.0,1.0);vec3 behind=texture2D(uScene,uv).rgb*0.2;'
	+ 'for(int i=0;i<8;i++){float t=float(i)*0.785398;behind+=texture2D(uScene,uv+vec2(cos(t),sin(t))*r/uScreen).rgb*0.1;}'
	+ 'vec3 tint=mix(vec3(1.0),screen(lin(uColor*baseSample().rgb)*uBase*1.6),uTint);float ndv;vec3 refl=screen(shade(vec3(0.0),0.0,uRough*finishSample().x,0.0,ndv));'
	+ 'float f0=pow((uIor-1.0)/(uIor+1.0),2.0);float F=f0+(1.0-f0)*pow(1.0-ndv,5.0);'
	+ 'vec3 g=mix(behind*tint,refl,clamp(F*1.6,0.0,1.0))+refl*0.08+lin(uColor)*uEmission;gl_FragColor=vec4(mix(uFadeTo,g,uFade),1.0);}';
/* The shadow map: each surface's depth from the key light, packed in a colour. */
const VS_DEPTH = 'attribute vec3 aPosition;uniform mat4 uMVP;void main(){gl_Position=uMVP*vec4(aPosition,1.0);}';
const FS_DEPTH = 'precision highp float;uniform float uGlass;void main(){vec2 e=fract(gl_FragCoord.z*vec2(1.0,255.0));e.x-=e.y/255.0;gl_FragColor=uGlass>0.5?vec4(0.0,0.0,e):vec4(e,0.0,0.0);}';
/* A drawing's piece on a unit square facing +z: where nothing shades it, exactly its pixels (premultiplied, so its edges blend clean); the key light's
 * shadow darkens it by the drawing's share (light.drawing.shadow), softer the farther what casts it stands from it, as a light of a size casts
 * (light.drawing.soft: a print's shadow is a hair, a card's a soft band); a slice behind its face shows only where it is solid (cut), a shade darker. */
const VS_DRAW = 'attribute vec3 aPosition;attribute vec2 aUV;uniform mat4 uMVP;uniform mat4 uModel;uniform mat4 uLightVP;varying vec2 vUV;varying vec4 vLight;'
	+ 'void main(){vLight=uLightVP*(uModel*vec4(aPosition,1.0));vUV=aUV;gl_Position=uMVP*vec4(aPosition,1.0);}';
const FS_DRAW = 'precision highp float;varying vec2 vUV;varying vec4 vLight;uniform sampler2D uImage;uniform sampler2D uShadow;uniform vec4 uShadowParams;uniform float uShadowOn;'
	+ 'uniform float uAlpha;uniform float uCut;uniform float uShade;uniform float uDark;uniform vec3 uFadeTo;uniform float uFade;uniform vec3 uHotColor;uniform float uHot;uniform vec2 uSoft;uniform float uGap;'
	+ 'uniform float uDrawn;uniform vec2 uRoute[16];uniform float uRouteN;uniform float uReach;uniform vec4 uCrop;uniform vec2 uBox;'
	// A piece that reveals along a route (a link drawn in): a pixel shows when its nearest point of the route lies within the share drawn, as the Flat
	// drawing's mask reveals it from where the route leaves.
	+ 'bool drawnHere(){if(uDrawn<0.0)return true;vec2 q=(uCrop.xy+vUV*(uCrop.zw-uCrop.xy))*uBox;float total=0.0,best=1e9,at=0.0;'
	+ 'for(int i=0;i<15;i++){if(float(i)+1.0>=uRouteN)break;vec2 a=uRoute[i];vec2 ab=uRoute[i+1]-a;float L=length(ab);float t=L>0.0?clamp(dot(q-a,ab)/(L*L),0.0,1.0):0.0;'
	+ 'float d=length(q-a-ab*t);if(d<best){best=d;at=total+t*L;}total+=L;}return best<=uReach&&at<=uDrawn*total;}'
	+ 'float unpack(vec2 c){return dot(c,vec2(1.0,1.0/255.0));}'
	// Only what stands far enough in front casts on it (light.drawing.casts): a print's own words and lines cast nothing, as on the Flat drawing.
	+ 'float lit(){if(uShadowOn<0.5)return 1.0;vec3 p=vLight.xyz/vLight.w*0.5+0.5;if(p.x<0.0||p.x>1.0||p.y<0.0||p.y>1.0||p.z>1.0)return 1.0;float b=uShadowParams.z+uGap;'
	// What casts on it, and how far in front: the farther, the softer (the light's depth runs twice its width, so its size reads in the map's own units).
	+ 'float near=0.0,n=0.0;for(int i=0;i<4;i++)for(int j=0;j<4;j++){vec2 o=(vec2(float(i),float(j))-1.5)/1.5*uSoft.y;float d=unpack(texture2D(uShadow,p.xy+o).rg);if(d<p.z-b){near+=d;n+=1.0;}}'
	+ 'if(n<0.5)return 1.0;float pen=clamp((p.z-near/n)*uSoft.x,uShadowParams.x,uSoft.y);float s=0.0;'
	+ 'for(int i=0;i<6;i++)for(int j=0;j<6;j++){vec2 o=(vec2(float(i),float(j))-2.5)/2.5*pen;s+=p.z-b>unpack(texture2D(uShadow,p.xy+o).rg)?0.0:1.0;}return s/36.0;}'
	+ 'void main(){vec4 c=texture2D(uImage,vUV);if(c.a<uCut||!drawnHere())discard;float a=uCut>0.5?1.0:c.a;vec3 rgb=c.rgb/max(c.a,0.0001)*uShade*mix(1.0-uDark,1.0,lit());'
	+ 'rgb=mix(uFadeTo,rgb,uFade)+uHotColor*uHot*0.2;gl_FragColor=vec4(rgb*a*uAlpha,a*uAlpha);}';
/* A drawing's piece in the shadow map: only where it is more there than not. */
const VS_DRAW_DEPTH = 'attribute vec3 aPosition;attribute vec2 aUV;uniform mat4 uMVP;varying vec2 vUV;void main(){vUV=aUV;gl_Position=uMVP*vec4(aPosition,1.0);}';
const FS_DRAW_DEPTH = 'precision highp float;varying vec2 vUV;uniform sampler2D uImage;void main(){if(texture2D(uImage,vUV).a<0.5)discard;vec2 e=fract(gl_FragCoord.z*vec2(1.0,255.0));e.x-=e.y/255.0;gl_FragColor=vec4(e,0.0,0.0);}';
const SQUARE_AT = [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], SQUARE_UV = [0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0];

/* ---------------------------------------------------------------- the sky */
/* Beyond the world (settings.sky: the scene's sky), drawn first after the clear and writing no depth, so whatever the world stands covers it. A star or
 * the sun is a direction at infinity, set SKY_DISTANCE from the eye (inside the camera's far plane, 1000): it turns with the camera and never comes
 * nearer. A frame 1440 high is the size a star's width is given at. */
const SKY_DISTANCE = 900, SKY_LINES = 1440;
const VS_STARS = 'attribute vec3 aPosition;attribute vec4 aStar;uniform mat4 uVP;uniform vec3 uEye;uniform float uSize;varying vec4 vStar;'
	+ 'void main(){gl_Position=uVP*vec4(uEye+aPosition*' + SKY_DISTANCE.toFixed(1) + ',1.0);gl_PointSize=max(1.0,uSize*aStar.a);vStar=aStar;}';
// A star is a soft round point, as bright as its share of the brightest.
const FS_STARS = 'precision mediump float;varying vec4 vStar;uniform float uBright;'
	+ 'void main(){vec2 p=gl_PointCoord*2.0-1.0;float a=clamp(1.0-dot(p,p),0.0,1.0);gl_FragColor=vec4(vStar.rgb*(uBright*vStar.a*a),1.0);}';
const VS_SUN = 'attribute vec3 aPosition;attribute vec2 aUV;uniform mat4 uVP;varying vec2 vUV;void main(){vUV=aUV;gl_Position=uVP*vec4(aPosition,1.0);}';
// The sun: its disc (uDisc, as a share of its glow's reach), and the glow falling from uHalo of the disc's light at its edge to nothing at its reach.
const FS_SUN = 'precision mediump float;varying vec2 vUV;uniform vec3 uColor;uniform float uDisc,uHalo,uIntensity;'
	+ 'void main(){float r=length(vUV);if(r>=1.0)discard;float disc=smoothstep(uDisc*1.05,uDisc*0.95,r);'
	+ 'float glow=uHalo*pow(clamp((1.0-r)/(1.0-uDisc),0.0,1.0),3.0);gl_FragColor=vec4(uColor*uIntensity*max(disc,glow),1.0);}';
/* The same seed, the same sky (mulberry32). */
const seeded = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const srgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

const ONE = [1, 1, 1];
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const ortho = (l, r, b, t, n, f) => [2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1];

/* The eight corners of a solid's fitted unit box lie outside one clip plane when the
 * distance from its center exceeds the sum of the three projected half-extents. */
function outsideClip(projection, world) {
	const m = mul(projection, world);
	for (let axis = 0; axis < 3; axis++) {
		for (const sign of [-1, 1]) {
			const center = m[15] + sign * m[12 + axis];
			const reach = (Math.abs(m[3] + sign * m[axis]) + Math.abs(m[7] + sign * m[4 + axis]) + Math.abs(m[11] + sign * m[8 + axis])) / 2;
			if (center < -reach) return true;
		}
	}
	return false;
}

class SolidSpatialEngine extends Base {
	constructor(canvas, host, settings, hooks) {
		super(canvas, host, settings, hooks);
		this.solidLight = settings.lighting && settings.lighting.solid;
		this.skySettings = settings.sky || null;
		this.drawn = []; this.drawnGlass = []; this.later = []; this.casters = null; this.glassCasters = []; this.shadowSig = ''; this.solidBuffers = new WeakMap();
		this.pbr = !this.soft && Boolean(this.solidLight) && this.setup();
		this.finishes = new Map(); this.grains = new Map();
		if (this.pbr) this.loadGrains();
	}
	/* Each grain's two maps, once for the canvas, tiled (they repeat), mipmapped and read as they are (no colour conversion); the frame is asked for
	 * again as each arrives, a part showing its finish's colour, metal and roughness without its grain until then. */
	loadGrains() {
		const gl = this.gl, F = this.solidLight.finishes;
		for (const [name, g] of Object.entries((F && F.grains) || {})) {
			const entry = { maps: [null, null], ready: false };
			this.grains.set(name, entry);
			Promise.all([g.normal, g.finish].map((src) => root.fetch(src).then((r) => { if (!r.ok) throw new Error(src + ': ' + r.status); return r.blob(); })
				.then((blob) => createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })))).then((images) => {
				entry.maps = images.map((image) => {
					const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
					gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
					for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
					gl.generateMipmap(gl.TEXTURE_2D);
					return t;
				});
				gl.bindTexture(gl.TEXTURE_2D, null); entry.ready = true; this.request();
			}).catch((err) => console.error('solid engine: grain', name, err));
		}
	}
	/* A finish as the light reads it, by its name: its colour (null: the part's), metal, roughness, glass (its transmission and index), its grain and
	 * the scale it lays it at. */
	finishOf(name) {
		if (this.finishes.has(name)) return this.finishes.get(name);
		const f = this.solidLight && this.solidLight.finishes && this.solidLight.finishes.list[name];
		const out = f ? { base: ONE, alpha: 1, metallic: f.metallic, roughness: f.roughness, transmission: f.transmission || 0, ior: f.ior || 1.5, tint: null, color: f.color ? hex(f.color) : null, grain: f.grain, tile: f.tile, normalScale: f.relief == null ? 1 : f.relief } : null;
		this.finishes.set(name, out);
		return out;
	}
	/* The programs and the shadow map; false when this WebGL cannot hold them (the shared engine's light then stands). */
	setup() {
		const gl = this.gl, S = this.solidLight;
		try {
			this.modelTextures = new WeakMap();
			this.uintIndex = gl.getExtension('OES_element_index_uint');
			const compile = (kind, source) => { const s = gl.createShader(kind); gl.shaderSource(s, source); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
			const program = (vs, fs, names, second = 'aNormal') => {
				const p = gl.createProgram();
				gl.attachShader(p, compile(gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
				for (const [i, name] of ['aBaseUV', 'aNormalUV', 'aFinishUV'].entries()) gl.bindAttribLocation(p, 2 + i, name);
				gl.bindAttribLocation(p, 0, 'aPosition'); gl.bindAttribLocation(p, 1, second); gl.linkProgram(p);
				if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
				const u = { prog: p, aPosition: 0, aNormal: 1 };
				for (const n of names) u[n] = gl.getUniformLocation(p, n);
				return u;
			};
			const derivatives = gl.getExtension('OES_standard_derivatives') ? '#extension GL_OES_standard_derivatives : enable\n#define MAP_DERIVATIVES\n' : '';
			const lightNames = ['uBaseMap', 'uNormalMap', 'uFinishMap', 'uHasMap', 'uNormalScale', 'uTri', 'uPartScale', 'uGlassLight', 'uEye', 'uKeyDir', 'uKeyColor', 'uKeySpec', 'uFillDir', 'uFillColor', 'uSkyTop', 'uSkyHorizon', 'uSkyGround', 'uBox', 'uBoxColor', 'uRimColor', 'uRim', 'uExposure', 'uTone', 'uFadeTo', 'uFade', 'uHotColor', 'uHot', 'uShadow', 'uShadowParams', 'uShadowOn', 'uMVP', 'uModel', 'uNormalMat', 'uLightVP'];
			this.lit = program(VS, derivatives + FS, [...lightNames, 'uColor', 'uBase', 'uMetal', 'uRough', 'uEmission', 'uAlpha', 'uUnlit']);
			this.glass = program(VS, derivatives + FS_GLASS, [...lightNames, 'uColor', 'uBase', 'uRough', 'uEmission', 'uIor', 'uScene', 'uScreen', 'uView', 'uBend', 'uBlur', 'uTint']);
			this.depth = program(VS_DEPTH, FS_DEPTH, ['uMVP', 'uGlass']);
			this.relief = program(VS_DRAW, FS_DRAW, [...lightNames, 'uImage', 'uAlpha', 'uCut', 'uShade', 'uDark', 'uSoft', 'uGap', 'uDrawn', 'uRoute', 'uRouteN', 'uReach', 'uCrop', 'uBox'], 'aUV');
			this.reliefDepth = program(VS_DRAW_DEPTH, FS_DRAW_DEPTH, ['uMVP', 'uImage'], 'aUV');
			const buffer = (data) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); return b; };
			this.square = { at: buffer(SQUARE_AT), uv: buffer(SQUARE_UV) };
			if (this.skySettings) this.skyAt = this.skyPrepare(program, buffer);
			const size = S.key.shadow.size, tex = (w, h, format) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, format, w, h, 0, format, gl.UNSIGNED_BYTE, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
			this.shadowTex = tex(size, size, gl.RGBA);
			this.shadowFbo = gl.createFramebuffer(); const rb = gl.createRenderbuffer();
			gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, size, size);
			gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.shadowTex, 0);
			gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
			const complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
			gl.bindFramebuffer(gl.FRAMEBUFFER, null);
			if (!complete) throw new Error('no shadow map');
			this.sceneTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
			for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
			gl.bindTexture(gl.TEXTURE_2D, null);
			// The runtime's own draws give the program back as this.prog and its two attributes as this.loc (scripts/scene.js image, runDrawData).
			this.prog = this.lit.prog; this.loc = this.lit;
			gl.useProgram(this.prog);
			return true;
		} catch (e) {
			console.error('solid engine: the shared light stands', e);
			return false;
		}
	}
	/* A palette colour by name (or a mix of two), as a part names one. */
	tone(ref) {
		if (typeof ref === 'string') return this.palette[ref] || ONE;
		if (ref && ref.rgb) return hex(ref.rgb);
		if (ref && ref.mix) return blend(this.tone(ref.mix[0]), this.tone(ref.mix[1]), ref.mix[2]);
		return ONE;
	}
	/* The light every lit surface of a frame shares, set on a program. */
	frameLight(u) {
		const gl = this.gl, S = this.solidLight, lin = (c) => c.map((v) => Math.pow(v, 2.2)), I = (c, k) => lin(c).map((v) => v * k);
		for (const [i, loc] of [u.uBaseMap, u.uNormalMap, u.uFinishMap].entries()) gl.uniform1i(loc, 3 + i);
		gl.uniform3fv(u.uEye, this.eye);
		gl.uniform3fv(u.uKeyDir, norm(S.key.direction)); gl.uniform3fv(u.uKeyColor, I(hex(S.key.color), S.key.intensity)); gl.uniform1f(u.uKeySpec, S.key.specular);
		gl.uniform3fv(u.uFillDir, norm(S.fill.direction)); gl.uniform3fv(u.uFillColor, I(hex(S.fill.color), S.fill.intensity));
		gl.uniform3fv(u.uSkyTop, I(this.tone(S.sky.top), S.sky.intensity)); gl.uniform3fv(u.uSkyHorizon, I(this.tone(S.sky.horizon), S.sky.intensity)); gl.uniform3fv(u.uSkyGround, I(this.tone(S.sky.ground), S.sky.intensity));
		const boxes = new Float32Array(16), colors = new Float32Array(12);
		S.softboxes.slice(0, 4).forEach((b, i) => { const d = norm(b.direction); boxes.set([d[0], d[1], d[2], b.spread], i * 4); colors.set(I(hex(b.color), b.intensity), i * 3); });
		for (let i = S.softboxes.length; i < 4; i++) boxes.set([0, -1, 0, 0.0001], i * 4);
		gl.uniform4fv(u.uBox, boxes); gl.uniform3fv(u.uBoxColor, colors);
		gl.uniform3fv(u.uRimColor, this.palette[this.lighting.rim.color] || ONE); gl.uniform1f(u.uRim, S.rim); gl.uniform1f(u.uExposure, S.exposure); gl.uniform1f(u.uTone, S.tone === 'neutral' ? 1 : 0);
		gl.uniform3fv(u.uFadeTo, this.tone(S.fade)); gl.uniform3fv(u.uHotColor, lin(this.tone('focus')));
		gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.activeTexture(gl.TEXTURE0);
		gl.uniform1i(u.uShadow, 1);
		gl.uniform4fv(u.uShadowParams, [1 / S.key.shadow.size, S.key.shadow.softness, S.key.shadow.bias, S.key.shadow.strength]);
		gl.uniform1f(u.uShadowOn, this.shadowReady ? 1 : 0); gl.uniform1f(u.uGlassLight, S.glass.shadow);
		gl.uniformMatrix4fv(u.uLightVP, false, this.lightVP || ident());
	}

	/* The key of a shape; a solid's is its model, the bodies it draws and the box it is fitted from (meshParameter, below), and its model is loaded
	 * once for the page when first asked for. */
	mesh(kind, param) {
		// A drawing's key is its piece's: the page hands the piece over (this.pieces), cut to its outline.
		if (kind === 'drawing') { const key = 'drawing:' + param; if (!this.meshes.has(key)) this.meshes.set(key, { drawing: String(param) }); return key; }
		if (kind !== 'solid') return super.mesh(kind, param);
		const key = 'solid:' + param;
		if (this.meshes.has(key)) return key;
		const [src, bodies, lo, hi] = String(param).split('|'), want = bodies ? new Set(bodies.split(',')) : null;
		const a = lo.split(',').map(Number), b = hi.split(',').map(Number), e = [0, 1, 2].map((i) => Math.max(1e-6, b[i] - a[i])), c = [0, 1, 2].map((i) => (a[i] + b[i]) / 2);
		// The box the bodies fill, fitted into the unit box the part's matrix sizes and places.
		const entry = { solid: true, ready: false, prims: [], fit: [1 / e[0], 0, 0, 0, 0, 1 / e[1], 0, 0, 0, 0, 1 / e[2], 0, -c[0] / e[0], -c[1] / e[1], -c[2] / e[2], 1] };
		this.meshes.set(key, entry);
		loadModel(src).then((prims) => {
			entry.prims = prims.filter((p) => !want || want.has(p.body)).map((p) => this.solidBuffer(p));
			entry.ready = true; this.request();
		}).catch((err) => { entry.failed = String(err); console.error('solid engine:', err); });
		return key;
	}
	/* Embedded model maps use glTF's top-left UV origin. The sampler belongs to the texture, not its image. */
	modelTexture(map) {
		if (this.modelTextures.has(map)) return this.modelTextures.get(map);
		const gl = this.gl, tex = gl.createTexture(), s = map.sampler, image = map.image;
		gl.bindTexture(gl.TEXTURE_2D, tex);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
		const powerOfTwo = (n) => (n & (n - 1)) === 0;
		const mip = powerOfTwo(image.width) && powerOfTwo(image.height);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, mip ? s.wrapS ?? gl.REPEAT : gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, mip ? s.wrapT ?? gl.REPEAT : gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, s.magFilter ?? gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? s.minFilter ?? gl.LINEAR_MIPMAP_LINEAR : s.minFilter === gl.NEAREST ? gl.NEAREST : gl.LINEAR);
		if (mip) gl.generateMipmap(gl.TEXTURE_2D);
		this.modelTextures.set(map, tex);
		return tex;
	}
	/* A primitive's buffers on this canvas, made once: positions, normals and indices on WebGL, triangles for the software painter. */
	solidBuffer(p) {
		if (this.solidBuffers.has(p)) return this.solidBuffers.get(p);
		let out;
		if (this.soft) {
			const idx = p.indices || Uint32Array.from({ length: p.positions.length / 3 }, (_, i) => i), positions = new Array(idx.length * 3), normals = new Array(idx.length * 3);
			for (let i = 0; i < idx.length; i++) for (let j = 0; j < 3; j++) { positions[i * 3 + j] = p.positions[idx[i] * 3 + j]; normals[i * 3 + j] = p.normals[idx[i] * 3 + j]; }
			out = { positions, normals, count: idx.length, finish: p.finish };
		} else {
			const gl = this.gl, position = gl.createBuffer(), normal = gl.createBuffer();
			gl.bindBuffer(gl.ARRAY_BUFFER, position); gl.bufferData(gl.ARRAY_BUFFER, p.positions, gl.STATIC_DRAW);
			gl.bindBuffer(gl.ARRAY_BUFFER, normal); gl.bufferData(gl.ARRAY_BUFFER, p.normals, gl.STATIC_DRAW);
			out = { position, normal, count: p.positions.length / 3, finish: p.finish };
			const coords = {};
			for (const [key, values] of Object.entries(p.coords)) {
				coords[key] = gl.createBuffer();
				gl.bindBuffer(gl.ARRAY_BUFFER, coords[key]); gl.bufferData(gl.ARRAY_BUFFER, values, gl.STATIC_DRAW);
			}
			gl.activeTexture(gl.TEXTURE3);
			out.maps = (p.finish.maps || []).map((map) => map && { tex: this.modelTexture(map.texture), uv: coords[map.uv] });
			gl.activeTexture(gl.TEXTURE0);
			if (p.indices) {
				const wide = p.positions.length / 3 > 65535, index = gl.createBuffer();
				if (wide && !this.uintIndex) throw new Error('a model this WebGL cannot index');
				gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, wide ? p.indices : Uint16Array.from(p.indices), gl.STATIC_DRAW);
				Object.assign(out, { index, indexCount: p.indices.length, indexType: wide ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT });
			}
		}
		this.solidBuffers.set(p, out);
		return out;
	}

	/* One shape with its matrix, color (r, g, b in 0..1), glow and opacity: lit at once when it is opaque, kept for after the frame's opaque surfaces
	 * when it is glass or see-through. A solid draws each of its bodies' primitives in its own finish, its colour multiplied by the part's. */
	draw(kind, m, color, emission, alpha, dim, hot, more) {
		const b = this.meshes.get(kind);
		if (!b) return;
		// A shape of the grammar that wears a finish: lit in it, in the finish's own colour where it has one (any light, the shared engine's too).
		const worn = more && more.finish && !b.solid && !b.drawing ? this.finishOf(more.finish) : null;
		if (worn && worn.color) color = worn.color;
		// A dimmed part (a thing off the trace that plays) fades toward the light's fade colour: its own colour and glow, at its share.
		const fade = this.pbr && dim != null && dim < 1 ? Math.max(dim, 0.001) : 1;
		if (fade < 1) { color = color.map((v) => v / fade); emission = (emission || 0) / fade; }
		if (b.drawing) {
			// Without the solid light, its piece as a flat image on its face (the shared engine's way with an image, the software painter's too).
			if (!this.pbr) { const t = this.pieces && this.pieces.get(b.drawing); if (t && this.image) this.image('piece:' + b.drawing, t.image, this.pieceMatrix(m, t.crop, 0.5), alpha == null ? 1 : alpha); return; }
			// A piece that reveals along a route shows as much of it as is drawn (none: it is not drawn at all; all: as it is).
			const reveal = more && more.reveal && more.drawn < 0.9999 ? more : null;
			if (reveal && reveal.drawn <= 0) return;
			// A dimmed piece (off the trace that plays) shows less of itself, as the Flat drawing dims a part: what is behind it shows through.
			this.reliefs.push({ key: b.drawing, m, alpha: (alpha == null ? 1 : alpha) * (dim != null && dim < 1 ? dim : 1), fade: 1, hot: hot || 0, reveal });
			return;
		}
		if (b.solid) {
			if (!b.ready) return;
			if (this.pbr && this.lightVP && outsideClip(this.vp, m) && outsideClip(this.lightVP, m)) return;
			const fm = mul(m, b.fit);
			if (this.soft) { for (const p of b.prims) this.softMesh(p, fm, color.map((v, i) => v * Math.pow(p.finish.base[i], 1 / 2.2)), emission || 0, (alpha == null ? 1 : alpha) * p.finish.alpha); return; }
			if (!this.pbr) { for (const p of b.prims) this.plain(p, fm, color.map((v, i) => v * Math.pow(p.finish.base[i], 1 / 2.2)), emission, alpha); return; }
			for (const p of b.prims) this.part(p, fm, color, emission, alpha, p.finish, fade, hot);
			return;
		}
		if (!this.pbr) { super.draw(kind, m, color, emission, alpha); return; }
		this.part(b, m, color, emission, alpha, worn, fade, hot);
	}
	/* A solid's primitive in the shared engine's own light, where this WebGL cannot hold the solid light. */
	plain(buf, m, color, emission, alpha) {
		const gl = this.gl, loc = this.loc;
		gl.uniformMatrix4fv(loc.uModel, false, m); gl.uniformMatrix4fv(loc.uMVP, false, mul(this.vp, m));
		gl.uniform3fv(loc.uColor, color); gl.uniform1f(loc.uEmission, emission || 0); gl.uniform1f(loc.uAlpha, alpha == null ? 1 : alpha);
		this.triangles(buf, true);
	}
	part(buf, m, color, emission, alpha, finish, fade = 1, hot = 0) {
		const a = (alpha == null ? 1 : alpha) * (finish ? finish.alpha : 1), glass = finish && finish.transmission > 0.01;
		if (glass || a < 0.995) {
			const c = xform(m, [0, 0, 0]), d = sub(c, this.eye);
			this.later.push({ buf, m, color, emission, alpha: a, finish, glass, fade, hot, far: d[0] * d[0] + d[1] * d[1] + d[2] * d[2] });
			if (glass) this.drawnGlass.push({ buf, m });
			return;
		}
		this.drawn.push({ buf, m });
		this.surface(this.lit, buf, m, color, emission, 1, finish, fade, hot);
	}
	/* One surface drawn with a program: its matrices, its colour and finish, then its triangles. */
	surface(u, buf, m, color, emission, alpha, finish, fade = 1, hot = 0) {
		const gl = this.gl, P = this.solidLight.parts;
		gl.uniform1f(u.uFade, fade); gl.uniform1f(u.uHot, hot || 0);
		gl.uniformMatrix4fv(u.uModel, false, m); gl.uniformMatrix4fv(u.uMVP, false, mul(this.vp, m)); gl.uniformMatrix3fv(u.uNormalMat, false, normal3(m));
		gl.uniform3fv(u.uColor, color); gl.uniform3fv(u.uBase, finish ? (u === this.glass && finish.tint) || finish.base : ONE);
		gl.uniform1f(u.uRough, finish ? finish.roughness : P.roughness); gl.uniform1f(u.uEmission, emission || 0);
		if (u.uMetal) gl.uniform1f(u.uMetal, finish ? finish.metallic : P.metallic);
		if (u.uAlpha) gl.uniform1f(u.uAlpha, alpha);
		// A finish's grain, from the part's three sides at the finish's scale (the part's own size, so it keeps its size on any part).
		const grain = finish && finish.grain ? this.grains.get(finish.grain) : null;
		gl.uniform1f(u.uTri, grain && grain.ready ? finish.tile : 0);
		const maps = grain ? [] : buf.maps || [];
		if (grain && grain.ready) {
			gl.uniform3f(u.uHasMap, 0, 1, 1); gl.uniform1f(u.uNormalScale, finish.normalScale);
			gl.uniform3fv(u.uPartScale, [Math.hypot(m[0], m[1], m[2]), Math.hypot(m[4], m[5], m[6]), Math.hypot(m[8], m[9], m[10])]);
			grain.maps.forEach((t, i) => { gl.activeTexture(gl.TEXTURE4 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
			gl.activeTexture(gl.TEXTURE0);
		} else gl.uniform3f(u.uHasMap, +!!maps[0], +!!maps[1], +!!maps[2]);
		if (maps.some(Boolean)) {
			gl.uniform1f(u.uNormalScale, finish.normalScale);
			maps.forEach((map, i) => {
				if (!map) return;
				gl.activeTexture(gl.TEXTURE3 + i); gl.bindTexture(gl.TEXTURE_2D, map.tex);
				gl.bindBuffer(gl.ARRAY_BUFFER, map.uv); gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, 2, gl.FLOAT, false, 0, 0);
			});
			gl.activeTexture(gl.TEXTURE0);
		}
		if (u.uIor) gl.uniform1f(u.uIor, finish ? finish.ior : 1.5);
		this.triangles(buf, true);
		maps.forEach((map, i) => { if (map) gl.disableVertexAttribArray(2 + i); });
		// The program goes back as it was: the runtime's own draws use it too (scripts/scene.js image).
		if (grain && grain.ready) { gl.uniform1f(u.uTri, 0); gl.uniform3f(u.uHasMap, 0, 0, 0); }
	}
	triangles(buf, normals) {
		const gl = this.gl;
		gl.bindBuffer(gl.ARRAY_BUFFER, buf.position); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
		if (normals) { gl.enableVertexAttribArray(1); gl.bindBuffer(gl.ARRAY_BUFFER, buf.normal); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0); }
		if (buf.index) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf.index); gl.drawElements(gl.TRIANGLES, buf.indexCount, buf.indexType, 0); }
		else gl.drawArrays(gl.TRIANGLES, 0, buf.count);
	}
	/* Straight lines (the floor's grid), unlit, as the shared engine draws them. */
	lines(points, color, alpha) {
		if (!this.pbr) { super.lines(points, color, alpha); return; }
		const gl = this.gl, u = this.lit, dyn = this.dyn;
		gl.bindBuffer(gl.ARRAY_BUFFER, dyn.position); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.DYNAMIC_DRAW); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
		gl.disableVertexAttribArray(1); gl.vertexAttrib3f(1, 0, 1, 0);
		gl.uniform1f(u.uUnlit, 1); gl.uniform1f(u.uFade, 1); gl.uniform1f(u.uHot, 0); gl.uniformMatrix4fv(u.uModel, false, ident()); gl.uniformMatrix4fv(u.uMVP, false, this.vp); gl.uniformMatrix3fv(u.uNormalMat, false, [1, 0, 0, 0, 1, 0, 0, 0, 1]);
		gl.uniform3fv(u.uColor, color); gl.uniform1f(u.uAlpha, alpha);
		gl.drawArrays(gl.LINES, 0, points.length / 3);
		gl.uniform1f(u.uUnlit, 0); gl.enableVertexAttribArray(1);
	}

	/* A joint's move: a growth about its pivot, a light none, a slide and a turn as the shared engine moves them. */
	jointMove(j, value) {
		if (j.type === 'light') return ident();
		if (j.type === 'scale') {
			const k = value / (j.home || 1e-3), s = [k, k, k];
			s['xyz'.indexOf(j.axis.slice(-1))] = 1;
			return mul(mul(Base.math.model(j.at, ONE), Base.math.model([0, 0, 0], s)), Base.math.model(scale(j.at, -1), ONE));
		}
		return super.jointMove(j, value);
	}
	/* A drawing part's piece (as the page cut it) and its texture, made once: premultiplied, so its edges blend clean. */
	pieceTexture(key) {
		const piece = this.pieces && this.pieces.get(key);
		if (!piece) return null;
		if (!this.pieceTex) this.pieceTex = new Map();
		let tex = this.pieceTex.get(key);
		if (!tex) {
			// Mipmapped, so a piece seen small or at a slant keeps its thin lines and small words whole: drawn first to the power of two nearest its own size
			// on each side (what WebGL's mipmaps ask), and filtered along the slant where the card can.
			const gl = this.gl, most = gl.getParameter(gl.MAX_TEXTURE_SIZE), pot = (n) => Math.min(most, Math.pow(2, Math.max(0, Math.round(Math.log2(Math.max(1, n))))));
			const c = document.createElement('canvas');
			c.width = pot(piece.image.width); c.height = pot(piece.image.height);
			const g = c.getContext('2d');
			g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
			g.drawImage(piece.image, 0, 0, c.width, c.height);
			tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
			gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
			gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
			gl.generateMipmap(gl.TEXTURE_2D);
			for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
			if (this.aniso === undefined) this.aniso = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic') || null;
			if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(this.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
			this.pieceTex.set(key, tex);
		}
		return { tex, piece };
	}
	/* The square of a drawing part's unit box that its piece's outline fills, at a depth of the box (0.5: its face). */
	pieceMatrix(m, crop, z) {
		const [u0, v0, u1, v1] = crop;
		return mul(m, [u1 - u0, 0, 0, 0, 0, v1 - v0, 0, 0, 0, 0, 1, 0, (u0 + u1) / 2 - 0.5, 0.5 - (v0 + v1) / 2, z, 1]);
	}
	/* The frame's drawing parts, after its opaque surfaces: every slice of every piece far to near along the way it faces (pieces stand on parallel
	 * planes, so that order is exact), each face blended over what is behind it. Their faces cast the next frame's shadows. */
	drawReliefs() {
		const list = this.reliefs, gl = this.gl;
		this.reliefFronts = [];
		if (!list.length) return;
		const u = this.relief, G = this.solidLight.drawing, out = [];
		for (const r of list) {
			const got = this.pieceTexture(r.key);
			if (!got) continue;
			const deep = Math.hypot(r.m[8], r.m[9], r.m[10]), n = deep > G.slice ? 1 + Math.ceil(deep / G.slice) : 1, way = norm([r.m[8], r.m[9], r.m[10]]);
			for (let i = 0; i < n; i++) {
				const mm = this.pieceMatrix(r.m, got.piece.crop, n === 1 ? 0.5 : 0.5 - i / (n - 1));
				out.push({ tex: got.tex, m: mm, face: i === 0, alpha: r.alpha, fade: r.fade, hot: r.hot, reveal: r.reveal, piece: got.piece, far: Math.abs(dot(sub(this.eye, [mm[12], mm[13], mm[14]]), way)) });
				if (i === 0 && r.alpha > 0.5 && !r.reveal) this.reliefFronts.push({ tex: got.tex, m: mm });
			}
		}
		out.sort((a, b) => b.far - a.far);
		gl.useProgram(u.prog); this.frameLight(u);
		gl.uniform1i(u.uImage, 0); gl.uniform1f(u.uDark, G.shadow); gl.uniform2fv(u.uSoft, [2 * G.soft, G.reach]); gl.uniform1f(u.uGap, G.casts / (this.lightSpan || 1));
		gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1);
		gl.bindBuffer(gl.ARRAY_BUFFER, this.square.at); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
		gl.bindBuffer(gl.ARRAY_BUFFER, this.square.uv); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
		gl.activeTexture(gl.TEXTURE0); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
		for (const x of out) {
			gl.bindTexture(gl.TEXTURE_2D, x.tex);
			gl.uniformMatrix4fv(u.uModel, false, x.m); gl.uniformMatrix4fv(u.uMVP, false, mul(this.vp, x.m));
			gl.uniform1f(u.uCut, x.face ? G.edge : G.cut); gl.uniform1f(u.uShade, x.face ? 1 : G.side); gl.uniform1f(u.uAlpha, x.alpha); gl.uniform1f(u.uFade, x.fade); gl.uniform1f(u.uHot, x.hot);
			if (x.reveal) {
				const R = x.reveal.reveal, route = new Float32Array(32);
				R.route.slice(0, 16).forEach((q, i) => { route[i * 2] = q[0]; route[i * 2 + 1] = q[1]; });
				gl.uniform1f(u.uDrawn, x.reveal.drawn); gl.uniform2fv(u.uRoute, route); gl.uniform1f(u.uRouteN, Math.min(16, R.route.length)); gl.uniform1f(u.uReach, R.reach);
				gl.uniform4fv(u.uCrop, x.piece.crop); gl.uniform2fv(u.uBox, [x.piece.box[2], x.piece.box[3]]);
			} else gl.uniform1f(u.uDrawn, -1);
			gl.drawArrays(gl.TRIANGLES, 0, 6);
		}
		gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
		gl.useProgram(this.lit.prog);
	}
	/* The key light's view of what the frame before drew, fitted round what the camera frames, into the shadow map. */
	shadowPass() {
		const gl = this.gl, list = this.casters, pts = this.shadowPoints || (this.framing && this.framing.points);
		this.shadowReady = false;
		if (!((list && list.length) || (this.reliefCasters && this.reliefCasters.length)) || !pts || !pts.length) return;
		const lo = [0, 1, 2].map((i) => Math.min(...pts.map((p) => p[i]))), hi = [0, 1, 2].map((i) => Math.max(...pts.map((p) => p[i])));
		const mid = lo.map((v, i) => (v + hi[i]) / 2), r = Math.max(1, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) * 0.62);
		const dir = norm(this.solidLight.key.direction), eye = add(mid, scale(dir, r * 3));
		this.lightVP = mul(ortho(-r, r, -r, r, r, r * 5), lookAt(eye, mid)); this.lightSpan = 4 * r;
		const size = this.solidLight.key.shadow.size;
		gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.viewport(0, 0, size, size);
		gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND);
		gl.useProgram(this.depth.prog); gl.disableVertexAttribArray(1);
		// Opaque surfaces' depths in red and green; then, over a fresh depth buffer, glass's in blue and alpha, so glass casts a lighter shadow.
		gl.colorMask(true, true, false, false); gl.uniform1f(this.depth.uGlass, 0);
		for (const c of list || []) { gl.uniformMatrix4fv(this.depth.uMVP, false, mul(this.lightVP, c.m)); this.triangles(c.buf, false); }
		// The faces of the frame's drawings, where they are solid.
		if (this.reliefCasters && this.reliefCasters.length) {
			const u = this.reliefDepth;
			gl.useProgram(u.prog); gl.enableVertexAttribArray(1); gl.uniform1i(u.uImage, 0); gl.activeTexture(gl.TEXTURE0);
			gl.bindBuffer(gl.ARRAY_BUFFER, this.square.at); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
			gl.bindBuffer(gl.ARRAY_BUFFER, this.square.uv); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
			for (const c of this.reliefCasters) { gl.bindTexture(gl.TEXTURE_2D, c.tex); gl.uniformMatrix4fv(u.uMVP, false, mul(this.lightVP, c.m)); gl.drawArrays(gl.TRIANGLES, 0, 6); }
			gl.disableVertexAttribArray(1); gl.useProgram(this.depth.prog);
		}
		gl.colorMask(false, false, true, true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniform1f(this.depth.uGlass, 1);
		for (const c of this.glassCasters) { gl.uniformMatrix4fv(this.depth.uMVP, false, mul(this.lightVP, c.m)); this.triangles(c.buf, false); }
		gl.colorMask(true, true, true, true); gl.enableVertexAttribArray(1); gl.enable(gl.BLEND);
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		this.shadowReady = true;
	}
	/* What was kept for after the opaque surfaces, far to near: glass over a copy of the frame so far, then what is see-through. */
	drawLater() {
		const gl = this.gl, list = this.later.sort((a, b) => b.far - a.far);
		if (!list.length) return;
		if (list.some((x) => x.glass)) {
			gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
			gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGB, 0, 0, this.canvas.width, this.canvas.height, 0);
			gl.activeTexture(gl.TEXTURE0);
		}
		gl.depthMask(false);
		for (const x of list) {
			if (x.glass) {
				const u = this.glass, G = this.solidLight.glass;
				gl.useProgram(u.prog); this.frameLight(u);
				gl.uniform1i(u.uScene, 2); gl.uniform2fv(u.uScreen, [this.canvas.width, this.canvas.height]); gl.uniformMatrix4fv(u.uView, false, lookAt(this.eye, this.target));
				gl.uniform1f(u.uBend, G.bend); gl.uniform1f(u.uBlur, G.blur * this.dpr); gl.uniform1f(u.uTint, G.tint);
				gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.disable(gl.BLEND);
				this.surface(u, x.buf, x.m, x.color, x.emission, 1, x.finish, x.fade, x.hot);
				gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND);
				gl.useProgram(this.lit.prog);
			} else this.surface(this.lit, x.buf, x.m, x.color, x.emission, x.alpha, x.finish, x.fade, x.hot);
		}
		gl.depthMask(true);
	}
	/* The sky's programs and its stars, once: each star a direction (uniform over the sphere) and its colour and share of the brightest light. */
	skyPrepare(program, buffer) {
		const gl = this.gl, K = this.skySettings, out = {};
		if (K.stars) {
			const S = K.stars, rand = seeded(S.seed), at = [], star = [];
			for (let i = 0; i < S.count; i++) {
				const z = 2 * rand() - 1, phi = 2 * Math.PI * rand(), r = Math.sqrt(1 - z * z);
				at.push(r * Math.cos(phi), z, r * Math.sin(phi));
				star.push(...srgb(S.colors[Math.floor(rand() * S.colors.length)]), Math.pow(rand(), S.spread));
			}
			out.stars = { u: program(VS_STARS, FS_STARS, ['uVP', 'uEye', 'uSize', 'uBright'], 'aStar'), at: buffer(at), star: buffer(star), count: S.count };
		}
		if (K.sun) {
			const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, 6 * 3 * 4, gl.DYNAMIC_DRAW);
			out.sun = { u: program(VS_SUN, FS_SUN, ['uVP', 'uColor', 'uDisc', 'uHalo', 'uIntensity'], 'aUV'), at: b, uv: buffer([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]) };
		}
		return out;
	}
	/* The stars, then the sun where the key light comes from: added to the background, writing no depth, so the world covers them. */
	drawSky() {
		const gl = this.gl, sky = this.skyAt, K = this.skySettings;
		if (!sky) return;
		// The world's passes keep the blend they were set up with: the sky gives it back as it found it.
		const blended = gl.isEnabled(gl.BLEND), tested = gl.isEnabled(gl.DEPTH_TEST), program = gl.getParameter(gl.CURRENT_PROGRAM);
		const blend = [gl.BLEND_SRC_RGB, gl.BLEND_DST_RGB, gl.BLEND_SRC_ALPHA, gl.BLEND_DST_ALPHA].map((k) => gl.getParameter(k));
		gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
		gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1);
		if (sky.stars) {
			const u = sky.stars.u; gl.useProgram(u.prog);
			gl.uniformMatrix4fv(u.uVP, false, this.vp); gl.uniform3fv(u.uEye, this.eye);
			gl.uniform1f(u.uSize, K.stars.size * this.canvas.height / SKY_LINES); gl.uniform1f(u.uBright, K.stars.brightness);
			gl.bindBuffer(gl.ARRAY_BUFFER, sky.stars.at); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
			gl.bindBuffer(gl.ARRAY_BUFFER, sky.stars.star); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
			gl.drawArrays(gl.POINTS, 0, sky.stars.count);
		}
		if (sky.sun) {
			// A square across the glow's reach, facing the eye, at the key light's direction.
			const S = K.sun, L = norm(this.solidLight.key.direction), RAD = Math.PI / 180;
			const side = norm(Math.abs(L[1]) > 0.99 ? [1, 0, 0] : [L[2], 0, -L[0]]), up = [L[1] * side[2] - L[2] * side[1], L[2] * side[0] - L[0] * side[2], L[0] * side[1] - L[1] * side[0]];
			const c = add(this.eye, scale(L, SKY_DISTANCE)), h = SKY_DISTANCE * Math.tan(S.glow * RAD), corner = (x, y) => add(c, add(scale(side, x * h), scale(up, y * h)));
			const quad = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, -1), corner(1, 1), corner(-1, 1)].flat();
			const u = sky.sun.u; gl.useProgram(u.prog);
			gl.uniformMatrix4fv(u.uVP, false, this.vp); gl.uniform3fv(u.uColor, srgb(S.color)); gl.uniform1f(u.uIntensity, S.intensity);
			gl.uniform1f(u.uDisc, Math.tan(S.radius * RAD) / Math.tan(S.glow * RAD)); gl.uniform1f(u.uHalo, S.halo);
			gl.bindBuffer(gl.ARRAY_BUFFER, sky.sun.at); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(quad)); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
			gl.bindBuffer(gl.ARRAY_BUFFER, sky.sun.uv); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
			gl.drawArrays(gl.TRIANGLES, 0, 6);
		}
		gl.depthMask(true); gl.blendFuncSeparate(blend[0], blend[1], blend[2], blend[3]); gl.useProgram(program);
		if (tested) gl.enable(gl.DEPTH_TEST);
		if (!blended) gl.disable(gl.BLEND);
	}
	render() {
		if (!this.pbr) { super.render(); return; }
		const host = this.host, gl = this.gl;
		if (this.lost || !this.ready || !host.isConnected || !host.offsetWidth || !host.offsetHeight) return;
		const cam = this.cam, v = this.view(cam.tilt, cam.az, cam.dist, this.target);
		this.eye = v.eye;
		const t = ident(); t[12] = 2 * cam.px / this.width; t[13] = -2 * cam.py / this.height;
		this.vp = mul(t, v.vp);
		this.shadowPass();
		const P = this.palette;
		gl.viewport(0, 0, this.canvas.width, this.canvas.height);
		gl.clearColor(P.bg[0], P.bg[1], P.bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
		this.drawSky();
		gl.useProgram(this.lit.prog); gl.uniform1f(this.lit.uUnlit, 0); this.frameLight(this.lit);
		gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1);
		this.drawn = []; this.drawnGlass = []; this.later = []; this.reliefs = [];
		this.paint();
		this.drawReliefs();
		this.drawLater();
		// A scene that stands still draws once more, so its shadows hold what it drew.
		const fronts = this.reliefFronts || [], sig = this.drawn.length + ':' + this.drawnGlass.length + ':' + fronts.length + ':' + [...this.drawn, ...this.drawnGlass, ...fronts].reduce((s, d) => s + d.m[12] * 3.1 + d.m[13] * 7.3 + d.m[14] * 1.7 + d.m[0] + d.m[5] * 2 + d.m[10] * 3, 0).toFixed(4);
		if (sig !== this.shadowSig) { this.casters = this.drawn; this.glassCasters = this.drawnGlass; this.reliefCasters = fronts; this.shadowSig = sig; if (this.drawn.length || fronts.length) this.request(); }
		this.afterPaint();
	}
}
/* A solid's mesh parameter: its model, the bodies it draws and the millimetres of the box they fill (scripts/solids.mjs stands it). */
const parameterOf = (p) => (p.mesh === 'solid' ? [p.src, (p.bodies || []).join(','), p.model.lo.join(','), p.model.hi.join(',')].join('|') : p.mesh === 'drawing' ? p.drawing : meshParameter(p));
for (const k of Object.getOwnPropertyNames(Base)) if (!['length', 'name', 'prototype'].includes(k)) SolidSpatialEngine[k] = Base[k];
SolidSpatialEngine.parts = { ...Base.parts, meshParameter: parameterOf };
SolidSpatialEngine.preload = (types) => {
	const sources = new Set();
	for (const type of Object.values(types)) {
		for (const p of [...type.parts, ...type.rig.joints.flatMap((joint) => joint.parts)]) if (p.mesh === 'solid') sources.add(p.src);
	}
	return Promise.all([...sources].map(loadModel));
};
SolidSpatialEngine.solids = true;
root.SFXSpatialEngine = SolidSpatialEngine;
})(typeof window === 'undefined' ? globalThis : window);
