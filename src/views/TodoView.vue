<script setup>
import { ref, reactive, computed } from 'vue'
import dayjs from 'dayjs'

/**
 * 函数式组件必须手动 import（含各自的样式）。
 * unplugin-vue-components 只扫模板里的 <van-xxx> 标签，
 * showToast / showConfirmDialog 是在 JS 里调用的，插件扫不到。
 * 漏了 'vant/es/dialog/style/index' 这一行，确认框就是没样式的白框。
 */
import { showToast, showConfirmDialog } from 'vant'
import 'vant/es/toast/style/index'
import 'vant/es/dialog/style/index'

import { useTodoStore } from '../stores/todo'
import { friendlyDate } from '../utils/format'
import PageHeader from '../components/PageHeader.vue'
import TodoItem from '../components/TodoItem.vue'
import EmptyState from '../components/EmptyState.vue'

const todoStore = useTodoStore()

const doneCount = computed(() => todoStore.completed.length)
const totalCount = computed(() => todoStore.tasks.length)
const rate = computed(() => todoStore.completionRate)

const today = dayjs().format('YYYY-MM-DD')
const TITLE_MAX = 40

/* ==========================================================
   一、新建 / 编辑面板的状态
   ==========================================================
   为什么用「一个面板干两件事」而不是两个面板？
   新建和编辑的字段完全一样（标题 + 截止日期），
   唯一的差别是「保存时调用 addTask 还是 updateTask」。
   复制一份模板出来，以后加个「优先级」字段就要改两处，必漏一处。

   区分靠 editingId：
     空字符串  → 新建
     有值      → 编辑这一条
   ========================================================== */
const sheetShow = ref(false)
const editingId = ref('')
const isEditing = computed(() => editingId.value !== '')

const form = reactive({
  title: '',
  dueDate: today,
})

const errors = reactive({
  title: '',
  dueDate: '',
})

/** 快捷日期。每次渲染时按「今天」重算，避免页面跨天还显示旧日期 */
const dateChips = computed(() => [
  { key: today, label: '今天' },
  { key: dayjs().add(1, 'day').format('YYYY-MM-DD'), label: '明天' },
  { key: dayjs().add(2, 'day').format('YYYY-MM-DD'), label: '后天' },
])

/* ==========================================================
   二、面板的开关
   ========================================================== */

function resetErrors() {
  errors.title = ''
  errors.dueDate = ''
}

function openCreate() {
  editingId.value = ''
  form.title = ''
  form.dueDate = today
  resetErrors()
  sheetShow.value = true
}

function openEdit(task) {
  editingId.value = task.id
  form.title = task.title
  form.dueDate = task.dueDate || today
  resetErrors()
  sheetShow.value = true
}

/**
 * 关闭面板时不要立刻清空 form。
 * 因为 Vant 的 popup 有 300ms 左右的下滑动画，
 * 如果关闭瞬间就把 form.title 置空，用户会看着输入框里的字
 * 在滑下去的过程中「变没了」——很跳。
 * 所以清空放到下一次 openCreate 里做。
 */
function closeSheet() {
  sheetShow.value = false
}

function selectDate(key) {
  form.dueDate = key
  errors.dueDate = ''
}

/* ==========================================================
   三、表单验证
   ==========================================================
   和记账页同样的思路：每条规则一个函数，全部跑完再判断，
   这样能一次把所有错误都标出来，而不是让用户改一个报一个。
   ========================================================== */

function validateTitle() {
  const title = form.title.trim()
  if (!title) {
    errors.title = '请输入待办内容'
    return false
  }
  if (title.length > TITLE_MAX) {
    errors.title = `最多 ${TITLE_MAX} 个字`
    return false
  }
  errors.title = ''
  return true
}

function validateDueDate() {
  if (!form.dueDate) {
    errors.dueDate = '请选择截止日期'
    return false
  }
  errors.dueDate = ''
  return true
}

