<script setup>
import { computed, ref, watch, onBeforeUnmount } from 'vue'
import dayjs from 'dayjs'

/**
 * 单条待办（可复用组件 4）
 *
 * 一个组件被复用在两个地方：首页「今日待办」和待办页完整列表。
 * 首页传 compact，样式更紧；待办页不传，用默认宽松样式。
 * 这种「同一个组件、不同形态」的复用，是 props 最有价值的用法。
 *
 * ---- 本轮：勾选后的「停留 + 过渡」----
 *
 * 原来的流程是「点一下 → 立刻改 store → 这条瞬间消失」，
 * 中间一帧过渡都没有，手感像列表被硬刷新了一下。
 *
 * 现在的流程拆成四段：
 *   0ms     本地先翻成「已完成」：圈填色、画对勾、标题划线、文字变灰
 *   460ms   停在这里，让人看清「我刚完成了这一条」
 *   460ms   才真的 emit 给父组件，由父组件去改 store
 *   之后    父组件的列表播放离场/入场动画（在 TodoView 里）
 *
 * 为什么把「本地状态」和「真实数据」分开：
 * store 一旦改了，这条就立刻被 v-for 过滤掉、从 DOM 里移除，
 * 后面所有的 CSS 过渡都没有机会播 —— 元素都已经被删了。
 * 所以必须先在本地演完，再动数据。这个套路叫「乐观更新」
 * （optimistic update）：先当作成功把界面改掉，确认之后才动真数据。
 * 真实项目里网络请求也是这么处理的。
 */
