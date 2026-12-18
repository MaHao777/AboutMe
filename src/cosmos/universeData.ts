import { satelliteContent, type SatelliteId } from '../data/portfolio.ts';

export const BLACK_HOLE_Z = -350;
export const BLACK_HOLE_Y = 1.3;
export const BLACK_HOLE_HORIZON_RADIUS = 10.2;
export const ACCRETION_OUTER_RADIUS = 112;

function entries(...ids: SatelliteId[]) {
  return ids.map(id => ({ ...satelliteContent[id], id, detailId: id }));
}

export const universeData = [
  { id: 'profile', index: '01', title: '基本信息', satellites: entries('education', 'awards', 'languages', 'skills') },
  { id: 'research', index: '02', title: '科研经历', satellites: entries('wavefront', 'fringe', 'detection') },
  { id: 'internship', index: '03', title: '实习经历', satellites: entries('configuration', 'testing', 'ros2') },
  { id: 'life', index: '04', title: '兴趣爱好', satellites: entries('music', 'basketball', 'writing') },
  { id: 'contact', index: '05', title: '联系方式', satellites: entries('qq', 'wechat', 'github', 'gmail') },
];