function submit() {
  // 注意这里不能用 && 短路：
  // 写 if (!validateTitle() && !validateDueDate()) 的话，
  // 标题一错，日期那条根本不执行，就只会标红一处。
  const titleOk = validateTitle()
  const dateOk = validateDueDate()
  if (!titleOk || !dateOk) return

  const payload = {
    title: form.title.trim(),
    dueDate: form.dueDate,
  }

  if (isEditing.value) {
    const ok = todoStore.updateTask(editingId.value, payload)
    if (!ok) {
      showToast('这条待办已不存在')
      closeSheet()
      return
    }
    showToast('已保存')
  } else {
    todoStore.addTask(payload)
    showToast('已添加')
  }

  closeSheet()
}

/* ==========================================================
   四、删除
   ==========================================================
   showConfirmDialog 点「取消」时是 reject，不是返回 false。
   不 try/catch 的话，控制台会堆一条 Uncaught (in promise) 红字，
   演示时老师看到会以为删除功能有 bug。
   注意：await 抛错会立刻中断当前函数，
   所以不存在「点了取消却把数据删了」这种事故，只是报错难看。
   ========================================================== */
async function removeCurrent() {
  const id = editingId.value
  if (!id) return

  try {
    await showConfirmDialog({
      title: '删除这条待办？',
      message: '删除后无法恢复',
      confirmButtonText: '删除',
      confirmButtonColor: '#f04e3e',
    })
  } catch {
    return
  }

  todoStore.removeTask(id)
  closeSheet()
  showToast('已删除')
}

/** 清空已完成，同样要确认 */
async function clearDone() {
  if (doneCount.value === 0) return

  try {
    await showConfirmDialog({
      title: `清空 ${doneCount.value} 条已完成？`,
      confirmButtonText: '清空',
      confirmButtonColor: '#f04e3e',
    })
  } catch {
    return
  }

  todoStore.clearCompleted()
  showToast('已清空')
}

/* ==========================================================
   五、列表项的离场过渡：先把真实高度量出来
   ==========================================================
   一条待办要「收起」而不是直接消失，就得让高度从 46px 过渡到 0。
   可 max-height 没法从 auto 过渡 —— CSS 不知道 auto 是多少像素，
   所以必须由 JS 先把实际高度量出来，写成内联变量交给 CSS 用。

   @before-leave 是 TransitionGroup 给的钩子，在这一项即将开始离场时调用，
   此时元素还在 DOM 里、样式也还没变，offsetHeight 拿到的是准确值。

   为什么用 CSS 变量（--leave-h）而不是直接写 el.style.maxHeight：
   直接写内联样式会盖住 .task-leave-to 里的 max-height: 0（内联优先级更高），
   动画就永远动不起来，表现为「点了没反应然后突然消失」。
   写成变量，让 CSS 里的两条规则自己去比较优先级，才过渡得起来。
   ========================================================== */
function rememberHeight(el) {
  el.style.setProperty('--leave-h', `${el.offsetHeight}px`)
}
</script>

