<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import dayjs from 'dayjs'

/**
 * 关于这两行手动 import：
 * 项目用 unplugin-vue-components 做 Vant 的「按需自动引入」，
 * 但那个插件只扫描 **模板里的 <van-xxx> 标签**。
 * 像 showToast / showConfirmDialog 这种「在 JS 里直接调用」的函数式组件，
 * 模板里没有标签，插件扫不到，所以必须手写 import，
 * 而且它们各自的样式也要单独引一次，否则弹出来是没样式的白框。
 * ——这是 Vant 按需引入最容易漏的一步。
 */
import { showToast, showConfirmDialog } from 'vant'
import 'vant/es/toast/style/index'
import 'vant/es/dialog/style/index'

import { useBillStore } from '../stores/bill'
import { CATEGORIES } from '../utils/constants'
import { formatMoney } from '../utils/format'
import PageHeader from '../components/PageHeader.vue'

const route = useRoute()
const router = useRouter()
const billStore = useBillStore()

/* ==========================================================
   一、判断当前是「新增」还是「编辑」
   ==========================================================
   同一个组件服务两条路由：
     /bill/add         → route.params.id 是 undefined
     /bill/:id/edit    → route.params.id 有值
   这样不用写两个几乎一样的页面。
   路由参数是字符串，可能是空，所以统一转成字符串再判断。
   ========================================================== */
const editId = computed(() => String(route.params.id || ''))
const isEdit = computed(() => editId.value !== '')
const pageTitle = computed(() => (isEdit.value ? '编辑账单' : '记一笔'))

/**
 * form 用 reactive 而不是 ref：
 * 这是一个「多个字段一起用」的对象，用 reactive 后模板里直接写 form.amount，
 * 不用到处 .value。而如果哪天需要整体替换整个表单，就该换成 ref。
 */
const form = reactive({
  type: 'expense',
  amount: '',
  category: '',
  date: dayjs().format('YYYY-MM-DD'),
  note: '',
})

/** 每个字段一个错误信息，空字符串代表没错误 */
const errors = reactive({
  amount: '',
  category: '',
  note: '',
})

/** 类型切换的两个 Tab。写成数组而不是遍历 BILL_TYPES 对象，顺序更可控 */
const typeTabs = [
  { key: 'expense', label: '支出' },
  { key: 'income', label: '收入' },
]

/** 当前类型下可选的分类。type 一变，这里自动重算 */
const categories = computed(() => CATEGORIES[form.type] || [])

/** 日期上限：不允许记未来的账 */
const today = dayjs().format('YYYY-MM-DD')

const MAX_AMOUNT = 999999.99
const NOTE_MAX = 20

/* ==========================================================
   二、输入处理
   ========================================================== */

/**
 * 金额输入清洗：边输边过滤，让用户「打不进非法字符」
 * 这比「等提交时再报错」体验好，但还是保留 validateAmount 兜底，
 * 因为用户可能粘贴一段脏文本进来。
 */
function normalizeAmount() {
  let value = String(form.amount).replace(/[^\d.]/g, '')

  const dotIndex = value.indexOf('.')
  if (dotIndex !== -1) {
    // 只允许一个小数点：把后面的点全删掉
    value = value.slice(0, dotIndex + 1) + value.slice(dotIndex + 1).replace(/\./g, '')
    // 小数点后最多两位
    const [intPart, decPart] = value.split('.')
    value = `${intPart}.${decPart.slice(0, 2)}`
  }

  // 用户第一个字符就输 '.'，补成 '0.'
  if (value.startsWith('.')) value = `0${value}`
  // 去掉 007 这种多余前导零，但保留 0.5
  value = value.replace(/^0+(?=\d)/, '')

  form.amount = value
}

/** 切换收支类型：如果当前分类不属于新类型，就清空，避免出现「支出+奖学金」这种脏组合 */
function switchType(type) {
  if (form.type === type) return
  form.type = type

  const stillValid = categories.value.some((item) => item.key === form.category)
  if (!stillValid) form.category = ''
  errors.category = ''
}

