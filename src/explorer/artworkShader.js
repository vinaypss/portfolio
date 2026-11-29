export const filmGrain = `
float grain(float time){
  return fract(sin(dot(gl_FragCoord.xy+floor(time*12.),vec2(12.9898,78.233)))*43758.5453)-.5;
}`

export const artworkEdges = `
float artworkMask(vec2 uv,float softness){
  vec2 q=abs(uv-.5)-vec2(.44);
  float distance=length(max(q,0.))+min(max(q.x,q.y),0.)-.06;
  return 1.-smoothstep(-softness,0.,distance);
}
float artworkShade(vec2 uv){
  vec2 edge=abs(uv*2.-1.);
  return 1.-.16*smoothstep(.5,1.1,length(edge))-.13*(1.-smoothstep(0.,.32,uv.y));
}`