<template>
  <div class="todo-page">
    <PageHeader title="待办" :subtitle="`还有 ${todoStore.pending.length} 项没完成`" />

    <div class="page page--flush">
      <!-- 进度卡 -->
      <div class="card progress">
        <div class="progress__head">
          <span class="progress__label">完成进度</span>
          <span class="progress__value num">{{ rate }}%</span>
        </div>
        <div class="progress__bar">
          <div class="progress__fill" :style="{ width: `${rate}%` }"></div>
        </div>
        <p class="progress__foot num">已完成 {{ doneCount }} / {{ totalCount }}</p>
      </div>

      <!-- 未完成 -->
      <div class="section-head">
        <h2 class="section-title">待完成</h2>
        <span class="section-more num">{{ todoStore.pending.length }}</span>
      </div>

      <div class="card group">
        <!--
          TransitionGroup 和普通 v-for 的区别：
          普通 v-for 在数据变化时是「直接删节点 / 加节点」，没有中间态；
          TransitionGroup 会在节点增删时加上 enter / leave / move 三组 class，
          让元素有过渡的余地。tag="div" 是让它渲染出一个包裹层
          （默认是 Fragment，不会生成元素，但我们就需要那个包裹层来当定位容器）。
        -->
        <TransitionGroup
          v-if="todoStore.pending.length"
          name="task"
          tag="div"
          @before-leave="rememberHeight"
        >
          <TodoItem
            v-for="task in todoStore.pending"
            :key="task.id"
            :task="task"
            @toggle="todoStore.toggleTask"
            @edit="openEdit"
          />
        </TransitionGroup>
        <EmptyState
          v-else
          title="全部完成了"
          description="今天的任务都清空了，想加一条新的？"
          action-text="新建待办"
          @action="openCreate"
        />
      </div>

      <!-- 已完成 -->
      <Transition name="section">
        <div v-if="todoStore.completed.length" class="done-block">
          <div class="section-head">
            <h2 class="section-title">已完成</h2>
            <button class="section-action" type="button" @click="clearDone">清空</button>
          </div>

          <div class="card group">
            <TransitionGroup name="task" tag="div" @before-leave="rememberHeight">
              <TodoItem
                v-for="task in todoStore.completed"
                :key="task.id"
                :task="task"
                @toggle="todoStore.toggleTask"
                @edit="openEdit"
              />
            </TransitionGroup>
          </div>
        </div>
      </Transition>

      <p v-if="!totalCount" class="hint">点右下角的 + 添加第一条待办</p>
    </div>

    <!-- 悬浮新建按钮 -->
    <button class="fab" type="button" aria-label="新建待办" @click="openCreate">
      <svg
        viewBox="0 0 24 24"
        width="22"
        height="22"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <path d="M12 5v14M5 12h14" />
      </svg>
    </button>

    <!-- ==========================================================
         新建 / 编辑面板
         ==========================================================
         van-popup 用 v-model:show 双向绑定，
         面板里点遮罩、按 ESC 都会把 sheetShow 改成 false，
         不需要自己再写一遍关闭逻辑。
         round 让它有上圆角，position="bottom" 从底部滑入。
         ========================================================== -->
    <van-popup
      v-model:show="sheetShow"
      class="sheet-popup"
      position="bottom"
      round
      :safe-area-inset-bottom="true"
    >
      <div class="sheet">
        <div class="sheet__head">
          <button class="sheet__cancel" type="button" @click="closeSheet">取消</button>
          <h2 class="sheet__title">{{ isEditing ? '编辑待办' : '新建待办' }}</h2>
          <button class="sheet__save" type="button" @click="submit">保存</button>
        </div>

        <div class="sheet__body">
          <!-- 标题 -->
          <div class="field">
            <input
              v-model="form.title"
              class="field__input"
              type="text"
              :maxlength="TITLE_MAX"
              placeholder="要做什么？"
              @input="errors.title = ''"
            />
            <div class="field__line">
              <span v-if="errors.title" class="field__err">{{ errors.title }}</span>
              <span class="field__count num">{{ form.title.length }}/{{ TITLE_MAX }}</span>
            </div>
          </div>

          <!-- 截止日期 -->
          <div class="date-block">
            <div class="date-row">
              <span class="date-row__label">截止日期</span>
              <span class="date-row__value">{{ friendlyDate(form.dueDate) }}</span>
            </div>

            <div class="chips">
              <button
                v-for="chip in dateChips"
                :key="chip.key"
                class="chip"
                :class="{ 'is-active': form.dueDate === chip.key }"
                type="button"
                @click="selectDate(chip.key)"
              >
                {{ chip.label }}
              </button>

              <!-- 想选别的日期就用原生日期框，样式已全局重置过 -->
              <label class="chip chip--pick">
                其他
                <input v-model="form.dueDate" class="chip__date" type="date" :min="today" />
              </label>
            </div>

            <p v-if="errors.dueDate" class="field__err">{{ errors.dueDate }}</p>
          </div>

          <!-- 删除：只在编辑态出现 -->
          <button v-if="isEditing" class="sheet__delete" type="button" @click="removeCurrent">
            删除这条待办
          </button>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<style scoped>
/* 给悬浮按钮让出位置，否则最后一条内容会被盖住 */
.todo-page {
  padding-bottom: 12px;
}

.progress {
  margin: 0 var(--sp-4) var(--sp-4);
}

.progress__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}

.progress__label {
  font-size: var(--fs-sm);
  font-weight: var(--fw-strong);
  color: var(--text-2);
}

.progress__value {
  font-size: var(--fs-xl);
  font-weight: var(--fw-title);
  color: var(--brand);
}

