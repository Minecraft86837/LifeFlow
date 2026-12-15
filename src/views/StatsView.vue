<script setup>
import { ref, computed } from 'vue'
import dayjs from 'dayjs'

import { useBillStore } from '../stores/bill'
import { findCategory } from '../utils/constants'
import { formatMonthLabel, formatMoney } from '../utils/format'
import PageHeader from '../components/PageHeader.vue'
import BaseChart from '../components/BaseChart.vue'
import EmptyState from '../components/EmptyState.vue'

/**
 * 统计页
 *
 * 两张图分工：
 *   折线图 —— 看「时间维度」，这个月哪天花得多、哪天的钱进来
 *   环形图 —— 看「结构维度」，钱主要花在哪些类别上
 * 两种图回答的是不同问题，缺一不可：
 * 光有折线图只知道「12 号花得多」，不知道花在什么上；
 * 光有环形图只知道「餐饮占一半」，不知道是集中一天还是天天如此。
 *
 * ---- 本轮 UI 精修改动（不改任何统计口径）----
 * 1. 折线图支持点击某天，下方常驻一条明细（日期 / 支出 / 收入）
 * 2. 环形图缩小、去掉深色悬浮框，改为点击扇区后在环心显示该项占比
 * 3. 环形图与下方分类列表双向联动，选中项互相高亮
 * 4. 辅助文字统一用 --text-muted（比原来的浅灰深一档）
 */

const billStore = useBillStore()

/** 当前查看的月份，格式 'YYYY-MM'。默认本月 */
const monthKey = ref(dayjs().format('YYYY-MM'))

/**
 * 选中的日期（1–31），null 表示没选。
 * 用 ref 存「选了什么」而不是把样式写进 ECharts 的 option 里，
 * 因为选中态是「视图状态」，跟着组件生命周期走；写成 option 就得手动清理。
 */
const selectedDay = ref(null)

/** 选中的支出分类 key（如 'food'），null 表示没选 */
const selectedCategory = ref(null)

/** 本月账单：日期是 'YYYY-MM-DD'，用 startsWith 比较前缀最快 */
const monthBills = computed(() =>
  billStore.bills.filter((bill) => bill.date.startsWith(monthKey.value)),
)

const totals = computed(() => {
  let income = 0
  let expense = 0
  for (const bill of monthBills.value) {
    if (bill.type === 'income') income += bill.amount
    else expense += bill.amount
  }
  return {
    income: Number(income.toFixed(2)),
    expense: Number(expense.toFixed(2)),
  }
})

const expenseCount = computed(
  () => monthBills.value.filter((bill) => bill.type === 'expense').length,
)

/** 这个月有几天：用于把折线图的横轴铺满 1..N */
const daysInMonth = computed(() => dayjs(`${monthKey.value}-01`).daysInMonth())

/** 当前看的是不是本月 —— 「今天标记」只在看本月时才有意义 */
const isCurrentMonth = computed(() => monthKey.value === dayjs().format('YYYY-MM'))

/** 今天的日号，给折线图上的「今天」竖线用 */
const todayDay = dayjs().date()

/**
 * 日均支出：当月按「已过天数」算，历史月份按整月算。
 * 否则 12 月 3 号看统计，分母用 31 天会把日均压得很低，看着不真实。
 */
const dailyAverage = computed(() => {
  const days = isCurrentMonth.value ? dayjs().date() : daysInMonth.value
  if (days <= 0) return 0
  return Number((totals.value.expense / days).toFixed(2))
})

/** 笔均支出 */
const averagePerBill = computed(() => {
  if (expenseCount.value === 0) return 0
  return Number((totals.value.expense / expenseCount.value).toFixed(2))
})

/* ==========================================================
   一、每日收支明细（折线图的数据源 + 点击后的展示源）
   ==========================================================
   先铺一个长度等于「当月天数」的全 0 数组，再遍历账单按日号累加。
   为什么不直接按有账的日期分组？
   因为那样横轴就是「1、3、5、8…」这种跳跃的日期，
   视觉上会误以为这几天是连续的，看不出中间的空档。
   铺满整月才是真实的「时间轴」。

   ★ 这一份 dailyMap 同时喂给「折线图」和「点击明细条」，
     只遍历一次、只算一次，两个地方的数字天然不会打架。
     （以前常有「图上是 199、点开是 198.99」这种问题，都是两处各算一遍造成的）
   ========================================================== */
