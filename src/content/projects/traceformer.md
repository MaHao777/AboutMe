---
title: TraceFormer · 微弱目标检测
description: 从事件相机记录的亮度变化中，逐个识别微小无人机触发的事件。
date: 2026-09-29
role: 模型设计、训练与消融实验
category: 机器学习研究
outcome: S1 测试得分 0.921788
order: 3
technologies:
- Python
- PyTorch
- Transformer
- 事件相机
github: https://github.com/MaHao777/TraceFormer
featured: true
status: ongoing
published: true
---

## 问题

远处的无人机只占几个像素，产生的事件很容易淹没在背景噪声中。单看一个亮度变化，很难判断它是否来自目标。

## 方案

我让模型沿着目标可能经过的路径查找线索。TraceFormer S1 用三种尺度的时空锥汇集过去的事件，同时考虑短时间内较远的移动和较长时间内的局部变化。解码器再把这些信息映射回每个事件，由神经网络直接输出目标概率和标签，无需外部后处理。

## 成效

S1 有 143,350 个可训练参数，测试集得分为 **0.921788**。在相同评测下，移除编码器中不同空间块之间的信息交互后，得分降至 **0.889126**。

在 CSIG 2026“金晴杯”挑战赛中，我所在的“追光逐界”队获得“基于事件相机的运动目标检测”赛道优秀奖。
