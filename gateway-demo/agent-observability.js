const observedAgentFixtures = [
  {id:"codex", name:"Codex", icon:"codex.webp", identity:"客户端标识", fixtureGroup:0, sessionCounts:[7,5,6]},
  {id:"claude", name:"Claude Code", icon:"claude.webp", identity:"客户端标识", fixtureGroup:1, sessionCounts:[6,5,4]},
  {id:"harness", name:"DeepSeek Harness", icon:"harness.webp", identity:"客户端标识", fixtureGroup:2, sessionCounts:[5,4,5]},
  {id:"openclaw", name:"OpenClaw", icon:"openclaw.webp", identity:"登记应用", fixtureGroup:3, sessionCounts:[4,3,4]},
  {id:"hermes", name:"Hermes Agent", icon:"hermes.webp", identity:"登记应用", fixtureGroup:4, sessionCounts:[4,5,3]},
  {id:"bailian", name:"百炼", mark:"百", identity:"登记应用", fixtureGroup:5, sessionCounts:[2,3,2]},
  {id:"dify", name:"Dify", icon:"dify.webp", identity:"登记应用", fixtureGroup:6, sessionCounts:[5,6,4]},
  // Group 7 is retired along with its sample Session and Trace IDs.
  {id:"opencode", name:"OpenCode", icon:"opencode.webp", identity:"客户端标识", fixtureGroup:8, sessionCounts:[6,4,5]},
  {id:"pi-agent", name:"PiAgent", icon:"pi.webp", identity:"客户端标识", fixtureGroup:9, sessionCounts:[3,2,4]},
  {id:"mobile-demo", name:"移动助手", mark:"移", identity:"登记应用", fixtureGroup:10, sessionCounts:[6,5,4], sampleEntry:"移动套餐"},
];
const observationGeneralEntries = ["Token 套餐","按量","资源包","编程套餐"];
const observationEntryNames = [...observationGeneralEntries,"移动套餐"];
const observationModelNames = ["demo-language-pro","demo-language-fast","demo-vision-fast","demo-vision-plus"];
const observationModelIcons = {
  "demo-language-pro":"language.svg","demo-language-fast":"language.svg",
  "demo-vision-fast":"vision.svg","demo-vision-plus":"vision.svg",
};
const observedCustomers = Array.from({length:24},(_,i)=>"示例客户 "+String(i+1).padStart(2,"0")).map((name,index)=>({
  id:`cust-demo-${String(index+1).padStart(2,"0")}`,name,province:["区域 A","区域 B","区域 C"][index%3],
  type:index%4===2 ? "互联网客户" : "政企集团客户",userId:`usr-demo-${1001+index}`,credential:`key-***${110+index}`,
}));
const observationCustomer = id => observedCustomers.find(item=>item.id===id);
const observationCustomerName = id => observationCustomer(id)?.name || "未识别客户";
const observationRegistryKey = "raspberrysun.gateway-demo.agents.v1";
const observedAgents = [...observedAgentFixtures];
for (const entry of readObservationRegistry()) {
  const existing=observedAgents.findIndex(agent=>agent.id===entry.id);
  if (existing<0) observedAgents.push(entry);
  else observedAgents[existing]={...observedAgents[existing],...entry};
}
function readObservationRegistry() {
  try {
    const entries = JSON.parse(localStorage.getItem(observationRegistryKey) || "[]");
    return Array.isArray(entries) ? entries.filter(entry=>entry?.editable===true && typeof entry.id==="string" &&
      typeof entry.name==="string").map(entry=>({...entry,identity:"登记应用",
        customers:Array.isArray(entry.customers) ? entry.customers.filter(observationCustomer) : [],
        models:Array.isArray(entry.models) ? entry.models.filter(model=>observationModelNames.includes(model)) : [],
      })) : [];
  } catch {
    return [];
  }
}
const observationDays = ["2026-12-01","2026-11-30","2026-11-29"];
const observationLatestDay = observationDays[0];
const observationEarliestDay = observationDays.at(-1);
const observationShiftDay = (date,days) => new Date(Date.parse(date)+days*86400000).toISOString().slice(0,10);
const observationDateLabel = (start,end) => end && end!==start ? start+" 至 "+end : start;
const observedTasks = ["排查任务超时","整理接口变更","验证运行日志","整理回归结果","梳理数据校验规则","核对接口返回","汇总测试记录"];
const observationOffPeakHours = new Map([
  ["codex",[0,20]],["claude",[1,21]],["harness",[2]],["openclaw",[3]],
  ["hermes",[4,22]],["bailian",[5]],["dify",[6]],["opencode",[7,23]],["mobile-demo",[6,22]],
]);
const observationState = {date:observationLatestDay,dateEnd:"",agent:"",customer:"",entry:"",model:"",keyword:"",userId:"",errors:false,
  sort:"start",dimension:"agent",trendDimension:"agent",trendAgent:"",topologyModel:"",topologyEntry:"",session:"",turn:1,turnOrder:"sequence"};
const observedSessions = observationDays.flatMap((date, day) => observedAgentFixtures.flatMap(({id:agentId,fixtureGroup:group,sessionCounts,sampleEntry}) => {
  const initialTasks=observedTasks.slice(0,sessionCounts[day]);
  const offPeakHours=observationOffPeakHours.get(agentId) || [];
  const tasks=initialTasks.concat(offPeakHours.map(()=>"核对运行状态"));
  return tasks.map((task, index) => {
    const offPeakHour=offPeakHours[index-initialTasks.length];
    const offPeak=offPeakHour!==undefined;
    const seed = group*9 + index*3 + day*5;
    const customerIndex = (group*3+index)%observedCustomers.length;
    const customer = observedCustomers[customerIndex];
    const entry = sampleEntry || observationGeneralEntries[(customerIndex+day+Math.floor(group/4))%observationGeneralEntries.length];
    const usageFactor = day===0 ? (customerIndex%2===0 ? 1.8 : .6) : day===1 ? 1 : (customerIndex%3===0 ? 1.28 : .84);
    const turnCount = offPeak ? 3+(offPeakHour+group+day)%3 : 2+seed%4;
    const turns = Array.from({length:turnCount}, (_, turn) => {
      const callCount = 2+((seed+turn)%3);
      const firstThrottled = !offPeak && seed+turn>0 && (seed+turn)%11===0;
      const calls = Array.from({length:callCount}, (_, step) => {
        const n = seed+turn*5+step*7;
        const status = step===0 && firstThrottled ? 429 : 200;
        const input = status===200 ? Math.round((6800+(n%17)*2100)*(n%13===0 ? 4 : 1)*usageFactor*(offPeak ? .85 : 1)) : 0;
        const cached = Math.round(input*((n%8)/10));
        const output = status===200 ? 420+(n%11)*127 : 0;
        const duration = status===200 ? 2100+(n%16)*685+(n%17===0 ? 19700 : 0) : 680+n%9*76;
        const fallback = step===1 && firstThrottled || step===2 && (seed+turn)%5===0;
        const toolCount = status===200 && step<callCount-1 ? 1+(n%3===0 ? 1 : 0) : 0;
        const model = observationModelNames[(customerIndex+turn+step*(day+1)+day)%observationModelNames.length];
        return {id:`call-${day+1}${group+1}${index+1}${turn+1}${step+1}`, model,entry,
          requestModel:n%9===0 ? "auto" : model,
          input,cached,output,duration,ttft:status===200 ? 220+n%14*88+(duration>20000 ? 980 : 0) : null,
          status,fallback,toolCount,finish:status===200 ? (toolCount ? "tool_calls" : "stop") : "HTTP 429",
          credits:Math.round(((input-cached*.75)+output*4)/(model==="demo-language-pro" ? 4400 : 6200))/10};
      });
      return {id:turn+1,tools:calls.reduce((total,call)=>total+call.toolCount,0),calls,
        duration:calls.reduce((total, call)=>total+call.duration, 0)+3500+(seed+turn*8)%23*1350};
    });
    const hour = offPeakHour ?? (8+(seed+group*2)%12);
    const minute = (seed*7+12)%(offPeak ? 45 : 60);
    return {id:`sess-${date.slice(5).replace("-","")}-${group+1}0${index+1}`,task,agent:agentId,date,
      userId:customer.userId,
      province:customer.province, customer:customer.id,
      hour,minute,start:`${String(hour).padStart(2,"0")}:${String(minute).padStart(2,"0")}`,turns,
      duration:turns.reduce((total, turn)=>total+turn.duration, 0)+2400+(seed%8)*4300,
      sessionSource:agentId==="claude" ? "x-demo-session-id" : agentId==="codex" ? "session-id"
        : agentId==="harness" ? "x-demo-session-id" : "x-session-id"};
  });
}));
const observationNumber = new Intl.NumberFormat("zh-CN");
const observationFormat = value => observationNumber.format(value);
const observationShort = value => value>=10000 ? (value/10000).toFixed(1)+" 万" : observationFormat(value);
const observationDuration = ms => ms==null ? "—" : ms<1000 ? ms+" ms" : ms<60000 ? (ms/1000).toFixed(2)+" s" : `${Math.floor(ms/60000)} 分 ${Math.floor(ms/1000)%60} 秒`;
const observationRatio = (part,total) => total ? (100*part/total).toFixed(1)+"%" : "—";
const observationAgent = id => observedAgents.find(agent=>agent.id===id);
const allObservationAgents = {name:"全部 Agent",mark:"∗"};
function observationAgentMark(agent) {
  return agent.icon ? `<img class="obs-agent-mark" width="24" height="24" src="assets/agents/${safe(agent.icon)}" alt="">`
    : `<span class="obs-agent-mark obs-agent-letter ${agent.id==="bailian" ? "obs-agent-mark--bailian" : ""}" aria-hidden="true">${safe(agent.mark || Array.from(agent.name)[0])}</span>`;
}
const observationAgentLabel = agent => `<span class="obs-agent-label">${observationAgentMark(agent)}<span>${safe(agent.name)}</span></span>`;
function observationModelLabel(model) {
  const icon=observationModelIcons[model];
  return `<span class="obs-model-label">${icon ? `<img src="assets/models/${icon}" width="20" height="20" alt="">` :
    '<span class="obs-model-fallback" aria-hidden="true">M</span>'}<span>${safe(model)}</span></span>`;
}
const observationCalls = session => session.turns.flatMap(turn=>turn.calls);
const observationLoopId = (session,turn) => `loop-${session.id.slice(5)}-t${turn.id}`;
const observationLoopStatus = turn => turn.calls.at(-1).status>=400 ? "失败" :
  turn.calls.some(call=>call.status>=400) ? "重试后完成" : "已完成";