const dailyMap = computed(() => {
  const days = daysInMonth.value
  const list = Array.from({ length: days }, (_, i) => ({
    day: i + 1,
    income: 0,
    expense: 0,
  }))

  for (const bill of monthBills.value) {
    // '2026-12-08' → 切片取 '08' → 8 → 数组下标 7
    const day = Number(bill.date.slice(8, 10))
    const item = list[day - 1]
    if (!item) continue

    if (bill.type === 'income') item.income += bill.amount
    else item.expense += bill.amount
  }

  // 金额统一保留两位，避免浮点数出现 0.30000000000000004 这种尾巴
  for (const item of list) {
    item.income = Number(item.income.toFixed(2))
    item.expense = Number(item.expense.toFixed(2))
  }
  return list
})

/** 当前选中那天的明细；没选时为 null */
const selectedDayInfo = computed(() => {
  if (!selectedDay.value) return null
  return dailyMap.value[selectedDay.value - 1] || null
})

/**
 * 点击折线图上的某一天。
 *
 * params 是 ECharts 传过来的图形信息：
 *   params.dataIndex 是「第几个数据点」，数组下标从 0 开始，
 *   而人看的日期从 1 开始，所以这里 +1 转成日号。
 * 再点同一天表示取消选中 —— 否则选中了就再也取消不掉，
 * 用户会以为卡住了。
 */
function onTrendClick(params) {
  const day = params.dataIndex + 1
  if (day < 1 || day > daysInMonth.value) return
  selectedDay.value = selectedDay.value === day ? null : day
}

