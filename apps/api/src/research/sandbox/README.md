# Research Cell 沙箱会话

[ResearchSandbox.start](research-sandbox.ts) 接收 `{ documentId, signal? }`，返回具有 `metadata / execute / close` 的实例；metadata 包含 environment 和 capabilities。输入/输出宿主类型归 [contract.ts](contract.ts)。Research 当前仅支持 Python。

单次 Cell 调用使用 `ResearchCellRunInput` / `ResearchCellRunOptions`，返回 `ResearchCellRunResult`，包含输出、定义和引用。宿主内部以 ResearchCellRunLogs 累计日志，以 researchCellRunFrameSchema 校验帧，由 Bridge.readCellRunResult 读取结果。ResearchExecution 仅保留嵌入任务的运行状态。

[research-sandbox-pool.ts](research-sandbox-pool.ts) 的 `ResearchSandboxPool` 及单例 `researchSandboxPool` 按 documentId 复用实例。业务通过 `withSandbox(documentId, sandbox => sandbox.execute({ cell, parameters? }, options), { signal? })` 借用；依赖分析也借用同一实例调用 analyze。嵌入分析使用自己的内部文档 ID，执行后关闭。

- sandbox.analyze(cells) 返回 AST 定义、引用、导入和受控请求，不保存依赖。
- sandbox.execute({ cell, parameters? }, { signal?, limits? }) 返回 outputs、definitions/references ；SDK request 交给 [dispatch](host/README.md)。
- pool.reset(documentId) 排队清空现有 namespace，没有实例时直接返回；pool.interrupt 关闭活动执行并标记中断；pool.close 删除条目并关闭连接。文档归档／删除直接调用 pool.close。

具体实例直接继承公共 Sandbox。start 创建实例并等待基类 initialize；createBridge 仅调用 [ResearchBridge.create](research-bridge.ts)，后者内部获取 PythonSession 并保存 { documentId }，返回后基类调用 initialize({ signal }) 并统一状态及失败/取消清理；Bridge 独占 Transport，并继承 close/abort/isClosed。ResearchBridge 继承 [SandboxBridgeBase](../../infra/sandbox/sandbox-bridge-base.ts)，绑定执行输入、输出、metadata 和 ResearchCellRunOptions，由基类的抽象 initialize/execute 统一约束公共方法。类另显式实现 [contract.ts](contract.ts) 的 ResearchBridgeContract，Sandbox 字段依赖该接口；这个扩展接口保留 analyze/reset 两个业务方法。initialize/analyze/execute/reset 调用继承的 protected exchange，持有环境与能力；Sandbox 保留活动 Cell 和中断异常转换。单次执行日志及取数预算不存入会话字段；日志累计超限通过注入的宿主 close 关闭实例，最终 outputs 超限和普通 Python 错误保留会话。pool 唯一拥有操作队列、容量和实例身份检查，sandbox 不再重复排队。失效实例只按原条目身份移除，旧操作不能误关新实例。

会话获取串行化，同一文档的操作跨实例替换保持排队顺序。连接结束时池按实例身份移除绑定，下一次需要 Python 时按需重建。详见[文档沙箱生命周期](../../../../../docs/design/research-sandbox-lifecycle.md)。最多 4 个活动实例，只淘汰无待处理操作的最久未使用实例，否则报 busy。文档锁另归 document-runs，通信队列不替代修订或权限检查。

启动协商 explicit_parameters；带参数执行时必须检查能力，避免旧沙箱忽略参数。握手元数据只用于能力协商，不持久化环境。输出传输上限 8 MiB，持久化限制归 outputs。普通 Python 执行错误保留会话；协议、断连或其他非业务异常关闭会话。AbortSignal 由 pool 中止底层阻塞，嵌入分析继续拥有超时策略。

这里不查询文档所有者、不写执行状态、不决定业务存储生命周期。验证入口：[research-bridge.test.ts](research-bridge.test.ts)、[research-sandbox-pool.test.ts](research-sandbox-pool.test.ts)、[lifecycle.test.ts](lifecycle.test.ts)、[python/capabilities.test.ts](python/capabilities.test.ts)；源码／生产资源路径见 [运行清单](../../../../../docs/backend-runtime-entries.md)。

[返回 Research 总览](../README.md)

## Python 进程内执行

- [python/research_runner.py](python/research_runner.py)：ResearchRunner 持有 namespace/定义状态，组合 SDK 并处理 start/execute/analyze/reset；run_research 只启动并接入 handler，阻塞循环归 sandboxd 公共入口。
- [python/analysis.py](python/analysis.py)：AST 定义/引用/导入和受控请求提取，保留原依赖判定。
- [python/research_adapter.py](python/research_adapter.py)：ResearchAdapter.bind(input) 返回 BoundResearchCapabilities；Adapter 保管会话请求编号，request/response 帧配对，宿主等待期间暂停执行计时器。
- [python/environment.py](python/environment.py)：加载既有第三方模块与捕获固定运行环境版本。
- [python/outputs.py](python/outputs.py)：SDK 图表结果、有限表格预览、JSON 与 matplotlib 图片转换为输出帧。

用户 API 实现见 [sdk](../sdk/README.md)，宿主协议与请求处理见 [host](host/README.md)。
公共 `jixie_runner.py` 只分派到本业务 runner；以上 Python 文件由 Docker 显式 COPY，TS sandbox/pool 留在 API 进程。
