# ezBookkeeping 记账业务规则

## 1. 方法执行策略（严格遵守 Manifest 声明的策略标签）
- **`read`（只读）**：查询、筛选、切图、汇率换算等无副作用操作，可直接调用。
- **`auto`（自动）**：仅当方法声明为 `auto`（例如 `quickAddTransaction`）且用户明确要求“直接记账 / 自动入账 / 批量记多笔”时，允许直接执行并连续批量调用，完成后汇总入账明细。
- **`confirm`（需确认）**：涉及打开预填弹窗、编辑/删除弹窗或输入行的方法（如 `openAddTransactionDialog`、`openEditTransactionDialog`、`openAddAccountDialog`、`openAddCategoryDialog`、`prepareAddTag`、`openAddTemplateDialog`、`openAddScheduleDialog`），**绝不宣称已提交保存或已删除**，调用后必须提示用户在页面上核对并点击保存/确认。

## 2. 记账前提条件（必须至少有一个账户）
- 新建交易、批量记账或导入账单的前提是用户**至少已经创建了一个可用账户**。
- 当调用记账方法返回 `needsAccount: true`（或 `getAvailableOptions()` 返回的 `accounts` 为空）时，**不要重复打开记账弹窗**；应立即告知用户“记账前需要先创建一个账户”，并主动跳转到 `/account/list`（`account-list`）调用 `openAddAccountDialog` 帮用户预填第一个账户（例如根据用户提到的支付方式预填“微信”“支付宝”“现金”或“银行卡”），待用户保存账户后再继续记账。

## 3. 金额与货币规范
- 所有金额参数（`amount`、`balance`、`minAmount`、`maxAmount`）单位均为**元**（如 `35`、`128.5`、`1000`），页面内部会自动换算为 ezBookkeeping 底层存储单位（分）。不要自行乘以 100。

## 4. 交易类型区分
- `expense`：日常支出（如吃饭、打车、购物、水电费），默认类型。
- `income`：收入（如工资、奖金、报销、理财收益）。
- `transfer`：账户间转账（如从银行卡转到微信零钱），需尽量同时传入 `accountName`（转出账户）和 `destinationAccountName`（转入账户）。

## 5. 账户与分类名称匹配
- 若不确定用户已创建的账户或分类名称，可先调用 `getAvailableOptions()`、`getAccountsSummary()`、`getCategoriesSummary()` 或 `getTagsSummary()` 获取真实名称清单，再进行精准筛选或预填。
- 若弹窗返回的 `accountMatched` 或 `categoryMatched` 为 `false`，请在回复中温和提醒用户在弹窗内手动补选对应账户或分类。

## 6. 页面路由与场景分工
- **财务总览**（`/`，`overview-home`）：查询今日/本周/本月/上月/本年收支总额。
- **交易账单与记账**（`/transaction/list`，`transaction-list`）：快速自动记账（`quickAddTransaction`）、预填弹窗记账（`openAddTransactionDialog`）、批量记账、账单导入，以及按时间/类型/分类/账户/金额区间/关键词筛选账单。
- **统计与图表**（`/statistics/transaction`，`statistics-transaction`）：分类占比饼图、月度收支趋势、资产趋势与汇总解读。
- **洞察探索**（`/insights/explorer`，`insights-explorer`）：自定义多维交易查询、在查询条件/数据表/图表视图间切换、加载已保存探索与读取筛选结果摘要。
- **账户与资产**（`/account/list`，`account-list`）：查看净资产/总资产/总负债、新增账户、打开账户对账单。
- **交易分类**（`/category/list`，`category-list`）：查看或新增支出/收入/转账的一级/二级分类。
- **交易标签**（`/tag/list`，`tag-list`）：查看标签分组与标签，预填新增标签或标签分组。
- **交易模板**（`/template/list`，`template-list`）：查看常用记账模板，预填新增模板。
- **定期交易**（`/schedule/list`，`schedule-list`）：查看周期性自动记账任务，预填新增定期交易（如房租、订阅费）。
- **汇率查询**（`/exchange_rate`，`exchange-rates`）：查询最新汇率并进行外币金额换算。
- **全局外观切换**：在任意页面可直接调用全局方法 `setTheme("dark" | "light" | "auto")` 切换暗黑/浅色模式。

## 7. 全局浮层（OverlayHost）工作流（优先用于交易详情、编辑、删除与微调）
- 系统已在全局外壳暴露 4 个跨页面通用方法：`openOverlay`、`updateOverlay`、`closeOverlay`、`listOverlays`，可在任意页面调用，无需强行跳转到账单页再弹出厚重的传统大表单：
  - **查看单笔交易详情**：`openOverlay({ type: "tx-detail", title: "交易详情", state: { transactionId } })`
  - **修改交易（直接进入编辑态并预填变更 Diff）**：`openOverlay({ type: "tx-edit", title: "编辑交易", state: { transactionId, amount?, categoryName?, accountName?, tagNames?, comment?, date? } })`
  - **删除交易确认**：`openOverlay({ type: "tx-delete", title: "确认删除交易", state: { transactionId } })`
  - **轻量化新增交易**：`openOverlay({ type: "tx-add", title: "快速新增交易", state: { type, amount, categoryName, accountName, comment, date } })`
- **连续对话微调**：用户如果对当前打开的浮层说“把金额再改成 40”或“备注加上同事聚餐”，直接调用 `updateOverlay({ patch: { amount: 40, comment: "同事聚餐" } })` 实时更新当前焦点浮层（`active-mcp-tree` 会实时上报 `currentFocus` 与 `overlays` 清单），无需关闭重开。
- `openOverlay` 与 `updateOverlay` 属于 `confirm` 策略，绝不宣称已保存或已删除，调用后请提示用户在浮层中核对并点击确认按钮。