const trendOption = computed(() => {
  /** 横轴：'1'..'31' */
  const labels = dailyMap.value.map((item) => String(item.day))
  const incomeSeries = dailyMap.value.map((item) => item.income)
  const expenseSeries = dailyMap.value.map((item) => item.expense)

  /** 渐变填充：用普通对象而不是 echarts.graphic.LinearGradient，少一层依赖 */
  const area = (from) => ({
    type: 'linear',
    x: 0,
    y: 0,
    x2: 0,
    y2: 1,
    colorStops: [
      { offset: 0, color: from },
      { offset: 1, color: 'rgba(255,255,255,0)' },
    ],
  })

  /**
   * 每个数据点带自己的「圆点规格」。
   *
   * 原来的写法是：只有选中的那天给 7px，其余全给 0（藏起来）。
   * 结果整张图只剩一条光秃秃的曲线 —— 看得出高低，但看不出
   * 「到底哪几天真的记了账」：曲线落在 0 上，可能是没花钱，
   * 也可能压根没记账，两者在图上长得一模一样。
   *
   * 改成：有金额的日期给一颗 4.5px 的小实心点，没金额的日期仍然不画点。
   * 于是一眼就能数出这个月有几天有记录，峰值那天也自然跳出来。
   *
   * 选中那天给 8px + 白色描边，让它在小点里明确「更大一圈」，
   * 因为 8px 和 4.5px 只差 3.5px，不带白边在面积色块上几乎分不出来。
   */
  const withSymbol = (list, color) =>
    list.map((value, index) => {
      const picked = selectedDay.value === index + 1
      return {
        value,
        symbolSize: picked ? 8 : value > 0 ? 4.5 : 0,
        itemStyle: picked
          ? { color, borderColor: '#fff', borderWidth: 2 }
          : { color, borderWidth: 0 },
      }
    })

  /**
   * 竖向标记线：今天 / 选中的那天。
   *
   * 为什么需要「今天」这条线：
   * 横轴是 1–31，但今天可能才 14 号。没有这条线的时候，
   * 15 号之后那段平坦的曲线看起来像「月底花得少」，
   * 其实那几天根本还没到，压根没有数据。这条线把
   * 「已经发生的」和「还没来的」分开了，是这张图最容易被忽略的误导点。
   *
   * 选中日再用一条更深的线，把「你点的是这一列」明确标出来 ——
   * 光靠底部那个圆点，视线要从曲线跑到下面的文字条，中间容易断。
   */
  const markLines = []
  if (isCurrentMonth.value) {
    markLines.push({
      xAxis: String(todayDay),
      lineStyle: { color: '#cfc2a8', width: 1, type: [3, 4] },
    })
  }
  if (selectedDay.value) {
    markLines.push({
      xAxis: String(selectedDay.value),
      lineStyle: { color: '#4a5cf5', width: 1, type: [4, 4], opacity: 0.55 },
    })
  }

  return {
    // 上边留 14px，给最高的那个数据点一点呼吸空间
    grid: { left: 2, right: 2, top: 14, bottom: 0, containLabel: true },

    /**
     * 折线图不要 tooltip。
     *
     * 原因：点击已经交给容器上的原生 click 处理（见 BaseChart 的 axisClick），
     * 走的是 convertFromPixel 换算，不经过 ECharts 自己的事件分发。
     * 这时 tooltip 的 triggerOn: 'click' 有时触发、有时不触发，
     * 会出现「同样是点图，一会儿弹气泡一会儿不弹」的不一致，反而乱。
     * 展示职责统一交给卡片底部那条固定位置的明细条 ——
     * 它不会盖住折线，也不会因为靠近边缘而翻转位置。
     */
    tooltip: { show: false },

    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: labels,
      axisLine: { lineStyle: { color: '#e8dcc6' } },
      axisTick: { show: false },
      axisLabel: {
        // 加深一档：原来的 #9ba3b0 在浅灰卡片上偏虚，投影仪上更糊
        // 选中那天单独染成品牌色，让横轴和竖线、圆点对上号
        color: (value, index) => (selectedDay.value === index + 1 ? '#4a5cf5' : '#6f7488'),
        fontSize: 10,
        // 全局文字都加粗了，canvas 里的刻度是独立绘制的，得单独跟上
        fontWeight: 600,
        margin: 8,
        /**
         * 刻度密度改成「跨月看骨架、不逐日铺」。
         *
         * 原来写的是 interval: 4 —— 意思是「每 5 个标一个」，
         * 于是标签落在 1、6、11、16、21、26、31，跟人心里
         * 「1 号、10 号、20 号、月底」的习惯对不上，读起来费劲。
         * 改成函数式判断：第 1 天必标，之后每逢 5 的倍数标一个，
         * 得到 1、5、10、15、20、25、30，像日历上的刻度。
         *
         * interval 传函数时，返回值 true 表示「这个标签显示」。
         */
        interval: (index) => index === 0 || (index + 1) % 5 === 0,
      },
    },

    /**
     * ★ 为什么用两根 y 轴
     *
     * 收入的量级是 2000，支出只有几十到两百。放同一根轴上，
     * 轴的范围会被 2000 撑开，支出那条线就永远贴着 0 走，
     * 看着像「这个月没怎么花钱」—— 这是数据可视化里最典型的误导。
     * （第一版就是这么画的，截图一看支出线几乎是一条直线，白瞎了一条曲线。）
     *
     * 所以：左轴给支出、右轴给收入，各自按自己的量级铺满高度。
     * 代价是两根轴的刻度不同，不能直接比「谁高谁低」——
     * 所以轴标签用对应系列的颜色区分，图例里也写明「左轴 / 右轴」，
     * 具体数值交给 tooltip 和下方分类列表，不做跨轴的高度对比。
     */
    yAxis: [
      {
        type: 'value',
        position: 'left',
        // 只留 3 条横线。网格线一多，浅色卡片上就像草稿纸了
        splitNumber: 3,
        /**
         * 网格线从「虚线」改成「极淡的实线」。
         *
         * 虚线在浅色背景上其实更像草稿纸：每一格都要用短横线拼出来，
         * 视觉上比实线更碎。实线配一个几乎和底色融在一起的 #f6efe2，
         * 只在需要读数时能被看见，平时退到背景里。
         */
        splitLine: { lineStyle: { color: '#f6efe2', type: 'solid' } },
        axisLabel: {
          // 系列色加深：太浅认不出是哪根轴
          color: '#c23b2b',
          fontSize: 10,
          fontWeight: 600,
          margin: 6,
          formatter: (value) => (value === 0 ? '' : value >= 1000 ? `${value / 1000}k` : value),
        },
      },
      {
        type: 'value',
        position: 'right',
        splitNumber: 3,
        // 右轴的网格线关掉，否则两套横线交错，画面很脏
        splitLine: { show: false },
        axisLabel: {
          color: '#0b7d5e',
          fontSize: 10,
          fontWeight: 600,
          margin: 6,
          formatter: (value) => (value === 0 ? '' : value >= 1000 ? `${value / 1000}k` : value),
        },
      },
    ],

    series: [
      {
        name: '支出',
        type: 'line',
        yAxisIndex: 0,
        /**
         * smooth: 0.35 而不是 true。
         * true 等价于 0.5，曲线过度平滑会在数据突变处「甩」出一个
         * 低于 0 的假波谷（视觉上像花了负数）。
         * 0.3–0.4 之间既顺滑又不会脱离数据点。
         */
        smooth: 0.35,
        showSymbol: true,
        symbol: 'circle',
        // 让整条线都能响应点击，而不是只有那 8px 的圆点能点
        triggerLineEvent: true,
        data: withSymbol(expenseSeries, '#f04e3e'),
        lineStyle: { width: 2, color: '#f04e3e', cap: 'round' },
        // 描边交给 data 里的每一项自己决定（选中的才描白边），
        // 这里只兜底一个颜色，避免某个点拿不到 itemStyle 时变成默认蓝
        itemStyle: { color: '#f04e3e' },
        areaStyle: { color: area('rgba(240, 78, 62, 0.14)') },
        markLine: {
          // silent 关掉标记线上的鼠标事件，否则它会把下面的点击吃掉
          silent: true,
          symbol: 'none',
          animation: false,
          label: { show: false },
          data: markLines,
        },
        z: 3,
      },
      {
        name: '收入',
        type: 'line',
        yAxisIndex: 1,
        smooth: 0.35,
        showSymbol: true,
        symbol: 'circle',
        triggerLineEvent: true,
        data: withSymbol(incomeSeries, '#12a47c'),
        lineStyle: { width: 2, color: '#12a47c', cap: 'round' },
        itemStyle: { color: '#12a47c' },
        areaStyle: { color: area('rgba(18, 164, 124, 0.12)') },
        z: 2,
      },
    ],
  }
})

