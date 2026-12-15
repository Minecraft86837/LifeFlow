<script setup>
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AppTabBar from './components/AppTabBar.vue'
import { pendingCount } from './utils/request'

const route = useRoute()
const mainRef = ref(null)

/**
 * 切换路由时把主区域滚回顶部。
 *
 * 为什么要手动做？
 * 因为滚动条长在 .app-main 这个 div 上，不在 window 上。
 * Vue Router 的 scrollBehavior 只处理 window 和锚点，管不到内部容器。
 * 所以监听 fullPath 变化，拿到 ref 手动 scrollTo。
 *
 * watch 的第一个参数写成函数 () => route.fullPath，
 * 这叫「getter 形式」。因为 route 是响应式对象，
 * 如果直接写 watch(route, ...)，路由对象整体变化时才会触发，
 * 写成 getter 才能精确追踪到 fullPath 这一个值的变化。
 */
watch(
  () => route.fullPath,
  () => {
    mainRef.value?.scrollTo({ top: 0 })
  },
)
</script>

<template>
  <div class="app-shell">
    <!--
      全局请求指示条：pendingCount 由请求/响应拦截器统一维护，
      任何页面发请求都会自动点亮，不需要每个页面各写一套 loading。
    -->
    <Transition name="bar">
      <div v-if="pendingCount > 0" class="request-bar" role="status" aria-label="正在加载数据">
        <span class="request-bar__fill" />
      </div>
    </Transition>

    <main ref="mainRef" class="app-main">
      <RouterView v-slot="{ Component }">
        <Transition name="fade" mode="out-in">
          <component :is="Component" />
        </Transition>
      </RouterView>
    </main>

    <AppTabBar />
  </div>
</template>

<style scoped>
/* 请求指示条：贴着 App 壳顶部，不随页面滚动 */
.request-bar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 30;
  height: 4px;
  overflow: hidden;
  background: var(--brand-soft-2);
  border-bottom: 1px solid var(--ink-3);
}

.request-bar__fill {
  display: block;
  width: 36%;
  height: 100%;
  background: var(--accent);
  border-right: 2px solid var(--ink);
  animation: bar-slide 0.85s var(--ease-out) infinite alternate;
}

@keyframes bar-slide {
  from { transform: translateX(-100%); }
  to   { transform: translateX(280%); }
}

.bar-enter-active,
.bar-leave-active {
  transition: opacity 0.2s ease;
}

.bar-enter-from,
.bar-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .request-bar__fill {
    animation-duration: 0.001ms;
  }
}
</style>
