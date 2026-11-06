---
name: Circuit Lab
description: 深绿电子实验台、柔和橄榄强调与独立测量通道色
colors:
  ground: "#080a0d"
  panel: "#142422"
  panel-2: "#1b302b"
  panel-3: "#263f35"
  panel-4: "#324f42"
  ink: "#e7edf3"
  dim: "#b5c9b9"
  faint: "#9eb7a7"
  accent: "#b6cb91"
  accent-strong: "#d1deaf"
  on-accent: "#06120d"
  voltage: "#5ab0ff"
  current: "#ff9e5e"
  operating-point: "#ffd166"
  output: "#cf8df0"
typography:
  body:
    fontFamily: "'Segoe UI Variable Text', 'Segoe UI', system-ui, -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif"
    fontSize: "13px"
rounded:
  control: "6px"
  card: "10px"
spacing:
  panel: "12px"
  card-inline: "14px"
components:
  button-active:
    backgroundColor: "{colors.accent}"
    padding: "5px 10px"
    rounded: "6px"
  analysis-card:
    backgroundColor: "{colors.panel-2}"
    textColor: "{colors.ink}"
    padding: "12px 14px"
    rounded: "10px"
---

# Design System: Circuit Lab

## Overview

深绿实验台围绕电路画布组织元件与分析；柔和橄榄色标记当前操作，蓝、橙、金、紫保留为测量通道。

记录依据：`css/style.css` 与 2026-11-06 已实现的界面调整；这里只描述当前视觉与响应式行为。

## Colors

绿系表面按明度分层，墨白与草木色辅助文字承载参数。橄榄色用于选中与主操作；通道颜色继续表达电压、电流、Q 点与输出，避免用作界面装饰。

## Typography

界面为系统无衬线字族（13px）；卡片标题约 12.5px。真实读数与公式使用 Cascadia Code / JetBrains Mono / Consolas，维持数值对齐。

## Layout

桌面采用元件库 216px、中央电路画布、分析列 400px，列间各有 5px 拖动分隔；顶部工具栏可换行，底部状态栏为 26px。≤1100px 两侧收为 180px / 310px。≤760px 改为工作台、元件库、分析三个视图按钮，每次显示一个全宽面板；元件库为两列，分隔拖条隐藏。手机示波器纵向排列，画布高 42vh；顶部按钮至少 32px，视图按钮至少 36px。

## Elevation & Depth

常驻面板依靠深绿明度阶梯与结构分界；工具浮层、上下文菜单和示波器对话框保留功能性阴影。

## Shapes

控件使用 6px 小圆角，分析卡片 10px；实验台保留紧凑的仪器面板比例。

## Components

选中按钮使用橄榄底与深绿字；元件可用键盘选择，手机选择元件后回到工作台。焦点环使用强调色；减少动态效果设置压缩过渡。

## Do's and Don'ts

- Do 在窄屏通过三个视图入口保留全部工作面板。
- Don't 把测量通道色变为界面霓虹装饰。
