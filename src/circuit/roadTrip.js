import { heading, stations, trackPoint } from './track'

const stops = [3.9, ...stations.map(station => station.angle)]

export function roadPose(progress) {
  const p = Math.min(3, Math.max(0, progress))
  const leg = Math.min(2, Math.floor(p))
  const t = Math.min(1, Math.max(0, (p-leg-.06)/.81))
  const ease = t*t*(3-2*t)
  const angle = stops[leg] + (stops[leg+1]-stops[leg])*ease
  return { ...trackPoint(angle), angle, yaw:heading(angle), roll:(stops[0]-angle)*17 }
}