const observationSessionEntries = session => [...new Set(observationCalls(session).map(call=>call.entry))].join("、");
const observationToolTime = turn =>
  Math.floor((turn.duration-turn.calls.reduce((total,call)=>total+call.duration,0))/Math.max(1,turn.tools));
const observationMetric = calls => calls.reduce((total,call)=>{
  total.input += call.input;
  total.cached += call.cached;
  total.output += call.output;
  total.tokens += call.input+call.output;
  total.credits += call.credits;
  total.errors += Number(call.status>=400);
  total.fallbacks += Number(call.fallback);
  total.modelTime += call.duration;
  return total;
},{input:0,cached:0,output:0,tokens:0,credits:0,errors:0,fallbacks:0,modelTime:0});
function observationPercentile(values, rank) {
  const sorted = [...values].sort((a,b)=>a-b);
  return sorted[Math.ceil(sorted.length*rank)-1];
}
const observationBeads = value => value.toFixed(1);
function observationMatchedCalls(calls) {
  const {entry,model,errors}=observationState;
  return calls.filter(call=>(!model || call.model===model) &&
    (!entry || call.entry===entry) && (!errors || call.status>=400));
}
const observationHasCallFilter = () => Boolean(observationState.entry || observationState.model || observationState.errors);
function observationScope(applySessionFilters=false,date=observationState.date,dateEnd=observationState.dateEnd || date) {
  const {agent,customer,keyword,userId} = observationState;
  return visible(observedSessions).filter(session=>session.date>=date && session.date<=dateEnd && (!agent || session.agent===agent)
    && (!applySessionFilters || (!customer || session.customer===customer) &&
        observationMatchedCalls(observationCalls(session)).length>0 &&
        (!userId || session.userId===userId) &&
        (!keyword || [session.id,...session.turns.map(turn=>observationLoopId(session,turn))]
          .some(value=>value.toLowerCase().includes(keyword.toLowerCase())))));
}
function observationSelect(name, label, options, value) {
  return `<label class="obs-filter"><span>${label}</span><select name="${name}" aria-label="${label}">${options.map(([key,text])=>`<option value="${safe(key)}" ${key===value ? "selected" : ""}>${safe(text)}</option>`).join("")}</select></label>`;
}
function observationAgentPicker(value) {
  const option = item => `<button type="button" data-action="agent-pick" data-id="${safe(item.id || "")}" aria-pressed="${(item.id || "")===value}">${observationAgentLabel(item)}</button>`;
  const section = (label,items) => items.length ? `<div class="obs-picker-section"><small>${label}</small>${items.map(option).join("")}</div>` : "";
  const options = option(allObservationAgents)
    + section("主流 Agent",observedAgents.filter(agent=>!agent.editable))
    + section("自定义 Agent",observedAgents.filter(agent=>agent.editable));
  return `<div class="obs-filter obs-picker-field"><span>Agent</span><details class="obs-picker">
    <summary aria-label="选择 Agent：${safe((observationAgent(value) || allObservationAgents).name)}">${observationAgentLabel(observationAgent(value) || allObservationAgents)}</summary>
    <div class="obs-picker-options" role="group" aria-label="Agent 筛选选项">${options}</div>
    <input type="hidden" name="agent" value="${safe(value)}"></details></div>`;
}
function observationCalendarBody(start,end,month,anchor="") {
  const first=new Date(month+"-01T00:00:00Z");
  const gridStart=observationShiftDay(month+"-01",-first.getUTCDay());
  const monthLabel=new Intl.DateTimeFormat("zh-CN",{year:"numeric",month:"long",timeZone:"UTC"}).format(first);
  const navigation=(delta,label,mark)=>{
    const target=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+delta,1)).toISOString().slice(0,7);
    const disabled=target<observationEarliestDay.slice(0,7) || target>observationLatestDay.slice(0,7);
    return `<button type="button" data-action="agent-calendar-month" data-id="${target}" aria-label="${label}" ${disabled ? "disabled" : ""}>${mark}</button>`;
  };
  const days=Array.from({length:42},(_,index)=>{
    const day=observationShiftDay(gridStart,index);
    const edge=day===start || day===end;
    const enabled=day.startsWith(month) && observationDays.includes(day);
    const selected=enabled && (edge || Boolean(end && day>start && day<end));
    return `<button type="button" data-action="agent-calendar-day" data-id="${day}" aria-label="${day}"
      aria-pressed="${selected}" ${enabled && edge ? 'class="obs-calendar-edge"' : ""} ${enabled ? "" : "disabled"}>${Number(day.slice(-2))}</button>`;
  }).join("");
  return `<div class="obs-calendar-head">${navigation(-12,"上一年","«")}${navigation(-1,"上个月","‹")}
    <strong aria-live="polite">${monthLabel}</strong>${navigation(1,"下个月","›")}${navigation(12,"下一年","»")}</div>
    <div class="obs-calendar-days"><div class="obs-calendar-week" aria-hidden="true">${[..."日一二三四五六"].map(day=>`<span>${day}</span>`).join("")}</div>
    <div class="obs-calendar-grid">${days}</div></div>
    <p class="obs-calendar-note">${anchor ? "请选择结束日期" : "可选示例日期 "+observationDateLabel(observationEarliestDay,observationLatestDay)}</p>`;
}
function observationDateFilter(start,end) {
  const mode=end ? "range" : "day";
  const label=observationDateLabel(start,end);
  const month=start.slice(0,7);
  return `<div class="obs-filter obs-date-field" data-mode="${mode}" data-month="${month}">
    <span>统计日期</span><div class="obs-date-controls"><div class="flow-options obs-date-modes" aria-label="日期筛选方式">
      ${[["day","按日"],["range","时间范围"]].map(([id,name])=>`<button type="button" data-action="agent-calendar-mode"
        data-id="${id}" aria-pressed="${id===mode}">${name}</button>`).join("")}</div>
    <details class="obs-calendar"><summary aria-label="选择统计日期，${label}"><span>${label}</span><i aria-hidden="true"></i></summary>
    <div class="obs-calendar-popover" aria-label="统计日期日历">${observationCalendarBody(start,end,month)}</div></details></div>
    <input type="hidden" name="date" value="${start}"><input type="hidden" name="dateEnd" value="${end}">
  </div>`;
}
function observationFilters() {
  const {date,dateEnd,agent,customer,entry,model,keyword,userId,errors} = observationState;
  const inList = page==="agent-sessions";
  const actions=`<div class="obs-filter-actions"><button class="btn primary" type="submit">查询</button>${action("重置","agent-reset")}</div>
    <span class="obs-clock">北京时间（UTC+8）</span>`;
  return `<form class="panel obs-toolbar" id="agent-filters"><div class="obs-filter-row">
    ${observationDateFilter(date,dateEnd)}
    ${observationAgentPicker(agent)}
    ${inList ? observationSelect("customer","客户",[["","全部客户"],...observedCustomers.map(item=>[item.id,item.name])],customer)
      + observationSelect("entry","调用入口",[["","全部入口"],...observationEntryNames.map(value=>[value,value])],entry)
      + observationSelect("model","命中模型",[["","全部模型"],...observationModelNames.map(value=>[value,value])],model) : actions}</div>
    ${inList ? `<div class="obs-filter-row obs-filter-row--trace"><label class="obs-filter obs-user-filter"><span>用户 ID</span><input type="search" name="userId" placeholder="例如 usr-demo-1001" value="${safe(userId)}"></label>
        <label class="obs-filter obs-query"><span>会话或 Trace</span><input type="search" name="keyword" placeholder="Session ID / Trace ID" value="${safe(keyword)}"></label>
        ${observationSelect("errors","调用结果",[["","全部"],["yes","含失败调用"]],errors ? "yes" : "")}${actions}</div>` : ""}</form>`;
}
function observationHeader(title, copy, buttons="") {
  return `<header class="heading obs-heading"><div><h1 tabindex="-1" id="page-title">${title}</h1><p>${copy}</p></div><div class="actions">${buttons}</div></header>`;
}
function observationJourney() {
  const {agent,model,date,dateEnd,sort}=observationState;
  const scope=province==="all" ? "全局（全部区域）" : scopeLabel(province);
  const current=page==="agent-usage" ? "identity" : "sessions";
  const modelName=page!=="agent-usage" && model ? observationModelLabel(model) : "请求占比 · Token 占比";
  const steps=[
    ["identity","Agent 识别与归属",agent ? observationAgentLabel(observationAgent(agent)) : "全部 Agent"],
    ["models","模型使用结构",modelName],
    ["sessions","会话分析",page==="agent-detail" ? "轮次 · 模型调用 · Agent Loop"
      : page==="agent-sessions" && sort==="tokens" ? "高消耗会话"
      : page==="agent-sessions" && sort==="duration" ? "长耗时会话" : "高消耗 · 长耗时"],
  ];
  return `<nav class="obs-journey" aria-label="Agent 用量分析路径">
    ${steps.map(([id,label,detail])=>`<button type="button" data-action="agent-jump" data-id="${id}"
      ${id===current ? 'aria-current="step"' : ""}><strong>${label}</strong><small>${detail}</small></button>`).join("")}
    <span class="obs-journey-scope">${observationDateLabel(date,dateEnd)} · ${scope}</span></nav>`;
}
function observationKpis(items) {
  return `<dl class="kpis obs-kpis" style="--obs-count:${items.length}">${items.map(([label,value,hint])=>
    `<div class="kpi"><dt>${label}</dt><dd>${value}</dd><small>${hint}</small></div>`).join("")}</dl>`;
}
function observationPanel(title, hint, body, tools="", extra="") {
  return `<section class="panel ${extra}"><header class="panel-head"><div><h2>${title}</h2>${hint ? `<p>${hint}</p>` : ""}</div>${tools}</header>${body}</section>`;
}
function observationGroups(sessions, dimension) {
  const groups = new Map();
  for (const session of sessions) for (const call of observationCalls(session)) {
    const id = dimension==="agent" ? session.agent : dimension==="customer" ? session.customer
      : dimension==="entry" ? call.entry : call.model;
    if (!groups.has(id)) groups.set(id,[]);
    groups.get(id).push(call);
  }
  return [...groups].map(([id,calls])=>({id,count:calls.length,...observationMetric(calls)})).sort((a,b)=>b.tokens-a.tokens);
}
const observationEmpty = (message="当前筛选范围暂无观测记录。") => `<p class="empty">${message}</p>`;
const observationDefaultChartColor = "#0288ff";
const observationAgentColors = new Map([
  ["codex",observationDefaultChartColor],["claude","#0bc3a0"],["harness","#ffbb27"],
  ["openclaw","#7c68ee"],["hermes","#ff69b4"],["bailian","#9bcd33"],
  ["dify","#ff7f42"],["opencode","#308a57"],["pi-agent","#800180"],
  ["mobile-demo","#4782b4"],
]);
const observationAgentColor = id => observationAgentColors.get(id) || observationDefaultChartColor;
const observationTokenParts = [
  {name:"未缓存输入",color:observationDefaultChartColor,value:point=>point.input-point.cached},
  {name:"缓存输入",color:"#0bc3a0",value:point=>point.cached},
  {name:"输出",color:"#ffbb27",value:point=>point.output},
];
function observationTrendBuckets(sessions,days) {
  const multipleDays=days.length>1;
  const labels=multipleDays ? days : Array.from({length:24},(_,hour)=>String(hour).padStart(2,"0")+":00");
  const buckets=labels.map(label=>({label,agents:new Map()}));
  for (const session of sessions) {
    let start = session.hour*3600000+session.minute*60000;
    for (const turn of session.turns) {
      let callStart = start;
      const toolTime = observationToolTime(turn);
      for (const call of turn.calls) {
        const hour=Math.floor(callStart/3600000);
        const day=hour<24 ? session.date : observationShiftDay(session.date,Math.floor(hour/24));
        const index=multipleDays ? days.indexOf(day) : day===days[0] ? hour : -1;
        const bucket=buckets[index];
        if (bucket) {
          if (!bucket.agents.has(session.agent)) bucket.agents.set(session.agent,[]);
          bucket.agents.get(session.agent).push(call);
        }
        callStart += call.duration+call.toolCount*toolTime;
      }
      start += turn.duration;
    }
  }
  return buckets;
}
function observationPlotAxis(values) {
  const peak=Math.max(1,...values);
  const magnitude=Math.max(1,10**Math.floor(Math.log10(peak/4)));
  const step=magnitude*Math.ceil(peak/4/magnitude);
  const ceiling=4*step;
  const ticks=Array.from({length:5},(_,index)=>`<span>${observationShort((4-index)*step).replace(".0 万"," 万")}</span>`).join("");
  return {ticks,y:value=>100*(1-value/ceiling)};
}
function observationPlot(points,multipleDays) {
  const tokens=observationPlotAxis(points.map(point=>point.tokens));
  const calls=observationPlotAxis(points.map(point=>point.calls));
  const callsLine=points.map((point,index)=>[(index+.5)*100/points.length,calls.y(point.calls)]);
  const vertices=(list,offset=0)=>list.map(([x,top])=>`${x}% ${Math.min(100,Math.max(0,top+offset))}%`).join(", ");
  const line=(className,halfWidth)=>`<span class="${className}" aria-hidden="true"
    style="clip-path:polygon(${vertices(callsLine,-halfWidth)}, ${vertices([...callsLine].reverse(),halfWidth)})"></span>`;
  const slots=points.map((point,index)=>{
    const summary=`${point.label} · ${observationFormat(point.tokens)} Token · ${observationFormat(point.calls)} 次模型调用`;
    const details=point.segments.map(part=>`${part.name}  ${observationFormat(part.value)} Token`).join("\n");
    return `<button type="button" class="obs-plot-slot" data-bucket="${index}" data-summary="${safe(summary)}" aria-label="${safe(summary)}"
      title="${safe([summary,details].filter(Boolean).join("\n"))}">
      <span class="obs-plot-bar" aria-hidden="true" style="height:${100-tokens.y(point.tokens)}%">${point.segments.map(part=>
        `<i style="flex:${part.value};background:${part.color}"></i>`).join("")}</span>
      <i class="obs-plot-dot" aria-hidden="true" style="top:${calls.y(point.calls)}%"></i>
    </button>`;
  }).join("");
  const times=points.map(point=>`<span>${multipleDays ? point.label.slice(5) : point.label}</span>`).join("");
  return `<div class="obs-plot-scroll"><div class="obs-plot${multipleDays ? " obs-plot--days" : ""}" style="--obs-ticks:${points.length}">
    <span class="obs-plot-unit">Token</span><span class="obs-plot-unit obs-plot-unit--calls">调用次数</span>
    <div class="obs-plot-scale" aria-hidden="true">${tokens.ticks}</div>
    <div class="obs-plot-track" role="group" aria-label="Token 用量与模型调用次数">
      <div class="obs-plot-slots">${slots}</div>${line("obs-plot-line-halo",1.05)}${line("obs-plot-line",.52)}
    </div>
    <div class="obs-plot-scale obs-plot-scale--calls" aria-hidden="true">${calls.ticks}</div>
    <div class="obs-plot-times" aria-hidden="true">${times}</div></div></div>`;
}
function observationTrendDetails(points,multipleDays) {
  const rows=points.map((point,index)=>{
    const interval=multipleDays ? point.label : `${point.label}–${String(index+1).padStart(2,"0")}:00`;
    return `<tr><th scope="row">${interval}</th><td>${observationFormat(point.tokens)}</td><td>${observationFormat(point.calls)}</td></tr>`;
  }).join("");
  return `<details class="obs-trend-details" open>
    <summary>${multipleDays ? "逐日明细" : "逐小时明细"}<small>${points.length} 个时段</small></summary>
    <div class="obs-trend-table">${wrapTable(["时段（北京时间）","Token 用量","模型调用次数"],rows,"obs-table")}</div></details>`;
}
function observationTrend(sessions) {
  const {date,dateEnd,trendAgent,trendDimension}=observationState;
  const days=observationDays.filter(day=>day>=date && day<=(dateEnd || date)).reverse();
  const multipleDays=days.length>1;
  const unit=multipleDays ? "日" : "小时";
  const title=multipleDays ? "每日 Token 用量与模型调用" : "24 小时 Token 用量与模型调用";
  const hint="按模型调用开始时间每"+unit+"汇总 · 北京时间 · 调用次数含失败调用";
  if (!sessions.length) return observationPanel(title,hint,observationEmpty(),"","obs-trend");
  const activeIds=new Set(sessions.map(session=>session.agent));
  const agents=observedAgents.filter(agent=>activeIds.has(agent.id))
    .map(agent=>({...agent,color:observationAgentColor(agent.id)}));
  const selected=agents.find(agent=>agent.id===trendAgent);
  const visibleAgents=selected ? [selected] : agents;
  const byAgent=trendDimension==="agent";
  const points=observationTrendBuckets(sessions,days).map(({label,agents:group})=>{
    const calls=visibleAgents.flatMap(agent=>group.get(agent.id) || []);
    const stats=observationMetric(calls);
    const segments=(byAgent ? visibleAgents.map(agent=>({name:agent.name,color:agent.color,value:observationMetric(group.get(agent.id) || []).tokens})) :
      observationTokenParts.map(part=>({name:part.name,color:part.color,value:part.value(stats)}))).filter(part=>part.value>0);
    return {label,tokens:stats.tokens,calls:calls.length,segments};
  });
  const toggle=`<div class="flow-options obs-switch" aria-label="Token 图表维度">${[["agent","按 Agent"],["token","Token 构成"]].map(([id,label])=>
    `<button type="button" data-action="agent-trend-dimension" data-id="${id}" aria-pressed="${trendDimension===id}">${label}</button>`).join("")}</div>`;
  const legend=`<div class="obs-trend-legend" role="group" aria-label="图表 Agent">
    ${agents.length>1 ? `<button type="button" data-action="agent-trend-agent" data-id="" aria-pressed="${!selected}">全部 Agent</button>` : ""}
    ${agents.map(agent=>`<button type="button" data-action="agent-trend-agent" data-id="${safe(agent.id)}" aria-pressed="${selected?.id===agent.id || agents.length===1}">
      <i style="--series-color:${agent.color}" aria-hidden="true"></i>${observationAgentLabel(agent)}</button>`).join("")}</div>`;
  const tokenLegend=byAgent ? '<span class="obs-plot-key-bars">Token 堆叠柱</span>' : observationTokenParts.map(part=>
    `<span><i style="--series-color:${part.color}" aria-hidden="true"></i>${part.name}</span>`).join("");
  const key=`<div class="obs-legend">${tokenLegend}<span class="obs-plot-key-line">模型调用折线</span></div>`;
  const peak=points.reduce((max,point)=>point.calls>max.calls ? point : max);
  const body=`${legend}${key}${observationPlot(points,multipleDays)}
    <div class="obs-trend-readout">调用峰值 · ${peak.label} · ${observationFormat(peak.calls)} 次模型调用</div>
    ${observationTrendDetails(points,multipleDays)}`;
  return observationPanel(title,hint,body,toggle,"obs-trend");
}
function observationBreakdown(sessions, total) {
  const {dimension} = observationState;
  const tabs = `<div class="flow-options obs-switch" aria-label="用量拆分维度">${[["agent","Agent"],["entry","调用入口"],["customer","客户"],["model","模型"],["token","Token 构成"]].map(([key,name])=>
    `<button type="button" data-action="agent-dimension" data-id="${key}" aria-pressed="${dimension===key}">${name}</button>`).join("")}</div>`;
  const groups = dimension==="token" ? [{id:"未缓存输入",tokens:total.input-total.cached},{id:"缓存输入",tokens:total.cached},{id:"输出",tokens:total.output}] :
    observationGroups(sessions,dimension);
  const rows = groups.map(item=>`<li><div>${dimension==="agent" ? editBtn(observationAgentLabel(observationAgent(item.id)),"agent-select",item.id)
    : dimension==="entry" ? editBtn(safe(item.id),"agent-entry",item.id)
    : dimension==="model" ? editBtn(observationModelLabel(item.id),"agent-model",item.id)
    : `<strong>${safe(dimension==="customer" ? observationCustomerName(item.id) : item.id)}</strong>`}<span class="mono">${observationShort(item.tokens)} · ${observationRatio(item.tokens,total.tokens)}</span></div>
      <div class="obs-meter" aria-hidden="true"><span style="width:${100*item.tokens/Math.max(1,total.tokens)}%${dimension==="agent" ? ";background:"+observationAgentColor(item.id) : ""}"></span></div></li>`).join("");
  return observationPanel("用量拆分","按 Token 占比",sessions.length ? `<ul class="obs-ranking">${rows}</ul>` : observationEmpty(),tabs);
}
function observationTopology(sessions) {
  const {topologyModel,topologyEntry} = observationState;
  const routes = new Map();
  for (const session of sessions) for (const call of observationCalls(session)) {
    const entry = call.entry;
    if ((topologyModel && call.model!==topologyModel) || (topologyEntry && entry!==topologyEntry)) continue;
    const key = JSON.stringify([session.agent,entry]);
    if (!routes.has(key)) routes.set(key,{id:session.agent,entry,models:new Set(),sessions:new Set()});
    const route=routes.get(key);
    route.models.add(call.model);
    route.sessions.add(session.id);
  }
  const rows = [...routes.values()].sort((a,b)=>observationEntryNames.indexOf(a.entry)-observationEntryNames.indexOf(b.entry))
    .map(({id,entry,models,sessions:related})=>{
    const agent = observationAgent(id);
    return `<div class="obs-node obs-node-entry">${safe(entry)}</div><span class="obs-arrow" aria-hidden="true">→</span>
      <div class="obs-node obs-agent-node"><strong>${editBtn(observationAgentLabel(agent),"agent-topology-sessions",id+"|"+entry)}</strong><small>${related.size} 个会话</small></div><span class="obs-arrow" aria-hidden="true">→</span>
      <div class="obs-node obs-model-stack">${[...models].sort().map(observationModelLabel).join("")}</div>`;
  }).join("");
  const entryPicker = observationSelect("topologyEntry","拓扑调用入口",[["","全部入口"],...observationEntryNames.map(value=>[value,value])],topologyEntry);
  const modelPicker = observationSelect("topologyModel","拓扑模型 API",[["","全部模型"],...observationModelNames.map(value=>[value,value])],topologyModel);
  return observationPanel("调用拓扑","按调用记录连接调用入口、Agent 和模型",routes.size ?
    `<div class="obs-topology"><h3>调用入口</h3><span></span><h3>Agent</h3><span></span><h3>模型 API</h3>${rows}</div>` :
    observationEmpty(),`<div class="obs-topology-filters">${entryPicker}${modelPicker}</div>`,"obs-wide");
}
function observationAgentFocus(sessions) {
  const counts = new Map();
  for (const session of sessions) counts.set(session.agent,(counts.get(session.agent)||0)+1);
  const {agent:selected}=observationState;
  const agents=selected ? [observationAgent(selected)] : observedAgents;
  const rows=agents.map(agent=>`<li>
    <div>${editBtn(observationAgentLabel(agent),"agent-compare",agent.id)}<small>${safe(agent.identity)}</small></div>
    <span class="mono">${counts.get(agent.id)||0} 会话</span></li>`).join("");
  const tools=selected ? editBtn("查看识别与接入信息","agent-identity",selected) : "";
  const body=`<ul class="obs-identity-list">${rows}</ul>${selected ? `<div class="obs-identity-footer">${editBtn("查看全部 Agent","agent-compare","")}</div>` : ""}`;
  return observationPanel("Agent 识别与归属","按客户端标识或登记身份归属。点击 Agent 查看模型占比。",body,tools,"obs-agent-focus");
}
function observationModelComparison(models,callCount,tokens) {
  const share=(value,total,kind)=>`<div class="obs-model-share" data-share="${observationRatio(value,total)}"><div>
    <strong>${observationRatio(value,total)}</strong><small>${observationFormat(value)} ${kind==="requests" ? "次" : "Token"}</small></div>
    <div class="obs-meter obs-share-${kind}" aria-hidden="true"><span style="width:${100*value/Math.max(1,total)}%"></span></div></div>`;
  const rows=models.map(model=>{
    const difference=callCount && tokens ? model.tokens/tokens-model.count/callCount : 0;
    return `<tr data-model="${safe(model.id)}"><td><strong>${observationModelLabel(model.id)}</strong>
      ${difference>=.03 ? '<small class="obs-model-note">Token 占比偏高</small>' : ""}</td>
      <td>${share(model.count,callCount,"requests")}</td><td>${share(model.tokens,tokens,"tokens")}</td>
      <td><div class="actions obs-model-actions">
        ${editBtn("高消耗","agent-model-sessions",model.id+"|tokens")}
        ${editBtn("长耗时","agent-model-sessions",model.id+"|duration")}
      </div></td></tr>`;
  }).join("");
  return observationPanel("模型使用结构","比较各模型的请求与 Token 占比，直接查看对应的高消耗或长耗时会话。",
    wrapTable(["模型","请求占比","Token 占比","定位会话"],rows || noRows(4,"当前范围暂无模型调用。"),"obs-table obs-model-table"),
    "","obs-model-flow");
}
function observationUsage() {
  const sessions = observationScope();
  const calls = sessions.flatMap(observationCalls);
  const total = observationMetric(calls);
  const ranked = observationGroups(sessions,"model");
  const highlighted = ranked.find(item=>item.tokens/total.tokens>item.count/calls.length+.03);
  const featured = highlighted || ranked[0];
  const recent = [...sessions].sort((a,b)=>observationMetric(observationCalls(b)).tokens-observationMetric(observationCalls(a)).tokens)[0];
  const errorGroup = observationGroups(sessions,"entry").sort((a,b)=>b.errors-a.errors)[0];
  const tailSession = sessions.reduce((longest,session)=>{
    const max = Math.max(...observationCalls(session).map(call=>call.duration));
    return !longest || max>longest.max ? {session,max} : longest;
  },null);
  const insights = !sessions.length ? observationEmpty() :
    `<ul class="obs-insights">
      <li><strong>${observationModelLabel(featured.id)} · ${highlighted ? "Token 占比高于请求占比" : "模型用量最高"}</strong>
      <p>Token 占比 ${observationRatio(featured.tokens,total.tokens)}，请求占比 ${observationRatio(featured.count,calls.length)}。</p>
      ${editBtn("查看相关会话","agent-model",featured.id)}</li>
      <li><strong>高用量会话 · ${safe(recent.id)}</strong><p class="obs-insight-agent">${observationAgentLabel(observationAgent(recent.agent))} · ${observationFormat(observationMetric(observationCalls(recent)).tokens)} Token</p>
      ${editBtn("定位到会话","agent-open-session",recent.id+"|tokens")}</li>
      <li><strong>缓存输入占比 ${observationRatio(total.cached,total.input)}</strong>
      <p>${observationFormat(total.cached)} / ${observationFormat(total.input)} 输入 Token。</p>
      ${editBtn("查看 Token 构成","agent-dimension","token")}</li>
      ${errorGroup?.errors ? `<li><strong>失败调用 · ${safe(errorGroup.id)}</strong>
        <p>该入口占全部失败调用的 ${observationRatio(errorGroup.errors,total.errors)}。</p>
        ${editBtn("查看失败会话","agent-error",errorGroup.id)}</li>` : ""}
      ${tailSession ? `<li><strong>慢调用 · ${safe(tailSession.session.id)}</strong>
        <p>最慢单次模型调用 ${observationDuration(tailSession.max)}。</p>
        ${editBtn("定位到慢会话","agent-open-session",tailSession.session.id+"|call")}</li>` : ""}
    </ul>`;
  const agentRows = observedAgents.filter(item=>!observationState.agent || item.id===observationState.agent).map(item=>{
    const matching = sessions.filter(session=>session.agent===item.id);
    const allCalls = matching.flatMap(observationCalls);
    const stats = observationMetric(allCalls);
    return `<tr><td><strong>${observationAgentLabel(item)}</strong><small class="subtle">${safe(item.identity)}</small></td>
      <td>${observationFormat(matching.length)}</td><td>${observationFormat(allCalls.length)}</td><td class="mono">${observationFormat(stats.tokens)}</td>
      <td>${observationRatio(stats.cached,stats.input)}</td><td>${observationRatio(stats.errors,allCalls.length)}</td><td>${observationRatio(stats.fallbacks,allCalls.length)}</td>
      <td>${observationDuration(observationPercentile(allCalls.map(call=>call.duration),.95))}</td>
      <td><div class="actions">${editBtn("查看用量","agent-select",item.id)} ${editBtn("接入信息","agent-identity",item.id)}
        ${item.editable ? editBtn("编辑登记","agent-edit",item.id) : ""}</div></td></tr>`;
  }).join("");
  const kpis = [["活跃 Agent",new Set(sessions.map(session=>session.agent)).size,"按 Agent 身份归属"],["模型调用",calls.length,`${sessions.length} 个会话`],
    ["总 Token",observationShort(total.tokens),"包含缓存输入"],["错误率",observationRatio(total.errors,calls.length),`${total.errors} 次调用失败`],
    ["Fallback 率",observationRatio(total.fallbacks,calls.length),"触发模型回退的调用占比"],["P95 模型耗时",observationDuration(observationPercentile(calls.map(call=>call.duration),.95)),"模型调用总耗时"]];
  return observationHeader("Agent 用量","查看平台全局用量，按 Agent、客户和调用入口分析模型消耗与运行表现。",action("登记自定义 Agent","agent-add")+action("查看会话","agent-list","",true))
    + observationFilters()+observationJourney()+observationKpis(kpis)
    + `<div class="obs-primary-grid">${observationAgentFocus(sessions)}${observationModelComparison(ranked,calls.length,total.tokens)}</div>`
    + `<div class="obs-grid obs-usage-grid">${observationTrend(sessions)}${observationTopology(sessions)}
    <div class="obs-usage-side">${observationBreakdown(sessions,total)}${observationPanel("用量洞察","基于所选条件自动汇总",insights)}</div></div>`
    + observationPanel("Agent 列表","缓存命中率为缓存输入 Token 占全部输入 Token 的比例。",wrapTable(["Agent","会话数","模型调用","总 Token","缓存命中率","错误率","Fallback 率","P95 模型耗时","操作"],agentRows,"obs-table"),"","obs-agent-list");
}
function observationSessionSummary(session) {
  const calls = observationCalls(session);
  return {...observationMetric(calls),requests:calls.length,tools:session.turns.reduce((total,turn)=>total+turn.tools,0)};
}
function observationSessionRanking(items,sort) {
  const byTokens = sort==="tokens";
  const ranked = [...items].sort((a,b)=>byTokens ? b.focus.tokens-a.focus.tokens : b.session.duration-a.session.duration).slice(0,3);
  const links = ranked.map(({session,focus})=>`<li>
    <div>${editBtn(`<span class="mono">${safe(session.id)}</span>`,"agent-open-session",session.id+"|"+sort)}
      <small class="subtle">${observationAgentLabel(observationAgent(session.agent))} · ${safe(observationCustomerName(session.customer))} · ${safe(session.userId)}</small></div>
    <strong class="mono">${byTokens ? observationFormat(focus.tokens)+" Token" : observationDuration(session.duration)}</strong>
  </li>`).join("");
  const basis=byTokens ? (observationHasCallFilter() ? "按命中调用 Token" : "按会话总 Token") : "按会话总耗时";
  return observationPanel(byTokens ? "高消耗会话" : "长耗时会话",basis+" · 前 3",links ?
    `<ol class="obs-top-sessions">${links}</ol>` : observationEmpty("暂无匹配的会话。"),"",
    observationState.sort===sort ? "obs-active-rank" : "");
}
function observationSessionList() {
  const sessions = observationScope(true);
  const hasCallFilter = observationHasCallFilter();
  const rows = sessions.map(session=>({session,summary:observationSessionSummary(session),
    focus:observationMetric(observationMatchedCalls(observationCalls(session)))}));
  const rankings = {start:(a,b)=>(b.session.date+b.session.start).localeCompare(a.session.date+a.session.start),tokens:(a,b)=>b.focus.tokens-a.focus.tokens,
    duration:(a,b)=>b.session.duration-a.session.duration};
  rows.sort(rankings[observationState.sort]);
  const sessionKpi = (label,values,format)=>[label,values.length ? format(observationPercentile(values,.9)) : "—",
    `P50 ${values.length ? format(observationPercentile(values,.5)) : "—"} · 主值 P90`];
  const kpis = [["匹配会话",sessions.length,"按所选条件"],sessionKpi(hasCallFilter ? "单会话命中调用 Token" : "单会话 Token",rows.map(item=>item.focus.tokens),observationShort),
    sessionKpi(hasCallFilter ? "单会话命中调用 Credits" : "单会话 Credits（扣豆数）",rows.map(item=>item.focus.credits),observationBeads),
    sessionKpi("会话总耗时",sessions.map(item=>item.duration),observationDuration)];
  const content = rows.map(({session,summary,focus})=>`<tr><td class="mono">${editBtn(safe(session.id),"agent-open-session",session.id)}</td>
    <td>${observationAgentLabel(observationAgent(session.agent))}<small class="subtle">${safe(observationCustomerName(session.customer))} · ${safe(session.province)}</small></td>
    <td class="mono">${editBtn(safe(session.userId),"agent-user",session.userId)}</td>
    <td>${safe(observationSessionEntries(session))}</td>
    <td>${observationState.dateEnd ? session.date+" " : ""}${session.start}</td><td class="mono">${observationFormat(summary.tokens)}
      ${hasCallFilter ? `<small class="subtle">命中 ${observationFormat(focus.tokens)}</small>` : ""}</td><td>${observationBeads(summary.credits)}</td>
    <td>${observationRatio(summary.cached,summary.input)}</td><td>${summary.tools} / ${summary.requests}</td>
    <td>${observationDuration(summary.modelTime)}</td><td>${observationDuration(session.duration)}</td>
    <td>${editBtn("查看详情","agent-open-session",session.id)}</td></tr>`).join("");
  const sorting = `<div class="flow-options obs-switch" aria-label="会话排序">${[["start","最近开始"],["tokens","高消耗"],["duration","长耗时"]].map(([key,name])=>
    `<button type="button" data-action="agent-sort" data-id="${key}" aria-pressed="${observationState.sort===key}">${name}</button>`).join("")}</div>`;
  return observationHeader("会话分析","筛查高用量、长耗时的会话，定位到具体轮次和模型调用。")
    + observationFilters()+observationJourney()+observationKpis(kpis)
    + `<div class="obs-grid obs-session-ranks">${observationSessionRanking(rows,"tokens")}${observationSessionRanking(rows,"duration")}</div>`
    + observationPanel("会话列表",`共 ${sessions.length} 条 · 模型调用耗时为逐次累加，会话总耗时为首尾跨度`,
       wrapTable(["Session ID","Agent / 客户","用户 ID","调用入口","开始","总 Token","扣豆数","缓存命中率","工具 / 模型调用","模型耗时合计","会话总耗时","操作"],
       content || noRows(12,"没有匹配的会话。"),"obs-table"),sorting)
    + `<p class="obs-footnote">高消耗按命中调用的 Token 排序。长耗时按整段会话从开始至结束的耗时排序。缓存命中率 = 缓存输入 Token ÷ 全部输入 Token。</p>`;
}
function observationDetail() {
  const session = observedSessions.find(item=>item.id===observationState.session);
  if (!session) return observationSessionList();
  const total = observationSessionSummary(session);
  const turns = session.turns.map(turn=>({turn,stats:observationMetric(turn.calls)}));
  if (observationState.turnOrder==="tokens") turns.sort((a,b)=>b.stats.tokens-a.stats.tokens);
  const maximum = Math.max(1,...turns.map(item=>item.stats.tokens));
  const turn = session.turns.find(item=>item.id===observationState.turn) || session.turns[0];
  const turnStats = observationMetric(turn.calls);
  const turnRows = turns.map(({turn:item,stats})=>{
    const traceId=observationLoopId(session,item);
    return `<li class="obs-turn-row" data-trace-id="${safe(traceId)}">
      <button class="obs-turn" type="button" data-action="agent-turn" data-id="${item.id}" aria-pressed="${item.id===turn.id}">
        <span><strong>第 ${item.id} 轮</strong><small>${item.calls.length} 次模型调用 · ${item.tools} 次工具调用</small></span>
        <span><b class="mono">${observationFormat(stats.tokens)} Token</b><span class="obs-meter" aria-hidden="true"><i style="width:${100*stats.tokens/maximum}%"></i></span></span>
        <span class="mono">${observationDuration(item.duration)}</span>
      </button>
      <div class="obs-turn-trace"><div><small>Trace ID</small><code>${safe(traceId)}</code></div>
        ${observationLoopBadge(item)}
        <button class="link" type="button" data-action="agent-loop" data-id="${item.id}" aria-controls="agent-loop-trace" aria-label="查看 Trace · 第 ${item.id} 轮">查看 Trace</button>
      </div>
    </li>`;
  }).join("");
  const hasCallFilter=observationHasCallFilter();
  const matched=observationMatchedCalls(observationCalls(session));
  const matchedStats=observationMetric(matched);
  const matchedSummary=hasCallFilter ? `<div class="obs-match-summary">
    <strong>${observationState.model ? observationModelLabel(observationState.model) : "命中调用"}</strong>
    <span>${matched.length} 次命中 · ${observationFormat(matchedStats.tokens)} Token · 占该会话 Token 的 ${observationRatio(matchedStats.tokens,total.tokens)}</span>
    <span>模型耗时合计 ${observationDuration(matchedStats.modelTime)}</span>
  </div>` : "";
  const callRows = turn.calls.map(call=>`<tr${hasCallFilter && matched.includes(call) ? ' class="obs-match-call"' : ""}>
    <td><strong>${observationModelLabel(call.model)}</strong><small class="subtle mono">${call.id}</small></td>
    <td>${safe(call.entry)}</td>
    <td><span class="badge ${call.status===200 ? "green" : "red"}">${call.status===200 ? "成功" : "失败"}</span>
    ${call.fallback ? '<span class="badge amber">Fallback</span>' : ""}</td>
    <td class="mono">${observationFormat(call.input)}<small class="subtle">缓存 ${observationFormat(call.cached)}</small></td>
    <td class="mono">${observationFormat(call.output)}</td><td>${observationBeads(call.credits)}</td>
    <td class="mono">${observationDuration(call.ttft)}</td><td class="mono">${observationDuration(call.duration)}</td>
    <td class="mono">${safe(call.finish)}</td><td>${editBtn("查看调用","agent-call",call.id)}</td></tr>`).join("");
  const metrics = [["总 Token",observationFormat(total.tokens),`输入 ${observationFormat(total.input)} · 输出 ${observationFormat(total.output)}`],
    ["Credits（扣豆数）",observationBeads(total.credits),"示例计量"],["缓存命中率",observationRatio(total.cached,total.input),"缓存输入 / 输入"],
    ["工具 / 模型调用",`${total.tools} / ${total.requests}`,`${session.turns.length} 个轮次`],
    ["会话总耗时",observationDuration(session.duration),`模型耗时合计 ${observationDuration(total.modelTime)}`]];
  return `<div class="obs-back">${editBtn("← 返回会话列表","agent-back","")}<span>/</span><span>会话详情</span></div>`
    + observationHeader(safe(session.id),`${observationAgentLabel(observationAgent(session.agent))} · ${safe(observationCustomerName(session.customer))} · ${safe(observationSessionEntries(session))} · ${safe(session.userId)} · ${session.date} ${session.start}`,
       action("归属与审计","agent-audit",session.id))
    + observationJourney()+observationKpis(metrics)+matchedSummary
    + observationPanel("轮次消耗与 Agent Loop Trace","选择轮次查看模型调用和 Trace。Token 条长以本会话用量最高的轮次为基准。",
      `<ol class="obs-turns">${turnRows}</ol>`,
      `<div class="flow-options obs-switch" aria-label="轮次排序">${[["sequence","按轮次"],["tokens","Token 排行"]].map(([key,name])=>
        `<button type="button" data-action="agent-turn-order" data-id="${key}" aria-pressed="${observationState.turnOrder===key}">${name}</button>`).join("")}</div>`,"obs-turn-panel")
    + observationPanel(`第 ${turn.id} 轮 · 模型调用`,`${turn.calls.length} 次模型调用 · ${observationFormat(turnStats.tokens)} Token · 轮次耗时 ${observationDuration(turn.duration)}`,
       wrapTable(["模型 / 调用 ID","调用入口","结果","输入 Token","输出 Token","扣豆数","首 Token 延迟","模型耗时","结束原因","操作"],callRows,"obs-table"),
       action("查看当前轮 Trace","agent-loop",String(turn.id),true))
    + observationLoop(session,turn,turnStats);
}
function agentObservability() {
  return `<div class="obs-page">${({ "agent-usage":observationUsage, "agent-sessions":observationSessionList, "agent-detail":observationDetail })[page]()}</div>`;
}
function onAgentFilters(data) {
  const {date,dateEnd,agent,customer,entry,model,keyword,userId,errors} = Object.fromEntries(data);
  Object.assign(observationState,{date,dateEnd,agent,customer:customer || "",entry:entry || "",model:model || "",keyword:(keyword || "").trim(),
    userId:(userId || "").trim().toLowerCase(),errors:errors==="yes",trendAgent:""});
  render();
  main.querySelector("#agent-filters button[type=submit]").focus();
}
function observationLoopBadge(turn) {
  const status=observationLoopStatus(turn);
  const color={已完成:"green",重试后完成:"amber",失败:"red"}[status];
  return `<span class="badge ${color}">${status}</span>`;
}
function observationLoop(session,turn,stats) {
  const loopId=observationLoopId(session,turn);
  const entries=[...new Set(turn.calls.map(call=>call.entry))];
  const toolTime=observationToolTime(turn);
  let offset=0, toolIndex=0;
  const steps=[
    {type:"system", label:"System Prompt", name:"生效的系统提示词", text:"你是 示例分析助手。使用脱敏记录核对事实，先给出结论和依据，再说明需要人工确认的事项。", offset},
    {type:"user", label:"User", name:"用户消息", text:`请帮我${session.task}，并总结这一轮的主要发现。`, offset},
  ];
  for (const call of turn.calls) {
    const result=call.status===200 ? (call.toolCount ? "请求执行工具" : "完成回复") : "调用失败";
    steps.push({type:"model", label:"模型调用", model:call.model, name:result, offset,
      text:`调用 ID：${call.id}\n调用入口：${call.entry}\n状态：HTTP ${call.status}\n结束原因：${call.finish}\n输入 / 输出 Token：${observationFormat(call.input)} / ${observationFormat(call.output)}\n耗时：${observationDuration(call.duration)}`});
    offset+=call.duration;
    for (let ordinal=0; ordinal<call.toolCount; ordinal++) {
      const tool=ordinal ? "lookup_demo_context" : "lookup_demo_events";
      const callId=`${loopId}-tool${++toolIndex}`;
      steps.push({type:"tool", label:"Tool Call", name:tool, offset, text:JSON.stringify({
        id:callId, tool, arguments:{dataset:"gateway_demo", task:session.task}
      },null,2)});
      offset+=toolTime;
      steps.push({type:"tool", label:"Tool Result", name:`${tool} · 成功`, offset, text:JSON.stringify({
        id:callId, status:"success", summary:ordinal ? "示例上下文：处理范围限定于本次任务。" : "示例记录：找到两条可用于核对的状态变化。"
      },null,2)});
    }
  }
  const failed=observationLoopStatus(turn)==="失败";
  steps.push({type:"ai", label:"AI 返回", name:failed ? "未生成最终回复" : "最终回复", offset:turn.duration,
    text:failed ? `最后一次模型调用失败（HTTP ${turn.calls.at(-1).status}）。` :
      `已完成「${session.task}」的本轮核对。当前结论基于示例记录，实际时间范围和记录完整性有待确认。`});
  const timeline=steps.map(step=>`<li data-step-type="${step.type}"><details ${["user","ai"].includes(step.type) ? "open" : ""}>
    <summary><span class="obs-loop-kind">${safe(step.label)}</span><strong>${step.model ? observationModelLabel(step.model)+" · " : ""}${safe(step.name)}</strong>
      <small class="mono">+${observationDuration(step.offset)}</small></summary>
    <pre>${safe(step.text)}</pre></details></li>`).join("");
  const fields=[
    ["Trace ID",`<code>${safe(loopId)}</code>`],["状态",observationLoopBadge(turn)],
    ["总 Token",observationFormat(stats.tokens)],["模型 / 工具调用",turn.calls.length+" / "+turn.tools],
    ["轮次耗时",observationDuration(turn.duration)],["Agent",observationAgentLabel(observationAgent(session.agent))],
    ["调用入口",safe(entries.join("、"))],["用户 ID",safe(session.userId)],["Session ID",safe(session.id)],
  ];
  return `<section class="panel obs-loop-panel" id="agent-loop-trace" aria-labelledby="agent-loop-heading">
    <header class="panel-head">
      <div><h2 id="agent-loop-heading">Agent Loop Trace</h2><p>第 ${turn.id} 轮 · 相对本轮开始时间 · 脱敏示例</p></div>
      ${action("返回轮次列表","agent-loop-back","")}
    </header>
    <div class="obs-loop-body">
      <dl class="obs-loop-meta">${fields.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join("")}</dl>
      <ol class="obs-loop-events">${timeline}</ol>
    </div>
  </section>`;
}
const observationRegistrationOptions = {
  customer:observedCustomers.map(item=>item.id),
  model:observationModelNames,
};
function observationAgentRegistration(entry) {
  const group=(name,label,selected)=>`<fieldset class="obs-registry-group"><legend>${label}</legend>
    <div>${observationRegistrationOptions[name].map(value=>`<label><input type="checkbox" name="${name}" value="${safe(value)}"
       ${selected.includes(value) ? "checked" : ""}> ${safe(name==="customer" ? observationCustomerName(value) : value)}</label>`).join("")}</div></fieldset>`;
  const fields=`<div class="block obs-registry-fields">
    <label>Agent ID<input name="agentId" type="text" maxlength="40" placeholder="例如 knowledge-agent" value="${safe(entry?.id || "")}" ${entry ? "readonly" : ""} required></label>
    <label>显示名称<input name="displayName" type="text" maxlength="32" placeholder="例如 知识库问答" value="${safe(entry?.name || "")}" required></label>
    ${group("customer","登记客户",entry?.customers || [])}
    ${group("model","关联模型 API",entry?.models || [])}
    <p class="error" role="alert" hidden></p>
    </div><div class="callout">登记记录保存在当前浏览器。真实用量由接入日志归属。</div>`;
  showDrawer(entry ? "编辑自定义 Agent" : "登记自定义 Agent","Agent 接入管理",fields,
    action("取消","close")+submit("保存登记"),entry ? "obs-agent-edit:"+entry.id : "obs-agent-add");
}
function saveObservationAgent(type,id,form,data) {
  const agentId=data.get("agentId").trim().toLowerCase();
  const name=data.get("displayName").trim();
  const customers=data.getAll("customer").filter(value=>observationRegistrationOptions.customer.includes(value));
  const models=data.getAll("model").filter(value=>observationRegistrationOptions.model.includes(value));
  const current=type==="obs-agent-edit" ? observedAgents.find(agent=>agent.id===id && agent.editable) : undefined;
  if (type==="obs-agent-edit" && (!current || current.id!==agentId)) return formError(form,"找不到可编辑的 Agent。");
  if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(agentId) || !name)
    return formError(form,"请填写显示名称及 2–40 位 Agent ID。ID 可使用英文字母、数字和连字符。");
  if (observedAgents.some(agent=>agent!==current && (agent.id===agentId || agent.name.toLowerCase()===name.toLowerCase())))
    return formError(form,"Agent ID 或显示名称已存在。");
  if (!customers.length || !models.length) return formError(form,"请选择至少一个客户和一个模型 API。");
  const record={id:agentId,name,customers,models,mark:Array.from(name)[0],identity:"登记应用",editable:true};
  if (current) Object.assign(current,record);
  else observedAgents.push(record);
  let retained=true;
  try {
    localStorage.setItem(observationRegistryKey,JSON.stringify(observedAgents.filter(agent=>agent.editable)));
  } catch {
    retained=false;
  }
  dialog.close();
  observationState.agent=agentId;
  go("agent-usage");
  announce(retained ? "Agent 登记已保存" : "已登记，当前浏览器仅在本次打开时保留");
}
function focusObservationSection(selector) {
  const heading=main.querySelector(selector+" h2");
  if (!heading) return;
  heading.tabIndex=-1;
  heading.scrollIntoView({block:"start"});
  heading.focus({preventScroll:true});
}
function onObservationCalendar(op,id,button) {
  const field=button.closest(".obs-date-field");
  const picker=field.querySelector(".obs-calendar");
  const summary=picker.querySelector("summary");
  const start=field.querySelector('input[name="date"]');
  const end=field.querySelector('input[name="dateEnd"]');
  const state=field.dataset;
  const range=state.mode==="range";
  let close=false;
  if (op==="agent-calendar-mode") {
    if (id!==state.mode) {
      state.mode=id;
      state.anchor="";
      end.value=id==="range" ? start.value : "";
    }
    state.month=start.value.slice(0,7);
    field.querySelectorAll('[data-action="agent-calendar-mode"]').forEach(option=>option.setAttribute("aria-pressed",String(option===button)));
  } else if (op==="agent-calendar-month") {
    state.month=id;
  } else if (range && state.anchor) {
    [start.value,end.value]=[state.anchor,id].sort();
    state.anchor="";
    close=true;
  } else {
    start.value=id;
    end.value=range ? id : "";
    state.anchor=range ? id : "";
    close=!range;
  }
  const label=observationDateLabel(start.value,end.value);
  summary.firstElementChild.textContent=label;
  summary.setAttribute("aria-label","选择统计日期，"+label);
  picker.querySelector(".obs-calendar-popover").innerHTML=observationCalendarBody(start.value,end.value,state.month,state.anchor);
  picker.open=!close;
  const dateButton=picker.querySelector('.obs-calendar-edge, .obs-calendar-grid button:enabled');
  if (close) summary.focus();
  else if (dateButton) dateButton.focus();
}
function onAgentAction(op,id,button) {
  switch(op) {
    case "agent-calendar-mode": case "agent-calendar-month": case "agent-calendar-day":
      onObservationCalendar(op,id,button);
      break;
    case "agent-jump":
      if (id==="sessions") {
        if (page==="agent-usage") onAgentAction("agent-list","");
        else if (page==="agent-detail") go("agent-sessions");
        else focusObservationSection(".obs-session-ranks section");
      } else {
        if (page!=="agent-usage") go("agent-usage");
        const current=main.querySelector(".obs-journey [aria-current]");
        current?.removeAttribute("aria-current");
        main.querySelector(`.obs-journey [data-id="${id}"]`)?.setAttribute("aria-current","step");
        focusObservationSection(id==="models" ? ".obs-model-flow" : ".obs-agent-focus");
      }
      break;
    case "agent-add": case "agent-edit":
      observationAgentRegistration(op==="agent-edit" ? observationAgent(id) : undefined);
      break;
    case "agent-pick": {
      const picker=button.closest(".obs-picker");
      const current=observationAgent(id) || allObservationAgents;
      const summary=picker.querySelector("summary");
      summary.innerHTML=observationAgentLabel(current);
      summary.setAttribute("aria-label","选择 Agent："+current.name);
      picker.querySelector("input").value=id;
      picker.querySelectorAll("[aria-pressed]").forEach(option=>option.setAttribute("aria-pressed",String(option===button)));
      picker.open=false;
      summary.focus();
      break;
    }
    case "agent-user":
      Object.assign(observationState,{userId:id,agent:"",model:"",customer:"",entry:"",keyword:"",errors:false});
      go("agent-sessions");
      break;
    case "agent-topology-sessions": {
      const [agent,entry]=id.split("|");
      Object.assign(observationState,{agent,model:observationState.topologyModel,customer:"",entry,keyword:"",userId:"",errors:false,sort:"start"});
      go("agent-sessions");
      break;
    }
    case "agent-reset":
      Object.assign(observationState,{date:observationLatestDay,dateEnd:"",agent:"",customer:"",entry:"",model:"",keyword:"",userId:"",errors:false,
        sort:"start",trendAgent:"",trendDimension:"agent",topologyModel:"",topologyEntry:""});
      render();
      main.querySelector("#agent-filters .obs-calendar summary").focus();
      break;
    case "agent-trend-agent": case "agent-trend-dimension": {
      const key=op==="agent-trend-agent" ? "trendAgent" : "trendDimension";
      observationState[key]=key==="trendAgent" && observationState[key]===id ? "" : id;
      const panel=button.closest(".obs-trend");
      const showDetails=panel.querySelector(".obs-trend-details")?.open;
      panel.outerHTML=observationTrend(observationScope());
      const details=main.querySelector(".obs-trend-details");
      if (details) details.open=Boolean(showDetails);
      [...main.querySelectorAll(`.obs-trend [data-action="${op}"]`)].find(option=>option.dataset.id===id)?.focus({preventScroll:true});
      break;
    }
    case "agent-model": case "agent-model-sessions": case "agent-list": case "agent-error": case "agent-entry": {
      const [model,ranking]=op==="agent-model-sessions" ? id.split("|") : [op==="agent-model" ? id : "","tokens"];
      Object.assign(observationState,{model,customer:"",entry:op==="agent-error" || op==="agent-entry" ? id : "",keyword:"",userId:"",
        errors:op==="agent-error",sort:model ? ranking : "start"});
      go("agent-sessions");
      break;
    }
    case "agent-back":
      go("agent-sessions");
      break;
    case "agent-open-session": {
      const [sessionId,ranking]=id.split("|");
      const fromList=page==="agent-sessions";
      const session=observationScope(fromList).find(item=>item.id===sessionId);
      if (!session) return;
      if (!fromList) Object.assign(observationState,{model:"",customer:"",entry:"",keyword:"",userId:"",errors:false,sort:"start"});
      const sort=ranking || observationState.sort;
      const exactTrace=observationState.keyword.toLowerCase();
      const score=({calls,duration})=>{
        if (sort==="tokens") return observationMetric(observationMatchedCalls(calls)).tokens;
        if (sort==="duration") return duration;
        if (sort==="call") return Math.max(...calls.map(call=>call.duration));
        return 0;
      };
      const turn=session.turns.find(item=>observationLoopId(session,item).toLowerCase()===exactTrace) ||
        session.turns.reduce((best,item)=>score(item)>score(best) ? item : best);
      Object.assign(observationState,{session:sessionId,turn:turn.id,turnOrder:"sequence"});
      go("agent-detail");
      break;
    }
    case "agent-select": case "agent-compare":
      Object.assign(observationState,{agent:id,model:"",customer:"",entry:"",keyword:"",userId:"",errors:false,sort:"start",trendAgent:"",topologyModel:"",topologyEntry:""});
      go("agent-usage");
      if (id) onAgentAction("agent-jump","models");
      else focusObservationSection(".obs-agent-focus");
      break;
    case "agent-loop": {
      const session=observationScope().find(item=>item.id===observationState.session);
      const turn=session?.turns.find(item=>item.id===Number(id));
      if (!turn) break;
      if (observationState.turn!==turn.id) {
        observationState.turn=turn.id;
        render();
      }
      focusObservationSection(".obs-loop-panel");
      break;
    }
    case "agent-loop-back":
      focusObservationSection(".obs-turn-panel");
      break;
    case "agent-sort": case "agent-dimension": case "agent-turn": case "agent-turn-order": {
      const key={"agent-sort":"sort","agent-dimension":"dimension","agent-turn":"turn","agent-turn-order":"turnOrder"}[op];
      observationState[key]=key==="turn" ? Number(id) : id;
      render();
      for (const candidate of main.querySelectorAll(`[data-action="${op}"][aria-pressed]`)) if (candidate.dataset.id===id) candidate.focus();
      break;
    }
    case "agent-identity": {
      const agent=observationAgent(id);
      if (!agent) return;
      const related=observationScope().filter(session=>session.agent===id);
      const customerNames=[...new Set(related.map(session=>observationCustomerName(session.customer)))];
      const entries=observationGroups(related,"entry").map(group=>group.id);
      const models=observationGroups(related,"model").map(group=>group.id);
      showDrawer("Agent 接入信息", safe(agent.name), `<div class="block">
        ${pair("Agent ID",safe(agent.id))}${pair("识别方式",safe(agent.identity))}
        ${pair("观测客户",safe(customerNames.join("、") || "—"))}
        ${pair("观测调用入口",safe(entries.join("、") || "—"))}
        ${pair("观测模型",models.length ? models.map(observationModelLabel).join("、") : "—")}
        ${pair("当前范围会话",related.length)}
        </div>${agent.editable ? `<div class="block">${pair("登记客户",safe(agent.customers.map(observationCustomerName).join("、") || "待配置"))}
          ${pair("登记模型 API",safe(agent.models.join("、") || "待配置"))}</div>` : ""}
        <div class="callout">观测关系来自当前范围的示例调用记录。</div>`,action("关闭","close"));
      break;
    }
    case "agent-audit": case "agent-call": {
      const session=observedSessions.find(item=>item.id===observationState.session);
      if (!session) return;
      const call=observationCalls(session).find(item=>item.id===id);
      const customer=observationCustomer(session.customer);
      const trace= `<div class="block">
        ${pair("Session ID",safe(session.id))}${pair("Agent",safe(observationAgent(session.agent).name))}
        ${pair("用户 ID",safe(session.userId))}
        ${pair("归属客户",safe(observationCustomerName(session.customer)))}
        ${pair("访问凭据",safe(customer?.credential || "—"))}</div>`;
      if (op==="agent-audit") {
        return showDrawer("归属与审计",safe(session.id),trace+`<div class="block">
          ${pair("Session ID 来源",safe(session.sessionSource))}
          ${pair("调用入口",safe(observationSessionEntries(session)))}
          ${pair("轮次来源","Agent 显式轮次标识")}
          ${pair("观测权限","会话指标与调用元数据")}
          ${pair("权限记录","样例客户归属已确认")}
          </div><div class="callout">会话按认证主体与 Session ID 归集。轮次需有显式标识；无法识别时保留到会话调用层。</div>`,action("关闭","close"));
      }
      if (!call) return;
      showDrawer("模型调用详情",safe(call.id),`<div class="block">
        ${pair("调用入口",safe(call.entry))}
        ${pair("请求模型",safe(call.requestModel))}${pair("统计模型",observationModelLabel(call.model))}${pair("状态","HTTP "+call.status)}
        ${pair("结束原因",safe(call.finish))}${pair("Fallback",call.fallback ? "有" : "无")}
        ${pair("输入 Token",observationFormat(call.input))}${pair("缓存输入 Token",observationFormat(call.cached))}
        ${pair("输出 Token",observationFormat(call.output))}${pair("首 Token 延迟",observationDuration(call.ttft))}
        ${pair("模型耗时",observationDuration(call.duration))}
        </div>`+trace,action("关闭","close"));
      break;
    }
  }
}