function selectCategory(key) {
  form.category = key
  errors.category = ''
}

/* ==========================================================
   三、表单验证
   ==========================================================
   每条规则独立成一个函数，返回 true/false。
   好处：提交时能一次跑完全部规则，把所有错误同时标出来，
   而不是「改一个错、再点一次、再报下一个错」。
   ========================================================== */

function validateAmount() {
  const raw = String(form.amount).trim()

  if (!raw) {
    errors.amount = '请输入金额'
    return false
  }
  // 正则解释：^\d+ 至少一位整数，(\.\d{1,2})? 可选的小数部分最多两位，$ 结尾
  if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
    errors.amount = '只能填数字，最多两位小数'
    return false
  }

  const num = Number(raw)
  if (!(num > 0)) {
    errors.amount = '金额必须大于 0'
    return false
  }
  if (num > MAX_AMOUNT) {
    errors.amount = `金额不能超过 ${formatMoney(MAX_AMOUNT)}`
    return false
  }

  errors.amount = ''
  return true
}

function validateCategory() {
  if (!form.category) {
    errors.category = '请选择一个分类'
    return false
  }
  errors.category = ''
  return true
}

function validateNote() {
  if (form.note.length > NOTE_MAX) {
    errors.note = `备注不超过 ${NOTE_MAX} 个字`
    return false
  }
  errors.note = ''
  return true
}

/* ==========================================================
   四、返回
   ==========================================================
   直接 router.back() 有个坑：如果用户是手动输入网址 / 刷新后进来的，
   浏览器历史里没有上一页，back() 会把人带出站点（变成空白页）。
   Vue Router 4 会把上一页存在 history.state.back 里，据此判断更稳。
   ========================================================== */
function goBack() {
  if (window.history.state && window.history.state.back) {
    router.back()
  } else {
    router.push('/bill')
  }
}

/* ==========================================================
   五、编辑态回填
   ==========================================================
   放在 onMounted 而不是 setup 顶层直接写：
   虽然这里读的是本地 store（同步就有值），但一旦以后改成从接口取数据，
   顶层只能拿到 Promise，还没法 await，回填就会失败。
   养成「初始化数据放 onMounted」的习惯，改成异步时不用重构。
   ========================================================== */
onMounted(() => {
  if (!isEdit.value) return

  const bill = billStore.getBillById(editId.value)
  if (!bill) {
    // 账单被删了，或者链接里的 id 是瞎编的
    showToast('账单不存在')
    goBack()
    return
  }

  form.type = bill.type
  form.amount = String(bill.amount)
  form.category = bill.category
  form.date = bill.date
  form.note = bill.note || ''
})

/* ==========================================================
   六、保存与删除
   ========================================================== */

function handleSave() {
  // 注意这里不能用 && 短路，否则后面的规则不会执行，页面上只会显示第一个错误
  const amountOk = validateAmount()
  const categoryOk = validateCategory()
  const noteOk = validateNote()

  if (!amountOk || !categoryOk || !noteOk) {
    showToast('请检查标红的地方')
    return
  }

  const payload = {
    type: form.type,
    amount: Number(form.amount),
    category: form.category,
    date: form.date,
    note: form.note.trim(),
  }

  if (isEdit.value) {
    billStore.updateBill(editId.value, payload)
    showToast('已保存修改')
  } else {
    billStore.addBill(payload)
    showToast('记账成功')
  }

  goBack()
}

/**
 * 删除
 *
 * 重要细节：showConfirmDialog 在用户点「取消」时是 **reject**（抛错），
 * 不是返回 false。不写 try/catch 的话，控制台会冒出一条
 * "Uncaught (in promise)" 红色报错，而且后面的代码还会继续往下跑（删掉数据）。
 * 这是 Vant 弹窗最常见的一个坑。
 */
async function handleDelete() {
  try {
    await showConfirmDialog({
      title: '删除这笔账单？',
      message: '删除后无法恢复。',
      confirmButtonText: '删除',
      confirmButtonColor: '#f04e3e',
    })
  } catch {
    return
  }

  billStore.removeBill(editId.value)
  showToast('已删除')
  goBack()
}

