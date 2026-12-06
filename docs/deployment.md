# jixie 部署手记(VPS)

jixie 在 Linux VPS（Ubuntu / CentOS）上的部署。唯一入口是幂等的 `scripts/bootstrap.sh`：新机器安装
缺失资源，已有机器更新代码和 schema，安装采集定时器，空库的全历史下载由 Ingestion 独立执行。

> **一键从零**:`ssh` 登录 VPS → `cd /opt/jixie && ./scripts/bootstrap.sh`(首次没代码时先把脚本 scp 上去单独跑,它会自己 clone)。配置全走 env var,密钥可注入:
> ```bash
> JIXIE_DOMAIN=jixie.你的域名 TUSHARE_TOKEN=xxx RESEND_API_KEY=re_xxx \
> EMAIL_FROM=login@你的域名 DEEPSEEK_API_KEY=sk_xxx ./scripts/bootstrap.sh
> ```
> 脚本自动装齐依赖（Node.js、pnpm、nginx、certbot、sqlite3、Podman 和原生编译工具链）、clone/pull、迁移、
> 构建、空库行情导入、systemd、nginx、TLS、维护激活和冒烟测试。首次全量行情导入可能持续数小时；
> 中断后重新执行同一条 bootstrap 命令会根据数据库标记和导入阶段标记继续。
>
> 非密钥部署参数会持久化在 `/etc/jixie/bootstrap.env`。以后直接运行 bootstrap 会复用真实域名、
> 目录和服务名，不会退回模板域名。旧实例首次升级时会从当前启用的 Jixie Nginx vhost 自动识别
> 唯一真实域名；无法唯一识别时脚本会停止，此时只需带一次 `JIXIE_DOMAIN=真实域名` 重跑。

## 1. 服务器规格建议(jixie 比一般 web 吃资源)

- **内存**:回测/因子分析加载全市场面板 + 紧循环,单次可吃 1GB+;`vite build` 也偏吃内存。**建议 ≥2GB,推荐 4GB**,并配 **≥4GB swap**(<2GB 机器 `vite build` 易 OOM,可改为本机构建后 `rsync apps/web/dist`)。
- **磁盘**:行情库体积随全历史采集范围增长;加备份轮转(每份=全库大小)很快吃满小盘。**建议 ≥40GB**；生产默认保留
  2 份，并应推离本机(见 §5)。
- **CPU**:回测是纯 CPU 计算,跑在 worker 线程里(不阻塞 HTTP);多核更好,单核也能跑,只是回测慢。
- **系统**:Ubuntu 22.04/24.04 或 CentOS/RHEL 8+;需普通 sudo 用户(服务以非 root 跑)。Python
  策略的 rootless Podman 资源限制要求宿主启用 cgroups v2，bootstrap 会检查并拒绝降级为无限制运行。

## 2. 隔离约定(与同机其它服务)

| 维度 | 值 |
|---|---|
| 代码 | `/opt/jixie` |
| 数据(prod.db) | `/var/lib/jixie/prod.db`(**在代码目录外,redeploy 不动**) |
| 端口 | `3001`(nginx 反代 `/api/` 到此) |
| service | `jixie-api`、`jixie-sandboxd`（Python 策略隔离运行时） |
| sandbox socket | `/var/lib/jixie/sandboxd.sock`（仅同组 API 可访问） |
| web | `apps/web/dist`，挂载 `/`，只包含登录和工作台 |
| docs | `apps/docs/dist/docs`，独立构建，挂载 `/docs/help/*` 和 `/docs/sdk` |

### DeepSeek 模型配置

默认调用 DeepSeek V4.1 Flash，API 名称为 `deepseek-flash`，使用已有 Chat Completions 接口。
来源与迁移验收见 [DeepSeek V4.1 Flash 迁移记录](design/deepseek-v4-1-flash.md)。