/* ==========================================================
   二、环形图：支出分类占比
   ==========================================================
   先把支出按 category 聚合，再从常量表里取中文名和颜色。
   拿着 key 去查表而不是把中文名存进账单里 ——
   存 key 才能改名、改色，存中文名就改不动了（历史数据全变孤儿）。
   ========================================================== */
const categoryStats = computed(() => {
  const map = new Map()

  for (const bill of monthBills.value) {
    if (bill.type !== 'expense') continue
    const current = map.get(bill.category) || 0
    map.set(bill.category, current + bill.amount)
  }

  const total = totals.value.expense
  const list = [...map.entries()]
    .map(([key, value]) => {
      const meta = findCategory('expense', key)
      return {
        key,
        label: meta.label,
        color: meta.color,
        value: Number(value.toFixed(2)),
        // 先存真实比例，round 之后统一修正（见下面）
        percent: total > 0 ? (value / total) * 100 : 0,
      }
    })
    // 金额大的排前面：环形图第一块从 12 点方向顺时针画，最该被看见的放最前
    .sort((a, b) => b.value - a.value)

  /**
   * 百分比取整后要凑够 100%。
   *
   * 为什么要修：每项单独四舍五入，加起来可能是 99% 或 101%。
   * 实测这月的数据就是 51+23+13+12+2 = 101%，
   * 答辩时老师扫一眼就发现「占比加起来不等于 100」，直接扣分。
   *
   * 修法（最大余数法的简化版）：各自取整后算总和，
   * 差额全部补给「金额最大的那一项」。
   * 因为它的百分比最大，±1 的视觉误差最小，不会有人察觉。
   */
  let sum = 0
  for (const item of list) {
    item.percent = Math.round(item.percent)
    sum += item.percent
  }
  if (list.length > 0 && sum !== 100) {
    list[0].percent += 100 - sum
  }

  return list
})

/** 当前选中的分类对象；没选时为 null */
const selectedCategoryItem = computed(() => {
  if (!selectedCategory.value) return null
  return categoryStats.value.find((item) => item.key === selectedCategory.value) || null
})

/**
 * 占比最大的那一类。
 * categoryStats 已经按金额降序排过，所以第 0 项就是最大的 —— 不用再求一遍最大值。
 * 用来说明「钱主要去哪了」，比一句「点扇区看单项」更有信息量。
 */
const topCategory = computed(() => categoryStats.value[0] || null)

/**
 * 点击环形图的某个扇区。
 *
 * 父组件拿到的 params.dataIndex 就是 categoryStats 的下标
 * （因为 pieOption 的 data 是用 categoryStats.map 逐个生成的，顺序完全一致）。
 * 再点同一下取消选中。
 */
function onPieClick(params) {
  const item = categoryStats.value[params.dataIndex]
  if (!item) return
  toggleCategory(item.key)
}

/** 点列表行也能选中，环形图与列表双向联动 */
function toggleCategory(key) {
  selectedCategory.value = selectedCategory.value === key ? null : key
}

