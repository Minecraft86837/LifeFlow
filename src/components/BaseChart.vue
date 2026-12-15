<script setup>
import { ref, shallowRef, onMounted, onBeforeUnmount, watch } from 'vue'
import echarts from '../utils/echarts'

/**
 * 通用图表容器（可复用组件 5）
 *
 * 为什么值得单独抽出来？
 * 因为「给 ECharts 用」的代码有四件事每次都要写：
 *   1. onMounted 里 init
 *   2. 数据变了 setOption
 *   3. 窗口/容器尺寸变了 resize
 *   4. onBeforeUnmount 里 dispose
 * 两个图表各写一遍就是 80 行重复代码，而且第 4 步最容易被忘 ——
 * 忘了 dispose 会内存泄漏，反复切页面会越跑越卡。
 * 抽成组件后，统计页只需要「算数据 → 造 option」，剩下的都不管。
 *
 * Props：
 * - option    ECharts 配置对象（必填）
 * - height    容器高度，数字按 px 处理
 * - resetKey  换「数据表」的标识（见下方注释），默认空串
 * - axisClick 是否开启「按 x 轴位置点击」
 */
const props = defineProps({
  option: {
    type: Object,
    required: true,
  },
  height: {
    type: [Number, String],
    default: 220,
  },
  /**
   * ★ 这个 prop 解决的是「点一下图，整张图重播动画」的问题。
   *
   * 原来的实现只有一个动作：数据一变就 setOption(next, true)，
   * 那个 true 是 notMerge（整体替换）。替换意味着 ECharts 把旧的图元全部丢掉、
   * 重新创建一遍 —— 连入场动画也一起重播。
   * 于是「点一下饼图某个扇区看占比」这种纯样式变化，都会让整个环
   * 从 12 点方向重新扫一圈，看着很生硬。
   *
   * 但 notMerge 又不能直接去掉：切换月份时新数据可能比旧数据少，
   * 合并模式会把旧的多余数据留在图上（这是当初加 true 的原因）。
   *
   * 所以在两者之间插一个判断：
   *   resetKey 变了  → 说明是「换了一张表」，必须整体替换
   *   resetKey 没变  → 说明只是「同一张表里的样式/选中态变化」，用合并
   * 统计页把 monthKey 传进来，正好对应「月份」这个维度。
   */
  resetKey: {
    type: [String, Number],
    default: '',
  },
  /**
   * 是否开启「按 x 轴位置点击」。
   *
   * 为什么需要它：折线图用 ECharts 自带的 click 事件很难点中 ——
   * 线只有 2px 宽，数据点的 symbolSize 又是 0（平时不显示圆点），
   * 手指根本落不到那几个像素上。实测点了四五次都没反应。
   *
   * 打开这个开关后，改在容器上监听原生 click，
   * 再用 convertFromPixel 把「第几个像素」换算成「第几个类目」，
   * 于是整个绘图区的竖直条带都能响应，不用瞄准那条细线。
   *
   * 饼图不需要这个（扇区面积大，自带的 click 就够），所以默认关闭。
   */
  axisClick: {
    type: Boolean,
    default: false,
  },
})

/**
 * 把 ECharts 的 click 事件透传给父组件。
 *
 * 为什么要这层转发，而不是让父组件自己去拿实例？
 * 因为实例藏在组件内部的 shallowRef 里，父组件拿不到。
 * 如果为了这一个需求就开个 defineExpose 把实例抛出去，
 * 父子组件的耦合就变紧了 —— 父组件得自己记得写 chart.value.on('click', ...)，
 * 还得自己管解绑，忘一次就是一次内存泄漏。
 * 用 emit 转发，父组件只需要 @click="onChartClick"，干净。
 *
 * 事件回调的 params 里常用的字段：
 *   params.dataIndex  第几个数据点（折线图的日号下标、饼图的扇区下标）
 *   params.name       类目名（饼图里就是分类中文名）
 *   params.value      数值
 */
const emit = defineEmits(['click', 'axisclick'])

/**
 * 容器上的原生点击：把像素坐标换算成 x 轴的类目下标。
 *
 * convertFromPixel 是 ECharts 的「反查」接口：
 *   正向是 数据 → 像素（画图时内部就在做这件事）
 *   反向是 像素 → 数据（这里用来知道用户点的是第几天）
 * 传 { xAxisIndex: 0 } 表示「我只想知道 x 轴上的位置」，
 * 于是它会返回一个小数，比如 7.3 表示落在第 7 和第 8 个类目之间。
 * 四舍五入就是离得最近的那个类目。
 */
