/**
 * ECharts 按需引入（重要）
 *
 * 为什么不用 import * as echarts from 'echarts'？
 * 完整包把所有图表类型、坐标系、渲染器都打进来，gzip 后 300KB+。
 * 本项目只用到「折线图 + 饼图 + 直角坐标系 + 提示框」，按需引入后
 * 只装这几样，体积能压到 1/3 左右。
 *
 * 按需引入的规则：
 *   1. 从 'echarts/core' 拿 use 和 init（注意不是 'echarts'）
 *   2. 图表类型从 'echarts/charts' 拿
 *   3. 组件（grid / tooltip / legend / graphic）从 'echarts/components' 拿
 *   4. 渲染器从 'echarts/renderers' 拿，canvas 最稳
 *   5. use() 注册一次，全项目共享
 *
 * 最容易踩的坑：忘了 use(GridComponent)。
 * 结果是折线图完全不出来，控制台还可能没有明显报错，
 * 只有一个「xAxis/yAxis not found」的警告。
 * 每加一种新图形（比如柱状图），都要回来这里补注册。
 */

import * as echarts from 'echarts/core'
import { LineChart, PieChart } from 'echarts/charts'
import { GridComponent, MarkLineComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

/**
 * 只注册真正用到的模块。
 * 特别注意没注册的东西：
 *   LegendComponent —— 图例是统计页用 HTML 自己画的，不需要 ECharts 的
 *   GraphicComponent —— 环心文字也是 HTML 定位的
 *   TitleComponent   —— 标题同样用 HTML
 * 每多注册一个，打包体积就多几十 KB。
 *
 * MarkLineComponent（标记线）是后加的：
 * 折线图要在「今天」和「选中的那天」各画一条竖虚线。
 * 竖线不属于折线本身，是独立图元，ECharts 把它归在 markLine 这个组件里，
 * 不注册的话 option 里写了 markLine 也不会报错 —— 只是画不出来，
 * 这种「静默失效」比报错更难查。
 */
echarts.use([LineChart, PieChart, GridComponent, MarkLineComponent, TooltipComponent, CanvasRenderer])

export default echarts
