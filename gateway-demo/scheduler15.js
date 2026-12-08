
const designTpd = 120_000_000_000;
const designTpm = designTpd / 1440;
const tokenPerRequest = {"deepseek-v4.1-flash-107":4096,"demo-text-lite":2048,"GLM-5.3":6144,"GLM-5.3-Flash":3072};
const destinations = {
  demoPoolA:{label:"推理集群 A",group:"owned",failureRate:.0012},
  demoPoolB:{label:"推理集群 B",group:"owned",failureRate:.0021},
  demoPoolC:{label:"推理集群 C",group:"owned",failureRate:.0016},
  demoResaleA:{label:"兜底供应商 A",group:"fallback",failureRate:.0075,sampleShare:.4},
  demoResaleB:{label:"兜底供应商 B",group:"fallback",failureRate:.0075,sampleShare:.3},
  demoResaleC:{label:"兜底供应商 C",group:"fallback",failureRate:.0075,sampleShare:.3},
};
const isFallbackDestination = id => destinations[id]?.group==="fallback";
const trafficMix = [
  {province:"区域 A",site:"siteA",entry:"auto",model:"deepseek-v4.1-flash-107",destination:"demoPoolA",rps:42},
  {province:"区域 A",site:"siteB",entry:"auto",model:"deepseek-v4.1-flash-107",destination:"demoPoolA",rps:17},
  {province:"区域 A",site:"siteB",entry:"cluster",model:"deepseek-v4.1-flash-107",destination:"demoPoolA",rps:4},
  {province:"区域 A",site:"siteA",entry:"direct",model:"demo-text-lite",destination:"demoPoolA",rps:8},
  {province:"区域 A",site:"siteA",entry:"cluster",model:"demo-text-lite",destination:"demoPoolA",rps:6},
  {province:"区域 A",site:"siteA",entry:"auto",model:"deepseek-v4.1-flash-107",destination:"resale",rps:5},
  {province:"区域 A",site:"siteB",entry:"auto",model:"deepseek-v4.1-flash-107",destination:"resale",rps:3},
  {province:"区域 B",site:"siteA",entry:"auto",model:"GLM-5.3",destination:"demoPoolB",rps:24},
  {province:"区域 B",site:"siteB",entry:"auto",model:"GLM-5.3",destination:"demoPoolB",rps:9},
  {province:"区域 B",site:"siteB",entry:"cluster",model:"GLM-5.3",destination:"demoPoolB",rps:4},
  {province:"区域 B",site:"siteA",entry:"direct",model:"GLM-5.3",destination:"demoPoolB",rps:14},
  {province:"区域 B",site:"siteA",entry:"cluster",model:"GLM-5.3",destination:"demoPoolB",rps:5},
  {province:"区域 C",site:"siteA",entry:"direct",model:"GLM-5.3-Flash",destination:"demoPoolC",rps:20},
  {province:"区域 C",site:"siteB",entry:"auto",model:"GLM-5.3-Flash",destination:"demoPoolC",rps:7},
  {province:"区域 C",site:"siteB",entry:"cluster",model:"GLM-5.3-Flash",destination:"demoPoolC",rps:4},
  {province:"区域 C",site:"siteA",entry:"direct",model:"GLM-5.3-Flash",destination:"resale",rps:4},
];
const tokenRate = item => item.rps * tokenPerRequest[item.model] * 60;
const flowTpm = items => items.reduce((sum,item)=>sum+tokenRate(item),0);
const demoScale = designTpm / flowTpm(trafficMix);
const trafficBaseline = trafficMix.flatMap((item,phase)=>{
  const averageRps = item.rps*demoScale;
  const targets=item.destination==="resale" ? Object.entries(destinations).filter(([id])=>isFallbackDestination(id))
    .map(([id,target])=>[id,target.sampleShare]) : [[item.destination,1]];
  return targets.map(([destination,share])=>({...item,destination,phase,averageRps:averageRps*share,rps:averageRps*share}));
});
let traffic = trafficBaseline;
const ingressSites = {siteB:"站点 B",siteA:"站点 A"};
let flowView = "all";
let flowDisplay = "topology";
let flowPaused = false;
let trafficStep = 0;
let stopFlowChart;
const trafficRate = items => items.reduce((sum,item)=>sum+item.rps,0);
const formatTpm = value => {
  if (value>=100_000_000) return (value/100_000_000).toFixed(2)+" 亿";
  if (value>=10_000) return (value/10_000).toFixed(1)+" 万";
  return Math.round(value).toLocaleString("zh-CN");
};
const trafficInScope = () => visible(traffic);
function selectedFlow() {
  return trafficInScope().filter(item=>flowView==="all" || isFallbackDestination(item.destination));
}
const linkWidth = tpm => Math.max(2,24*tpm/designTpm);
const rateText = tpm => formatTpm(tpm)+" TPM";
function trafficNode(id,label,description,tpm,color = "",details = "") {
  return `<div class="traffic-node" data-flow-node="${safe(id)}" data-color="${color}"><b>${label}</b>
    <small>${description}</small><span class="node-metric">${rateText(tpm)}</span>${details}</div>`;
}
function endpointDetails() {
  return `<ul class="endpoint-steps">
    <li><strong>候选过滤</strong><small>校验目标集群、健康状态及模态能力</small></li>
    <li><strong>策略评分</strong><small>结合上下文区间、缓存亲和与权重</small></li>
    <li><strong>选择端点</strong><small>返回目标端点，按规则处理兜底</small></li>
  </ul><div class="endpoint-link">${editBtn("查看调度框架","v15-flow-display","framework")} ${editBtn("端点规则","go","framework")}</div>`;
}
function flowOutputs(rows) {
  return [["owned","自营集群"],["fallback","转售兜底"]].flatMap(([group,title])=>{
    const nodes=Object.entries(destinations).filter(([id,target])=>target.group===group && rows.some(r=>r.destination===id))
      .map(([id,target])=>trafficNode("out:"+id,safe(target.label),group==="owned" ? "推理集群" : "容灾及人工分流",
        flowTpm(rows.filter(r=>r.destination===id)),group==="owned" ? "teal" : "amber"));
    return nodes.length ? [`<section class="flow-output-group" data-output-group="${group}"><h4>${title}</h4>${nodes.join("")}</section>`] : [];
  });
}
function flowFramework(inputs,paths,outputs) {
  const step=(title,phase,content,extra="")=>`<section class="flow-framework-step ${extra}">
    <header><h3>${title}</h3><span>${phase}</span></header>${content}</section>`;
  const stages=[
    ["候选过滤","按最终模型、指定集群与供应商规则确定候选范围，校验端点健康和多模态能力。"],
    ["加权评分","结合上下文区间、缓存亲和与端点权重，为可用候选评分。"],
    ["选择端点","按策略选择并返回目标端点，满足容灾条件时进入配置的兜底路径。"],
  ];
  return `<div class="flow-framework" aria-label="调度框架">
    <div class="flow-framework-header"><h3>请求处理链路</h3><p>从入口解析请求，经模型与端点两阶段决策后转发。</p></div>
    <div class="flow-framework-pipeline">
      ${step("接入与请求解析","Ingress",`<p>GTM 就近接入，识别租户、模型、目标集群及 Session ID。</p>
        <div class="flow-framework-nodes">${inputs.join("")}</div>`)}
      ${step("模型阶段","Model",`<div class="flow-framework-nodes">${paths.join("")}</div>
        <div class="flow-framework-links">${editBtn("智能调度","go","smart")}${editBtn("客户与算力匹配","go","capacity")}</div>`)}
      ${step("端点调度","Endpoint",`<ol class="flow-framework-decisions">${stages.map(([title,detail])=>
        `<li><strong>${title}</strong><p>${detail}</p></li>`).join("")}</ol>
        <div class="flow-framework-links">${editBtn("端点调度配置","go","framework")}</div>`,"flow-framework-scheduler")}
      ${step("请求转发与出口","Proxy",`<div class="flow-framework-nodes">${outputs.join("")}</div>
        <div class="flow-framework-links">${editBtn("容灾与自动切流","go","failover")}</div>`)}
    </div>
  </div>`;
}
function flowPanel() {
  const rows = selectedFlow();
  const autoHint=joeyConfig.enabled ? "关键词识别 · Joey-1 按需决策" : "按意图规则选模";
  const entries = [["auto","Auto 选模",autoHint],["direct","指定模型","沿用请求中的模型"],
    ["cluster","指定集群","按请求指定的目标集群选端点"]].filter(([id])=>rows.some(r=>r.entry===id));
  const inputs=Object.entries(ingressSites).map(([id,city])=>trafficNode("in:"+id,city,"接入站点",flowTpm(rows.filter(r=>r.site===id))));
  const paths=entries.map(([id,label,hint])=>trafficNode("model:"+id,label,hint,flowTpm(rows.filter(r=>r.entry===id)),"violet"));
  const outputs=flowOutputs(rows);
  const stage = (label,nodes) => `<section class="flow-column"><h3>${label}</h3><div class="flow-nodes">${nodes.join("")}</div></section>`;
  const topology=`<div class="flow-diagram"><canvas aria-hidden="true"></canvas><div class="flow-link-tip" role="tooltip" hidden></div>
      ${stage("全局流量管理",[trafficNode("gtm","GTM","按请求来源就近分配",flowTpm(rows))])}
      ${stage("一级网关入口",inputs)}
      ${stage("请求路由 · model",paths)}
      ${stage("端点阶段 · endpoint",[trafficNode("route","端点评估与选路","按 final_model 匹配规则",flowTpm(rows),"violet",endpointDetails())])}
      ${stage("资源出口",outputs)}
    </div>`;
  return `<section class="traffic-map" aria-labelledby="flow-title">
    <header class="traffic-head"><div><h2 id="flow-title">端到端流量拓扑</h2><p>GTM 就近接入，网关按请求选模和选路，流量转发至自营集群或转售兜底。</p></div>
      <div class="flow-controls"><div class="flow-options" aria-label="展示视图">
        <button type="button" data-action="v15-flow-display" data-id="topology" aria-pressed="${flowDisplay==="topology"}">流量拓扑</button>
        <button type="button" data-action="v15-flow-display" data-id="framework" aria-pressed="${flowDisplay==="framework"}">调度框架</button></div>
      <div class="flow-options" aria-label="拓扑筛选">
        <button type="button" data-action="v15-flow" data-id="all" aria-pressed="${flowView==="all"}">全部流量</button>
        <button type="button" data-action="v15-flow" data-id="resale" aria-pressed="${flowView==="resale"}">仅兜底</button>
      </div>${action(flowPaused ? "继续演示" : "暂停演示","v15-flow-pause")}</div></header>
    ${rows.length ? (flowDisplay==="framework" ? flowFramework(inputs,paths,outputs) : topology) : '<p class="empty">当前区域暂无示例兜底流量。</p>'}
    <footer class="traffic-legend">
      ${flowDisplay==="topology" ? `<span><i class="legend-dot"></i>常规路径</span><span><i class="legend-dot amber"></i>转售兜底出口</span>
      <span class="flow-width-key" aria-label="线越粗，每分钟通过的 Token 越多">线宽 · TPM
        ${[.125,.375,.75].map(share=>designTpm*share).map(rate=>`<span><i style="--example-width:${linkWidth(rate)}px"></i>${formatTpm(rate)}</span>`).join("")}
      </span>` : ""}
      <span class="flow-demo-state">${flowPaused ? "流量演示已暂停" : "模拟流量 · 每 5 秒更新"}</span>
    </footer>
  </section>`;
}
function disconnectFlowChart() {
  stopFlowChart?.();
  stopFlowChart = undefined;
}
const flowPath = item => ["gtm","in:"+item.site,"model:"+item.entry,"route","out:"+item.destination];
function sumFlowEdges(rows) {
  const edges = new Map();
  for (const item of rows) {
    const nodes = flowPath(item);
    for (let i=0;i<nodes.length-1;i++) {
      const origin=nodes[i], destination=nodes[i+1];
      const key=origin+">"+destination;
      if (!edges.has(key)) edges.set(key,{origin,destination,
        amber:destination==="out:"+item.destination && isFallbackDestination(item.destination),amount:0});
      edges.get(key).amount+=tokenRate(item);
    }
  }
  return [...edges.values()];
}
function initFlowCanvas(diagram) {
  const canvas=diagram.querySelector("canvas");
  const tip=diagram.querySelector(".flow-link-tip");
  const ctx=canvas.getContext("2d");
  const elements=new Map([...diagram.querySelectorAll("[data-flow-node]")].map(node=>[node.dataset.flowNode,node]));
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  const palette=getComputedStyle(diagram);
  const regular=palette.getPropertyValue("--regular-flow").trim();
  const fallback=palette.getPropertyValue("--fallback-flow").trim();
  let ratio=1, strokes=[], frame, lastPaint=0, pointer;
  const paint = (time=0) => {
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.lineCap="round";
    for (const edge of strokes) {
      ctx.setLineDash([]);
      ctx.lineWidth=edge.width;
      ctx.strokeStyle=edge.amber ? fallback : regular;
      ctx.stroke(edge.path);
    }
    if (flowPaused || motion.matches) return;
    ctx.strokeStyle="#ffffffe8";
    ctx.setLineDash([4,15]);
    ctx.lineDashOffset=-(time/34)%19;
    for (const edge of strokes) {
      ctx.lineWidth=Math.min(2.2,edge.width*.6);
      ctx.stroke(edge.path);
    }
    ctx.setLineDash([]);
  };
  const inspect = () => {
    if (!pointer || !strokes.length) {tip.hidden=true;return;}
    const rect = diagram.getBoundingClientRect();
    const x=pointer.x-rect.left, y=pointer.y-rect.top;
    ctx.setTransform(ratio,0,0,ratio,0,0);
    const edge=strokes.findLast(link=>{
      ctx.lineWidth=link.width+5;
      return ctx.isPointInStroke(link.path,x*ratio,y*ratio);
    });
    tip.hidden=!edge;
    if (!edge) return;
    tip.textContent=elements.get(edge.origin).querySelector("b").textContent+" → "+
      elements.get(edge.destination).querySelector("b").textContent+" · "+rateText(edge.amount);
    tip.style.left=Math.max(4,Math.min(x+12,rect.width-tip.offsetWidth-4))+"px";
    tip.style.top=Math.max(4,y-tip.offsetHeight-9)+"px";
  };
  const update = () => {
    const rect=diagram.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    ratio=Math.min(window.devicePixelRatio || 1,2);
    const width=Math.round(rect.width*ratio), height=Math.round(rect.height*ratio);
    if (canvas.width!==width) canvas.width=width;
    if (canvas.height!==height) canvas.height=height;
    strokes=sumFlowEdges(selectedFlow()).map(edge=>{
      const start=elements.get(edge.origin).getBoundingClientRect();
      const end=elements.get(edge.destination).getBoundingClientRect();
      const x1=start.right-rect.left, x2=end.left-rect.left;
      const y1=start.top+start.height/2-rect.top, y2=end.top+end.height/2-rect.top;
      const middle=(x1+x2)/2;
      const path=new Path2D();
      path.moveTo(x1,y1);
      path.bezierCurveTo(middle,y1,middle,y2,x2,y2);
      return {...edge,path,width:linkWidth(edge.amount)};
    });
    paint(performance.now());
    inspect();
  };
  const animate = time => {
    if (time-lastPaint>=32 && canvas.clientWidth) {
      paint(time);
      lastPaint=time;
    }
    frame=requestAnimationFrame(animate);
  };
  const syncMotion = () => {
    cancelAnimationFrame(frame);
    paint(performance.now());
    if (!flowPaused && !motion.matches) frame=requestAnimationFrame(animate);
  };
  const observer=new ResizeObserver(update);
  observer.observe(diagram);
  diagram.addEventListener("pointermove",event=>{
    pointer=event.target.closest(".traffic-node") ? undefined : {x:event.clientX,y:event.clientY};
    inspect();
  });
  diagram.addEventListener("pointerleave",()=>{pointer=undefined;inspect();});
  motion.addEventListener("change",syncMotion);
  update();
  syncMotion();
  return {update,stop(){
    observer.disconnect();
    cancelAnimationFrame(frame);
    motion.removeEventListener("change",syncMotion);
  }};
}
function todaySuccessRate(scope) {
  const utcSeconds = Math.floor(Date.now()/1000);
  const beijingDaySeconds = (utcSeconds + 8*3600) % 86400;
  const recentSeconds = Math.min(beijingDaySeconds,60);
  let total = 0, successful = 0;
  for (const item of scope) {
    const count = item.averageRps*(beijingDaySeconds-recentSeconds) + item.rps*recentSeconds;
    total += count;
    successful += count*(1-destinations[item.destination].failureRate);
  }
  return total ? (100*successful/total).toFixed(2)+"%" : "—";
}
function overviewRates(scope) {
  const requests=trafficRate(scope);
  const tokens=flowTpm(scope);
  const percent = (part,total) => total ? (100*part/total).toFixed(1)+"%" : "—";
  return {
    total:formatTpm(tokens),
    success:todaySuccessRate(scope),
    auto:percent(trafficRate(scope.filter(r=>r.entry==="auto")),requests),
    resale:percent(flowTpm(scope.filter(r=>isFallbackDestination(r.destination))),tokens),
  };
}
function updateOverviewRates() {
  const scope=trafficInScope(), rows=selectedFlow(), rates=overviewRates(scope);
  const nodeRates=new Map();
  for (const item of rows) for (const id of flowPath(item)) nodeRates.set(id,(nodeRates.get(id) || 0)+tokenRate(item));
  for (const node of document.querySelectorAll("[data-flow-node]")) {
    node.querySelector(".node-metric").textContent=rateText(nodeRates.get(node.dataset.flowNode) || 0);
  }
  for (const element of document.querySelectorAll("[data-flow-metric]")) element.textContent=rates[element.dataset.flowMetric];
  for (const cell of document.querySelectorAll("[data-flow-model]")) {
    const data=scope.filter(item=>item.model===cell.dataset.flowModel);
    cell.textContent=data.length ? rateText(flowTpm(data)) : "—";
  }
}
function mountFlowChart() {
  const diagram=document.querySelector(".flow-diagram");
  const chart=diagram && initFlowCanvas(diagram);
  const timer=flowPaused ? undefined : setInterval(()=>{
    if (document.hidden) return;
    trafficStep++;
    traffic=trafficBaseline.map(item=>({...item,rps:Math.round(item.rps*(1+.20*Math.sin(trafficStep*.7+item.phase*.6))*10)/10}));
    updateOverviewRates();
    chart?.update();
  },5000);
  stopFlowChart=()=>{
    clearInterval(timer);
    chart?.stop();
  };
}
function globalOverview() {
  const scope = trafficInScope();
  const rates = overviewRates(scope);
  const scopePolicies = visible(policies);
  const scopeActions = visible(activity);
  const pending = scopeActions.filter(l=>["待发布","发布失败","待调度生效","调度生效失败"].includes(l.status)).length;
  const metrics = [
    ["实时 Token 吞吐",rates.total,"TPM","近 1 分钟 · 模拟数据","total"],
    ["今日请求成功率",rates.success,"","北京时间 00:00 起 · 模拟数据","success"],
    ["Auto 选模",rates.auto,"","进入模型选择的请求占比","auto"],
    ["转售兜底",rates.resale,"","转售出口的 Token 占比","resale"],
    ["待确认变更",String(pending),"项","配比发布与配置加载"],
  ];
  const cards = metrics.map(([label,value,unit,copy,key])=>`<div class="kpi"><dt>${label}</dt><dd>${key ? `<span data-flow-metric="${key}">${value}</span>` : value}${unit ? `<span class="unit">${unit}</span>` : ""}</dd><small>${copy}</small></div>`).join("");
  const table = scopePolicies.map(p=>{
    const modelFlow=scope.filter(r=>r.model===p.id);
    return `<tr><td><strong>${p.id}</strong><small class="subtle">${p.province} · ${p.mode}监控</small></td><td>${badge(p.state)}</td>
      <td class="nowrap" data-flow-model="${p.id}">${modelFlow.length ? rateText(flowTpm(modelFlow)) : "—"}</td><td class="nowrap">${pct(p.baseline)}</td>
      <td>${allocation(p.live)}</td><td>${p.target ? `<strong class="nowrap">${pct(p.target)}</strong><small class="subtle">${pendingFor(p)?.status || "待发布"}</small>` : "—"}</td><td>${editBtn("查看","policy",p.id)}</td></tr>`;
  }).join("");
  const recent = scopeActions.slice(0,4).map(e=>`<li><div><span class="event-line"><strong>${safe(e.kind)}</strong>${badge(e.status)}</span><small>${safe(e.model)} · ${safe(e.at)} · ${scopeLabel(e.province)}</small></div>${editBtn("查看详情","event",e.id)}</li>`).join("");
  return `<div class="overview-heading">${layoutHeader(action(schedulerTitle,"go","framework")+action("调度试算","simulate","",true))}</div>
    <section class="panel overview-metrics"><header class="panel-head"><h2>全局流量调度</h2></header>
    <dl class="kpis global-metrics" aria-label="全局流量指标">${cards}</dl></section>${flowPanel()}
    <div class="dashboard overview-tail">
      <section class="panel"><header class="panel-head"><div><h2>模型流量与容灾配比</h2><p>当前确认配比与待发布目标按候选顺序展示。</p></div>${action("容灾策略","go","failover")}</header>
        ${wrapTable(["入口模型","运行状态","Token 吞吐","正常目标","当前确认","待发布","操作"],table || noRows(7,"当前范围暂无入口模型。"))}</section>
      <section class="panel traffic-section"><header class="panel-head"><div><h2>最近调度事件</h2><p>按发生时间倒序</p></div>${action("全部事件","go","events")}</header><ul class="event-list recent-flow-events">${recent || '<li class="empty">当前范围暂无执行记录。</li>'}</ul></section>
    </div>`;
}

