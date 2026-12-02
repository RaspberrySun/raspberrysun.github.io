const capacityCustomerGrades = {terminal:"终端客户",priorityCustomer:"重点客户",consumer:"C端客户"};
const capacityProviderGrades = {performancePool:"高性能集群",standardPool:"通用集群",premium:"优选供应商",basic:"标准供应商"};
const capacityTraffic = {critical:"关键流量",standard:"常规流量",batch:"批量流量"};
const capacityModes = {allow:"白名单",deny:"黑名单"};
const capacityCustomers = [
  {id:"tenant-interactive",userId:"DEMO-1001",name:"星桥终端科技有限公司",province:"区域 A",grade:"terminal",keys:{"production":"生产应用 · ···· 001A","batch":"批处理任务 · ···· 001B"}},
  {id:"tenant-enterprise",userId:"DEMO-1002",name:"远舟装备制造有限公司",province:"区域 B",grade:"priorityCustomer",keys:{"production":"编程服务 · ···· 002A","staging":"验收环境 · ···· 002B"}},
  {id:"tenant-batch",userId:"DEMO-1003",name:"云杉数据服务有限公司",province:"区域 C",grade:"terminal",keys:{"production":"离线任务 · ···· 003A"}},
  {id:"tenant-trial",userId:"DEMO-1004",name:"星野用户",province:"区域 A",grade:"consumer",keys:{"staging":"验证环境 · ···· 004A"}},
];
const capacityProviders = [
  {id:"pool-guaranteed",name:"自营保障池",location:"站点 A",grade:"performancePool",capability:"低延迟 · 预留容量"},
  {id:"pool-general",name:"自营通用池",location:"站点 B",grade:"standardPool",capability:"文本推理 · 通用容量"},
  {id:"provider-a",name:"后向供应商 A",location:"区域 B",grade:"premium",capability:"文本推理 · 通用容量"},
  {id:"provider-b",name:"后向供应商 B",location:"区域 C",grade:"basic",capability:"批量推理 · 弹性容量"},
];
const capacityInitialRules = [
  {id:"route-1",customer:"tenant-interactive",provider:"pool-guaranteed",key:"production",traffic:"critical",mode:"allow",priority:10},
  {id:"route-2",customer:"tenant-interactive",provider:"provider-b",key:"production",traffic:"critical",mode:"deny",priority:10},
  {id:"route-3",customer:"tenant-enterprise",provider:"pool-general",key:"",traffic:"",mode:"allow",priority:10},
  {id:"route-4",customer:"tenant-batch",provider:"provider-a",key:"",traffic:"batch",mode:"allow",priority:10},
  {id:"route-5",customer:"tenant-batch",provider:"provider-b",key:"",traffic:"batch",mode:"allow",priority:20},
];
const capacityStorageKey = "raspberrysun.gateway-demo.rules.v1";
const capacityCustomer = id => capacityCustomers.find(item=>item.id===id);
const capacityProvider = id => capacityProviders.find(item=>item.id===id);
const capacityNames = catalog => Object.fromEntries(catalog.map(item=>[item.id,item.userId ? item.name+" · "+item.userId : item.name]));
const capacityStore = readCapacityStore();
const capacityView = {traffic:"",selected:""};
let stopCapacityBoard = null;

