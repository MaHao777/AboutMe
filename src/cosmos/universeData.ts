import { satelliteContent, type SatelliteId } from '../data/portfolio.ts';

export interface ContentEntry {
  id: string;
  title: string;
  description: string;
  body: readonly string[];
  detailId?: string;
}
export interface SatelliteData extends ContentEntry { radius: number; orbit: number; phase: number; }
export interface OrbitOrientation { tilt: number; roll: number; }
export interface PlanetData extends ContentEntry {
  index: string;
  subtitle: string;
  color: string;
  position: [number, number, number];
  radius: number;
  ring?: boolean;
  orbitOrientation: OrbitOrientation;
  satellites: SatelliteData[];
}
export const ROUTE_LENGTH = 328;
export const BLACK_HOLE_Z = -350;
export const BLACK_HOLE_Y = 1.3;
export const BLACK_HOLE_HORIZON_RADIUS = 10.2;
export const ACCRETION_OUTER_RADIUS = 112;
export const BLACK_HOLE_CAPTURE_DISTANCE = -BLACK_HOLE_Z - 72;
export const BLACK_HOLE_DIVE_DISTANCE = -BLACK_HOLE_Z + 58;
function satellite(id: SatelliteId, radius: number, orbit: number, phase: number): SatelliteData {
  return { ...satelliteContent[id], id, detailId: id, radius, orbit, phase };
}
/** Five planets and seventeen satellites; travel follows the negative Z axis. */
export const universeData: PlanetData[] = [
  {
    id: 'profile', index: '01', title: '基本信息', subtitle: 'ABOUT ME',
    description: '关于我，从这里开始。', body: ['苏州大学 · 马浩 · 大三在读'],
    color: '#e6b978', position: [-14.4, 3, -47], radius: 3.95, ring: true,
    orbitOrientation: { tilt: -.72, roll: .27 },
    satellites: [satellite('education', .87, 8.1, .34), satellite('awards', 1, 9.3, 2.08), satellite('languages', .68, 10.4, 3.63), satellite('skills', .76, 8.7, 5.15)],
  },
  {
    id: 'research', index: '02', title: '科研经历', subtitle: 'RESEARCH',
    description: '让一个问题，成为一次探索。', body: ['波前复原 · 条纹锁定 · 微弱目标检测'],
    color: '#82c8eb', position: [18.6, -10, -107], radius: 6.55,
    orbitOrientation: { tilt: -.67, roll: -.58 },
    satellites: [satellite('wavefront', 1.19, 10.5, .74), satellite('fringe', .89, 12.2, 2.81), satellite('detection', 1.35, 14.1, 4.91)],
  },
  {
    id: 'internship', index: '03', title: '实习经历', subtitle: 'PRACTICE',
    description: '让代码进入真实的工程现场。', body: ['程序配置 · 测试工具 · ROS 2 通信'],
    color: '#b3a1ec', position: [-12.6, 17, -158], radius: 3.35,
    orbitOrientation: { tilt: -.83, roll: .76 },
    satellites: [satellite('configuration', .72, 6.5, .18), satellite('testing', .97, 8.1, 2.45), satellite('ros2', .83, 9.45, 4.48)],
  },
  {
    id: 'life', index: '04', title: '兴趣爱好', subtitle: 'OFF THE CLOCK',
    description: '旋律、球场，还有一些文字。', body: ['音乐和钢琴 · 篮球 · 写作'],
    color: '#8bcbb1', position: [18.3, 14, -231], radius: 5.2, ring: true,
    orbitOrientation: { tilt: -.55, roll: -.24 },
    satellites: [satellite('music', 1.02, 10.7, .65), satellite('basketball', 1.25, 12.2, 2.93), satellite('writing', .8, 13.9, 4.89)],
  },
  {
    id: 'contact', index: '05', title: '联系方式', subtitle: 'SAY HELLO',
    description: '下一次交流，从这里开始。', body: ['QQ · 微信 · GitHub · Gmail'],
    color: '#df9b9c', position: [-21, -14, -225], radius: 2.65,
    orbitOrientation: { tilt: -.73, roll: -.65 },
    satellites: [satellite('qq', .69, 5.5, .2), satellite('wechat', .87, 6.6, 1.94), satellite('github', .95, 8.6, 3.49), satellite('gmail', .72, 7.5, 5.06)],
  },
];