function handleContainerClick(event) {
  if (!props.axisClick) return
  if (!chart.value || !chartEl.value) return

  const rect = chartEl.value.getBoundingClientRect()
  // 用相对容器的坐标，而不是页面绝对坐标 —— 容器被移动/滚动都算得对
  const pixelX = event.clientX - rect.left

  const value = chart.value.convertFromPixel({ xAxisIndex: 0 }, pixelX)
  // 点到 y 轴标签区、图例区时会返回 NaN，直接忽略
  if (typeof value !== 'number' || Number.isNaN(value)) return

  emit('axisclick', { dataIndex: Math.round(value) })
}

const chartEl = ref(null)

/**
 * 用 shallowRef 而不是 ref 存实例。
 * 原因：ECharts 实例内部是个巨大的对象树，
 * 用 ref 会把它整个变成响应式代理，Vue 要给每个属性装 getter/setter，
 * 轻则卡顿，重则直接爆栈（Maximum call stack size exceeded）。
 * 我们只需要「换个实例」时能拿到最新值，不需要追踪它内部属性 → shallowRef 正合适。
 */
const chart = shallowRef(null)

/** ResizeObserver 实例，卸载时要断开，否则回调会在组件销毁后继续跑 */
let observer = null

/**
 * 记住上一次的 resetKey，用「和上次比」来判断这次该不该整体替换。
 * 初值设为 null 而不是 ''，这样即使父组件传的是默认空串，
 * 第一次进入 watch 也会被判成「没变过」——不会莫名其妙重播一次。
 */
let lastResetKey = null

const heightStyle = typeof props.height === 'number' ? `${props.height}px` : props.height

onMounted(() => {
  // 必须在 onMounted 里 init：此时 DOM 已挂载、容器有真实宽高。
  // 如果在 setup 顶层就 init，容器尺寸还是 0，ECharts 会画出一张 0×0 的图，
  // 表现为「图表区域一片空白」——这是 ECharts 最经典的坑。
  chart.value = echarts.init(chartEl.value, null, { renderer: 'canvas' })
  chart.value.setOption(props.option)
  lastResetKey = props.resetKey

  /**
   * 为什么用 ResizeObserver 而不是 window.addEventListener('resize')？
   * 因为本项目的滚动容器和 App 壳是 div，窗口大小没变但容器宽度可能变
   * （比如桌面端从窄屏拖宽，app-shell 有 max-width，容器宽度会变）。
   * ResizeObserver 直接监听元素自身尺寸，比监听 window 精确。
   */
  observer = new ResizeObserver(() => {
    chart.value?.resize()
  })
  observer.observe(chartEl.value)

  // 事件绑在实例上，而不是写在 option 里。
  // 所以后面 setOption(next, true) 整体替换配置时，这个监听不会丢 —— 不用重复绑定。
  chart.value.on('click', (params) => {
    emit('click', params)
  })
})

/**
 * 数据变化时重设 option。
 *
 * 第二个参数决定「替换」还是「合并」：
 *
 *   替换（true，等价 notMerge）：
 *     切换月份时必须用。默认的合并模式下，新数据比旧数据少时，
 *     旧的 series 会残留在图上，出现「已经切到 11 月，图上还有 12 月的线」这种鬼现象。
 *
 *   合并（false，默认）：
 *     点选扇区、点选某天这种「只改样式和选中态」的更新必须用。
 *     合并模式下 ECharts 会做差异对比，把透明度、圆点大小这些属性
 *     平滑过渡过去，而不是把整张图拆了重建。
 *
 * 判据就是 resetKey 有没有变（见 props 里的说明）。
 */
watch(
  () => props.option,
  (next) => {
    if (!chart.value) return

    const needReplace = props.resetKey !== lastResetKey
    lastResetKey = props.resetKey
    chart.value.setOption(next, needReplace)
  },
  { deep: true },
)

onBeforeUnmount(() => {
  observer?.disconnect()
  observer = null
  chart.value?.dispose()
  chart.value = null
})
</script>

<template>
  <div
    ref="chartEl"
    class="base-chart"
    :style="{ height: heightStyle }"
    @click="handleContainerClick"
  ></div>
</template>

<style scoped>
.base-chart {
  width: 100%;
}
</style>