const defaultTypes = ["image_url","input_audio","video_url","file","image","document","input_image","input_file"];
const modes = {
  "modality-then-length":"先识别模态，文本再估算 Token",
  both:"同时识别模态和估算 Token",
  "length-only":"仅估算 Token",
  "modality-only":"仅识别模态",
};
const affinityModes = {
  preferSession:"优先 Session ID，缺失时用内容指纹",
  sessionOnly:"仅用 Session ID，缺失时不生成路由键",
  contentFingerprint:"仅用内容指纹",
};
const v15Tabs = {context:"上下文调度",affinity:"缓存亲和调度",modality:"多模态调度"};
let v15Tab = "context";
let v15Search = "";
let v15View = "list";
let v15Target = "";
let v15StartDate = "";
const v15Week = ["周一","周二","周三","周四","周五","周六","周日"];
const v15AllDay = {days:[0,1,2,3,4,5,6],start:"00:00",end:"00:00"};
const routeSchedule = value => value?.schedule || v15AllDay;
function scheduleLabel(schedule) {
  const days = schedule.days.length===7 ? "每天" : schedule.days.map(day=>v15Week[day]).join("、");
  return `${days} ${schedule.start}–${schedule.end==="00:00" ? "24:00" : schedule.end}`;
}
const demoCandidate = (name,range,mm,weight) => ({name,cluster:`outbound|80||${name}.example.invalid`,sweet_range:range,multimodal:mm,weight});
function ruleConfig(model,names) {
  return {
    model, scheduleMode:"modality-then-length",tokenMin:6000,tokenMax:24000,
    belowValue:"below",inRangeValue:"in-range",aboveValue:"above",
    templateTokensPerMessage:4,maxBpeBytes:100000,sampleSize:50,
    tokenCacheEnabled:false,responseUsageEnabled:false,cacheTtl:3600,renewDepth:100,
    textValue:"text",multimodalValue:"multimodal",types:[...defaultTypes],
    picker:"weighted_score",keyHeader:"x-demo-routing-key",tolerance:.2, affinityWeight:.6,sweetWeight:.4,
    candidates:[demoCandidate(names[0],[6000,24000],false,60),demoCandidate(names[1],[0,0],true,40)],
  };
}
const deploymentTargets = [
  ...Object.entries(ingressSites).map(([id,city])=>({
    id,label:city+" · 一级网关",responseMode:id==="siteA" ? "STREAMED" : "NONE",hintImport:false,
  })),
  {id:"regional-l2",label:"区域 B · 二级网关",responseMode:"NONE",hintImport:true},
];
const deployment = record => deploymentTargets.find(item=>item.id===record.target);
const businessScopeOptions = () => Object.fromEntries(
  Array.from(document.querySelector("#province").options,option=>[option.value,option.text]),
);
const configurations = [
  {id:"reasoning-endpoints",kind:"route",province:"区域 A",target:"siteB",stable:4,current:ruleConfig("demo-reasoning",["pool-a-text","pool-a-vision"]),history:[]},
  {id:"general-endpoints",kind:"route",province:"区域 B",target:"siteA",stable:2,current:{...ruleConfig("demo-general",["pool-b-text","pool-b-vision"]),tokenCacheEnabled:true,responseUsageEnabled:true},history:[]},
  {id:"text-pro-endpoints",kind:"route",province:"区域 C",target:"siteA",stable:3,current:ruleConfig("demo-text-pro",["pool-c-text","pool-c-vision"]),history:[]},
  {id:"general-l2-endpoints",kind:"route",province:"区域 B",target:"regional-l2",stable:1,current:{...ruleConfig("demo-general",["regional-text","regional-vision"]),tokenCacheEnabled:true},history:[]},
  ...deploymentTargets.filter(t=>!t.hintImport).map(t=>({id:"core:"+t.id,kind:"core",province:"all",target:t.id,stable:1,current:{enableRoutingKey:true,routingKeyMode:"preferSession"},history:[]})),
];
configurations[1].current.schedule = {days:[0,2,4],start:"08:00",end:"20:00"};
configurations[3].current.schedule = {days:[5,6],start:"00:00",end:"00:00"};
const configFor = id => configurations.find(item=>item.id===id);
const draftBadge = record => record.pending ? badge(record.pending.status) : record.draft ? badge("草稿") : badge("已生效");
function frameworkPage() {
  const core = v15View!=="candidates" && v15Tab==="affinity" ? coreKeyPanel() : "";
  const descriptions = {
    context:"按 Token 区间打标，为候选端点配置甜点区间。可分别开启历史 Token 读取和响应 usage 回写。",
    affinity:"Core 生成路由键。Route 结合 Picker、亲和评分和端点权重选择上游。",
    modality:"按请求内容类型识别图像、音频、视频与文件，并根据端点的多模态能力参与评分。",
  };
  return layoutHeader() + `<div class="framework-page"><section class="panel table-panel">
    <div class="tabs" aria-label="端点配置页">
      <button type="button" data-action="v15-view" data-id="list" aria-pressed="${v15View!=="candidates"}">规则配置</button>
      <button type="button" data-action="v15-view" data-id="candidates" aria-pressed="${v15View==="candidates"}">端点配置</button>
    </div>
    ${v15View==="candidates" ? "" : `<div class="framework-subtabs"><div class="flow-options" aria-label="调度能力">${Object.entries(v15Tabs).map(([key,label])=>`<button type="button" data-action="v15-tab" data-id="${key}" aria-pressed="${key===v15Tab}">${label}</button>`).join("")}</div><p>${descriptions[v15Tab]}</p></div>`}
    <div class="toolbar framework-toolbar">
      ${v15View==="candidates" ? "" : `${action('<img src="assets/plus.svg" class="btn-icon" alt="">新建端点规则',"v15-new","",true)}
        <div class="flow-options" aria-label="规则视图">${[["list","列表"],["calendar","甘特图"]].map(([id,label])=>`<button type="button" data-action="v15-view" data-id="${id}" aria-pressed="${v15View===id}">${label}</button>`).join("")}</div>`}
      <div class="search-group">
        ${v15View==="calendar" ? `<label class="framework-date"><span>起始日期</span><input id="v15-start" type="date" min="2000-01-01" max="2099-12-25" value="${safe(v15StartDate || nowStamp().slice(0,10))}"></label>` : ""}
        <select id="v15-target" aria-label="部署目标">${options(["",...deploymentTargets.map(t=>t.id)],v15Target,Object.fromEntries([["","全部网关"],...deploymentTargets.map(t=>[t.id,t.label])]))}</select>
        <input id="v15-search" type="search" aria-label="按规则、模型或端点搜索" placeholder="搜索规则、模型或端点" value="${safe(v15Search)}">${action("搜索","v15-search")}</div></div>
    <div id="v15-results">${v15Rows()}</div>
  </section>${core}</div>`;
}
function v15Summary(draft) {
  if (v15Tab==="context") return `Token ${draft.tokenMin.toLocaleString()} – ${draft.tokenMax ? draft.tokenMax.toLocaleString() : "无上界"}<small class="subtle">${draft.tokenCacheEnabled ? "读历史" : "独立估算"} · ${draft.responseUsageEnabled ? "写 usage" : "无响应回写"}</small>`;
  if (v15Tab==="affinity") return `${safe(draft.picker)}<small class="subtle">亲和权重 ${draft.affinityWeight.toFixed(2)} · 容差 ${draft.tolerance.toFixed(2)}</small>`;
  const enabled = draft.candidates.filter(c=>c.multimodal).length;
  return `${safe(modes[draft.scheduleMode])}<small class="subtle">${draft.types.length} 种类型 · ${enabled}/${draft.candidates.length} 个多模态端点</small>`;
}
function v15Rows() {
  const q = v15Search.toLowerCase().trim();
  const records = visible(configurations).filter(r=>r.kind==="route" && (!v15Target || r.target===v15Target) &&
    [r.id,r.current?.model,r.draft?.model,...(r.draft || r.current).candidates.map(c=>c.name)].some(v=>v?.toLowerCase().includes(q)));
  if (v15View==="calendar") return v15Calendar(records);
  if (v15View==="candidates") return v15CandidateRows(records,q);
  const rows = records.map(r=>{
    const v = r.draft || r.current;
    return `<tr><td><strong>${safe(r.id)}</strong><small class="subtle">${safe(v.model)}</small></td>
      <td>${deployment(r).label}<small class="subtle">${scopeLabel(r.province)} · ${deployment(r).hintImport ? "复用一级提示" : "端点阶段"}</small></td><td>${v15Summary(v)}</td>
      <td>${draftBadge(r)}<small class="subtle">${r.stable ? "生效版本 v"+r.stable : "待首次生效"}</small></td>
      <td>${safe(scheduleLabel(routeSchedule(v)))}</td><td><div class="candidate-tags">${v.candidates.slice(0,2).map(c=>`<span>${safe(c.name)}</span>`).join("")}${v.candidates.length>2 ? `<span>+${v.candidates.length-2}</span>` : ""}</div></td>
      <td><div class="actions">${editBtn("配置","v15-edit",r.id)} ${editBtn("版本记录","v15-history",r.id)}</div></td></tr>`;
  }).join("");
  return wrapTable(["规则 / 匹配模型","部署目标","配置摘要","生效状态","规则生效时间","端点候选","操作"],rows || noRows(7,"当前范围暂无匹配的端点规则。"));
}
function v15CandidateRows(records,q) {
  const rows = records.flatMap(record=>{
    const value=record.draft || record.current;
    return value.candidates.filter(c=>[record.id,value.model,c.name].some(text=>text.toLowerCase().includes(q))).map(c=>`<tr>
      <td><strong>${safe(c.name)}</strong><small class="subtle">${safe(value.model)} · ${safe(record.id)}</small></td>
      <td class="mono">${safe(c.cluster)}</td><td>${safe(deployment(record).label)}</td><td>${c.weight}</td>
      <td>${c.multimodal ? badge("支持多模态") : "文本"}</td><td>${c.sweet_range.some(Boolean) ? c.sweet_range.join("–") : "不限"}</td>
      <td>${editBtn("编辑候选端点","v15-edit-candidates",record.id)}</td></tr>`);
  }).join("");
  return wrapTable(["端点 / 匹配模型","目标 Cluster","部署目标","基础权重","支持能力","甜点区间","操作"],rows || noRows(7,"当前范围暂无匹配的候选端点。"));
}
function v15Calendar(records) {
  if (!records.length) return '<p class="empty">当前范围暂无匹配的端点规则。</p>';
  const first = new Date((v15StartDate || nowStamp().slice(0,10))+"T00:00:00Z");
  const days = Array.from({length:7},(_,i)=>new Date(first.getTime()+i*86400000));
  const minutes = time => Number(time.slice(0,2))*60 + Number(time.slice(3));
  const rows = records.map(record=>{
    const value = record.current || record.draft;
    const schedule = routeSchedule(value);
    const label = scheduleLabel(schedule);
    const start = minutes(schedule.start);
    const end = minutes(schedule.end) || 1440;
    return `<div class="rule-calendar-row"><div class="rule-calendar-name"><strong>${safe(record.id)}</strong><small>${safe(value.model)} · ${safe(label)}</small></div>
      ${days.map(day=>`<div class="rule-calendar-cell">${schedule.days.includes((day.getUTCDay()+6)%7) ?
        `<button type="button" data-action="v15-review" data-id="${safe(record.id)}" class="rule-calendar-bar" data-capability="${v15Tab}" data-pending="${!record.current}" style="--start:${start/14.4}%;--length:${(end-start)/14.4}%" aria-label="${safe(record.id+" · "+day.toISOString().slice(0,10)+" · "+label)}" title="${safe(label)}"><span>${safe(record.id)}</span></button>` : ""}</div>`).join("")}</div>`;
  }).join("");
  return `<div class="rule-calendar-scroll" tabindex="0" aria-label="未来七日规则窗口"><div class="rule-calendar"><div class="rule-calendar-row rule-calendar-head"><div>规则 <small>${records.length} 条</small></div>
    ${days.map(day=>`<div>${day.toISOString().slice(5,10)} ${v15Week[(day.getUTCDay()+6)%7]}<small>00:00　　12:00　　24:00</small></div>`).join("")}</div>${rows}</div></div>`;
}
function coreKeyPanel() {
  const rows = visible(configurations).filter(r=>r.kind==="core").map(r=>`<tr>
    <td>${deployment(r).label}</td><td>${r.current.enableRoutingKey ? "已启用" : "已关闭"}</td>
    <td>${safe(affinityModes[r.current.routingKeyMode])}<small class="subtle">输出 x-demo-routing-key</small></td>
    <td>${draftBadge(r)}<small class="subtle">生效版本 v${r.stable}</small></td>
    <td><div class="actions">${editBtn("配置路由键","v15-edit",r.id)} ${editBtn("版本记录","v15-history",r.id)}</div></td></tr>`).join("");
  return `<section class="panel table-panel"><header class="panel-head"><div><h2>Session ID 与路由键</h2><p>按网关配置。默认优先读取请求头中的 Session ID，并生成用于缓存亲和的内部路由键。</p></div></header>
    ${wrapTable(["部署目标","路由键","取值策略","生效状态","操作"],rows || noRows(5,"当前范围暂无 Core 网关。"))}</section>`;
}