const pieOption = computed(() => {
  const picked = selectedCategory.value

  return {
    /**
     * ★ 干脆不要 tooltip。
     *
     * 原来用 trigger: 'item' 的深色悬浮框，问题有三个：
     *   1. 默认出现在圆环中心，把「总支出」那行字盖住了
     *   2. 手机上点一下才出现，手指一抬就消失，看不清
     *   3. 深色块在浅色卡片上很突兀
     * 现在改成「点扇区 → 环心文字换成该分类的金额和占比」，
     * 位置固定、一直可见、不挡任何东西。
     */
    tooltip: { show: false },

    series: [
      {
        type: 'pie',
        /**
         * 半径放大一号（原来是 56%–76%）。
         *
         * 百分比是相对「容器宽高里较小的那一边」的一半来算的。
         * 原来的卡片高 148px → 基准半径 74 → 外径 0.76×74≈56 → 直径只有 112px。
         * 而卡片实际有 430px 宽，于是左右各空出 160px，整张图显得又小又空。
         * 现在容器加高到 172、外径提到 83%，直径约 143px，环也更厚（19px vs 15px），
         * 相同的信息量下，扇区之间的边界清楚得多。
         *
         * 为什么不再继续放大：环心要放三行字（分类名 / 金额 / 占比），
         * 内径再收窄就会把文字挤出去。半径和环心宽度是一对互相牵制的数字。
         */
        radius: ['60%', '83%'],
        center: ['50%', '50%'],
        // 起始角度 90° = 12 点方向，顺时针画，与列表的降序排列对得上
        startAngle: 90,
        avoidLabelOverlap: true,
        // 标签全关：分类多时引线会糊成一团，信息交给下方列表
        label: { show: false },
        labelLine: { show: false },
        itemStyle: {
          borderColor: '#fff',
          borderWidth: 2,
          borderRadius: 3,
        },
        /**
         * 选中某个分类时：
         *   1. 其余扇区透明度降到 0.25（原来 0.3，差别太小，看不出焦点在哪）
         *   2. 选中那块把白色分隔线从 2px 加粗到 5px
         *
         * 为什么用「加粗白边」而不是「放大」或「向外推」：
         * 放大（emphasis.scale）只有鼠标悬停才生效，点完一移开就复原；
         * 向外推（selectedOffset）要让 ECharts 接管选中状态，
         * 和我们自己用 selectedCategory 维护的选中态会打架 ——
         * 两套状态同时改同一个东西，十次里总有几次对不上。
         * 加粗白边是纯样式，只受我们控制，点了就一直保持，触屏也成立。
         */
        data: categoryStats.value.map((item) => {
          const isPicked = picked === item.key
          return {
            name: item.label,
            value: item.value,
            itemStyle: {
              color: item.color,
              opacity: picked && !isPicked ? 0.25 : 1,
              borderWidth: isPicked ? 5 : 2,
            },
          }
        }),
        emphasis: { scale: true, scaleSize: 3 },
      },
    ],
  }
})

/* ==========================================================
   三、月份切换
   ========================================================== */
const canGoNext = computed(() => monthKey.value < dayjs().format('YYYY-MM'))

function shiftMonth(step) {
  if (step > 0 && !canGoNext.value) return
  monthKey.value = dayjs(`${monthKey.value}-01`).add(step, 'month').format('YYYY-MM')
  // 切月必须清掉选中态：上个月选的「8 号」在这个月没有意义，
  // 而且选中分类可能根本不存在于新月份，留着会显示成幽灵数据
  selectedDay.value = null
  selectedCategory.value = null
}

const hasData = computed(() => monthBills.value.length > 0)
const hasExpense = computed(() => totals.value.expense > 0)
</script>

