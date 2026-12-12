// CS229 main_notes (23 Aug 2026), §14.1 and §20.2. Both numerical examples
// are original to this reader. The model definitions appear in the lessons.
(() => {
  'use strict';
  const C = window.COURSE_CODE ||= {};

  C['cs229-23'] = {
    name: '用同一对噪声，比一比连走两步和直接采样',
    instructions: [
      '先算出第二步的读数。再把两份噪声合成一个标准高斯变量，用它直接从原图采样。',
      '把 a2 改成 0.5，保留 a1 = 0.8。猜猜 noiseVariance 变成多少，再运行检查两条路径的差。',
      '把 e1 或 e2 换成别的读数。若直接采样时换一份全新噪声，两条路径还会逐点相等吗？'
    ],
    expected: '初始信号系数为 0.8，噪声方差为 0.36。两种写法都得到约 0.976393，误差在浮点精度内。改完 a2 后噪声方差变成 0.6。只有复用同一组噪声，两条路径才保证逐点相等。',
    code:`// a1、a2 是每一步的保留系数，取值在 0 与 1 之间。
// e1、e2 固定为两份独立标准高斯噪声的一次示例读数。
const x0 = 1, a1 = 0.8, a2 = 0.8;
const e1 = 1, e2 = -0.5;
const { sqrt } = Math;

const x1 = sqrt(a1) * x0 + sqrt(1 - a1) * e1;
const twoSteps = sqrt(a2) * x1 + sqrt(1 - a2) * e2;

// 第一步的噪声也要乘上第二步的信号系数。
const c1 = sqrt(a2 * (1 - a1)), c2 = sqrt(1 - a2);
const noiseVariance = c1 ** 2 + c2 ** 2;
const combined = (c1 * e1 + c2 * e2) / sqrt(noiseVariance);

const signal = sqrt(a1 * a2);
const direct = signal * x0 + sqrt(1 - a1 * a2) * combined;
console.log({signal, noiseVariance, combined});
console.log({twoSteps, direct, gap: Math.abs(twoSteps - direct)});`
  };

  C['cs229-28'] = {
    name: '倒推每步的反馈系数，再拍一遍滑轨上的运动',
    instructions: [
      '先只读倒推循环。离拍摄还有一步时，剩余偏移和移动的平方各按原价收费，猜猜最后一次应该走多远。',
      '运行后看 positions 这行。把步数 H 改成 1，对比同样从 13 格起步，第一次移动距离变了多少。',
      '恢复 H = 3，把移动的单价 r 提到 4。观察相机最后还偏几格，检查逐项费用与倒推结果是否相等。'
    ],
    expected: '默认从 13 移到 5、2、1，三次移动分别为 −8、−3、−1。逐项相加和倒推的费用都是 273，第一步就归零要付 338。只剩一步时，最优动作是移动 −6.5 格。',
    code:`const H = 3, r = 1, start = 13;
const gain = [];
let P = 1; // 拍摄时还要付 x_H²
for (let t = H - 1; t >= 0; t--) {
  gain[t] = P / (r + P);
  P = 1 + r * gain[t];
}

let x = start, cost = 0;
const positions = [x], moves = [];
for (const k of gain) {
  const u = -k * x;
  cost += x ** 2 + r * u ** 2;
  x += u;
  moves.push(u);
  positions.push(x);
}
cost += x ** 2;
console.log({gain, moves, positions});
console.log({cost, backward: P * start ** 2, immediate: (1 + r) * start ** 2});`
  };
})();