| 配置 | 默认及用途 |
| --- | --- |
| `DEEPSEEK_MODEL` | `deepseek-flash`；元数据、命名、Research 分类与整理 |
| `DEEPSEEK_AGENT_MODEL` | 未配置时使用 `DEEPSEEK_MODEL`，再回退 `deepseek-flash`；Factor / Strategy / Research Agent 和代码生成 |
| `DEEPSEEK_AGENT_THINKING` | 默认开启；设置 `false` 会明确向 API 发送 `thinking.type=disabled` |
| `DEEPSEEK_REASONING_EFFORT` | 默认 `high`；思考模式可设置 `low` / `high` / `max`，关闭时不发送该参数 |
| `DEEPSEEK_BASE_URL` | `https://api.deepseek.com`；可继续覆盖兼容端点 |

JSON 提取和命名明确关闭思考，不受 Agent 开关影响。Agent 保留现有流式回答和工具调用方式。
模型来源记录使用同一配置选择规则；历史记录不会被改写为新模型。

升级前检查服务器 `apps/api/.env.production`（本地为 `.env`）里**已显式配置的模型名**。
已有 `DEEPSEEK_MODEL=deepseek-chat` 或单独的 `DEEPSEEK_AGENT_MODEL` 会继续覆盖新默认值；要使用新版，
将相关值改为 `deepseek-flash` 或删除覆盖项。仓库示例更新不会修改实际配置文件；bootstrap 保留已有模型项。
恢复某个模型只能通过显式配置供应商当前可用的 ID，代码不自动回退到可能已失效的旧模型。
模型、端点或思考参数修改后重启 API 才生效，密钥不写进提交或日志。

本次代码迁移不需要数据库 schema、前端交互或 Python runtime 变更；本轮未执行部署。

## 3. bootstrap 管理的资源

`bootstrap.sh` 自动检查并收敛系统依赖、代码版本、生产 env、Prisma Client 与 schema、前后端构建、
邀请码、systemd units、Nginx、TLS、行情初始化、发布水位和 timers。已有资源会复用或更新，缺失资源
会补建；不要再手工组合 API npm scripts 模拟一次部署。

Python 策略运行时由 bootstrap 以 `JIXIE_DEPLOY_USER` 构建为 rootless Podman 镜像
`jixie-python-runtime:py-v1`，再先启动 `jixie-sandboxd`、后启动 API。容器不挂载代码库或数据库，
不能访问网络，API 只通过 Unix socket 发送带长度头的协议帧。Python runtime 或 sandboxd 变更会把
API 一并纳入维护窗口，避免 API 连接到新旧不一致的协议版本。

API 构建同时准备 Research 编辑器的上游类型目录。首次构建或类型锁文件变化时，构建主机需能通过 HTTPS 访问 `files.pythonhosted.org`；相同锁版本再次构建会复用本地目录。部署时保留 `apps/api/research-types/`（含锁文件与 `.bundles/`），供 API 服务用户只读访问。可单独运行 `pnpm --filter api setup:research-types` 准备。详见[编辑器类型来源与版本](../apps/api/src/research/language/README.md)。

`jixie-sandboxd` 是部署用户的 systemd **user service**，不是带 `User=` 的 system service。
bootstrap 会执行 `loginctl enable-linger`，使用户管理器和 sandboxd 在开机后、无人登录时仍运行；
这也是 rootless Podman 获取 cgroups v2 delegation、落实每容器资源限制的必要条件。

每次成功结束后，bootstrap 会把当前 Git revision 写入 `/var/lib/jixie/deployed-revision`。下次更新按
该 revision 到当前 revision 的完整差异自动选择 API、Web 和 Docs，多个范围取并集；共享包、依赖锁、
部署脚本或无法识别的新路径会保守地执行全量部署。只有 API 受影响时才进入部署维护状态、等待已有
`Job` / `AgentTurn` 结束、停止 API、生成 Prisma Client、构建、迁移并重启；纯 Web / Docs 更新不会
停止 API，静态产物在 staging 构建成功后原子切换。首次运行、部署记录缺失或记录无法验证时也会全量
执行。影响规则的机器可读真相源是 `deploy/component-impact.json`。

### 前端显示的部署版本

