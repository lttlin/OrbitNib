# OrbitNib

[English](README.md)  ·  [笔尖什么时候走回原路？ ↗](https://lttlin.github.io/OrbitNib/)

![双轴谐振绘图仪](docs/preview.zh.png)

调低衰减，看看一团交织的细线怎样收成一个结。

## 笔尖什么时候走回原路？

1. 选择绳结，把衰减调到零。
2. 对比 5∶3 和 10∶6，观察化简后的比例。
3. 逐渐增加衰减，比较曲线向内收拢的速度。

## 改变对称性

把两个频率都设为一，衰减归零，将相位从 0° 滑到 90°。

### 线条为什么越画越小？

两个方向都是正弦波，乘上随时间减小的振幅。衰减归零时振幅不变。 有衰减时绘制 18 个基础周期，衰减为零时绘制一个。

## 本地运行

浏览器打开 \`index.html\` 即可。使用 Node.js 22 或更新版本可以运行 \`npm test\` 检查核心逻辑，或用 \`npm run build\` 生成静态目录 \`dist/\`。无需安装依赖。

灵感来自 [d3/d3](https://github.com/d3/d3)。本项目的实现和示例均独立编写。

[图文指南](https://lttlin.github.io/zh/tools/orbitnib/) · [MIT](LICENSE)
