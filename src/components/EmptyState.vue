<script setup>
/**
 * 空状态（可复用组件 2）
 *
 * 为什么单独抽一个组件？
 * 因为「没有数据」这个场景在本项目出现 5 次以上（账单、待办、统计、搜索无结果、首页）。
 * 如果每处都写一遍，改一次文案要改五个文件。
 *
 * Props / Emits 配合：
 * - 父组件通过 props 传文案
 * - 用户点按钮时，子组件 emit('action') 通知父组件
 * 子组件不关心点了之后干什么，只负责「我被点了」。
 */
defineProps({
  title: {
    type: String,
    default: '还没有数据',
  },
  description: {
    type: String,
    default: '',
  },
  actionText: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['action'])
</script>

<template>
  <div class="empty-state">
    <!--
      手绘感插画：全部用「墨色粗描边 + 平涂色块」画成，不用渐变、不用阴影。
      为什么不用现成的图标库或图片：
      1. 图标库的线性图标是等宽等距的，一眼就是「机器画的」；
      2. 图片要多一次网络请求，还会跟着主题色走不了。

      三处故意的「不规整」是手绘感的关键：
      - 背景那个圈不是正圆，是用贝塞尔画的、有点瘪
      - 纸片整体歪了 4 度
      - 两条内容线长短不一
      只要有一处绝对精确，整张图就会变回「扁平插画」。
    -->
    <div class="empty-state__art" aria-hidden="true">
      <svg viewBox="0 0 96 96" width="96" height="96" fill="none">
        <!-- 背后的黄色涂鸦圈 -->
        <path
          d="M48 7c21 0 40 16 40 40S69 89 47 89 7 72 7 47 26 7 48 7z"
          fill="var(--accent-soft)"
          stroke="var(--ink)"
          stroke-width="2.5"
          stroke-linejoin="round"
        />
        <!-- 小星星：左上角那颗小、右下角那颗大，不对称才像手画的 -->
        <path
          d="M20 24l2.2 5.6L28 32l-5.8 2.4L20 40l-2.2-5.6L12 32l5.8-2.4z"
          fill="var(--accent)"
          stroke="var(--ink)"
          stroke-width="1.6"
          stroke-linejoin="round"
        />
        <!-- 纸片（歪 4 度） -->
        <g transform="rotate(-4 48 51)">
          <rect
            x="29"
            y="31"
            width="38"
            height="40"
            rx="7"
            fill="#fff"
            stroke="var(--ink)"
            stroke-width="2.5"
          />
          <path
            d="M37 44h22M37 51h14"
            stroke="var(--ink)"
            stroke-width="2.5"
            stroke-linecap="round"
            opacity="0.4"
          />
          <!-- 一个弯弯的笑，比两条线更有情绪 -->
          <path
            d="M41 60c2.4 2.8 5.6 2.8 8 0"
            stroke="var(--ink)"
            stroke-width="2.5"
            stroke-linecap="round"
          />
        </g>
      </svg>
    </div>

    <p class="empty-state__title">{{ title }}</p>
    <p v-if="description" class="empty-state__desc">{{ description }}</p>

    <button
      v-if="actionText"
      class="btn btn--primary btn--sm empty-state__btn"
      type="button"
      @click="emit('action')"
    >
      {{ actionText }}
    </button>

    <slot />
  </div>
</template>

<style scoped>
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: var(--sp-6) var(--sp-4);
  text-align: center;
}

.empty-state__art {
  margin-bottom: var(--sp-3);
  line-height: 0;
}

/* 让插画轻轻上下浮，暗示「这里是可以有东西的」，
   而不是一张死掉的静态图 */
.empty-state__art svg {
  animation: art-float 3.4s ease-in-out infinite;
}

@keyframes art-float {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-5px);
  }
}

.empty-state__title {
  font-size: var(--fs-md);
  font-weight: var(--fw-title);
  color: var(--text-1);
}

.empty-state__desc {
  margin-top: var(--sp-2);
  max-width: 240px;
  font-size: var(--fs-sm);
  color: var(--text-muted);
  line-height: 1.7;
}

/* 外观（描边、厚度、按压）全部来自全局 .btn，
   这里只补一个上边距 —— 这就是「统一按钮样式」的好处：
   改厚度只需要改 global.css 一处。 */
.empty-state__btn {
  margin-top: var(--sp-5);
}

@media (prefers-reduced-motion: reduce) {
  .empty-state__art svg {
    animation: none;
  }
}
</style>
