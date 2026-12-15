<script setup>
import { useRoute } from 'vue-router'

/**
 * 底部导航栏
 *
 * 关键点 1：用 RouterLink 而不是 router.push
 *   声明式导航会被渲染成 <a href>，中键能新标签打开，对可访问性更友好。
 *
 * 关键点 2：自己做激活态判断，不用 RouterLink 内置的 router-link-active
 *   内置的 active 类有它的规则：对 '/' 会匹配所有子路径，只有 exact-active 才精确。
 *   但我们要的规则又不一样 —— 以后加 /bill/add，应该让「账单」保持高亮。
 *   与其去拼 exact / active 两个类，不如自己写三行，规则一眼可见、随时能改。
 *   （最初用的是 RouterLink 的 custom + v-slot 拿 isActive，同样能跑；
 *    换成显式判断纯粹是为了这条规则更可读。）
 *
 * 关键点 3：只保留五个文字标签（原图标已移除）
 *   导航项只剩标签，不引图标库；激活态仍靠颜色与贴纸样式反馈。
 */

const route = useRoute()

const tabs = [
  {
    name: 'dashboard',
    path: '/',
    label: '首页',
  },
  {
    name: 'bill',
    path: '/bill',
    label: '账单',
  },
  {
    name: 'todo',
    path: '/todo',
    label: '待办',
  },
  {
    name: 'stats',
    path: '/stats',
    label: '统计',
  },
  {
    name: 'profile',
    path: '/profile',
    label: '我的',
  },
]

/**
 * 判断某个 tab 是否处于激活状态
 * - '/' 必须精确匹配，否则它会把所有路由都当成自己的子路径
 * - 其他路径用 startsWith + '/'，这样 /bill/add 也会让「账单」高亮
 */
function isActivePath(path) {
  if (path === '/') return route.path === '/'
  return route.path === path || route.path.startsWith(`${path}/`)
}
</script>

<template>
  <!-- 二级页面（如记账编辑）通过 meta.hideTabBar 隐藏导航，让用户专注在表单上 -->
  <nav v-if="!route.meta.hideTabBar" class="tab-bar" aria-label="主导航">
    <RouterLink
      v-for="tab in tabs"
      :key="tab.name"
      :to="tab.path"
      class="tab-item"
      :class="{ 'is-active': isActivePath(tab.path) }"
      :aria-current="isActivePath(tab.path) ? 'page' : undefined"
    >
      <span class="tab-label">{{ tab.label }}</span>
    </RouterLink>
  </nav>
</template>

<style scoped>
/* ==========================================================
   底部导航：贴纸式激活态
   ==========================================================
   改造要点：
   1. 顶部一条 2px 墨线，把导航和内容区「切开」。
      原来是一条 1px 浅灰线，几乎没有存在感，
      内容滚动到底时文字会和导航糊在一起。
   2. 激活项不是「换个文字颜色 + 浅色底」，
      而是变成一张真正的小贴纸：黄底、墨描边、往上探出一点、
      底下带一条厚度。这就是 2.5D —— 它是「浮起来的」而不是「被选中的」。
   3. 未激活项不加任何描边和底色，
      否则五个 tab 全带框，一眼看过去像五个按钮而不是一组导航。
   ========================================================== */
.tab-bar {
  position: relative;
  z-index: 20;
  display: flex;
  flex-shrink: 0;
  height: var(--tabbar-height);
  padding-bottom: env(safe-area-inset-bottom);
  background: var(--surface);
  border-top: var(--line-w) solid var(--ink);
}

.tab-item {
  position: relative;
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  /* 移除图标后不再需要 gap；上下边距对称，让文字在导航栏内垂直居中 */
  margin: 6px 4px;
  color: var(--text-3);
  /* 描边常驻但透明：让「加描边」这个动作可以过渡，
     否则激活瞬间边框从无到有，元素会跳 2px */
  border: var(--line-w-sm) solid transparent;
  border-radius: var(--radius-md);
  transition: color var(--dur) ease, background var(--dur) ease,
    border-color var(--dur) ease, transform var(--dur) var(--ease-bounce),
    box-shadow var(--dur) var(--ease-bounce);
}

.tab-label {
  font-size: var(--fs-xs);
  font-weight: var(--fw-strong);
  letter-spacing: 0.2px;
  /* 单行显示，避免窄屏下两个汉字被挤到换行 */
  line-height: 1;
  white-space: nowrap;
}

/* ---------- 激活态：一张探出头的小贴纸 ---------- */
.tab-item.is-active {
  color: var(--ink);
  background: var(--accent);
  border-color: var(--ink);
  /* 往上探 3px：突破导航栏顶边，做出「贴在上面」的层次 */
  transform: translateY(-3px);
  box-shadow: 0 3px 0 var(--ink);
}

/* 按下时整块压下去，和 .btn 同一套触感 */
.tab-item:active {
  transform: translateY(1px) scale(0.97);
}

.tab-item.is-active:active {
  transform: translateY(0) scale(0.97);
  box-shadow: 0 1px 0 var(--ink);
}

/* 只在支持悬停的设备上做 hover，避免手机上点完还留着高亮 */
@media (hover: hover) {
  .tab-item:hover {
    color: var(--text-1);
    background: var(--surface-2);
  }

  .tab-item.is-active:hover {
    color: var(--ink);
    background: var(--accent);
  }
}

/* 减少动态效果时取消位移，只保留颜色变化 */
@media (prefers-reduced-motion: reduce) {
  .tab-item.is-active,
  .tab-item:active {
    transform: none;
  }
}
</style>
