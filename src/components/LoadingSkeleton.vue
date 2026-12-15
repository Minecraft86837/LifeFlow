<script setup>
/**
 * 加载骨架屏（R16 的 Loading 态）
 * ------------------------------------------------------------------
 * 这是第 7 个可复用组件：账单页和首页都能直接 <LoadingSkeleton :rows="4" />。
 * 形状刻意模仿 BillItem 的结构（图标 + 两行文字 + 右侧金额），
 * 这样接口回来的瞬间内容「填进原来的坑」，不会整块跳一下。
 */
defineProps({
  rows: { type: Number, default: 3 },
})
</script>

<template>
  <div class="skeleton" role="status" :aria-label="`正在加载，共 ${rows} 条`">
    <div v-for="i in rows" :key="i" class="skeleton__row">
      <span class="skeleton__icon" />
      <span class="skeleton__lines">
        <i />
        <i />
      </span>
      <span class="skeleton__amount" />
    </div>
  </div>
</template>

<style scoped>
.skeleton__row {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  padding: 10px 0;
}

.skeleton__icon,
.skeleton__lines i,
.skeleton__amount {
  display: block;
  background: var(--bg-2);
  border: var(--line-w-sm) solid var(--ink-3);
  border-radius: var(--radius-sm);
  animation: pulse 1.1s ease-in-out infinite alternate;
}

.skeleton__icon {
  flex-shrink: 0;
  width: 38px;
  height: 38px;
}

.skeleton__lines {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.skeleton__lines i {
  height: 9px;
}

.skeleton__lines i:first-child {
  width: 58%;
}

.skeleton__lines i:last-child {
  width: 34%;
  animation-delay: 0.12s;
}

.skeleton__amount {
  flex-shrink: 0;
  width: 58px;
  height: 14px;
  animation-delay: 0.24s;
}

@keyframes pulse {
  from { opacity: 0.45; }
  to   { opacity: 1; }
}

@media (prefers-reduced-motion: reduce) {
  .skeleton__icon,
  .skeleton__lines i,
  .skeleton__amount {
    animation-duration: 0.001ms;
  }
}
</style>
