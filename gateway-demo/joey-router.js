
let joeyConfig = {
  enabled:true,
  decider_model:"baselabs/joey-1",
  decider_service_name:"demo-intent.example.invalid",
  decider_service_port:8080,
  decider_path:"/demo/intent",
  trigger_threshold:.8,
  blend_weight:.7,
  min_confidence:.6,
  group_timeout_ms:5000,
};
const joeyScenarios = {
  success:"返回意图信号",
  low:"低置信度",
  timeout:"服务超时",
  continuation:"命中会话续写",
};

function joeyPanel() {
  const status = draft?.type==="joey" && draft.status==="待插件加载"
    ? "待插件加载" : joeyConfig.enabled ? "示例已启用" : "已停用";
  const row = `<tr>
    <td><strong>Joey-1</strong><small class="subtle">${safe(joeyConfig.decider_model)}</small></td>
    <td>本地选模<small class="subtle">示例应用 · ${safe(joeyConfig.decider_path || "—")}</small></td>
    <td>关键词置信度 &lt; ${joeyConfig.trigger_threshold.toFixed(2)}<small class="subtle">超时 ${joeyConfig.group_timeout_ms.toLocaleString("zh-CN")} ms 后回退关键词</small></td>
    <td>${badge(status)}</td>
    <td>${editBtn("编辑配置","joey-edit","")}</td>
  </tr>`;
  return `<p class="smart-intro">关键词置信度不足时，智能调度调用决策模型，并将语义信号用于后续选模。</p>
    ${wrapTable(["决策模型","应用范围","调用条件","配置状态","操作"],row)}
    <div class="joey-details">
      <section class="block"><h3>决策调用策略</h3>
        ${pair("服务名",safe(joeyConfig.decider_service_name || "—"))}
        ${pair("语义信号权重",joeyConfig.blend_weight.toFixed(2))}
        ${pair("低置信度降权阈值",joeyConfig.min_confidence.toFixed(2))}
        <small class="subtle">命中会话续写时复用上一轮模型。关键词达到调用阈值时直接进入选模。</small>
      </section>
      <section class="block"><h3>模型阶段决策信号</h3>
        ${pair("意图","各候选意图的概率")}
        ${pair("任务难度","0–4 级")}
        ${pair("话题延续 / 上轮质量","各 0–2 级")}
        <small><a href="https://huggingface.co/baselabs/joey-1" target="_blank" rel="noopener noreferrer">查看 Joey-1 模型卡</a></small>
      </section>
    </div>`;
}
function editJoey() {
  const c = draft?.type==="joey" && draft.status==="待插件加载" ? draft.values : joeyConfig;
  const service = configSection("决策服务",`
    ${v15Check("启用 Joey-1 决策","enabled",c.enabled)}
    <div class="config-fields">
      ${input("模型标识", "decider_model",c.decider_model)}
      ${input("决策服务名（FQDN）","decider_service_name",c.decider_service_name)}
      ${number("服务端口","decider_service_port",c.decider_service_port,1,65535)}
      ${input("决策路径","decider_path",c.decider_path)}
    </div><small class="subtle">示例应用 · 本地选模 · 示例配置</small>`);
  const strategy = configSection("触发与回退",`<div class="config-fields">
      ${number("关键词调用阈值","trigger_threshold",c.trigger_threshold,.01,1,.01)}
      ${number("语义信号权重","blend_weight",c.blend_weight,0,1,.01)}
      ${number("低置信度降权阈值","min_confidence",c.min_confidence,0,1,.01)}
      ${number("调用超时（ms）","group_timeout_ms",c.group_timeout_ms,1,60000)}
    </div><small class="subtle">关键词低于调用阈值时调用。语义置信度低于降权阈值时按比例减小权重，超时回退关键词信号。</small>`);
  showDrawer("编辑 Joey-1 决策配置",smartPackage.name,service+strategy+'<p class="error" role="alert" hidden></p>',
    action("取消","close")+submit("保存配置"),"joey");
}
function saveJoey(form,data) {
  if (draft?.status==="待插件加载") return formError(form,"请先模拟加载上一笔配置变更。");
  const values = {...Object.fromEntries(data),enabled:data.has("enabled")};
  for (const key of ["decider_model","decider_service_name","decider_path"]) values[key]=values[key].trim();
  for (const key of ["decider_service_port","trigger_threshold","blend_weight","min_confidence","group_timeout_ms"]) values[key]=Number(values[key]);
  if (values.enabled && !/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(values.decider_service_name)) {
    return formError(form,"启用决策模型需要填写有效的服务名。");
  }
  if (!values.decider_model || !/^\/[^\s]*$/.test(values.decider_path)) {
    return formError(form,"请填写模型标识和以 / 开头的决策路径。");
  }
  const event = addEvent({model:"示例套餐",province:"套餐级",kind:"智能调度配置变更",
    reason:"更新 Joey-1 决策模型配置。",status:"待插件加载",decisionModel:"joey"});
  draft = {type:"joey",values,event:event.id,status:event.status};
  dialog.close();
  render();
  announce("Joey-1 配置已保存，等待插件加载");
}
function applyJoeyDecision(signals,scenario,prompt) {
  if (signals.length<2) return {signals,reason:"当前套餐仅有通用规则，直接匹配。"};
  const general = signals.find(item=>item.rule.id==="default");
  const ranked = signals.filter(item=>item!==general).sort((a,b)=>b.score-a.score);
  const strongest = ranked.find(item=>item.score>0);
  const keyword = strongest?.score || 0;
  if (scenario==="continuation") return {signals,reason:"命中会话续写，复用上一轮模型。",reuse:true};
  if (!joeyConfig.enabled) return {signals,reason:"决策模型已停用，使用关键词信号。"};
  if (keyword>=joeyConfig.trigger_threshold) {
    return {signals,reason:`关键词置信度 ${keyword.toFixed(2)} 达到调用阈值，沿用关键词选模。`};
  }
  if (scenario==="timeout") return {signals,reason:`模拟决策服务超时（${joeyConfig.group_timeout_ms} ms），回退关键词信号。`};

  const inferred = strongest || ranked.find(({rule})=>rule.id==="code" && /脚本|程序|运行|调试/.test(prompt)) || general;
  const confidence = scenario==="low" ? .44 : .92;
  const probabilities = Object.fromEntries(signals.map(item=>[item.rule.id,
    item===inferred ? confidence : (1-confidence)/(signals.length-1)]));
  let weight = joeyConfig.blend_weight;
  if (confidence<joeyConfig.min_confidence) weight *= confidence/joeyConfig.min_confidence;
  if (strongest && strongest!==inferred) weight *= .5;
  const blended = signals.map(item=>item===general ? item : {...item,score:item.score*(1-weight)+probabilities[item.rule.id]*weight});
  return {signals:blended, reason:confidence<joeyConfig.min_confidence ? "语义置信度偏低，已降低决策模型权重。" : "融合关键词与 Joey-1 语义信号。",
    weight,confidence,inferred:inferred.rule.name,probabilities,
    difficulty:inferred===general ? 1 : 3,relevance:0,lastScore:null};
}
function joeyResult(decision) {
  if (!decision) return "";
  const extra = decision.probabilities ? `<div class="decision-signals">
    ${pair("语义意图",safe(decision.inferred)+" · "+decision.confidence.toFixed(2))}
    ${pair("任务难度",decision.difficulty+" / 4")}
    ${pair("话题延续",decision.relevance+" / 2")}
    ${pair("上轮回答质量",decision.lastScore===null ? "无上轮回答" : decision.lastScore+" / 2")}
    ${pair("实际融合权重",decision.weight.toFixed(2))}
    <details><summary>候选意图概率</summary>
      ${rules.map(rule=>pair(safe(rule.name),(decision.probabilities[rule.id]*100).toFixed(1)+"%")).join("")}
    </details>
  </div>` : "";
  return `<div class="result-step"><b>Joey-1 决策 · 模拟</b><small>${safe(decision.reason)}</small>${extra}</div>`;
}