/* ----------------------------------------------------------
   进度条：凹槽 + 填充
   ----------------------------------------------------------
   槽：奶油底 + 墨描边 = 凹进去的轨道
   填充：品牌蓝 + 右端一个亮黄的「头」
   黄头是纯装饰，但它让进度条看起来像一支正在填色的马克笔，
   比一根纯色条有意思得多，且成本只是一条渐变。
   ---------------------------------------------------------- */
.progress__bar {
  height: 12px;
  margin-top: var(--sp-3);
  padding: 2px;
  background: var(--bg-2);
  border: var(--line-w-sm) solid var(--ink);
  border-radius: var(--radius-pill);
  overflow: hidden;
}

.progress__fill {
  height: 100%;
  min-width: 6px;
  background: linear-gradient(90deg, var(--brand) 0%, var(--brand) 82%, var(--accent) 100%);
  border-radius: var(--radius-pill);
  transition: width var(--dur-slow) var(--ease-out);
}

.progress__foot {
  margin-top: var(--sp-2);
  font-size: var(--fs-xs);
  color: var(--text-muted);
}

.section-head {
  padding: 0 var(--sp-4);
}

/* 「清空」这类次要动作：只有文字和一条虚线下划线，
   不给描边和底色 —— 它是个破坏性操作，不该长得像主按钮 */
.section-action {
  font-size: var(--fs-sm);
  font-weight: var(--fw-strong);
  color: var(--text-muted);
  border-bottom: 1.5px dashed var(--border-strong);
  transition: color var(--dur) ease, border-color var(--dur) ease;
}

.section-action:active {
  color: var(--expense);
  border-bottom-color: var(--expense);
}

@media (hover: hover) {
  .section-action:hover {
    color: var(--expense);
    border-bottom-color: var(--expense);
  }
}

.group {
  margin: 0 var(--sp-4);
  padding: var(--sp-1) var(--sp-4);
}

/* ==========================================================
   待办项的三组过渡
   ==========================================================
   TransitionGroup 会自动往元素上挂这几类 class：
     enter-from / enter-active / enter-to   —— 新元素进场
     leave-from / leave-active / leave-to   —— 老元素离场
     move                                   —— 「还在列表里、但位置挪了」的元素
   第三类是最容易被忽略的：一条待办走了，它下面所有条目都要往上挪，
   如果不给 move 写过渡，那些行会瞬间跳位，看着比不做动画还难受。

   选择器前面加 .group，是因为这些 class 挂在 TodoItem 的根元素上，
   而根元素身上同时有 TodoItem 自己的 scoped 样式（比如 .todo-item 的 padding）。
   两者特异性一样时谁生效取决于样式表的先后顺序 —— 太脆。
   多套一层 .group 提高特异性，明确压过组件内部那条。
   ========================================================== */

/* 剩余条目平滑上移/下移 */
.group .task-move {
  transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
}

/*
 * 离场：高度收起 + 淡出 + 轻微右移。
 * max-height 的起点是 rememberHeight 量出来的 --leave-h，
 * 终点是下面的 0 —— 因为两条规则都是 class 选择器，
 * 后者特异性相同、写在后面，所以能覆盖。这一项就是「整行折起来」。
 * overflow: hidden 必不可少，否则内容会溢出正在收缩的盒子还看得见。
 */
