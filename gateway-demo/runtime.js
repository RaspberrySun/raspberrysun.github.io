const main = document.querySelector("#main");
const dialog = document.querySelector("#detail");
const toast = document.querySelector("#toast");
const schedulerTitle = "全局调度器配置";
const historyKey = "raspberrysun.gateway-demo.records.v1";
let province = "all";
let activePage = "matching";
let opener = null;
let toastTimer = null;
let records = [];
try {
  const saved = JSON.parse(localStorage.getItem(historyKey) || "[]");
  if (Array.isArray(saved)) records = saved;
} catch {}

const safe = value => String(value).replace(/[&<>"']/g, char => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
})[char]);
const visible = items => items.filter(item => province==="all" || item.province==="all" || item.province===province);
const scopeLabel = value => value==="all" ? "全部区域" : safe(value);
const action = (label,op,id="",primary=false) =>
  `<button type="button" class="btn${primary ? " primary" : ""}" data-action="${op}" data-id="${safe(id)}">${label}</button>`;
const editBtn = (label,op,id="") =>
  `<button type="button" class="link" data-action="${op}" data-id="${safe(id)}">${label}</button>`;
const noRows = (columns,text) => `<tr><td colspan="${columns}" class="empty">${text}</td></tr>`;
const pair = (label,value) => `<div class="pair"><span>${label}</span><strong>${value}</strong></div>`;
const submit = label => `<button type="submit" class="btn primary">${label}</button>`;
const options = (values,selected,labels={}) => values.map(value=>
  `<option value="${safe(value)}" ${value===selected ? "selected" : ""}>${safe(labels[value] || value)}</option>`).join("");
const selectField = (label,name,values,selected,labels) =>
  `<label class="form-field"><span>${label}</span><select name="${name}">${options(values,selected,labels)}</select></label>`;
const number = (label,name,value,min,max) =>
  `<label class="form-field"><span>${label}</span><input type="number" name="${name}" value="${value}" min="${min}" max="${max}" required></label>`;
const wrapTable = (headers,rows) => `<div class="scroll"><table class="table"><thead><tr>${headers.map(label=>
  `<th scope="col">${label}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>`;

function layoutHeader(buttons="") {
  const title = activePage==="matching" ? "客户与算力匹配" : "执行记录";
  const hint = activePage==="matching" ? "按客户、API Key 和流量等级配置供应商匹配规则。" : "查看此浏览器里的演示配置变更。";
  return `<header class="heading"><div><h1 tabindex="-1">${title}</h1><p>${hint}</p></div><div class="actions">${buttons}</div></header>`;
}
function addEvent({kind,model,province,reason}) {
  records.unshift({time:new Date().toLocaleString("zh-CN"),kind,model,province,reason});
  records = records.slice(0,80);
  try { localStorage.setItem(historyKey,JSON.stringify(records)); } catch {}
}
function recordsPage() {
  const rows = visible(records).map(event => `<tr><td>${safe(event.time)}</td><td>${safe(event.kind)}</td><td>${safe(event.model)}</td>
    <td>${scopeLabel(event.province)}</td><td>${safe(event.reason)}</td></tr>`).join("");
  return layoutHeader()+`<section class="panel">${wrapTable(["时间","事件","配置对象","区域","变更内容"],
    rows || noRows(5,"暂无演示配置变更。"))}</section>`;
}
function render() {
  disconnectCapacityMatching();
  main.innerHTML = activePage==="matching" ? capacityMatchingPage() : recordsPage();
  if (activePage==="matching") mountCapacityMatching();
  document.querySelectorAll(".workspace-bar nav button").forEach(button => {
    const current = button.dataset.action===(activePage==="matching" ? "public-match" : "public-records");
    if (current) button.setAttribute("aria-current","page");
    else button.removeAttribute("aria-current");
  });
}
function showDrawer(title,subtitle,body,buttons,form) {
  if (!dialog.open) opener=document.activeElement;
  dialog.innerHTML=`<form class="drawer" data-form="${safe(form)}"><header class="drawer-head">
    <div><small>${safe(subtitle)}</small><h2 id="dialog-title" tabindex="-1">${safe(title)}</h2></div>
    <button class="close" type="button" data-action="close" aria-label="关闭详情">×</button></header>
    <div class="drawer-body">${body}</div><footer class="drawer-footer">${buttons}</footer></form>`;
  if (!dialog.open) dialog.showModal();
  dialog.querySelector("h2").focus();
}
function formError(form,message) {
  const error=form.querySelector(".error");
  error.textContent=message;
  error.hidden=false;
}
function announce(message) {
  clearTimeout(toastTimer);
  toast.textContent=message;
  toastTimer=setTimeout(()=>{toast.textContent="";},3500);
}
document.addEventListener("click",event=>{
  const button=event.target.closest("button[data-action]");
  if (!button) return;
  const {action:op,id}=button.dataset;
  if (op.startsWith("cap-")) return onCapacityAction(op,id);
  if (op==="close") return dialog.close();
  if (op==="public-match" || op==="public-records") {
    activePage=op==="public-match" ? "matching" : "records";
    render();
    main.querySelector("h1").focus();
  }
});
document.querySelector("#scope").addEventListener("change",event=>{
  province=event.target.value;
  render();
});
dialog.addEventListener("submit",event=>{
  event.preventDefault();
  const [type,id=""]=event.target.dataset.form.split(":");
  onCapacitySubmit(type,id,event.target,new FormData(event.target));
});
dialog.addEventListener("close",()=>{
  if (opener?.isConnected) opener.focus();
  else main.querySelector("h1")?.focus();
});
render();
