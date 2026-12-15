<script setup>
/**
 * 页面标题栏（可复用组件 1）
 *
 * Props 说明：
 * - title    必填，主标题
 * - subtitle 选填，副标题/说明
 * - sticky   选填，是否吸顶（默认 true）
 * - showBack 选填，是否显示左上角返回箭头（编辑页这类二级页面用）
 *
 * Emits：
 * - back     点击返回箭头时触发。组件自己不调 router.back()，
 *            因为「返回去哪」是使用方的事，组件不该替它决定。
 *
 * 插槽说明：
 * 默认插槽放在右侧，用来放操作按钮。
 * 这样父组件想放什么就放什么，组件本身不需要知道业务。
 * ——这就是「组件复用」的核心：组件只管壳，内容由使用方决定。
 */
defineProps({
  title: {
    type: String,
    required: true,
  },
  subtitle: {
    type: String,
    default: '',
  },
  sticky: {
    type: Boolean,
    default: true,
  },
  showBack: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['back'])
</script>

<template>
  <header class="page-header" :class="{ 'is-sticky': sticky }">
    <button
      v-if="showBack"
      class="page-header__back"
      type="button"
      aria-label="返回"
      @click="emit('back')"
    >
      <svg
        viewBox="0 0 24 24"
        width="20"
        height="20"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M15 5l-7 7 7 7" />
      </svg>
    </button>

    <div class="page-header__main">
      <h1 class="page-header__title">{{ title }}</h1>
      <p v-if="subtitle" class="page-header__sub">{{ subtitle }}</p>
    </div>
    <div class="page-header__actions">
      <slot />
    </div>
  </header>
</template>

<style scoped>
.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-3);
  padding: var(--sp-4) var(--sp-4) var(--sp-3);
  /* 和 App 壳的底色保持一致。
     不能写 transparent：吸顶之后内容会从标题底下穿过去，
     透明的头部会让上下两段文字叠在一起。 */
  background: var(--bg);
}

/*
 * 吸顶：position sticky 相对最近的滚动容器生效。
 * 这里的滚动容器是 .app-main，所以它会在 .app-main 内吸住顶部。
 */
.page-header.is-sticky {
  position: sticky;
  top: 0;
  z-index: 10;
  padding-top: calc(var(--sp-4) + env(safe-area-inset-top));
}

.page-header__main {
  flex: 1;
  min-width: 0;
}

/* ---------- 返回按钮：小圆钮，墨描边 ---------- */
.page-header__back {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 34px;
  height: 34px;
  margin-left: -4px;
  color: var(--ink);
  background: var(--surface);
  border: var(--line-w-sm) solid var(--ink);
  border-radius: var(--radius-pill);
  transition: transform var(--dur-fast) var(--ease-out), background var(--dur) ease;
}

@media (hover: hover) {
  .page-header__back:hover {
    background: var(--accent);
  }
}

.page-header__back:active {
  transform: scale(0.9) translateX(-2px);
  background: var(--accent);
}

/* ==========================================================
   标题：粗字 + 手绘波浪下划线
   ==========================================================
   下划线不是 border-bottom —— 那是一条绝对水平的直线，
   一眼就是「机器画的」。
   这里用一张 SVG 波浪（内联成 background-image，不额外请求资源），
   配合 preserveAspectRatio="none" 让它随标题宽度横向拉伸。
   笔画歪歪扭扭、粗细不均，这正是手绘笔的特征。

   为什么标题要写成 inline-block：
   块级元素会撑满整行，下划线就会横贯整个页面宽度，
   看起来像一条分割线而不是「给这几个字划的线」。
   ========================================================== */
.page-header__title {
  display: inline-block;
  font-size: var(--fs-2xl);
  font-weight: var(--fw-title);
  letter-spacing: -0.4px;
  line-height: 1.25;
  padding-bottom: 7px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 9' preserveAspectRatio='none'%3E%3Cpath d='M2 5.6C17 2.2 33 6.8 49 4.6S83 1.8 98 4.2' stroke='%23FFC531' stroke-width='4.5' fill='none' stroke-linecap='round'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: 0 bottom;
  background-size: 100% 8px;
}

.page-header__sub {
  margin-top: 2px;
  font-size: var(--fs-sm);
  color: var(--text-muted);
}

.page-header__actions {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  flex-shrink: 0;
}
</style>
