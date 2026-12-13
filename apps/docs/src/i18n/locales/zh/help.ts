export const zhHelp = {
  title: '使用帮助',
  allArticles: '文档目录',
  onThisPage: '本页内容',
  articlePager: '文章导航',
  previous: '上一篇',
  next: '下一篇',
  home: {
    eyebrow: '机械交易系学习中心',
    title: '学习指南与操作手册',
    intro: '按主题学习量化研究方法，或查找各页面的操作步骤、指标说明和使用限制。',
    guidedTitle: '按主题学习',
    guidedDescription:
      '通过策略、因子和资产配置等案例，学习如何选择样本、检验假设和解释结果。部分历史案例仅供阅读。',
    guidedAction: '查看跨市场研究案例',
    manualTitle: '按页面查找',
    manualDescription: '查找研究工作台、因子研究、策略回测和估值等功能的使用说明。',
    manualAction: '查看页面导航',
    paths: {
      research: {
        eyebrow: '第一条 · 描述性研究',
        title: '跨市场收益与相关性',
        description:
          '通过沪深 300、恒生指数和标普 500 的历史案例，了解币种、日期对齐和抽样方法对相关性估计的影响。',
        start: '阅读跨市场研究案例',
        stepsTitle: '学习步骤',
        steps: {
          question: {
            title: '明确研究问题',
            description: '在看结果前写下样本、预期和反证条件。',
          },
          semantics: {
            title: '核对数据口径',
            description: '区分价格指数、ETF、本币收益和人民币收益。',
          },
          compute: {
            title: '准备可比样本',
            description: '按指数标识匹配数据，只保留各指数都有完整记录的月份。',
          },
          uncertainty: {
            title: '评估结果的不确定性',
            description: '同时检查全样本、滚动窗口和区块 bootstrap。',
          },
          conclusion: {
            title: '说明结论的适用范围',
            description: '说明哪些结果不一致，以及历史相关性为何不足以支持配置建议。',
          },
        },
      },
      strategy: {
        eyebrow: '第二条 · 策略研究',
        title: '沪深 300 趋势策略',
        description:
          '用均线制定 ETF 交易规则，与买入并持有的结果对比，检查参数和交易成本对样本外表现的影响。',
        start: '开始策略研究',
        stepsTitle: '学习步骤',
        steps: {
          rules: {
            title: '事先确定交易规则',
            description: '固定 ETF、信号、仓位、样本与反证条件。',
          },
          baseline: {
            title: '设置对照策略',
            description: '先运行同一 ETF 的买入持有，避免只看策略曲线。',
          },
          scan: {
            title: '检查参数敏感性',
            description: '预先指定主参数，再比较 20／60／120 日敏感性。',
          },
          costs: {
            title: '核对成本',
            description: '检查成交、换手、费用、滑点和压力成本。',
          },
          verdict: {
            title: '分析样本外表现',
            description: '记录策略在哪些条件下失效，说明单次回测的局限。',
          },
        },
      },
      factor: {
        eyebrow: '第三条 · 因子研究',
        title: '沪深 300 价值因子',
        description:
          '阅读沪深 300 盈利收益率历史案例，理解 Rank IC、十组收益、中性化和不同样本区间。',
        start: '开始因子研究',
        stepsTitle: '学习步骤',
        steps: {
          hypothesis: {
            title: '明确研究问题',
            description: '说明预期方向和需要观察的指标。',
          },
          scope: {
            title: '确定样本范围',
            description: '使用沪深 300 历史时点成分与月频全局排序。',
          },
          rank: {
            title: '分析分组结果',
            description: '比较 Rank IC、各组收益率和多空组合的表现。',
          },
          samples: {
            title: '比较样本区间',
            description: '核对历史报告的日期和方法，理解各区间差异。',
          },
          verdict: {
            title: '评估研究结果',
            description: '记录未达预期的结果，分析不同指标为何给出不同结论。',
          },
        },
      },
      allocation: {
        eyebrow: '第四条 · 配置归因',
        title: '股债配置与风险归因',
        description:
          '对比历史案例中的股票、静态股债配置和两组不同成本假设下的轮动策略，分析配置、择时和交易成本的影响。',
        start: '阅读股债配置案例',
        stepsTitle: '学习步骤',
        steps: {
          universe: {
            title: '明确股票和债券的范围',
            description: '区分因子支持的资产、参与排名的资产和策略可交易的资产。',
          },
          baseline: {
            title: '比较四组回测',
            description: '分别查看股票、静态股债配置、零成本轮动和计入成本的轮动结果。',
          },
          attribution: {
            title: '核对收益和风险贡献',
            description: '比较平均权重、收益贡献、风险贡献和真实成本。',
          },
          correlation: {
            title: '比较不同利率环境',
            description: '核对滚动股债相关和不同利率环境下的历史表现。',
          },
          stress: {
            title: '分析压力测试结果',
            description: '区分配置、择时和成本的影响，说明哪些假设未得到支持。',
          },
        },
      },
      commodity: {
        eyebrow: '第五条 · 商品研究',
        title: '商品 Carry 历史案例',
        description: '阅读黄金、铜、原油和豆粕历史报告，理解期限结构、代理误差及不稳定结果。',
        start: '开始商品研究',
        stepsTitle: '学习步骤',
        steps: {
          semantics: {
            title: '定义期限结构',
            description: '区分 Carry、连续收益、换月价差和真实盈亏。',
          },
          proxies: {
            title: '检查代理误差',
            description: '核对实际期货品种与四只映射 ETF 的差异。',
          },
          design: {
            title: '比较两种分析方法',
            description: '比较横截面排序和逐商品时间序列的研究问题。',
          },
          samples: {
            title: '核对历史样本',
            description: '比较历史报告的日期范围与不同统计口径。',
          },
          verdict: {
            title: '记录未通过检验的结果',
            description: '同时查看 Rank IC、收益率和单品种 t 值，避免事后只选有利的指标。',
          },
        },
      },
      positiveFactor: {
        eyebrow: '第六条 · 因子筛选',
        title: '销售收益率因子案例',
        description: '阅读销售收益率原始历史报告，核对代码、冗余、成本和样本敏感性。',
        start: '阅读因子筛选案例',
        stepsTitle: '学习步骤',
        steps: {
          definition: {
            title: '定义销售收益率',
            description: '定义 1/PS_TTM、方向、缺失规则和数据边界。',
          },
          gates: {
            title: '检查三类证据',
            description: '结合 Rank IC、冗余、成本和辅助证据解释结果。',
          },
          explore: {
            title: '检查因子是否重复',
            description: '先确认因子方向，再检查它与 EP、BP 和规模因子是否重复。',
          },
          samples: {
            title: '核对另一段样本',
            description: '阅读既有结果，不把重复检查称为新样本。',
          },
          advance: {
            title: '判断因子是否值得进一步研究',
            description: '即使因子已入选，也要检查权重和样本最后一个月对结果的影响。',
          },
        },
      },
    },
    manualSectionTitle: '页面手册',
    manualSectionDescription: '选择页面，查看相关操作说明。',
    articleCount: '{{count}} 篇文章',
    manualGroups: {
      gettingStarted: '登录、导航和第一次研究。',
      basics: '证券类型、收益与风险、研究方法及其局限。',
      research: '研究文档、财报数据、研究助手和对话中的分析。',
      stockDetail: '价格、复权、估值和成交数据。',
      backtesting: '策略草稿、历史报告、结果比较与组合风险。',
      factorResearch: '因子定义、报告、稳健推断和发布。',
      marketValuation: '指数估值、历史曲线和百分位。',
    },
  },
  groups: {
    learningPaths: '学习路径',
    gettingStarted: '开始使用',
    basics: '量化交易基础',
    research: '研究工作台',
    stockDetail: '证券详情',
    backtesting: '策略工作台',
    factorResearch: '因子研究',
    marketValuation: '估值',
  },
};