工作台顶部导航显示 `deployed-revision` 的前 8 位；悬浮、聚焦或点击可查看完整 commit SHA。
它代表最近一次 bootstrap 成功结束时记录的系统部署，不代表每个组件或当前浏览器页面都由这个
commit 构建。仅更新 API 或 Web 均会推进该记录；同一 commit 重跑不会产生新版本号。

bootstrap 将记录文件的绝对路径写入 API 环境变量 `JIXIE_DEPLOYED_REVISION_FILE`，支持自定义
`JIXIE_DATA_DIR`。公开只读接口 `GET /api/ingestion/version` 返回 `{ revision: string | null }`，
每次请求重新读取文件并设置 `Cache-Control: no-store`，因此纯 Web 部署无需重启 API。
前端打开或刷新时异步读取，不等待版本请求才渲染页面，也不定时轮询。
文件未配置、不存在、无法读取或不是完整 Git SHA 时返回 `null`，界面显示“尚无部署记录”；
请求失败显示“版本暂不可用”。本地开发未配置记录文件时也显示“尚无部署记录”。

`JIXIE_APP_REVISION` 仍是部署目标 commit，不能用作成功记录的回退值。
该展示沿用 bootstrap 现有成功记录规则，不提供健康状态、组件版本一致性或数据库回滚保证。

开发记录：全 workspace 类型检查、受影响代码 ESLint、格式检查、后端边界检查、Shell 语法和 diff
检查通过。人工审查后，后端 4 项回归测试及 shared/API/Web 构建通过；移动端文案宽度修正经再次审查
后重新构建 Web 并完成验收。构建保留现有 chunk 大小与混合导入警告。生产 Web 产物配合模拟 API
响应验证中英文、390/320px、完整 SHA 提示、刷新版本、无记录与 HTTP 500 状态，无浏览器运行错误；
320px 英文无记录状态实际打开导航菜单成功。移动端长文案省略显示，完整内容保留在提示中。
验收截图位于 `apps/web/acceptance/deployment-version-*.png`（本地忽略目录）；临时浏览器及预览服务
已关闭，4179 端口已释放。本轮未运行生产 bootstrap、访问生产数据库或执行线上部署。

