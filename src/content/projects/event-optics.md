---
title: 事件视觉与波前数据平台
description: 把大气湍流、哈特曼光斑与事件响应连接成可生成、录制和回放的数据工具。
date: 2026-07-01
role: 训练数据生成软件开发 · 展示与答辩
category: 光电研究
outcome: 东部区赛一等奖 · 莙政基金入选
order: 1
highlights:
- title: 全链路数据生成
  description: 湍流波前 → 哈特曼光斑 → 事件流
- title: 桌面软件交付
  description: 五视图预览、HDF5 录制、批量参数扫描与回放
- title: 莙政基金入选
  description: 2026 年苏州大学 · 超高速波前感知课题
technologies:
- Python
- PySide6
- HDF5
- 事件相机
- 波前重构
cover: /images/event-optics-interface.png
coverWidth: 2879
coverHeight: 1654
coverAlt: 波前数据平台的数据生成界面，同时展示波前真值、哈特曼光斑与事件光斑
coverCaption: 软件运行截图：数据生成页展示波前真值、哈特曼光斑与事件光斑；此时未启用重构，下方两个视图为空。点击可查看原图。
featured: true
status: completed
published: true
---

## 问题

大气湍流会不断改变波前。要判断复原算法是否准确，需要知道每一刻的真实波前，并能反复用同一段光斑变化测试算法。

## 方案

我开发了一个桌面平台，模拟湍流如何改变波前、哈特曼光斑如何移动，以及事件相机会记录哪些变化。平台把波前真值、光斑和事件按时间对齐，连同实验参数一起写入 HDF5 文件。

## 成效

平台已接入实时相机，可以批量扫描参数、录制数据，再回放同一段实验，对照不同算法的输出。

团队作品《极速视界》获全国大学生光电设计竞赛东部区赛一等奖。相关课题《基于神经形态视觉的超高速波前感知技术》入选 2026 年苏州大学莙政基金。