/** 只在编辑态才用得上，用来在模板里判断金额标题 */
const amountLabel = computed(() => (form.type === 'income' ? '收入金额' : '支出金额'))

/** 金额输入框的 ref，用于进入页面时自动聚焦（手机端体验更好） */
const amountRef = ref(null)

onMounted(() => {
  // 新增时才自动聚焦；编辑态用户可能是来改备注的，抢焦点反而烦
  if (!isEdit.value) amountRef.value?.focus()
})
</script>

<template>
  <div class="edit">
    <PageHeader :title="pageTitle" show-back @back="goBack">
      <button v-if="isEdit" class="header-del" type="button" @click="handleDelete">删除</button>
    </PageHeader>

    <div class="page">
      <!-- 收支类型切换 -->
      <div class="type-switch" role="tablist" aria-label="收支类型">
        <button
          v-for="tab in typeTabs"
          :key="tab.key"
          class="type-switch__item"
          :class="[`is-${tab.key}`, { 'is-active': form.type === tab.key }]"
          type="button"
          role="tab"
          :aria-selected="form.type === tab.key"
          @click="switchType(tab.key)"
        >
          {{ tab.label }}
        </button>
      </div>

      <!-- 金额 -->
      <div class="amount-card">
        <span class="amount-card__label">{{ amountLabel }}</span>
        <div class="amount-card__row" :class="`is-${form.type}`">
          <span class="amount-card__symbol">¥</span>
          <input
            ref="amountRef"
            v-model="form.amount"
            class="amount-card__input num"
            type="text"
            inputmode="decimal"
            placeholder="0.00"
            aria-label="金额"
            @input="normalizeAmount"
            @blur="validateAmount"
          />
        </div>
        <p v-if="errors.amount" class="field-error">{{ errors.amount }}</p>
      </div>

      <!-- 分类 -->
      <section class="field">
        <div class="field__head">
          <span class="field__label">分类</span>
          <span v-if="errors.category" class="field-error">{{ errors.category }}</span>
        </div>

        <div class="cat-grid">
          <button
            v-for="cat in categories"
            :key="cat.key"
            class="cat-item"
            :class="{ 'is-active': form.category === cat.key }"
            type="button"
            :aria-pressed="form.category === cat.key"
            @click="selectCategory(cat.key)"
          >
            <span
              class="cat-item__dot"
              :style="{ background: `${cat.color}2b`, color: cat.color }"
            >
              {{ cat.label.slice(0, 1) }}
            </span>
            <span class="cat-item__label">{{ cat.label }}</span>
          </button>
        </div>
      </section>

      <!-- 日期与备注 -->
      <div class="card form-rows">
        <label class="form-row">
          <span class="form-row__label">日期</span>
          <input
            v-model="form.date"
            class="form-row__input num"
            type="date"
            :max="today"
            aria-label="日期"
          />
        </label>

        <label class="form-row">
          <span class="form-row__label">备注</span>
          <input
            v-model="form.note"
            class="form-row__input"
            type="text"
            :maxlength="NOTE_MAX"
            placeholder="写点什么（选填）"
            aria-label="备注"
            @blur="validateNote"
          />
          <span class="form-row__count">{{ form.note.length }}/{{ NOTE_MAX }}</span>
        </label>
      </div>
      <p v-if="errors.note" class="field-error field-error--row">{{ errors.note }}</p>
    </div>

    <!-- 底部保存条 -->
    <div class="save-bar">
      <!--
        复用全局按钮：btn 提供描边/厚度/按压，btn--primary 决定配色，
        btn--lg 加大高度，btn--block 撑满整行。
        四个类各管一件事，组合出「整行大按钮」——
        比再写一个 .save-btn 自定义样式更省，也更统一。
      -->
      <button class="btn btn--primary btn--lg btn--block save-btn" type="button" @click="handleSave">
        {{ isEdit ? '保存修改' : '保存' }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.edit {
  display: flex;
  flex-direction: column;
  min-height: 100%;
  padding-bottom: env(safe-area-inset-bottom);
}

.header-del {
  padding: 6px 13px;
  font-size: var(--fs-sm);
  font-weight: var(--fw-strong);
  color: var(--expense);
  background: var(--expense-soft);
  border: var(--line-w-sm) solid var(--ink);
  border-radius: var(--radius-pill);
  transition: transform var(--dur-fast) var(--ease-out), background var(--dur) ease;
}

.header-del:active {
  transform: scale(0.94);
  background: var(--expense);
  color: #fff;
}

/* ==========================================================
   收支类型切换：分段控件
   ==========================================================
   外壳是一整块带描边的「卡槽」，激活项从槽里浮起来 ——
   这是 2.5D 里最典型的一个隐喻：凹槽 + 凸起。
   外壳用 --bg-2（比页面底色稍深），视觉上就是「凹进去」的。
   ========================================================== */
.type-switch {
  display: flex;
  gap: 4px;
  padding: 4px;
  margin-bottom: var(--sp-4);
  background: var(--bg-2);
  border: var(--line-w-sm) solid var(--ink);
  border-radius: var(--radius-pill);
  /* 内阴影 = 凹槽：光从上方照下来，槽的上沿会有一道暗边。
     不加这一条，槽和页面底色只差一点色相，看上去就是「一条描边的框」，
     没有「里面能放东西」的感觉。 */
  box-shadow: inset 0 2px 0 rgba(36, 38, 58, 0.1);
}

.type-switch__item {
  flex: 1;
  padding: 8px 0;
  font-size: var(--fs-base);
  font-weight: var(--fw-strong);
  color: var(--text-2);
  border: var(--line-w-sm) solid transparent;
  border-radius: var(--radius-pill);
  transition: color var(--dur) ease, background var(--dur) ease,
    border-color var(--dur) ease, transform var(--dur) var(--ease-out),
    box-shadow var(--dur) ease;
}

.type-switch__item:active {
  transform: scale(0.97);
}

/* 激活项：白底 + 墨边 + 底部厚度 = 「凸起来的那个键」 */
.type-switch__item.is-active {
  color: var(--text-1);
  background: var(--surface);
  border-color: var(--ink);
  box-shadow: 0 2px 0 var(--ink);
}

/* 激活的颜色仍然按收支区分：红 / 绿。
   语义色不能因为换风格就丢 —— 用户靠颜色分辨自己在记收入还是支出。 */
.type-switch__item.is-expense.is-active {
  color: var(--expense);
}

.type-switch__item.is-income.is-active {
  color: var(--income);
}

/* ---------- 金额卡 ---------- */
.amount-card {
  padding: var(--sp-5) var(--sp-4);
  margin-bottom: var(--sp-4);
  background: var(--surface);
  border: var(--line-w) solid var(--ink);
  border-radius: var(--radius-lg);
  box-shadow: var(--sh-2);
}

.amount-card__label {
  font-size: var(--fs-sm);
  color: var(--text-muted);
}

.amount-card__row {
  display: flex;
  align-items: baseline;
  gap: 6px;
  margin-top: var(--sp-2);
}

.amount-card__symbol {
  font-size: var(--fs-xl);
  font-weight: var(--fw-title);
  color: var(--text-2);
}

.amount-card__row.is-expense .amount-card__symbol {
  color: var(--expense);
}

.amount-card__row.is-income .amount-card__symbol {
  color: var(--income);
}

.amount-card__input {
  flex: 1;
  min-width: 0;
  font-size: 36px;
  font-weight: var(--fw-title);
  line-height: 1.2;
  color: var(--text-1);
  letter-spacing: -0.8px;
}

.amount-card__input::placeholder {
  color: var(--text-3);
  font-weight: var(--fw-body);
}

.amount-card__row.is-expense .amount-card__input {
  color: var(--expense);
}

.amount-card__row.is-income .amount-card__input {
  color: var(--income);
}

/* ---------- 字段通用 ---------- */
.field {
  margin-bottom: var(--sp-4);
}

.field__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--sp-3);
  padding: 0 var(--sp-1);
}

