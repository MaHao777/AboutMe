---
title: 干涉条纹闭环锁定
description: 面向全息光栅制备，把线阵相机采集、相位解调与压电补偿串成闭环。
date: 2026-07-21
role: 相机接入、标定测试、控制程序开发与实验联调
category: 精密控制
outcome: 完成标定与循环控制验证
order: 2
technologies:
- MATLAB
- C++
- Qt
- Sapera SDK
- PZT
- 闭环控制
cover: /images/fringe-lock-experiment.jpg
coverWidth: 1706
coverHeight: 1280
coverAlt: 条纹锁定实验界面照片，显示参考与当前条纹、相位误差、压电位置及控制指令曲线
coverCaption: 2026 年 7 月 21 日实验界面照片：记录条纹对照、相位误差、PZT 位置与控制指令。单次运行记录不作为锁定精度或长期稳定性的完整评估。点击可查看原图。
featured: true
status: ongoing
published: true
highlights:
- title: 实验闭环
  description: 2026 年 7 月完成整体标定与循环控制
- title: 软件工程化
  description: 持续推进 Qt/C++ 相机采集与压电控制集成
---

## 问题

制备全息光栅时，环境扰动会让干涉条纹偏离参考位置。要在曝光过程中稳住条纹，控制器必须知道条纹偏了多少，以及压电器件该移动多远。

## 方案

我用线阵相机记录参考条纹，提取载频，再标定相位变化与压电位移之间的关系。每次采集后，程序计算当前条纹与参考条纹的相位差，换算成补偿指令发给压电控制器，再采集下一组条纹。

## 成效

我在 MATLAB 中完成了整套系统的标定，验证了连续采集、解调和反馈补偿的闭环流程。目前正在将相机采集和串口控制迁移到 Qt/C++，并开展硬件联调。