function readObservationPlot(event) {
  const slot=event.target.closest(".obs-plot-slot");
  if (!slot) return;
  const chart=slot.closest(".obs-trend");
  chart.querySelector(".obs-trend-readout").textContent=slot.dataset.summary;
  chart.querySelector(".obs-plot-slot[data-active]")?.removeAttribute("data-active");
  slot.setAttribute("data-active","");
}
document.addEventListener("pointerover",readObservationPlot);
document.addEventListener("focusin",readObservationPlot);
document.addEventListener("click",event=>{
  document.querySelectorAll(".obs-picker[open], .obs-calendar[open]").forEach(picker=>{
    const group=picker.closest(".obs-date-field") || picker;
    if (event.target.isConnected && !group.contains(event.target)) picker.open=false;
  });
});
document.addEventListener("keydown",event=>{
  if (event.key!=="Escape") return;
  const openPicker=event.target.closest(".obs-picker[open], .obs-calendar[open]");
  if (!openPicker) return;
  event.preventDefault();
  openPicker.open=false;
  openPicker.querySelector("summary").focus();
});
document.addEventListener("change",event=>{
  const {name,value}=event.target;
  if (name!=="topologyModel" && name!=="topologyEntry") return;
  observationState[name]=value;
  render();
  main.querySelector(`select[name="${name}"]`).focus();
});