.field__label {
  font-size: var(--fs-sm);
  font-weight: var(--fw-title);
  color: var(--text-2);
}

.field-error {
  margin-top: var(--sp-2);
  font-size: var(--fs-xs);
  font-weight: var(--fw-strong);
  color: var(--expense);
}

.field-error--row {
  margin: calc(var(--sp-1) * -1) var(--sp-1) 0;
}

/* ==========================================================
   分类网格：八个可选的贴纸
   ==========================================================
   和首页快捷入口同一套语言（描边 + 淡色底 + 轻微倾斜），
   但这里的倾斜更小（-2 度），因为一行四个、八格并排，
   全程歪着会显得乱；只歪一点点，才有手贴上去的随意感。

   选中态加粗描边 + 黄色底 + 厚度 —— 三个信号叠加，
   确保在小屏上也能一眼看出选了哪个。
   ========================================================== */
.cat-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--sp-2);
}

.cat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: var(--sp-3) 0 var(--sp-2);
  background: var(--surface);
  border: var(--line-w-sm) solid var(--ink);
  border-radius: var(--radius-md);
  box-shadow: 0 2px 0 var(--ink);
  transition: transform var(--dur) var(--ease-bounce), background var(--dur) ease,
    box-shadow var(--dur) ease;
}

.cat-item:active {
  transform: translateY(2px) scale(0.98);
  box-shadow: 0 0 0 var(--ink);
}

