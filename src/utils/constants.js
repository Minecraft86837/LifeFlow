/**
 * 业务常量
 * 分类配置只在这里维护一份：记账页的选择器、账单列表的图标、统计页的饼图
 * 全都从这里取，改一个地方三处一起变。
 */

export const BILL_TYPES = {
  expense: '支出',
  income: '收入',
}

/**
 * 消费/收入分类
 * color 同时用于：图标底色、列表左侧色块、ECharts 饼图颜色
 * 之所以用具体色值而不是 CSS 变量，是因为 ECharts 需要真实的颜色字符串，
 * 它读不到 CSS 变量（canvas 里没有样式表上下文）。
 *
 * ---- 2.5D Doodle 改造：整套色板提亮一档 ----
 * 原来的色值（#E08A5B 这类）是低饱和的「报表配色」，
 * 放在纯白卡片上很好看，但这次的底色是奶油色、每个元素都有墨色描边，
 * 低饱和色在粗描边里会显得发灰、像没加载完。
 * 所以整体把饱和度和明度都往上推了一格：
 *   暖色更橙、冷色更蓝、粉更粉。
 * 八个颜色之间的距离也拉开了 —— 因为在环形图里它们是相邻扇区，
 * 相近的两个色贴在一起会分不清边界。
 */
export const CATEGORIES = {
  expense: [
    { key: 'food', label: '餐饮', color: '#FF8A47' },
    { key: 'transport', label: '交通', color: '#4D8BE8' },
    { key: 'shopping', label: '购物', color: '#E86BA6' },
    { key: 'study', label: '学习', color: '#3FA97D' },
    { key: 'entertain', label: '娱乐', color: '#9B7BF0' },
    { key: 'medical', label: '医疗', color: '#EF5D5D' },
    { key: 'housing', label: '住房', color: '#7C87A8' },
    { key: 'other-expense', label: '其他', color: '#A5ACB8' },
  ],
  income: [
    { key: 'allowance', label: '生活费', color: '#12A47C' },
    { key: 'parttime', label: '兼职', color: '#2E9BB8' },
    { key: 'scholarship', label: '奖学金', color: '#E8A421' },
    { key: 'redpacket', label: '红包', color: '#F04E3E' },
    { key: 'other-income', label: '其他', color: '#A5ACB8' },
  ],
}

/**
 * 按 key 找分类对象，找不到就给一个兜底，避免页面因为脏数据白屏
 */
export function findCategory(type, key) {
  const list = CATEGORIES[type] || []
  return (
    list.find((item) => item.key === key) || {
      key: 'unknown',
      label: '未分类',
      color: '#A5ACB8',
    }
  )
}

/**
 * 预设头像（对应需求文档的 D1 决策：不做文件上传，只存编号）
 * 用渐变圆 + 首字母代替图片，不需要额外的图片资源，也不占 localStorage
 *
 * 渐变在这里是有意保留的：它是头像的「身份标识」，
 * 六个头像靠色相区分人。换成纯色就分不清了。
 * 但渐变方向统一为 135deg、且都加墨色描边，
 * 所以它仍然是「同一套设计里的东西」，不会显得突兀。
 */
export const AVATARS = [
  { key: 'a1', label: 'A', from: '#4A5CF5', to: '#7B8CFF' },
  { key: 'a2', label: 'B', from: '#12A47C', to: '#4FD3A6' },
  { key: 'a3', label: 'C', from: '#F04E3E', to: '#FF8A72' },
  { key: 'a4', label: 'D', from: '#9B7BF0', to: '#C0A8FF' },
  { key: 'a5', label: 'E', from: '#E8A421', to: '#FFC93C' },
  { key: 'a6', label: 'F', from: '#4D8BE8', to: '#8AB6F5' },
]
