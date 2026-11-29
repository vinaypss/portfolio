import * as THREE from 'three'

// Individual collars follow a continuous trefoil. Each cross-section has
// a rolled lip, a bright bevel, a dark side wall, and a recessed core.
const profile = [
  [0, .73, .20], [.07, .79, .33], [.18, .975, .78],
  [.25, 1, 1], [.32, 1.003, 1], [.40, .975, .87],
  [.64, .73, .39], [.84, .709, .23], [1, .73, .20],
]
const tau = Math.PI * 2
export const restRotation = [-.29, .28, -.45]
const look = new THREE.Vector3(.1, .24, 1).normalize()
const frameUp = new THREE.Vector3(0, 0, 1)

function centerline(u) {
  const orbit = 1.43 + .37 * Math.cos(3 * u + .35)
  return new THREE.Vector3(
    orbit * Math.cos(2 * u),
    orbit * Math.sin(2 * u) * 1.025,
    .61 * Math.sin(3 * u + .35) + .13 * Math.cos(u),
  )
}

export function createSculptureGeometry(compact = false) {
  const collars = compact ? 120 : 152
  const circumference = compact ? 28 : 48
  const positions = [], normals = [], grooves = [], indices = []
  let row = 0
  for (let collar = 0; collar < collars; collar++) {
    for (let k = 0; k < profile.length - 1; k++, row++) {
      const [along, radius, exposure] = profile[k]
      const u = (collar + along) / collars * tau
      const mid = centerline(u)
      const tangent = centerline(u + .001).sub(centerline(u - .001)).normalize()
      const radial = new THREE.Vector3().crossVectors(tangent, frameUp).normalize()
      const binormal = new THREE.Vector3().crossVectors(radial, tangent).normalize()
      const twist = .58 * Math.sin(2 * u + .75) + .34 * Math.cos(3 * u)
      const wide = .48 + .115 * Math.cos(u - .6)
      const narrow = .26 + .046 * Math.sin(u + .4)
      for (let j = 0; j < circumference; j++) {
        const v = j / circumference * tau
        const cs = Math.cos(v), sn = Math.sin(v)
        const x = Math.sign(cs) * Math.abs(cs) ** .80 * wide * radius
        const y = Math.sign(sn) * Math.abs(sn) ** .80 * narrow * radius
        const vertex = mid.clone()
          .addScaledVector(radial, x * Math.cos(twist) - y * Math.sin(twist))
          .addScaledVector(binormal, x * Math.sin(twist) + y * Math.cos(twist))
        positions.push(vertex.x, vertex.y, vertex.z)
        grooves.push(exposure)
        const nextRow = (row + 1) % ((profile.length - 1) * collars)
        const a = row * circumference + j
        const b = row * circumference + (j + 1) % circumference
        const c = nextRow * circumference + j
        const d = nextRow * circumference + (j + 1) % circumference
        indices.push(a, c, b, b, c, d)
      }
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('groove', new THREE.Float32BufferAttribute(grooves, 1))
  geo.computeVertexNormals()
  return geo
}

export function createSculptureMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uArrival: { value: 1 }, uTime: { value: 0 }, uKey: { value: look } },
    vertexShader: `
      attribute float groove;
      uniform float uTime;
      varying vec3 vNormal, vPosition, vLocal;
      varying float vGroove;
      void main() {
        vec3 p = position;
        float twist = .042 * sin(uTime * .34) * p.y;
        p.xz = mat2(cos(twist), -sin(twist), sin(twist), cos(twist)) * p.xz;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        vNormal = normalize(normalMatrix * normal);
        vPosition = mv.xyz;
        vGroove = groove;
        vLocal = p;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uKey;
      uniform float uArrival;
      varying vec3 vNormal, vPosition, vLocal;
      varying float vGroove;
      float panel(vec3 ray, vec3 axis, vec3 strip, float width, float height) {
        axis = normalize(axis);
        vec3 across = normalize(cross(axis,strip));
        vec3 along = cross(across,axis);
        float forward = max(.001, dot(ray, axis));
        vec2 box = vec2(dot(ray,across)/width, dot(ray,along)/height) / forward;
        return exp(-pow(abs(box.x), 3.) -pow(abs(box.y), 3.)) * smoothstep(.1,.5,forward);
      }
      void main() {
        vec3 n = normalize(vNormal);
        vec3 eye = normalize(-vPosition);
        if(dot(n,eye) < 0.) n = -n;
        vec3 r = reflect(-eye,n);
        float sky = smoothstep(-.7,1.,r.y);
        float key = panel(r,vec3(-.6,.72,.62),vec3(.45,1.,.1),.38,1.35);
        float fill = panel(r,vec3(.85,.66,.52),vec3(-.75,1.,.05),.30,1.26);
        float edge = panel(r,vec3(.16,-.7,-.25),vec3(1.,.1,0.),.19,1.1);
        float sweep = panel(r,vec3(-.65,-.2,.92),vec3(0.,1.,.2),.22,1.55);
        float copper = panel(r,vec3(.86,-.52,-.13),vec3(0.,1.,.1),.19,1.5);
        float face = clamp(dot(n,normalize(vec3(-.45,1.,1.))), 0., 1.);
        vec3 col = vec3(.105,.103,.100) + sky * vec3(.165,.168,.17);
        col += vec3(.72,.705,.675)*key + vec3(.51,.50,.48)*fill;
        col += vec3(.39,.375,.353)*edge + vec3(.34,.33,.305)*sweep;
        col += vec3(.48,.145,.047)*copper;
        float rim = pow(1.-max(0.,dot(eye,n)),2.1);
        col *= mix(.54,1.,vGroove) * (.75+.25*face);
        col += .045 * rim + .034 * face;
        float grain = fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233))) * 43758.5453);
        col += (grain-.5)*.012;
        if(grain > uArrival) discard;
        float frost = smoothstep(.85,.96,vGroove)*.2;
        col = mix(col,vec3(.53,.51,.47)+rim*.17,frost);
        gl_FragColor = vec4(col,1.);
      }
    `,
  })
}