@media (hover: hover) {
  .cat-item:hover {
    transform: translateY(-2px);
  }
}

.cat-item.is-active {
  background: var(--accent);
  box-shadow: 0 3px 0 var(--ink);
}

.cat-item__dot {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  font-size: var(--fs-base);
  font-weight: var(--fw-title);
  border-radius: 50%;
  transform: rotate(-4deg);
}

.cat-item__label {
  font-size: var(--fs-xs);
  color: var(--text-2);
}

.cat-item.is-active .cat-item__label {
  font-weight: var(--fw-title);
  color: var(--ink);
}

/* ---------- 日期 / 备注 ---------- */
.form-rows {
  padding: var(--sp-1) var(--sp-4);
}

.form-row {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  padding: var(--sp-4) 0;
}

.form-row + .form-row {
  border-top: 1px dashed var(--border-strong);
}

.form-row__label {
  flex-shrink: 0;
  width: 40px;
  font-size: var(--fs-base);
  color: var(--text-2);
}

.form-row__input {
  flex: 1;
  min-width: 0;
  font-size: var(--fs-base);
  font-weight: var(--fw-strong);
  color: var(--text-1);
  text-align: right;
  background: none;
}

.form-row__input::placeholder {
  color: var(--text-3);
  font-weight: var(--fw-body);
}

/* 日期输入框在部分浏览器里默认偏左，强制右对齐和金额行一致 */
.form-row__input[type='date'] {
  text-align: right;
}

.form-row__count {
  flex-shrink: 0;
  font-size: var(--fs-xs);
  color: var(--text-3);
}

/* ---------- 保存条 ----------
   原来是从透明到页面色的线性渐变，目的是「内容滚到按钮下面时淡出遮住」。
   现在页面底是奶油色 + 点阵，渐变会露出硬边（渐变终点的颜色
   和点阵对不上）。改成纯色 --bg，靠底部的墨色描边按钮自己撑住视觉。 */
.save-bar {
  position: sticky;
  bottom: 0;
  margin-top: auto;
  padding: var(--sp-3) var(--sp-4) var(--sp-5);
  background: var(--bg);
}

/* 外观来自全局 .btn，这里只保留定位相关的补丁 */
.save-btn {
  /* 主按钮在这个位置是全页唯一的行动点，
     加一点点额外位移让它在滚动时也能被注意到 */
  letter-spacing: 0.3px;
}
</style>