.group .task-leave-active {
  overflow: hidden;
  max-height: var(--leave-h, 80px);
  transition: max-height 0.3s cubic-bezier(0.4, 0, 0.2, 1),
    opacity 0.16s ease, transform 0.3s cubic-bezier(0.4, 0, 0.2, 1),
    padding 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

/* 两个类连写把特异性抬到 (0,4,0)：光写 .group .task-leave-to 是 (0,3,0)，
   和 TodoItem 里的 .todo-item.is-compact[data-v-xxx] 打平，
   谁生效就取决于样式表顺序了。过渡期间 leave-active 和 leave-to 同时存在，
   所以连写写法能命中。 */
.group .task-leave-active.task-leave-to {
  max-height: 0;
  padding-top: 0;
  padding-bottom: 0;
  opacity: 0;
  transform: translateX(12px);
}

/*
 * 进场：从上方 8px 处淡入。
 * 为什么从「上方」来：一条任务从「待完成」挪到「已完成」，
 * 在页面上是从上往下走的，所以它出现在新位置时向上收一点再落位，
 * 方向感和它刚才移动的方向一致。
 * 延迟 50ms 是为了等离场那条先让出空间，两个动作不会挤在一起打架。
 */
.group .task-enter-active {
  transition: opacity 0.22s ease 0.05s, transform 0.3s cubic-bezier(0.22, 1, 0.36, 1) 0.05s;
}

.group .task-enter-from {
  opacity: 0;
  transform: translateY(-8px);
}

/* 「已完成」整段第一次出现 / 被清空时的淡入淡出 */
.done-block {
  /* section-head 里有 :first-child { margin-top: 0 } 的规则，
     包了一层之后它就成了「某个 div 的第一个子元素」，上边距会被抹掉，
     所以这里手动补回来，保持和上面「待完成」之间的间距一致 */
  margin-top: var(--sp-5);
}

.section-enter-active {
  transition: opacity 0.24s ease, transform 0.24s ease;
}

.section-enter-from {
  opacity: 0;
  transform: translateY(6px);
}

.section-leave-active {
  transition: opacity 0.18s ease;
}

.section-leave-to {
  opacity: 0;
}

.hint {
  margin: var(--sp-6) var(--sp-4) 0;
  font-size: var(--fs-xs);
  color: var(--text-muted);
  text-align: center;
}

/* ==========================================================
   悬浮新建按钮：整页最「实」的一个东西
   ==========================================================
   为什么用亮黄而不是品牌蓝：
   蓝底在这个页面上已经到处都是（进度条、勾选圈），
   再来一个蓝圆钮就和背景混在一起；
   亮黄 + 粗墨边在奶油底上是最高对比度的组合，
   一眼就能找到「新建」在哪。这也是 giffgaff 那种活泼感的来源。

   5px 的硬阴影是故意做厚的：它要能「压下去」，
   只有初始厚度够，按下时收到 0 才有明显的落差感。

   为什么要算 right 而不是简单写 right: 16px？
   因为桌面端 .app-shell 是居中限宽 480px 的，
   直接写 right: 16px 按钮会贴到浏览器窗口右边缘，
   和卡片右边缘对不齐 —— 视觉上像是「掉出去了」。
   ========================================================== */
.fab {
  position: fixed;
  right: max(var(--sp-4), calc((100vw - var(--app-max-width)) / 2 + var(--sp-4)));
  bottom: calc(var(--tabbar-height) + var(--sp-4) + env(safe-area-inset-bottom, 0px));
  z-index: 15;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  color: var(--ink);
  background: var(--accent);
  border: 2.5px solid var(--ink);
  border-radius: 50%;
  box-shadow: 0 6px 0 var(--ink);
  transition: transform var(--dur) var(--ease-bounce), box-shadow var(--dur) var(--ease-out);
}

@media (hover: hover) {
  .fab:hover {
    transform: translateY(-3px);
    box-shadow: 0 9px 0 var(--ink);
  }
}

.fab:active {
  transform: translateY(6px);
  box-shadow: 0 0 0 var(--ink);
}

/* ==========================================================
   底部面板
   ==========================================================
   Vant 的 bottom popup 默认 width:100%、left:0，
   在电脑上会横跨整个浏览器窗口，和 480px 的 App 壳脱节。
   改成 left/right 都 0 + margin auto + max-width，让它跟着壳居中。
   注意：不要用 left:50% + transform:translateX(-50%) 去居中，
   因为 Vant 的滑入动画本身就是靠 transform 做的，会把动画覆盖掉。
   ========================================================== */
.sheet-popup {
  left: 0;
  right: 0;
  width: 100%;
  max-width: var(--app-max-width);
  margin: 0 auto;
}

.sheet {
  padding: var(--sp-4) var(--sp-5) var(--sp-5);
  /*
   * 编辑态比新建态多一个「删除」按钮，在矮屏（笔记本小窗、横屏手机）
   * 上可能超出可视高度。给个上限并允许内部滚动，
   * 否则删除按钮会被推到屏幕外面点不到。
   */
  max-height: 86vh;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.sheet__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: var(--sp-4);
  border-bottom: 1px dashed var(--border-strong);
}

.sheet__title {
  font-size: var(--fs-md);
  font-weight: var(--fw-title);
  color: var(--text-1);
}

/* 取消：无框纯文字，降低次要动作的视觉重量 */
.sheet__cancel {
  padding: 4px 2px;
  font-size: var(--fs-base);
  color: var(--text-muted);
  transition: color var(--dur) ease;
}

.sheet__cancel:active {
  color: var(--text-1);
}

/* 保存：小号实体按钮，和面板外的主按钮同一套语言，
   只是尺寸小一号（面板里空间有限） */
.sheet__save {
  padding: 6px 15px;
  font-size: var(--fs-sm);
  font-weight: var(--fw-title);
  color: #fff;
  background: var(--brand);
  border: var(--line-w-sm) solid var(--ink);
  border-radius: var(--radius-pill);
  box-shadow: 0 2px 0 var(--ink);
  transition: transform var(--dur-fast) var(--ease-out), box-shadow var(--dur-fast) var(--ease-out);
}

.sheet__save:active {
  transform: translateY(2px);
  box-shadow: 0 0 0 var(--ink);
}

.sheet__body {
  padding-top: var(--sp-4);
}

/* ---------- 标题输入：一条「填空线」 ----------
   不给四边框，只在底下画一条墨线。
   四边框的输入框看起来像表单，底线的输入框看起来像「在纸上填空」——
   后者和整套手绘语言更搭，也不会让面板里出现第五个方框。 */
.field__input {
  width: 100%;
  padding: 4px 2px 8px;
  font-size: var(--fs-lg);
  font-weight: var(--fw-strong);
  color: var(--text-1);
  line-height: 1.5;
  border-bottom: var(--line-w) solid var(--ink);
  transition: border-color var(--dur) ease;
}

.field__input:focus {
  border-bottom-color: var(--brand);
}

.field__line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 18px;
  margin-top: var(--sp-2);
}