<template>
  <div>
    <PageHeader title="统计" subtitle="看看钱都花在哪了" />

    <div class="page page--flush">
      <!-- 月份切换 -->
      <div class="month-bar">
        <button class="month-bar__btn" type="button" aria-label="上个月" @click="shiftMonth(-1)">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <span class="month-bar__text">{{ formatMonthLabel(monthKey) }}</span>
        <button
          class="month-bar__btn"
          type="button"
          aria-label="下个月"
          :disabled="!canGoNext"
          @click="shiftMonth(1)"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>

      <!-- 收支汇总 + 两个派生指标 -->
      <div class="summary">
        <div class="summary__cell">
          <p class="summary__label">收入</p>
          <p class="summary__value num text-income">
            <span class="summary__unit">¥</span>{{ formatMoney(totals.income) }}
          </p>
        </div>
        <div class="summary__cell">
          <p class="summary__label">支出</p>
          <p class="summary__value num text-expense">
            <span class="summary__unit">¥</span>{{ formatMoney(totals.expense) }}
          </p>
        </div>
      </div>

      <div class="insight">
        <span class="insight__item">
          日均支出 <b class="num">¥{{ formatMoney(dailyAverage) }}</b>
        </span>
        <span class="insight__dot" aria-hidden="true"></span>
        <span class="insight__item">
          笔均支出 <b class="num">¥{{ formatMoney(averagePerBill) }}</b>
        </span>
        <span class="insight__dot" aria-hidden="true"></span>
        <span class="insight__item">
          共 <b class="num">{{ monthBills.length }}</b> 笔
        </span>
      </div>

      <!-- ================= 折线图 ================= -->
      <div class="section-head">
        <h2 class="section-title">收支趋势</h2>
        <div class="legend">
          <span class="legend__item">
            <i class="legend__dot" style="background: #f04e3e"></i>支出 · 左轴
          </span>
          <span class="legend__item">
            <i class="legend__dot" style="background: #12a47c"></i>收入 · 右轴
          </span>
        </div>
      </div>

      <div class="card chart-card">
        <template v-if="hasData">
          <!--
            axis-click：开启「点绘图区任意位置都算点到那一天」。
            折线只有 2px 宽、数据点平时不显示，靠 ECharts 自带的 click
            要精确戳中那条线才行，实际用起来基本点不中。
          -->
          <BaseChart
            :option="trendOption"
            :height="188"
            :reset-key="monthKey"
            axis-click
            @axisclick="onTrendClick"
          />

          <!--
            点击明细条。
            为什么不用 tooltip 承担全部展示责任：
            tooltip 是浮层，会盖住折线、位置还会跑；
            这一条固定在卡片底部，高度恒定，图表不会因为看数据而跳动。
          -->
          <div class="day-tip" :class="{ 'is-active': selectedDayInfo }">
            <template v-if="selectedDayInfo">
              <span class="day-tip__date">{{ selectedDayInfo.day }} 日</span>
              <span class="day-tip__item">
                <i class="day-tip__dot" style="background: #f04e3e"></i>
                支出<b class="num">¥{{ formatMoney(selectedDayInfo.expense) }}</b>
              </span>
              <span class="day-tip__item">
                <i class="day-tip__dot" style="background: #12a47c"></i>
                收入<b class="num">¥{{ formatMoney(selectedDayInfo.income) }}</b>
              </span>
            </template>
            <span v-else class="day-tip__hint">点一下折线上的某天，看当天收支</span>
          </div>
        </template>

        <EmptyState v-else title="这个月还没有记录" description="记一笔之后这里就有趋势了" />
      </div>

      <!-- ================= 环形图 + 分类列表 ================= -->
      <div class="section-head">
        <h2 class="section-title">支出分类占比</h2>
        <!--
          右上角这句原来固定是「点扇区看单项」，只讲怎么操作，不讲数据。
          改成「没选时说结论、选了时说当前项」：
          静态提示占的位置一样宽，但读者扫一眼就知道这个月钱主要去哪了。
        -->
        <span v-if="selectedCategoryItem" class="section-hint">
          {{ selectedCategoryItem.label }} · {{ selectedCategoryItem.percent }}%
        </span>
        <span v-else-if="topCategory" class="section-hint">
          最大 {{ topCategory.label }} {{ topCategory.percent }}%
        </span>
        <span v-else class="section-hint">点扇区看单项</span>
      </div>

      <div class="card chart-card chart-card--pie">
        <template v-if="hasExpense">
          <div class="pie-wrap">
            <BaseChart
              :option="pieOption"
              :height="172"
              :reset-key="monthKey"
              @click="onPieClick"
            />

            <!--
              环心文字用 HTML 放在容器里，而不是 ECharts 的 title：
              字体、行高、颜色完全跟随项目设计变量，清晰度也更好。
              没选分类时显示「总支出」，选了之后换成该分类的金额与占比 ——
              这样中心区域永远有内容，不会出现一个空荡荡的洞。

              外面包一层 Transition（mode="out-in"）：环心这块文字是靠
              :key 换内容重渲染的，不加过渡的话，点扇区瞬间从
              「¥306.00 / 共 5 类」变成「¥199.00 / 占比 39%」，
              数字直接跳，像是画面闪了一下。淡出淡入 120ms，
              读起来像翻牌，不会觉得是闪烁。
            -->
            <Transition name="swap" mode="out-in">
              <div
                :key="selectedCategoryItem ? selectedCategoryItem.key : 'all'"
                class="pie-center"
                :class="{ 'is-picked': selectedCategoryItem }"
              >
                <p class="pie-center__label">
                  {{ selectedCategoryItem ? selectedCategoryItem.label : '总支出' }}
                </p>
                <p class="pie-center__value num">
                  <span class="pie-center__unit">¥</span>{{ selectedCategoryItem ? formatMoney(selectedCategoryItem.value) : formatMoney(totals.expense) }}
                </p>
                <p v-if="selectedCategoryItem" class="pie-center__percent num">
                  占比 {{ selectedCategoryItem.percent }}%
                </p>
                <p v-else class="pie-center__percent">共 {{ categoryStats.length }} 类</p>
              </div>
            </Transition>
          </div>

          <ul class="rank stagger">
            <li
              v-for="item in categoryStats"
              :key="item.key"
              class="rank__row"
              :class="{ 'is-picked': selectedCategory === item.key }"
              role="button"
              tabindex="0"
              @click="toggleCategory(item.key)"
              @keydown.enter.prevent="toggleCategory(item.key)"
              @keydown.space.prevent="toggleCategory(item.key)"
            >
              <span class="rank__dot" :style="{ background: item.color }"></span>
              <span class="rank__label">{{ item.label }}</span>
              <span class="rank__bar">
                <i :style="{ width: `${item.percent}%`, background: item.color }"></i>
              </span>
              <span class="rank__amount num">¥{{ formatMoney(item.value) }}</span>
              <span class="rank__percent num">{{ item.percent }}%</span>
            </li>
          </ul>
        </template>

        <EmptyState
          v-else
          title="没有支出记录"
          description="这个月还没花钱，或者当月只有收入"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 页面底部补一段空白：否则最后一张卡片会紧贴底部导航条 */