function readCapacityStore() {
  try {
    const saved=JSON.parse(localStorage.getItem(capacityStorageKey) || "null");
    if (saved && Array.isArray(saved.rules) && saved.grades && typeof saved.grades==="object") return saved;
  } catch {}
  return {rules:[...capacityInitialRules],grades:{}};
}
function capacityGrade(item,grades) {
  const saved=capacityStore.grades[item.id];
  return Object.hasOwn(grades,saved) ? saved : item.grade;
}
function capacityGradeBadge(item,grades) {
  const grade=capacityGrade(item,grades);
  return `<span class="cap-grade" data-grade="${safe(grade)}">${safe(grades[grade])}</span>`;
}
function capacityRuleKind(rule) {
  return `<span class="badge ${rule.mode==="deny" ? "red" : "blue"}">${capacityModes[rule.mode]}</span>`;
}
function capacityScopedRules() {
  const set=new Set(visible(capacityCustomers).map(item=>item.id));
  return capacityStore.rules.filter(rule=>set.has(rule.customer) &&
    (!capacityView.traffic || !rule.traffic || rule.traffic===capacityView.traffic));
}
function capacityMatchingPage() {
  const customers=visible(capacityCustomers);
  const rules=capacityScopedRules();
  const newRule=action("新增匹配规则","cap-new","",true);
  const nodes=customers.map(item=>`<article class="cap-node cap-customer" data-cap-customer="${item.id}">
      <header><h3>${safe(item.name)}</h3>${capacityGradeBadge(item,capacityCustomerGrades)}</header>
      <div class="cap-user-id">用户 ID <b>${safe(item.userId)}</b></div>
      <div class="cap-node-info"><span>${item.province} · ${Object.keys(item.keys).length} 个 API Key</span>${editBtn("调整分类","cap-grade",item.id)}</div>
      <button type="button" class="cap-port" data-action="cap-customer" data-id="${item.id}"
        aria-pressed="${capacityView.selected===item.id}" aria-label="选择客户 ${safe(item.name)}"></button>
    </article>`).join("");
  const providers=capacityProviders.map(item=>`<article class="cap-node cap-provider" data-cap-provider="${item.id}">
      <header><h3>${safe(item.name)}</h3>${capacityGradeBadge(item,capacityProviderGrades)}</header>
      <div class="cap-node-info"><span>${item.location} · ${item.capability}</span>${editBtn("调整分类","cap-grade",item.id)}</div>
      <button type="button" class="cap-port" data-action="cap-target" data-id="${item.id}" aria-label="匹配到 ${safe(item.name)}"></button>
    </article>`).join("");
  const rows=rules.map(rule=>{
    const customer=capacityCustomer(rule.customer), provider=capacityProvider(rule.provider);
    return `<tr><td><strong>${safe(customer.name)}</strong><small class="subtle">${capacityGradeBadge(customer,capacityCustomerGrades)}</small></td>
      <td class="cap-identifier">${safe(customer.userId)}</td><td>${safe(rule.key ? customer.keys[rule.key] : "全部 API Key")}</td><td>${safe(capacityTraffic[rule.traffic] || "全部流量")}</td>
      <td><strong>${safe(provider.name)}</strong><small class="subtle">${capacityGradeBadge(provider,capacityProviderGrades)}</small></td>
      <td>${capacityRuleKind(rule)}</td><td>${rule.mode==="allow" ? rule.priority : "—"}</td>
      <td><div class="actions">${editBtn("编辑","cap-edit",rule.id)}${editBtn("删除","cap-remove",rule.id)}</div></td></tr>`;
  }).join("");
  return layoutHeader(action("规则试算","cap-preview")+newRule) + `<section class="panel cap-matching">
    <header class="panel-head"><div><h2>客户与供应商匹配图</h2>
      <p>从客户连接点拖到后向供应商，也可依次点击两端连接点。</p></div>
      <label class="cap-filter"><span>流量等级</span><select name="cap-traffic-filter">
        ${options(["",...Object.keys(capacityTraffic)],capacityView.traffic,{"":"全部流量",...capacityTraffic})}
      </select></label></header>
    <div class="cap-board-scroll"><div class="cap-board" id="cap-board">
      <canvas class="cap-lines" aria-hidden="true"></canvas>
      <div class="cap-column"><h3>客户分类</h3><div class="cap-nodes">${nodes}</div></div>
      <div class="cap-column"><h3>后向供应商与算力分类</h3><div class="cap-nodes">${providers}</div></div>
    </div></div>
    <footer class="cap-legend"><span><i></i>白名单</span><span><i class="cap-legend-deny"></i>黑名单</span><span class="cap-selection" role="status"></span></footer>
  </section>
  <section class="panel cap-rule-list">
    <header class="panel-head"><div><h2>匹配规则</h2><p>黑名单优先。白名单优先匹配指定 API Key 和流量等级。</p></div>
      <span class="list-count">${rules.length} 条 · ${scopeLabel(province)}</span></header>
    ${wrapTable(["客户名称","用户 ID","API Key 范围","流量等级","后向供应商","规则","白名单优先级","操作"],rows || noRows(8,"当前范围暂无匹配规则。"))}
  </section>`;
}
function capacityKeyOptions(customer,key="") {
  return options(["",...Object.keys(customer.keys)],key,{"":"全部 API Key",...customer.keys});
}
function capacityRuleForm(rule) {
  const customer=capacityCustomer(rule.customer);
  const provider=capacityProvider(rule.provider);
  const scoped=visible(capacityCustomers);
  const body=`<div class="block cap-form">
    ${selectField("客户租户","customer",scoped.map(item=>item.id),customer.id,capacityNames(scoped))}
    <label class="form-field"><span>API Key 范围</span><select name="key">${capacityKeyOptions(customer,rule.key)}</select></label>
    ${selectField("后向供应商","provider",capacityProviders.map(item=>item.id),provider.id,capacityNames(capacityProviders))}
    ${selectField("流量等级","traffic",["",...Object.keys(capacityTraffic)],rule.traffic,{"":"全部流量",...capacityTraffic})}
    ${selectField("规则类型","mode",Object.keys(capacityModes),rule.mode,capacityModes)}
    <div class="cap-priority">${number("白名单优先级（越小越优先）","priority",rule.priority,1,99)}</div>
    </div><p class="callout">流量等级独立于客户分类。演示变更保存于当前浏览器。</p>
    <p class="error" role="alert" hidden></p>`;
  showDrawer(rule.id ? "编辑匹配规则" : "新增匹配规则",schedulerTitle,body,action("取消","close")+submit("保存规则"),"cap-rule:"+(rule.id || ""));
}
function capacityOpenRule(customer,provider) {
  const existing=capacityStore.rules.find(rule=>rule.customer===customer && rule.provider===provider && !rule.key && rule.traffic===capacityView.traffic);
  capacityRuleForm(existing || {customer,provider,key:"",traffic:capacityView.traffic,mode:"allow",priority:10});
}
function capacityPreviewForm() {
  const scoped=visible(capacityCustomers);
  const current=scoped.find(item=>item.id===capacityView.selected) || scoped[0];
  const keys={"":"不指定 API Key",...current.keys};
  const body=`<div class="block cap-form">
    ${selectField("客户租户","customer",scoped.map(item=>item.id),current.id,capacityNames(scoped))}
    ${selectField("请求 API Key","key",Object.keys(keys),"",keys)}
    ${selectField("请求流量等级","traffic",Object.keys(capacityTraffic),capacityView.traffic || "critical",capacityTraffic)}
    </div><div class="cap-preview-result" aria-live="polite"></div><p class="error" role="alert" hidden></p>`;
  showDrawer("规则试算","客户与算力匹配",body,action("关闭","close")+submit("开始试算"),"cap-preview");
}
function capacityResolve(customer,key,traffic) {
  const matched=capacityStore.rules.filter(rule=>rule.customer===customer && (!rule.traffic || rule.traffic===traffic) &&
    (!rule.key || rule.key===key));
  const denies=matched.filter(rule=>rule.mode==="deny");
  const allows=matched.filter(rule=>rule.mode==="allow");
  const specificity=rule=>Number(Boolean(rule.key))*2+Number(Boolean(rule.traffic));
  const highest=Math.max(-1,...allows.map(specificity));
  const effective=allows.filter(rule=>specificity(rule)===highest).sort((a,b)=>a.priority-b.priority);
  const blocked=new Set(denies.map(rule=>rule.provider));
  const allowed=effective.length ? [...new Set(effective.map(rule=>rule.provider))] : capacityProviders.map(item=>item.id);
  return {effective,denies,candidates:allowed.filter(id=>!blocked.has(id)).map(capacityProvider)};
}
function capacityLog(kind,model,scope,reason) {
  addEvent({kind,model,province:scope,reason,status:"已执行",capacity:true});
  let message="演示配置已保存";
  try {localStorage.setItem(capacityStorageKey,JSON.stringify(capacityStore));}
  catch {message="已保存到当前页面会话";}
  dialog.close();
  render();
  announce(message);
}
function onCapacitySubmit(type,id,form,data) {
  if (type==="cap-grade") {
    const item=capacityCustomer(id) || capacityProvider(id);
    const grades=capacityCustomer(id) ? capacityCustomerGrades : capacityProviderGrades;
    const grade=data.get("grade");
    if (!item || !Object.hasOwn(grades,grade)) return formError(form,"请选择有效分类。");
    const previous=capacityGrade(item,grades);
    capacityStore.grades[id]=grade;
    return capacityLog("修改分类",item.name,item.province || "all",`${grades[previous]} → ${grades[grade]}`);
  }
  if (type==="cap-remove") {
    const existing=capacityStore.rules.find(rule=>rule.id===id);
    if (!existing) return formError(form,"该规则已不存在。");
    capacityStore.rules=capacityStore.rules.filter(rule=>rule.id!==id);
    const customer=capacityCustomer(existing.customer);
    return capacityLog("删除匹配规则",customer.name,customer.province,capacityProvider(existing.provider).name+" · "+capacityModes[existing.mode]);
  }
  const values=Object.fromEntries(data);
  const customer=visible(capacityCustomers).find(item=>item.id===values.customer);
  if (!customer || (values.key && !Object.hasOwn(customer.keys,values.key))) return formError(form,"请选择有效客户和对应的 API Key。");
  if (values.traffic && !Object.hasOwn(capacityTraffic,values.traffic)) return formError(form,"请选择有效流量等级。");
  if (type==="cap-preview") {
    const result=capacityResolve(customer.id,values.key,values.traffic);
    const names=ids=>ids.map(id=>safe(capacityProvider(id).name)).join("、") || "—";
    form.querySelector(".cap-preview-result").innerHTML=`<div class="block"><h3>试算结果</h3>
      ${pair("匹配策略",result.effective.length ? "按白名单优先级" : "默认调度候选池")}
      ${pair("命中白名单",names(result.effective.map(rule=>rule.provider)))}
      ${pair("命中黑名单",names(result.denies.map(rule=>rule.provider)))}
      ${pair("可用供应商",result.candidates.length ? names(result.candidates.map(item=>item.id)) : "无可用供应商")}
    </div>`;
    return;
  }
  const provider=capacityProvider(values.provider);
  const priority=Number(values.priority);
  if (!provider || !Object.hasOwn(capacityModes,values.mode)) return formError(form,"请选择后向供应商和规则类型。");
  if (!Number.isInteger(priority) || priority<1 || priority>99) return formError(form,"优先级须为 1–99 的整数。");
  const conflicts=capacityStore.rules.some(rule=>rule.id!==id && ["customer","provider","key","traffic"].every(field=>rule[field]===values[field]));
  if (conflicts) return formError(form,"这个客户、供应商、API Key 和流量范围已配置规则，请编辑已有规则。");
  const rule={id:id || "route-"+Date.now(),...values,priority};
  capacityStore.rules=[...capacityStore.rules.filter(item=>item.id!==id),rule];
  capacityLog(id ? "更新匹配规则" : "新增匹配规则",customer.name,customer.province,
    provider.name+" · "+capacityModes[rule.mode]+" · "+(rule.key ? customer.keys[rule.key] : "全部 API Key")+" · "+(capacityTraffic[rule.traffic] || "全部流量"));
}
function onCapacityAction(op,id) {
  switch(op) {
    case "cap-customer":
      capacityView.selected=capacityView.selected===id ? "" : id;
      document.querySelector("#cap-board")?.dispatchEvent(new Event("capacity-selection"));
      break;
    case "cap-target":
      if (visible(capacityCustomers).some(item=>item.id===capacityView.selected)) capacityOpenRule(capacityView.selected,id);
      else announce("请先选择左侧客户。");
      break;
    case "cap-new":
      capacityRuleForm({customer:visible(capacityCustomers).find(item=>item.id===capacityView.selected)?.id || visible(capacityCustomers)[0].id,
        provider:capacityProviders[0].id,key:"",traffic:capacityView.traffic,mode:"allow",priority:10});
      break;
    case "cap-edit": {
      const rule=capacityScopedRules().find(item=>item.id===id);
      if (rule) capacityRuleForm(rule);
      break;
    }
    case "cap-grade": {
      const item=capacityCustomer(id) || capacityProvider(id);
      const grades=capacityCustomer(id) ? capacityCustomerGrades : capacityProviderGrades;
      if (!item) break;
      const label=capacityCustomer(id) ? "客户分类" : "算力分类";
      showDrawer("调整"+label,safe(item.name),
        `<div class="block cap-form">${selectField(label,"grade",Object.keys(grades),capacityGrade(item,grades),grades)}</div><p class="error" role="alert" hidden></p>`,
        action("取消","close")+submit("保存分类"),"cap-grade:"+id);
      break;
    }
    case "cap-remove": {
      const rule=capacityScopedRules().find(item=>item.id===id);
      if (!rule) break;
      const customer=capacityCustomer(rule.customer);
      const body=`<div class="block">${pair("客户",safe(customer.name))}${pair("用户 ID",safe(customer.userId))}
        ${pair("后向供应商",safe(capacityProvider(rule.provider).name))}${pair("规则类型",capacityRuleKind(rule))}</div><p class="error" role="alert" hidden></p>`;
      showDrawer("删除匹配规则","客户与算力匹配",body,action("取消","close")+submit("确认删除"),"cap-remove:"+id);
      break;
    }
    case "cap-preview":
      capacityPreviewForm();
      break;
  }
}
document.addEventListener("change",event=>{
  const control=event.target;
  if (control.name==="cap-traffic-filter") {
    capacityView.traffic=control.value;
    render();
    main.querySelector('[name="cap-traffic-filter"]').focus();
  }
  const type=control.form?.dataset.form?.split(":")[0];
  if (type==="cap-preview") control.form.querySelector(".cap-preview-result").innerHTML="";
  if (control.name!=="customer" || !["cap-rule","cap-preview"].includes(type)) return;
  const customer=capacityCustomer(control.value);
  const key=control.form.elements.namedItem("key");
  if (customer && key) {
    key.innerHTML=capacityKeyOptions(customer);
    if (type==="cap-preview") key.options[0].textContent="不指定 API Key";
  }
});