.field__err {
  font-size: var(--fs-xs);
  font-weight: var(--fw-strong);
  color: var(--expense);
}

.field__count {
  margin-left: auto;
  font-size: var(--fs-xs);
  color: var(--text-3);
}

/* ---------- 日期 ---------- */
.date-block {
  margin-top: var(--sp-5);
  padding-top: var(--sp-4);
  border-top: 1px dashed var(--border-strong);
}

.date-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.date-row__label {
  font-size: var(--fs-sm);
  font-weight: var(--fw-strong);
  color: var(--text-2);
}

.date-row__value {
  font-size: var(--fs-base);
  font-weight: var(--fw-strong);
  color: var(--text-1);
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-2);
  margin-top: var(--sp-3);
}

/* 注意：.chip 的外观（描边/圆角/选中黄底）全部来自 global.css，
   这里故意不再写一遍。同名类在 scoped 里的特异性更高，
   一旦在这里重复定义，就会把全局规则盖掉 ——
   以后改全局 chip 样式，这个面板就会「不跟着变」，
   而这种不一致极难排查。
   下面两个类只处理「其他」这一格的特殊需求：里面包了一个透明日期框。 */

/* 「其他」这一格包了一个透明的原生日期框，点哪都能唤起日历 */
.chip--pick {
  position: relative;
  overflow: hidden;
}

.chip__date {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}

/* 删除：危险但次要。软红底 + 墨描边，比纯文字更明确是「一个动作」，
   但不用红底白字 —— 那样会和主按钮抢注意力 */
.sheet__delete {
  width: 100%;
  margin-top: var(--sp-6);
  padding: 12px 0;
  font-size: var(--fs-base);
  font-weight: var(--fw-strong);
  color: var(--expense);
  background: var(--expense-soft);
  border: var(--line-w-sm) solid var(--ink);
  border-radius: var(--radius-md);
  transition: transform var(--dur-fast) var(--ease-out), background var(--dur) ease;
}

.sheet__delete:active {
  transform: scale(0.98);
  background: var(--expense);
  color: #fff;
}
</style>
