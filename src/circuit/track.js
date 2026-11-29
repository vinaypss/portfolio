export const stations = [
  { slug: 'jobshield', label: 'Inspection gate', angle: 2.20 },
  { slug: 'satquery', label: 'Satellite station', angle: -.60 },
  { slug: 'chatbot', label: 'Signal tower', angle: -2.77 },
]

export const trackPoint = angle => ({ x: 9.45 * Math.cos(angle), z: 5.55 * Math.sin(angle) })
export const heading = angle => Math.atan2(9.45 * Math.sin(angle), -5.55 * Math.cos(angle))
export const wrapAngle = angle => Math.atan2(Math.sin(angle), Math.cos(angle))
export const startAngle = 1.46
export const startPose = () => ({ ...trackPoint(startAngle), yaw: heading(startAngle) })
export const buildings = [
  { x: -4.1, z: 1.85, radius: 1.65 },
  { x: 4.85, z: -1.95, radius: 1.5 },
  { x: -5.55, z: -1.9, radius: .85 },
]

export function nearbyStation(x, z) {
  return stations.findIndex(({ angle }) => {
    const point = trackPoint(angle)
    return Math.hypot(point.x - x, point.z - z) < 2.75
  })
}