function disconnectCapacityMatching() {
  stopCapacityBoard?.();
  stopCapacityBoard=null;
}
function mountCapacityMatching() {
  const board=main.querySelector("#cap-board");
  const canvas=board.querySelector("canvas");
  const context=canvas.getContext("2d");
  const fromPorts=new Map([...board.querySelectorAll('[data-action="cap-customer"]')].map(port=>[port.dataset.id,port]));
  const toPorts=new Map([...board.querySelectorAll('[data-action="cap-target"]')].map(port=>[port.dataset.id,port]));
  const status=main.querySelector(".cap-selection");
  const rules=capacityScopedRules();
  const connections=new Map(rules.map(rule=>[`${rule.customer}|${rule.provider}|${rule.mode}`,rule]));
  const controller=new AbortController();
  const {signal}=controller;
  let drag=null, bufferedClick=false, target=null;
  if (!fromPorts.has(capacityView.selected)) capacityView.selected="";

  function draw() {
    const rect=board.getBoundingClientRect(), pixelRatio=Math.min(devicePixelRatio || 1,2);
    const width=Math.round(rect.width*pixelRatio), height=Math.round(rect.height*pixelRatio);
    if (canvas.width!==width || canvas.height!==height) {
      canvas.width=width;
      canvas.height=height;
    }
    context.setTransform(pixelRatio,0,0,pixelRatio,0,0);
    context.clearRect(0,0,rect.width,rect.height);
    const center=port=>{
      const bounds=port.getBoundingClientRect();
      return [bounds.left+bounds.width/2-rect.left,bounds.top+bounds.height/2-rect.top];
    };
    const line=(from,to,mode,active,preview=false)=>{
      const [sx,sy]=from, [tx,ty]=to;
      const bend=Math.max(24,Math.abs(tx-sx)*.46);
      context.beginPath();
      context.moveTo(sx,sy);
      context.bezierCurveTo(sx+bend,sy,tx-bend,ty,tx,ty);
      context.strokeStyle=mode==="deny" ? "#c45c60" : "#4c7bc9";
      context.globalAlpha=preview ? 1 : active ? .86 : .22;
      context.setLineDash(mode==="deny" || preview ? [6,5] : []);
      context.lineWidth=preview ? 2.4 : active ? 2 : 1.4;
      context.stroke();
    };
    for (const rule of connections.values()) {
      const from=center(fromPorts.get(rule.customer)), to=center(toPorts.get(rule.provider));
      const opposite=rule.mode==="allow" ? "deny" : "allow";
      if (connections.has(`${rule.customer}|${rule.provider}|${opposite}`)) {
        const shift=rule.mode==="allow" ? -4 : 4;
        from[1]+=shift;
        to[1]+=shift;
      }
      line(from,to,rule.mode,!capacityView.selected || capacityView.selected===rule.customer);
    }
    if (drag?.moved) line(center(drag.port),[drag.x-rect.left,drag.y-rect.top],"allow",true,true);
  }
  function select() {
    for (const [id,port] of fromPorts) port.setAttribute("aria-pressed",String(id===capacityView.selected));
    board.classList.toggle("cap-has-selection",Boolean(capacityView.selected));
    status.textContent=capacityView.selected ? `已选 ${capacityCustomer(capacityView.selected).name}，请选择供应商` : "";
    draw();
  }
  function resetDrag() {
    drag=null;
    target?.removeAttribute("data-drop-target");
    target=null;
    board.classList.remove("cap-is-dragging");
  }
  board.addEventListener("pointerdown",event=>{
    const port=event.target.closest('[data-action="cap-customer"]');
    if (!port || event.button!==0 || drag) return;
    port.setPointerCapture(event.pointerId);
    drag={port,id:event.pointerId,x:event.clientX,y:event.clientY,moved:false};
  },{signal});
  board.addEventListener("pointermove",event=>{
    if (!drag || drag.id!==event.pointerId) return;
    if (!drag.moved && Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<6) return;
    Object.assign(drag,{moved:true,x:event.clientX,y:event.clientY});
    board.classList.add("cap-is-dragging");
    const hit=document.elementFromPoint(drag.x,drag.y)?.closest("[data-cap-provider]");
    if (target!==hit) {
      target?.removeAttribute("data-drop-target");
      target=hit;
      target?.setAttribute("data-drop-target","");
    }
    draw();
  },{signal});
  board.addEventListener("pointerup",event=>{
    if (!drag || drag.id!==event.pointerId) return;
    const {port,moved}=drag;
    const hit=document.elementFromPoint(event.clientX,event.clientY)?.closest("[data-cap-provider]");
    resetDrag();
    if (!moved) return;
    bufferedClick=true;
    setTimeout(()=>{bufferedClick=false;},0);
    if (!hit) return draw();
    capacityView.selected=port.dataset.id;
    select();
    port.focus({preventScroll:true});
    capacityOpenRule(capacityView.selected,hit.dataset.capProvider);
  },{signal});
  board.addEventListener("pointercancel",()=>{resetDrag();draw();},{signal});
  board.addEventListener("click",event=>{
    if (!bufferedClick) return;
    event.preventDefault();
    event.stopPropagation();
    bufferedClick=false;
  },{signal,capture:true});
  board.addEventListener("capacity-selection",select,{signal});
  const observer=new ResizeObserver(draw);
  observer.observe(board);
  stopCapacityBoard=()=>{
    observer.disconnect();
    controller.abort();
  };
  select();
}