function v15Number(label,key,value,min,max,step=1,help="") {
  return `<label class="form-field"><span>${label}</span><input type="number" name="${key}" value="${value}" min="${min}" max="${max}" step="${step}" required><small>${key}${help ? " · "+help : ""}</small></label>`;
}
function v15Text(label,key,value,help=key) {
  return `<label class="form-field"><span>${label}</span><input name="${key}" value="${safe(value)}" maxlength="220" required><small>${help}</small></label>`;
}
function v15Check(label,key,on,help="") {
  return `<label class="config-check"><input type="checkbox" name="${key}" ${on ? "checked" : ""}><span>${label}${help ? ` <small class="subtle">${help}</small>` : ""}</span></label>`;
}
const configSection = (title,body) => `<section class="block"><h3>${title}</h3>${body}</section>`;
function contextControls(c,target) {
  return configSection("上下文调度",`<div class="config-fields">
    ${v15Number("Token 下界","tokenMin",c.tokenMin,0,10000000)}
    ${v15Number("Token 上界","tokenMax",c.tokenMax,0,10000000,1,"0 表示无上界")}
    ${v15Text("低于下界标签","belowValue",c.belowValue)}
    ${v15Text("区间内标签","inRangeValue",c.inRangeValue)}
    ${v15Text("高于上界标签","aboveValue",c.aboveValue)}
    ${v15Number("每消息模板补偿","templateTokensPerMessage",c.templateTokensPerMessage,0,1024)}
    ${v15Number("BPE 字节预算","maxBpeBytes",c.maxBpeBytes,0,67108864,1,"0 表示不单独限制")}
    ${v15Number("采样大小（KB）","sampleSize",c.sampleSize,0,65536,1,"0 使用缺省 50 KB")}
    </div>`) + configSection("多轮 Token 用量缓存",`${pair("Route 响应体模式",target?.responseMode || "随部署目标")}
    ${v15Check("请求侧读取历史 Token","tokenCacheEnabled",c.tokenCacheEnabled,"tokenCacheEnabled")}
    ${v15Check("响应侧回写 usage","responseUsageEnabled",c.responseUsageEnabled,"responseUsageEnabled")}
    <small class="subtle">回写要求该网关的 EnvoyFilter 使用 STREAMED，并配置共享 Redis。</small>
    <div class="config-fields">${v15Number("缓存 TTL（秒）","cacheTtl",c.cacheTtl,1,86400)}${v15Number("最大续期深度","renewDepth",c.renewDepth,1,10000)}</div>`);
}
function affinityControls(c,target) {
  const r = target && !target.hintImport && configFor("core:"+target.id);
  return configSection("缓存亲和与端点仲裁",`
    ${r ? pair("会话路由键策略",r.current.enableRoutingKey ? affinityModes[r.current.routingKeyMode] : "已关闭") : ""}
    <div class="config-fields">
      ${selectField("Picker","picker",["weighted_score","max_score","weighted_random"],c.picker)}
      ${v15Text("粘性 Key 来源请求头","keyHeader",c.keyHeader)}
      ${v15Number("亲和保护容差","tolerance",c.tolerance,0,1,.01,"weighted_score 生效")}
      ${v15Number("亲和评分权重","affinityWeight",c.affinityWeight,0,1,.01,"scorers.affinity")}
      ${v15Number("上下文评分权重","sweetWeight",c.sweetWeight,0,1,.01,"scorers.sweet-match")}
    </div><small class="subtle">有 Key 时 weighted_score 以加权 HRW 为基准，结合评分差及容差决定是否换端点。无 Key 时以加权随机为基准，继续比较评分。</small>`);
}
function modalityControls(c) {
  return configSection("多模态识别",`${selectField("分析模式","scheduleMode",Object.keys(modes),c.scheduleMode,modes)}
    <div class="config-fields">${v15Text("文本标签值","textValue",c.textValue)}${v15Text("多模态标签值","multimodalValue",c.multimodalValue)}</div>
    <label class="form-field"><span>媒体内容类型</span><textarea name="types" rows="3" placeholder="每行一个 type">${safe(c.types.join("\n"))}</textarea><small>types · 支持按行或逗号分隔。留空表示显式空数组。</small></label>
    <small class="subtle">在同时存在评分约束时，端点多模态标记用于偏好评分。仅识别模态模式不装配 sweet-match。</small>`);
}
let candidateSequence = 0;
function candidateFields(c) {
  const i = ++candidateSequence;
  return `<fieldset class="block config-candidate" data-candidate="${i}"><legend>候选端点</legend>
    <div class="config-fields">
      ${v15Text("名称","name"+i,c.name,"candidates 的唯一键")}
      ${v15Text("目标 Cluster","cluster"+i,c.cluster,"cluster")}
      ${v15Number("基础权重","weight"+i,c.weight,0,1000000,.01,"weight")}
      ${v15Number("甜点下界","sweetMin"+i,c.sweet_range[0],0,10000000,1,"sweet_range")}
      ${v15Number("甜点上界","sweetMax"+i,c.sweet_range[1],0,10000000,1,"0 / 0 表示不声明候选甜点")}
    </div>${v15Check("支持多模态","multimodal"+i,c.multimodal,"multimodal")}
    <div>${editBtn("移除端点","v15-remove-candidate",i)}</div></fieldset>`;
}
function candidateControls(c) {
  return configSection("端点候选",`<div id="candidate-list">${c.candidates.map(candidateFields).join("")}</div>
    <div>${action("添加端点","v15-add-candidate")}</div><small class="subtle">甜点区间影响评分。新增或变更端点时，以资源目录中的 Cluster 为准。</small>`);
}
function v15Edit(record, candidatesOnly = false) {
  if (record?.pending) return v15Review(record);
  const existing = record?.draft || record?.current;
  const target = record && deployment(record);
  const error = '<p class="error" role="alert" hidden></p>';
  if (record?.kind==="core") {
    const body = configSection("Core · 会话标识",`
      ${v15Check("启用会话路由键","enableRoutingKey",existing.enableRoutingKey,"enableRoutingKey")}
      ${selectField("路由键取值策略","routingKeyMode",Object.keys(affinityModes),existing.routingKeyMode,affinityModes)}
      <small class="subtle">Core 支持 x-session-id、session-id 等请求头。生成的路由键通过 x-demo-routing-key 提供给 Route。启用时，请求体模式需为 BUFFERED。</small>`) + error;
    showDrawer("配置路由键",target.label,body,action("取消","close")+submit("保存草稿"),"v15-edit:"+record.id);
    return;
  }
  const c = existing || ruleConfig("",["example-text","example-vision"]);
  const scopes = businessScopeOptions();
  const scopeField = record ? pair("业务范围",scopeLabel(record.province)) :
    selectField("业务范围","businessScope",Object.keys(scopes),province,scopes)
      + '<small class="subtle">业务范围用于平台筛选，路由规则按最终模型匹配。</small>';
  const targetField = record ? pair("部署目标",target.label) :
    selectField("部署目标","target",deploymentTargets.map(t=>t.id),deploymentTargets[0].id,Object.fromEntries(deploymentTargets.map(t=>[t.id,t.label])));
  const info = configSection("规则匹配",`${targetField}${scopeField}${record ? "" : v15Text("规则名称","ruleName","","route.routeRules[].name")}
    ${target?.hintImport ? pair("调度提示","复用一级网关生成的标签") : ""}
    ${pair("阶段","端点 · stage: endpoint")}${v15Text("匹配最终模型","finalModel",c.model,"match.models · final_model")}`);
  if (candidatesOnly) {
    showDrawer("编辑候选端点",record.id,`<input type="hidden" name="finalModel" value="${safe(c.model)}">${candidateControls(c)}${error}`,
      action("取消","close")+submit("保存草稿"),"v15-edit:"+record.id);
    return;
  }
  const schedule=routeSchedule(c);
  const timing=configSection("规则生效时间",`<fieldset class="rule-weekdays"><legend>重复日期</legend>${v15Week.map((label,day)=>
    `<label><input type="checkbox" name="scheduleDay" value="${day}" ${schedule.days.includes(day) ? "checked" : ""}>${label}</label>`).join("")}</fieldset>
    <div class="config-fields"><label class="form-field"><span>开始时间</span><input type="time" name="scheduleStart" value="${schedule.start}" required></label>
    <label class="form-field"><span>结束时间</span><input type="time" name="scheduleEnd" value="${schedule.end}" required></label></div><small class="subtle">北京时间（UTC+8） · 结束时间 00:00 表示当天 24:00。此窗口用于原型展示。</small>`);
  const context = !record || v15Tab==="context" ? contextControls(c,target) : "";
  const affinity = !record || v15Tab==="affinity" ? affinityControls(c,target) : "";
  const modality = !record || v15Tab==="modality" ? modalityControls(c) : "";
  const candidates = v15Tab!=="affinity" || !record ? candidateControls(c) : "";
  const body = info + timing + context + affinity + modality + candidates + error;
  showDrawer(record ? "配置"+v15Tabs[v15Tab] : "新建端点规则","ExtProc Route Sidecar",body,
    action("取消","close")+submit("保存草稿"),record ? "v15-edit:"+record.id : "v15-new");
}
function updateRouteFields(previous,form,data) {
  const value = {...previous,model:data.get("finalModel").trim()};
  if (data.has("scheduleStart")) value.schedule = {days:data.getAll("scheduleDay").map(Number),start:data.get("scheduleStart"),end:data.get("scheduleEnd")};
  const updateNumbers = names => {
    for (const name of names) if (data.has(name)) value[name]=Number(data.get(name));
  };
  const updateText = names => {
    for (const name of names) if (data.has(name)) value[name]=data.get(name).trim();
  };
  updateNumbers(["tokenMin","tokenMax","maxBpeBytes","sampleSize","templateTokensPerMessage","cacheTtl","renewDepth","tolerance","affinityWeight","sweetWeight"]);
  updateText(["belowValue","inRangeValue","aboveValue","scheduleMode","textValue","multimodalValue","picker","keyHeader"]);
  if (data.has("cacheTtl")) {
    value.tokenCacheEnabled=data.has("tokenCacheEnabled");
    value.responseUsageEnabled=data.has("responseUsageEnabled");
  }
  if (data.has("types")) value.types = [...new Set(data.get("types").split(/[,，\n]/).map(t=>t.trim()).filter(Boolean))];
  if (form.querySelector("#candidate-list")) {
    value.candidates=[...form.querySelectorAll("[data-candidate]")].map(field=>{
      const i = field.dataset.candidate;
      return {
        name:data.get("name"+i).trim(),cluster:data.get("cluster"+i).trim(),weight:Number(data.get("weight"+i)),
        sweet_range:[Number(data.get("sweetMin"+i)),Number(data.get("sweetMax"+i))],multimodal:data.has("multimodal"+i),
      };
    });
  }
  return value;
}
function validateRouteConfig(record,c) {
  if (!c.model) return "请填写匹配的最终模型。";
  const schedule=routeSchedule(c);
  if (!schedule.days.length || (schedule.end!=="00:00" && schedule.end<=schedule.start)) return "请选择重复日期，结束时间须晚于开始时间。";
  if (configurations.some(r=>r!==record && r.kind==="route" && deployment(r).id===deployment(record).id &&
      [r.current?.model,r.draft?.model].includes(c.model))) return "该网关存在相同最终模型规则，请编辑已有规则。";
  if (c.tokenMax && c.tokenMax<c.tokenMin) return "Token 上界应大于或等于下界。";
  if (![c.belowValue,c.inRangeValue,c.aboveValue,c.textValue,c.multimodalValue].every(Boolean)) return "调度标签不能为空。";
  if (c.responseUsageEnabled && deployment(record).responseMode!=="STREAMED") return "响应回写要求 EnvoyFilter 响应体模式为 STREAMED。";
  if (!/^[a-z0-9!#$%&'*+.^_|~-]+$/.test(c.keyHeader)) return "粘性 Key 请求头应使用有效的小写 HTTP 字段名。";
  if (!c.candidates.length || c.candidates.length>32) return "请配置 1–32 个候选端点。";
  if (c.candidates.some(item=>!item.name || !item.cluster || item.sweet_range[1]<item.sweet_range[0])) return "请补全端点名称、Cluster，并核对甜点区间。";
  if (new Set(c.candidates.map(item=>item.name)).size!==c.candidates.length) return "候选端点名称必须唯一。";
  if (!c.candidates.some(item=>item.weight>0)) return "至少需要一个基础权重大于 0 的候选端点。";
  return "";
}
function configPayload(record,value) {
  if (record.kind==="core") return {stats:{modelMapper:{...value}}};
  const lengthKeys = ["scheduleMode","tokenMin","tokenMax","belowValue","inRangeValue","aboveValue",
    "templateTokensPerMessage","maxBpeBytes","sampleSize","tokenCacheEnabled","responseUsageEnabled","cacheTtl","renewDepth",
    "textValue","multimodalValue","types"];
  const length = Object.fromEntries(lengthKeys.map(k=>[k,value[k]]));
  const hintImport = deployment(record).hintImport;
  if (hintImport) length.trigger={hintLabels:true};
  const scorers = [];
  if (value.affinityWeight>0) scorers.push({name:"affinity",weight:value.affinityWeight});
  if (value.scheduleMode!=="modality-only" && value.sweetWeight>0) scorers.push({name:"sweet-match",weight:value.sweetWeight});
  const picker = {type:value.picker,keyHeader:value.keyHeader};
  if (value.picker==="weighted_score") picker.tolerance=value.tolerance;
  const candidates = Object.fromEntries(value.candidates.map(({name,...config})=>[name,config]));
  return {route:{routeRules:[{
    name:record.id,stage:"endpoint",match:{models:[value.model]},
    override:{pipeline:{advisors:["length"],filters:[...(value.tokenCacheEnabled ? ["length-capability"] : []),"healthy"],scorers,picker,decider:{hintImport}},
      plugins:{length},candidates},
  }]}};
}
const preview = (record,value,style="") => value
  ? `<pre class="config-preview ${style}">${safe(JSON.stringify(configPayload(record,value),null,2))}</pre>`
  : '<p class="subtle">该规则暂无已生效版本。</p>';
function changeSummary(record) {
  const old = record.current;
  const draft = record.draft;
  if (!old) return "新增端点规则";
  return Object.keys(draft).filter(k=>JSON.stringify(old[k])!==JSON.stringify(draft[k])).join("、") || "配置内容一致";
}
function v15Review(record) {
  const target=deployment(record);
  const pending=record.pending;
  const before=record.current;
  const changes=record.draft;
  const body = configSection("发布影响范围",`${pair("部署目标",target.label)}
    ${pair("当前生效版本",record.stable ? "v"+record.stable : "无")}
    ${pair("变更状态",draftBadge(record))}
    ${record.kind==="route" ? pair("规则窗口 · 北京时间",safe(scheduleLabel(routeSchedule(changes || before)))) : ""}
    ${changes ? pair("变更字段",safe(changeSummary(record))) : ""}
    <small class="subtle">原型模拟网关加载回执。配置预览展示此条规则的字段，发布到真实环境前应对完整 ConfigMap 运行 configlint。</small>`)
    + (changes ? configSection("待发布配置",preview(record,changes,"change-after")) : "")
    + configSection("当前生效配置",preview(record,before,changes ? "change-before" : ""));
  let buttons = action("关闭","close");
  if (pending?.status==="调度生效失败") buttons += action("重试加载","v15-retry",record.id,true);
  else if (pending) buttons += action("模拟加载失败","v15-reject",record.id)+action("模拟加载成功","v15-accept",record.id,true);
  else if (changes) buttons += action("继续编辑","v15-edit",record.id)+action("模拟提交发布","v15-publish",record.id,true);
  showDrawer("配置预览与发布",record.id,body,buttons);
}
function v15History(record) {
  const entries = record.history.map(item=>`<div class="block">${pair("版本","v"+item.version)}
    ${pair("变更时间",item.at)}<div class="actions">${editBtn("查看版本","v15-view-version",record.id+"@"+item.version)}
    ${record.pending ? "" : editBtn("基于此版本回滚","v15-rollback",record.id+"@"+item.version)}</div></div>`).join("");
  const body = configSection("版本状态",`${pair("当前版本",record.stable ? "v"+record.stable : "未发布")}${pair("变更状态",draftBadge(record))}`)
    + `<div class="config-history">${entries || '<p class="subtle">暂时没有可回滚的历史版本。</p>'}</div>`;
  showDrawer("版本记录",record.id,body,action("关闭","close")+action("查看配置","v15-review",record.id,true));
}
function schedulerEvent(record,kind,status,reason) {
  return addEvent({province:record.province,model:record.id,kind,status,reason,framework:true});
}
function onFrameworkSubmit(type,id,form,data) {
  const stored = configFor(id);
  let record=stored;
  if (type==="v15-new") {
    const name=data.get("ruleName").trim();
    const target=deploymentTargets.find(t=>t.id===data.get("target"));
    const scope=data.get("businessScope");
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/.test(name) || configFor(name)) return formError(form,"请填写唯一的规则名称，可使用字母、数字、点、下划线和连字符。");
    if (!target) return formError(form,"请先选择部署网关。");
    if (!Object.hasOwn(businessScopeOptions(),scope)) return formError(form,"请选择有效的业务范围。");
    record={id:name,kind:"route",province:scope,target:target.id,stable:0,current:null,history:[]};
  }
  const value = record.kind==="core"
    ? {enableRoutingKey:data.has("enableRoutingKey"),routingKeyMode:data.get("routingKeyMode")}
    : updateRouteFields(record.draft || record.current,form,data);
  const error=record.kind==="route" ? validateRouteConfig(record,value) : "";
  if (error) return formError(form,error);
  if (!stored) configurations.push(record);
  record.draft=value;
  render();
  v15Review(record);
}
function onFrameworkAction(op,id) {
  if (op==="v15-flow-display") {
    flowDisplay=id;
    render();
    main.querySelector(`[aria-label="展示视图"] [data-id="${id}"]`)?.focus();
    return;
  }
  if (op==="v15-flow-pause") {
    flowPaused=!flowPaused;
    render();
    main.querySelector('[data-action="v15-flow-pause"]')?.focus();
    return;
  }
  if (op==="v15-flow") {
    flowView=id;
    render();
    main.querySelector(`[data-action="v15-flow"][data-id="${id}"]`)?.focus();
    return;
  }
  if (op==="v15-tab") {
    v15Tab=id;
    v15Search="";
    render();
    main.querySelector(`[data-action="v15-tab"][data-id="${id}"]`)?.focus();
    return;
  }
  if (op==="v15-view") {
    v15View=id;
    render();
    main.querySelector(`[data-action="v15-view"][data-id="${id}"]`)?.focus();
    return;
  }
  if (op==="v15-search") {
    v15Search=document.querySelector("#v15-search").value;
    document.querySelector("#v15-results").innerHTML=v15Rows();
    return;
  }
  if (op==="v15-new") return v15Edit();
  if (op==="v15-add-candidate") {
    const list=dialog.querySelector("#candidate-list");
    if (list.children.length>=32) return formError(list.closest("form"),"候选端点最多 32 个。");
    list.insertAdjacentHTML("beforeend",candidateFields(demoCandidate("",[0,0],false,1)));
    const last=list.lastElementChild;
    last.querySelector("input").focus();
    return;
  }
  if (op==="v15-remove-candidate") {
    dialog.querySelector(`[data-candidate="${id}"]`)?.remove();
    dialog.querySelector('[data-action="v15-add-candidate"]')?.focus();
    return;
  }
  const [key,version]=id.split("@");
  const record=configFor(key);
  if (!record) return;
  if (op==="v15-edit") return v15Edit(record);
  if (op==="v15-edit-candidates") return v15Edit(record,true);
  if (op==="v15-review") return v15Review(record);
  if (op==="v15-history") return v15History(record);
  if (op==="v15-view-version" || op==="v15-rollback") {
    const item=record.history.find(entry=>entry.version===Number(version));
    if (op==="v15-view-version") return showDrawer("历史版本","v"+item.version,preview(record,item.value),action("返回版本记录","v15-history",record.id));
    if (record.pending) return v15Review(record);
    const error=record.kind==="route" ? validateRouteConfig(record,item.value) : "";
    if (error) return showDrawer("回滚校验",record.id,configSection("历史配置校验",safe(error)),action("返回版本记录","v15-history",record.id));
    record.draft=structuredClone(item.value);
    render();
    return v15Review(record);
  }
  if (op==="v15-publish" && record.draft && !record.pending) {
    const error=record.kind==="route" ? validateRouteConfig(record,record.draft) : "";
    if (error) return showDrawer("发布校验",record.id,configSection("配置校验",safe(error)),action("返回配置","v15-edit",record.id));
    const status="待调度生效";
    const event=schedulerEvent(record,schedulerTitle+"发布",status,"提交版本 v"+(record.stable+1)+"，等待网关加载回执。");
    record.pending={status,event:event.id};
  } else if (record.pending) {
    const event=byEvent(record.pending.event);
    if (op==="v15-accept") {
      if (record.current) record.history.unshift({version:record.stable,value:record.current,at:nowStamp()});
      record.stable+=1;
      record.current=record.draft;
      delete record.draft;
      delete record.pending;
      event.status="调度已生效";
      event.reason="网关已确认加载版本 v"+record.stable+"。";
    } else if (op==="v15-reject") {
      record.pending.status=event.status="调度生效失败";
      event.reason="模拟网关加载失败，当前生效版本继续服务。";
    } else if (op==="v15-retry") {
      record.pending.status=event.status="待调度生效";
      event.reason="已重新提交配置，等待网关加载回执。";
    }
  }
  render();
  v15Review(record);
}
document.addEventListener("keydown",event=>{
  if (event.key==="Enter" && event.target.id==="v15-search") {
    event.preventDefault();
    onFrameworkAction("v15-search","");
  }
});
document.addEventListener("change",event=>{
  const {id,value}=event.target;
  if (id==="v15-target") v15Target=value;
  else if (id==="v15-start" && event.target.validity.valid) v15StartDate=value;
  else return;
  document.querySelector("#v15-results").innerHTML=v15Rows();
});