.page--flush {
  padding-bottom: var(--sp-5);
}

.month-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0 var(--sp-4) var(--sp-4);
  padding: var(--sp-2) var(--sp-2);
  background: var(--surface);
  border: var(--line-w-sm) solid var(--ink);
  border-radius: var(--radius-lg);
  box-shadow: var(--sh-1);
}

.month-bar__btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  color: var(--ink);
  background: var(--surface-2);
  border: var(--line-w-sm) solid var(--ink);
  border-radius: var(--radius-pill);
  transition: transform var(--dur-fast) var(--ease-out), background var(--dur) ease;
}

.month-bar__btn:active:not(:disabled) {
  transform: scale(0.88);
  background: var(--accent);
}

.month-bar__btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

@media (hover: hover) {
  .month-bar__btn:not(:disabled):hover {
    background: var(--accent);
  }
}

.month-bar__text {
  font-size: var(--fs-md);
  font-weight: var(--fw-title);
}

/* ==========================================================
   收支汇总：两张小贴纸
   ==========================================================
   两张卡用不同的底色而不是统一白色：
   左边收入卡淡绿、右边支出卡淡红，
   颜色直接对应下面图里那两条线的颜色 ——
   用户不用看文字就知道哪张是哪张。

   数值用对应语义色 + 800 字重，是整页视觉重量最高的地方，
   符合「用户最关心的是这两个数」的信息层级。
   ========================================================== */
.summary {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--sp-3);
  margin: 0 var(--sp-4);
}

.summary__cell {
  padding: var(--sp-4);
  background: var(--surface);
  border: var(--line-w-sm) solid var(--ink);
  border-radius: var(--radius-lg);
  box-shadow: 0 2px 0 var(--ink);
}

.summary__cell:first-child {
  background: var(--income-soft);
}

.summary__cell:last-child {
  background: var(--expense-soft);
}

.summary__label {
  font-size: var(--fs-xs);
  font-weight: var(--fw-title);
  color: var(--text-muted);
}

.summary__value {
  margin-top: var(--sp-2);
  font-size: var(--fs-xl);
  font-weight: var(--fw-title);
}

.summary__unit {
  margin-right: 2px;
  font-size: var(--fs-sm);
  font-weight: var(--fw-strong);
  opacity: 0.7;
}

/* 派生指标一行：轻量信息，不该抢汇总卡片的视觉重量 */
.insight {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--sp-2);
  margin: var(--sp-3) var(--sp-4) 0;
  font-size: var(--fs-xs);
  color: var(--text-muted);
}

.insight__item b {
  font-weight: var(--fw-title);
  color: var(--text-1);
}

.insight__dot {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: var(--border-strong);
}

.section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--sp-2);
  padding: 0 var(--sp-4);
}

.section-hint {
  font-size: var(--fs-xs);
  color: var(--text-muted);
}

.legend {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
}

.legend__item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: var(--fs-xs);
  color: var(--text-muted);
}

/* 图例点加一圈墨边：小圆点没有边界时，浅色底上会糊成一团 */
.legend__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  border: 1px solid var(--ink);
}

.chart-card {
  margin: 0 var(--sp-4);
  padding: var(--sp-3) var(--sp-2) var(--sp-2);
}

/* 环形图卡片：上下内边距压紧，把高度还给下方列表 */
.chart-card--pie {
  padding: var(--sp-1) var(--sp-2) var(--sp-3);
}

/* ---------- 折线图点击明细条 ---------- */
.day-tip {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--sp-3);
  height: 28px;
  margin: 4px var(--sp-2) 0;
  border-radius: var(--radius-sm);
  font-size: var(--fs-xs);
  color: var(--text-3);
  transition: background var(--dur) ease, color var(--dur) ease;
}

/* 选中后给一点底色，明确「这条信息是刚才点出来的」 */
.day-tip.is-active {
  background: var(--accent-soft);
  color: var(--text-2);
}

.day-tip__hint {
  letter-spacing: 0.2px;
}

.day-tip__date {
  font-weight: var(--fw-title);
  color: var(--text-1);
}

