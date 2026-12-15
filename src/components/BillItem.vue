<script setup>
import { computed } from 'vue'
import { findCategory } from '../utils/constants'
import { formatSignedMoney } from '../utils/format'

/**
 * 单条账单（可复用组件 3）
 *
 * 被两处使用：首页「最近账单」和账单列表页。
 * 所以它不能自己决定「点击后干什么」——那由使用方决定。
 * 组件只负责 emit('click', bill) 把数据抛出去。
 *
 * 这就是 Props 向下传数据、Emits 向上抛事件的典型结构。
 */
const props = defineProps({
  bill: {
    type: Object,
    required: true,
  },
  // 是否显示日期（首页的列表可以更紧凑，不显示日期）
  showDate: {
    type: Boolean,
    default: true,
  },
})

const emit = defineEmits(['click'])

// computed 而不是函数：只有 bill 变了才重新算，模板重渲染时不会反复执行
const category = computed(() => findCategory(props.bill.type, props.bill.category))
const amountText = computed(() => formatSignedMoney(props.bill.amount, props.bill.type))

// 分类色加 1A 后缀 = 10% 不透明度，用作图标底色
const iconStyle = computed(() => ({
  background: `${category.value.color}2b`,
  color: category.value.color,
}))
</script>

<template>
  <button class="bill-item" type="button" @click="emit('click', bill)">
    <span class="bill-item__icon" :style="iconStyle">
      {{ category.label.slice(0, 1) }}
    </span>

    <span class="bill-item__body">
      <span class="bill-item__title">{{ bill.note || category.label }}</span>
      <span class="bill-item__meta">
        {{ category.label }}
        <template v-if="showDate"> · {{ bill.date }}</template>
      </span>
    </span>

    <span
      class="bill-item__amount num"
      :class="bill.type === 'income' ? 'text-income' : 'text-expense'"
    >
      {{ amountText }}
    </span>
  </button>
</template>

<style scoped>
.bill-item {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  width: 100%;
  padding: 10px 0;
  text-align: left;
  transition: transform var(--dur-fast) var(--ease-out);
}

/* 悬停时整行右移 2px，是「这张小票被抽出来一点」的暗示。
   只做位移不做背景色：卡片里有分隔线，
   加底色会把分隔线切成一段一段，显得脏。 */
@media (hover: hover) {
  .bill-item:hover {
    transform: translateX(2px);
  }

  .bill-item:hover .bill-item__icon {
    transform: rotate(0deg) scale(1.05);
  }
}

.bill-item:active {
  transform: translateX(1px) scale(0.99);
}

/* ----------------------------------------------------------
   分类图标：一张歪着的小贴纸
   ----------------------------------------------------------
   底色和文字色由 JS 按分类算出来（内联 style），
   因为每个分类的颜色不一样；
   描边和圆角是「所有分类共用」的规则，写在这里。
   两者分开是有意的：换分类色只需要改 constants.js，
   换描边粗细只需要改这里，互不影响。

   歪 -4 度是刻意的。正正方方的方块看起来像表格单元格；
   歪一点点，再加上墨色描边，就成了「贴上去的标签」。
   ---------------------------------------------------------- */
.bill-item__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 38px;
  height: 38px;
  font-size: var(--fs-md);
  font-weight: var(--fw-title);
  border: var(--line-w-sm) solid var(--ink);
  border-radius: 12px;
  transform: rotate(-4deg);
  transition: transform var(--dur) var(--ease-bounce);
}

.bill-item__body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.bill-item__title {
  font-size: var(--fs-base);
  font-weight: var(--fw-body);
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.bill-item__meta {
  font-size: var(--fs-xs);
  color: var(--text-muted);
}

.bill-item__amount {
  flex-shrink: 0;
  font-size: var(--fs-md);
  font-weight: var(--fw-title);
}
</style>