Factor Job kind 的一次性转换已在生产完成，bootstrap 不再执行 `db:migrate:factor-job-kinds`。
当前只保留 `factor-analysis`；`factor-correlation` 已退役，旧任务不再启动 Worker。Prisma schema migrations 保留并照常执行。
恢复转换前的旧备份或升级尚未转换的开发库，必须在启动 API 前从 Git 历史执行一次性转换，见
[旧库恢复说明](backend-runtime-entries.md#factor-job-kind-旧库恢复)。

部署不执行 `data sync` 或 `data clean`，首次部署也不例外。部署只安装同步 timer；数据初始化由管理员显式调用正式同步命令或由 timer 接手。安装成功不表示数据已就绪，业务按实际覆盖判断输入资格。

Nginx 主配置会 include 仓库中的 `/opt/jixie/deploy/nginx-docs-app.conf`，把独立构建的
`apps/docs/dist/docs` 挂载到 `/docs/` 并处理深链。脚本不会覆盖 Certbot 已写入的 TLS 配置。

从旧版配置升级且 vhost 已被 Certbot 改写时，需要做一次迁移：在 HTTPS server block 的
`root` / `index` 后加入下面一行，然后校验并 reload。不要重新覆盖整个 vhost，否则会丢失
Certbot 管理的 TLS 配置。

```nginx
include /opt/jixie/deploy/nginx-docs-app.conf;
```

```bash
sudo nginx -t && sudo systemctl reload nginx
```

> **排障提示 1**:api 的 `tsconfig` 用 `rootDir "."` 且 include 了 `scripts/`，因此 tsc 入口产物是
> `dist/src/index.js`；npm `start` 和 systemd 均已指向该路径。
>
> **排障提示 2**:prisma CLI 只读 `.env` 不读 `.env.production`。bootstrap 会自动维护软链，无需手工
> 处理。
>
> **排障提示 3**:`NODE_ENV=production` 使用 secure cookie，站点必须经 HTTPS 访问。
>
> **排障提示 4**:Python 策略依赖 rootless Podman。部署用户必须能直接执行 `podman info` 和
> `podman run`；若发行版没有为该用户配置 `/etc/subuid`、`/etc/subgid`，先按 Podman 文档分配互不
> 冲突的 subordinate ID range，并确认 `podman info --format '{{.Host.CgroupsVersion}}'` 输出 `v2`，
> 再重跑 bootstrap。不要把 sandboxd 改为 root 服务绕过此检查。
> `jixie-sandboxd.service` 必须作为 user service 并保留 `Delegate=yes`；没有有效 user session
> 和 cgroup delegation 时，rootless Podman 虽能启动普通容器，但会拒绝 CPU、内存和 PID 限额。
> 不要给 sandboxd unit 增加 `PrivateTmp`、`ProtectSystem` 或其它 systemd mount namespace 隔离；
> sandboxd 是可信宿主进程，它需要创建和重入 rootless Podman 的 user/mount namespaces。Python
> 用户代码仍由 Podman 的只读 rootfs、无网络、capability、seccomp 和资源限制负责隔离。若旧 unit
> 曾启用这些选项并出现 `invalid internal status` / `cannot clone`，移除选项后停止 sandboxd，执行
> `podman system migrate`，再启动 sandboxd。

## 4. 数据采集

使用 `pnpm data ingest [--to YYYYMMDD]` 从自然起点推进到目标日期；目录、分红及财务数据每轮获取，历史行情通过成功批次补缺。`pnpm data runs` 查看运行，`pnpm data issues RUN_ID` 查看未接纳记录。完整分页下载后才事务提交，强杀后整批恢复，不依赖旧水位。

生产安装 `jixie-ingestion.timer`，每两小时上海时间 :15 调用；oneshot 不重叠执行，不设整轮启动时限。部署启用 timer，不主动发起全历史下载。

首次由旧 Maintenance 切换时，bootstrap 停服后设置持久重建标记，迁移后通过 `data reset --apply` 备份并清空业务数据，仅保留四张认证表；失败保留标记与停服状态。普通后续部署不重复重建。手动重建先用 `pnpm data reset` 预览，备份在数据库旁 `ingestion-backups`。

## 5. 数据库备份

备份 timer 由 `bootstrap.sh` 安装，默认每天 03:00 用 SQLite 在线
`.backup` 生成一致快照，校验成功后只保留最新 2 份：

```bash
sudo systemctl start jixie-backup.service
systemctl status jixie-backup.service
journalctl -u jixie-backup.service -n 100 --no-pager
ls -lh /var/backups/jixie
```

自定义目录可在部署时设置 `JIXIE_BACKUP_DIR`；调整保留数时修改渲染后的
`/etc/systemd/system/jixie-backup.service` 中 `JIXIE_BACKUP_KEEP`，再执行
`sudo systemctl daemon-reload`。

> ⚠ **VPS 单盘本地备份 = 没备份**。真正的持久化是把备份目录**推离本机**:`rsync` 到另一台 / 对象存储 / litestream。行情可重同步、研究史不可重建,后者尤其要异地。

## 6. 日常更新

```bash
ssh vps
cd /opt/jixie
./scripts/bootstrap.sh
```

脚本检查已有资源、拉取代码、按影响组件构建和迁移、收敛 systemd/nginx、释放部署发布锁，只执行健康检查。历史缺口、ETF 待更新和某个来源的失败不会使部署回退为全历史导入。若 bootstrap 自身在 pull 中更新，会重新执行新版本脚本。

## 7. 排障

- 服务日志:`journalctl -u jixie-api -f`
- API 状态:`systemctl status jixie-api`
- 沙箱状态（以部署用户执行）:`systemctl --user status jixie-sandboxd`
- 沙箱日志（以部署用户执行）:`journalctl --user -u jixie-sandboxd -f`
- rootless runtime:`podman info --format '{{.Host.Security.Rootless}}'` 应输出 `true`；镜像检查：
  `podman image exists jixie-python-runtime:py-v1`
- socket:`ss -xl | grep /var/lib/jixie/sandboxd.sock`
- 重启 sandbox（以部署用户执行）:`systemctl --user restart jixie-sandboxd`；随后
  `sudo systemctl restart jixie-api`
- 端口:`ss -tlnp | grep 3001`
- 健康:`curl -s localhost:3001/api/health` → `{"ok":true}`
- nginx:`sudo nginx -t`、`/var/log/nginx/error.log`
- 维护进度：`journalctl -u jixie-ingestion.service -f`；库行数：
  `sqlite3 /var/lib/jixie/prod.db 'SELECT count(*) FROM "Daily";'`

## 8. 注意事项

- **TUSHARE_TOKEN 必填**:不填 app 直接抛错拒绝启动(`config.ts`)。
- **HTTPS 必需**:生产 secure cookie,纯 HTTP 登录不保持。
- **登录靠邮件**:生产无 console 验证码兜底,`RESEND_API_KEY` + 已验证的 `EMAIL_FROM` 域名必须配好,否则没人能登录。
- **内存/磁盘**:见 §1;回测与 `vite build` 别在紧内存机器上同时跑。
- **私有仓库 clone**:VPS 需 GitHub 访问凭据(SSH key / deploy token),否则 `git clone` 失败。


### TS 原生文件锁

维护使用 fs-ext 的 OS flock，生产 Ubuntu 必须在目标平台运行 pnpm install；不要复制 macOS node_modules。bootstrap 检查 g++、make、Python 3（用于 node-gyp 编译），应用维护逻辑仍为 TypeScript。Node ABI 或 CPU 架构变化时应重新安装／构建依赖。所有入口共用真实数据库目录中的 maintenance.lock、market-publish-intent.lock、market-access.lock，锁文件不得删除或轮换。

生产维护 unit 直接启动 Node，由协调器取得锁。bootstrap 为迁移和停服使用 M→P→R，并直接启动 Node 传递真实 FD；不再使用环境布尔值作为持锁证明。没有发布基线时状态为 uninitialized；准备失败不会使已发布基线封站。

## 旧采集升级失败后的恢复（2026-11-13 历史记录，仅适用于混合库版本）

从 DataSyncRun／DatasetSyncPartition 版本切换时，bootstrap 在迁移前写入
`/var/lib/jixie/ingestion-rebuild.required`。迁移后执行带备份的业务清空，仅保留四张认证表；
清空成功才删除标记。迁移或重建失败时保持 API 停止；不要手工删除标记绕过重建。
自动重建备份在 schema 迁移之后生成，升级前的完整旧库备份应另行保留。

bootstrap 在取得维护写者锁之前禁用旧 maintenance／weekly timer，并停止对应 service，
阻止旧程序在新 schema 上自动重试。不存在的 unit 正常跳过；查询、禁用或停止失败会中止部署。
历史 failed 标记本身不代表进程仍运行，应结合 MainPID 和 Job 检查。

`data reset` 的单事务删除时限默认为 1,800,000ms（30 分钟），可通过
`JIXIE_RESET_TRANSACTION_TIMEOUT_MS` 调整；只接受 1–2,147,483,647 的整数，非法值在备份与删除前拒绝。
它控制 Prisma 交互事务时限，不改变发布锁等待时限。所有删除仍在同一事务中，不分批提交。
CLI 向 stderr 输出备份起止、事务开始、每张表删除前后的计数／耗时及最终提交或失败位置，
stdout 保留 JSON 结果。表级 `uncommitted` 表示尚未提交，不能据此认定清空已完成。

恢复前先停止旧 timer／service，保留已有备份；在空间充足的独立数据库副本上验证新版本，
记录实际耗时，再重跑 bootstrap。配置示例（会按重建标记清空业务数据）：

```bash
JIXIE_RESET_TRANSACTION_TIMEOUT_MS=1800000 ./scripts/bootstrap.sh
```

本次修复提交信息：`fix(deploy): make legacy ingestion rebuild recoverable`。
人工审阅后，清空集成测试 9 项、bootstrap／部署影响测试 23 项全部通过；格式、ESLint、
API 类型检查、后端边界、Shell 语法与 diff 检查通过。生产机独立工作目录构建 API 成功，
没有覆盖部署目录。

2026-11-13 使用生产升级备份的独立副本验证（约 9GB、55,099,399 条业务记录）：

| 项目 | 实测耗时 |
| --- | ---: |
| Daily，11,938,611 条 | 150.667 秒 |
| AdjFactor，12,451,719 条 | 130.827 秒 |
| DailyBasic，11,848,229 条 | 186.337 秒 |
| StkLimit，14,431,070 条 | 155.303 秒 |
| 发布锁申请至事务提交 | 840.482 秒（14 分 0.5 秒） |
| CLI 全流程，含副本备份与连接收尾 | 899.91 秒（14 分 59.9 秒） |

退出码 0；所有业务表为空，四张认证表的完整内容摘要与清空前一致（用户 10、会话 19、
邀请码 25、登录验证记录 27），SQLite quick_check 为 ok，foreign_key_check 无错误。
主库及重建标记的文件大小／修改时间保持一致，API 和旧维护服务无进程／无排队任务。
这次测量说明原 120 秒事务时限不足；30 分钟覆盖本次规模，不保证更大库或不同磁盘条件下的耗时。
没有清空主库、重跑 bootstrap 或启动服务。验证日志另行保留，隔离数据库与构建目录在核验后清理。


## 切换到独立市场版本库

`DATABASE_URL` 指向应用库。市场文件按该库的实际父目录定位；部署、备份、systemd 的可写目录必须指向同一布局。首次安装由 bootstrap 初始化空市场基线。对已有混合库，bootstrap 会报告需离线转换，旧版 `data reset --apply` 不用于拆库。

1. 在维护窗口停 API、Worker、采集与定时器，确认没有执行中操作。保留整套旧目录、部署文件与备份；用 SQLite 在线备份分别快照旧主库和未决候选，不直接复制存在活动 WAL 的单个数据库文件。
2. 在已构建的同版本代码目录执行下列命令（路径替换为实际快照路径）。默认只预览。使用隔离、尚不存在的输出目录，检查磁盘预算；转换使用 sqlite3 CLI 的 sha3_query 校验同序、同列的值摘要。无未决候选时省略 `--candidate`。

   ```bash
   pnpm --filter api db:convert /snapshot/prod.db /staging/jixie-split --candidate /snapshot/candidate.db
   pnpm --filter api db:convert /snapshot/prod.db /staging/jixie-split --candidate /snapshot/candidate.db --apply
   ```

3. 核验 `conversion.json` 中的基线、Run 和逐表计数／字段摘要。用隔离部署配置设置 `JIXIE_DATA_DIR` 指向转换目录，保留来源配额账本和应用数据库外的私有产物。核对用户、文档、最新报告、候选与修复结论后，在停服窗口切换整套配置并重启。挂起的候选仍需人工接受，迁移本身不发布。
4. 版本化布局的 `runs accept` 会验证候选、封存文件，最后在应用库切换指针。已发布版本可 `runs retain RUN_ID`，通过 `runs release RUN_ID` 取消显式保留；`runs rollback PREVIOUS_RUN_ID` 仅允许退回上一已发布版本，并要求没有未决候选，产生独立回退凭据。
5. 备份目录中的 `.bundle` 连同 manifest、应用库、引用的市场版本和可恢复候选一起保管。使用 `node apps/api/scripts/restore-market-backup.mjs /backup/name.bundle /restore/new-directory` 预览，添加 `--apply` 恢复至新目录并检查 SQLite 和外键完整性。在隔离配置中验证登录、市场版本、未决操作和 Run，再切服务。若备份中操作仍有 owner，先核实原进程已停止再显式 recover。

本地测试与生产切换分别授权。[设计与十年缺口验收](design/market-database-publication.md)记录基线、名单、收据、长任务与备份要求。