const props = defineProps({
  task: {
    type: Object,
    required: true,
  },
  compact: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['toggle', 'edit'])

/**
 * 勾选后停留多久再提交（毫秒）。
 * 460 是试出来的：低于 300 看不清划线，高于 700 会让人怀疑「点了没反应」，
 * 忍不住再点一次。
 */
const STAY = 460

/**
 * 本地覆盖层：null 表示「没有本地操作，直接看 task.done」。
 * 存布尔值就区分不了「本地设成 false」和「没有本地覆盖」，
 * 所以用 null 当哨兵值。
 */
const optimisticDone = ref(null)

/** 提交等待期内锁住按钮，避免连点导致切两次 */
const busy = ref(false)

/** 圈圈弹一下的开关，只在「变成已完成」的那一下开 */
const popping = ref(false)

let commitTimer = null
let popTimer = null

/** 界面到底显示完成没有：本地覆盖优先，没有就看真实数据 */
const shownDone = computed(() =>
  optimisticDone.value === null ? props.task.done : optimisticDone.value,
)

const dueText = computed(() => {
  const today = dayjs().startOf('day')
  const due = dayjs(props.task.dueDate).startOf('day')
  const diff = due.diff(today, 'day')

  if (diff < 0) return `逾期 ${Math.abs(diff)} 天`
  if (diff === 0) return '今天到期'
  if (diff === 1) return '明天到期'
  return `${due.month() + 1}月${due.date()}日`
})

const isOverdue = computed(() => {
  if (shownDone.value) return false
  return dayjs(props.task.dueDate).startOf('day').diff(dayjs().startOf('day'), 'day') < 0
})

function onToggle() {
  if (busy.value) return

  const next = !props.task.done
  busy.value = true
  optimisticDone.value = next

  if (next) {
    popping.value = true
    popTimer = setTimeout(() => {
      popTimer = null
      popping.value = false
    }, 340)
  }

  commitTimer = setTimeout(() => {
    commitTimer = null
    emit('toggle', props.task)
  }, STAY)
}

/**
 * 父组件改完 store，props.task.done 会跟着变成我们预期的值 ——
 * 那一刻本地覆盖就没用了，清掉，让界面重新听数据的话。
 * 不清的话：以后在别处（比如清空已完成）改了数据，这条的界面不会跟着变。
 */
watch(
  () => props.task.done,
  (val) => {
    if (optimisticDone.value !== null && val === optimisticDone.value) {
      optimisticDone.value = null
      busy.value = false
    }
  },
)

/**
 * 组件被销毁时如果还有没提交的计时器，立刻提交。
 * 场景：点了勾选，400ms 内切到了别的页面。
 * 不补这一下的话，用户会觉得自己点了却没生效 —— 状态被悄悄丢掉了。
 */
onBeforeUnmount(() => {
  if (popTimer) {
    clearTimeout(popTimer)
    popTimer = null
  }
  if (commitTimer) {
    clearTimeout(commitTimer)
    commitTimer = null
    emit('toggle', props.task)
  }
})
</script>

<template>
  <div
    class="todo-item"
    :class="{ 'is-done': shownDone, 'is-compact': compact, 'is-busy': busy }"
  >
    <button
      class="todo-item__check"
      :class="{ 'is-popping': popping }"
      type="button"
      :aria-pressed="shownDone"
      :aria-label="shownDone ? '标记为未完成' : '标记为已完成'"
      @click="onToggle"
    >
      <!--
        对勾不再用 v-if 控制存在与否，而是「一直渲染、用样式藏起来」。
        为什么：v-if 是把节点从 DOM 里删掉/加回来，新加进来的节点
        没有「变化」可以过渡，动画只能靠 v-if 外面的 transition 做，
        而我们要的是「画出来」这个动作本身。
        常驻节点 + stroke-dashoffset 从 24 走到 0，
        看起来就是笔沿着路径把对勾写出来。
      -->
      <svg class="todo-item__tick" :class="{ 'is-in': shownDone }" viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
        <path
          d="M4 12.5l5.2 5.2L20 6.5"
          fill="none"
          stroke="currentColor"
          stroke-width="2.6"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </button>

    <!--
      任务正文做成 <button> 而不是 <div>：
      1. 可点击元素用 button 才有键盘 Tab 聚焦和回车触发，语义也更正确
      2. 点它 emit('edit', task) 打开编辑面板
      3. 为什么不用 @click 包整个 .todo-item？
         因为左边的勾选圈本身也是按钮，两个点击区域嵌套会导致
         「点勾选却同时打开编辑面板」——事件冒泡。分开就互不干扰。
    -->
    <button
      class="todo-item__body"
      type="button"
      :aria-label="`编辑待办：${task.title}`"
      @click="emit('edit', task)"
    >
      <span class="todo-item__title">{{ task.title }}</span>
      <span v-if="!compact" class="todo-item__due" :class="{ 'is-overdue': isOverdue }">
        {{ dueText }}
      </span>
    </button>
  </div>
</template>

<style scoped>
.todo-item {
  display: flex;
  align-items: flex-start;
  gap: var(--sp-3);
  padding: 11px 0;
}

.todo-item.is-compact {
  padding: 9px 0;
  align-items: center;
}

/* ----------------------------------------------------------
   勾选圈：一颗墨描边的小圆片
   ----------------------------------------------------------
   改造点：
   - 描边从 1.5px 浅灰换成 2px 墨色。浅灰在奶油底上几乎看不见，
     用户根本不知道「这里可以点」。粗墨边本身就是可点击的暗示。
   - 完成态填绿而不是填品牌蓝。绿色是「完成/通过」的通用语义，
     蓝在这里只是品牌色，不承载含义。
   - 尺寸 20 → 22，描边变粗之后 20px 的圈会显得太挤。
   ---------------------------------------------------------- */
.todo-item__check {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 22px;
  height: 22px;
  margin-top: 0;
  color: #fff;
  background: var(--surface);
  border: var(--line-w) solid var(--ink);
  border-radius: 50%;
  /* 填色、描边各 160ms：太快看不出「填」的过程，太慢像卡了 */
  transition: background 0.16s ease, border-color 0.16s ease,
    transform var(--dur-fast) var(--ease-out);
}

.is-compact .todo-item__check {
  margin-top: 0;
}

.todo-item__check:active {
  transform: scale(0.88);
}

.is-done .todo-item__check {
  background: var(--income);
  border-color: var(--ink);
}

/* 点击时圈圈「弹」一下。
   用独立的 class 而不是挂在 .is-done 上，是因为挂在 .is-done 上
   会让「页面一打开就显示的所有已完成项」集体弹一次，很吵。
   只有真的点了才加这个 class，340ms 后自动摘掉。 */
.todo-item__check.is-popping {
  animation: check-pop 0.34s cubic-bezier(0.34, 1.56, 0.64, 1);
}

@keyframes check-pop {
  0% {
    transform: scale(1);
  }
  35% {
    transform: scale(1.18);
  }
  100% {
    transform: scale(1);
  }
}

/* ---------- 对勾的「书写」动画 ---------- */
.todo-item__tick {
  display: block;
  opacity: 0;
  transform: scale(0.7);
  transition: opacity 0.1s ease, transform 0.18s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.todo-item__tick.is-in {
  opacity: 1;
  transform: scale(1);
}

/*
 * 路径总长约 23，dasharray 给 24 保证「整条线都画不出来」。
 * 初始 dashoffset 也是 24，等于把线整个推到视口外面去（不可见）；
 * 完成时 offset 走到 0，线就一段段「长」出来了。
 * 延迟 40ms 开始，等圈圈先填上色，对勾再画，有先后感。
 */
.todo-item__tick path {
  stroke-dasharray: 24;
  stroke-dashoffset: 24;
  transition: stroke-dashoffset 0.24s ease 0.04s;
}

.todo-item__tick.is-in path {
  stroke-dashoffset: 0;
}

/* 等待提交的 460ms 里不接受第二次点击 */
.todo-item.is-busy .todo-item__check {
  pointer-events: none;
}

/*
 * 正文按钮要显式写 display: block 和 text-align: left。
 * 因为 <button> 默认是 inline-block 且文字居中，
 * 不重置的话标题会居中、宽度也被内容撑开，整行看起来就是崩的。
 */
.todo-item__body {
  display: block;
  flex: 1;
  min-width: 0;
  text-align: left;
}

/*
 * ---------- 标题：划线要「划出来」，不能直接跳出来 ----------
 *
 * text-decoration 本身没法做动画，但它的颜色可以：
 * 一直是 line-through，只是把线的颜色设成 transparent；
 * 完成时把线色过渡到灰。视觉上就是「一条线从透明慢慢显形」，
 * 相当于从左往右划过去。
 *
 * 为什么不用伪元素 ::after 画一条线再做 width 动画？
 * 伪元素是绝对定位在元素盒子上的，多行标题时只会画在第一行中间；
 * text-decoration 是浏览器按每一行文字自己划的，换行也正确。
 */
.todo-item__title {
  display: block;
  font-size: var(--fs-base);
  color: var(--text-1);
  line-height: 1.45;
  text-decoration: line-through;
  text-decoration-color: transparent;
  text-decoration-thickness: 1.5px;
  transition: color 0.22s ease, text-decoration-color 0.26s ease;
  word-break: break-word;
}

.is-done .todo-item__title {
  color: var(--text-3);
  text-decoration-color: var(--text-3);
}

.todo-item__due {
  display: block;
  margin-top: 3px;
  font-size: var(--fs-xs);
  color: var(--text-3);
  transition: color 0.22s ease;
}

/* 按下去给一点反馈，不然点正文没有任何「我点到了」的感觉 */
.todo-item__body:active .todo-item__title {
  color: var(--text-2);
}

/* 悬停时标题染上品牌色：这是「点它能编辑」的暗示。
   只给支持悬停的设备 —— 手机上这个状态会一直粘着，
   一屏里同时有好几条待办泛蓝，像全选中了。 */
@media (hover: hover) {
  .todo-item__body:hover .todo-item__title {
    color: var(--brand);
  }
}

.todo-item__due.is-overdue {
  color: var(--expense);
}
</style>
