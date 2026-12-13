# 产品可以做什么

机械交易系提供数据查询、因子分析和策略回测等功能。登录后默认打开“研究”。初次使用时，可以先新建一份研究文档，再尝试运行一次回测。

## 主要功能

| 页面 | 可以完成的事情 |
| --- | --- |
| 研究 | 用 Markdown 记录研究问题，用 Python 查询数据、计算指标和绘图，也可以请研究助手协助 |
| 策略 | 用文字、TypeScript 或 Python 建立策略，查看历史收益、交易、多资产归因和组合风险 |
| 因子研究 | 分析股票横截面因子、ETF 时间序列信号和跨资产面板因子，发布后可在策略中引用 |
| 估值 | 查看指数的市盈率、市净率、换手率及历史百分位 |

页面之间可以配合使用。例如，先在“研究”中确认股票范围，再在“策略”中检验一套买卖规则。

## 按研究目的选择功能

- **自由研究或公司财报分析**：在“研究”中选择数据、确认口径，核对说明并运行 Python 单元。可以直接[分析财报](/docs/help/research/financial-data)，在普通 Python 中编写自己的计算。
- **理解已有结果**：在因子或策略对话中引用所选报告，使用[嵌入式分析](/docs/help/research/embedded-analysis)检查数据；如需继续分析，可点击“新建研究文档”。
- **验证信号或交易规则**：在[因子研究或策略页面](/docs/help/research/handoff)手动创建草稿，核对代码后运行分析或回测。

产品目前以学习、研究和历史验证为主。跨市场数据研究不代表所有市场都支持交易回测。

## 建议的第一次使用顺序

1. 按照[登录](/help/getting-started/login)完成登录。
2. 阅读[页面导航](/help/getting-started/navigation)，认识顶部入口。
3. 按照[第一次完成量化研究](/help/getting-started/first-research)学习如何编辑文档、运行 Python 单元和查看结果。
4. 按照[可信跨市场研究学习路径](/help/learning/trusted-cross-market-research)，了解如何事先提出假设，再根据结果判断假设是否成立。
5. 按照[第一次运行回测](/help/getting-started/first-backtest)完成一次历史检验。
6. 按照[沪深 300 趋势策略学习路径](/help/learning/csi300-trend-strategy)，审查参数、成本和样本外结果。
7. 按照[第一次运行内置因子分析](/help/factors/first-preset-analysis)熟悉因子分析报告。
8. 按照[沪深 300 价值因子学习路径](/help/learning/csi300-value-factor)，理解横截面排名与不同日期区间的结果。
9. 按照[股债配置与风险归因学习路径](/help/learning/stock-bond-allocation-risk)，比较四组历史回测，分析配置、择时和成本的影响。
10. 按照[商品 Carry 学习路径](/help/learning/commodity-carry-holdout)，阅读期限结构、代理误差与历史样本比较案例。
11. 按照[销售收益率学习路径](/help/learning/sales-yield-positive)，阅读销售收益率的历史分析与局限。
12. 阅读[为什么回测不等于未来收益](/help/basics/backtest-limitations)。

## 产品不能替你完成什么

产品显示数据和计算结果，但不会消除投资中的不确定性。

- 股票池列出符合所选条件的股票，无法据此判断股价走势。
- 回测使用历史数据，不是未来收益承诺。
- 数据更新日期决定当前能看到的最新范围。最新交易日之后的数据不会提前出现。

做出交易决定前，应核对数据日期、交易成本、可成交性和自身能够承担的风险。

## 需要准备什么

- 一个能够接收验证码的邮箱。
- 如果使用新邮箱注册，需要有效邀请码。
- 能够正常访问产品的桌面浏览器。手机可以阅读帮助文档，但复杂图表和策略编辑更适合桌面屏幕。

## 相关内容

- [跨市场收益、汇率与相关性](/help/learning/trusted-cross-market-research)
- [沪深 300 趋势策略：参数、成本与样本外](/help/learning/csi300-trend-strategy)
- [沪深 300 价值因子：排序、IC、分层与样本外](/help/learning/csi300-value-factor)
- [股债配置与风险归因：贡献、相关性与压力情景](/help/learning/stock-bond-allocation-risk)
- [商品 Carry：期限结构、代理误差与样本外](/help/learning/commodity-carry-holdout)
- [销售收益率因子的筛选与检验](/help/learning/sales-yield-positive)
- [股票、ETF 和指数](/help/basics/stocks-etfs-indices)
- [策略和回测](/help/basics/strategy-backtest)
- [收益和风险指标](/help/basics/performance-risk)
- [使用 Python 编写策略](/help/backtesting/python-strategy)
- [运行 ETF 时间序列研究](/help/factors/time-series-research)