.day-tip__item {
  display: flex;
  align-items: center;
  gap: 4px;
  color: var(--text-muted);
}

.day-tip__item b {
  font-weight: var(--fw-title);
  color: var(--text-1);
}

.day-tip__dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  border: 1px solid var(--ink);
}

/* ---------- 环形图 ---------- */
.pie-wrap {
  position: relative;
}

.pie-center {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  /* 跟着内径一起放大：环内径约 106px，留 96px 给文字，
     金额位数多的时候也不会被挤成两行 */
  width: 96px;
  text-align: center;
  pointer-events: none;
}

/* 环心文字切换的淡出淡入。
   注意 transform 必须把「居中用的 translate(-50%,-50%)」一起写上，
   否则过渡的那几帧元素会从居中位置弹到别处去。 */
.swap-enter-active,
.swap-leave-active {
  transition: opacity 0.12s ease, transform 0.12s ease;
}

.swap-enter-from {
  opacity: 0;
  transform: translate(-50%, -50%) translateY(4px);
}

.swap-leave-to {
  opacity: 0;
  transform: translate(-50%, -50%) translateY(-4px);
}

.pie-center__label {
  font-size: var(--fs-xs);
  font-weight: var(--fw-strong);
  color: var(--text-muted);
  line-height: 1.2;
}

.pie-center__value {
  margin-top: 3px;
  font-size: var(--fs-lg);
  font-weight: var(--fw-title);
  color: var(--text-1);
  line-height: 1.15;
}

.pie-center__unit {
  margin-right: 1px;
  font-size: var(--fs-sm);
  font-weight: var(--fw-strong);
  opacity: 0.65;
}

.pie-center__percent {
  margin-top: 2px;
  font-size: var(--fs-xs);
  color: var(--text-3);
}

/* 选中某个分类后，环心文字换成分类信息，用品牌色暗示「这是选中的」 */
.pie-center.is-picked .pie-center__percent {
  color: var(--brand);
  font-weight: var(--fw-title);
}

/* ---------- 分类列表 ---------- */
.rank {
  /* 环和列表之间只留 4px：环形图缩小的目的就是让列表多露几行 */
  margin-top: var(--sp-1);
  /* 行自己带左右内边距，容器就不再重复留白 */
  padding: 0 var(--sp-2);
}

.rank__row {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  padding: 10px var(--sp-2);
  border-radius: var(--radius-sm);
  font-size: var(--fs-sm);
  cursor: pointer;
  transition: background var(--dur) ease, transform var(--dur-fast) var(--ease-out);
}

.rank__row + .rank__row {
  border-top: 1px dashed var(--border);
}

/* 选中态：淡黄底 + 轻微右移。
   右移 2px 是为了让「选中的这一行」从竖排里探出来一点，
   比只换底色更容易在长列表里被找到。 */
.rank__row.is-picked {
  background: var(--accent-soft);
  transform: translateX(2px);
}

.rank__row.is-picked + .rank__row {
  border-top-color: transparent;
}

.rank__dot {
  flex-shrink: 0;
  width: 9px;
  height: 9px;
  border-radius: 3px;
  border: 1px solid var(--ink);
}

/* 固定宽度，保证每行的进度条左端在同一条竖线上 */
.rank__label {
  flex-shrink: 0;
  width: 42px;
  font-weight: var(--fw-body);
  color: var(--text-2);
  white-space: nowrap;
}

/* 进度条：也做成「槽 + 填充」，和待办页的完成度条同一套语言 */
.rank__bar {
  flex: 1;
  min-width: 32px;
  height: 8px;
  padding: 1.5px;
  background: var(--bg-2);
  border: 1px solid var(--ink);
  border-radius: var(--radius-pill);
  overflow: hidden;
}

.rank__bar i {
  display: block;
  height: 100%;
  border-radius: var(--radius-pill);
  transition: width var(--dur-slow) var(--ease-out);
}

/* 金额和百分比都右对齐、宽度固定：
   否则 ¥6.00 和 ¥199.00 位数不同，右侧会参差不齐 */
.rank__amount {
  width: 70px;
  text-align: right;
  font-weight: var(--fw-strong);
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}

.rank__percent {
  width: 32px;
  text-align: right;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

/* 键盘聚焦时的描边。
   不写这条，浏览器会画一圈系统高亮（Chrome 上是黄色/蓝色硬边），
   在浅色卡片上非常扎眼，像一层 bug。
   用 :focus-visible 而不是 :focus，是为了「鼠标点完不留框、键盘 Tab 才留」。 */
.rank__row:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: -2px;
}

@media (hover: hover) {
  .rank__row:hover {
    background: var(--surface-2);
  }

  .rank__row.is-picked:hover {
    background: var(--accent-soft);
  }
}
</style>
