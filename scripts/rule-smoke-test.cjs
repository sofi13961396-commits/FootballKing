const fs = require("node:fs");
const vm = require("node:vm");
const html = fs.readFileSync("app/src/main/assets/index.html", "utf8");
const match = html.match(/<script>([\s\S]*?)<\/script>/);
if (!match) throw new Error("Game script not found");
const localModeChecks = [
  ["local two-player option", html.includes('<option value="local">دو نفره روی یک گوشی</option>')],
  ["player-specific turn labels", html.includes("function turnDisplay(team)")],
  ["AI difficulty hidden in local mode", html.includes('function syncModeControls(){const local=$("playMode").value==="local";$("levelLabel").hidden=local;')],
  ["local mode resets match before play", html.includes('$("playMode").onchange=()=>{let next=$("playMode").value;')],
  ["AI resumes after a goal when red starts", html.includes('render();if(turn==="R"&&$("playMode").value==="ai")scheduleAI();return}')],
  ["blocked friendly or non-keeper shot target is rejected", html.includes('if(targetPiece&&(targetPiece.t===turn||targetPiece.k!=="K"))')]
];
const cupChecks = [
  ["offline cup panel", html.includes('id="cupPanel"') && html.includes('id="cupStart"')],
  ["cup progress is stored locally", html.includes('localStorage.setItem("fk_cup"')],
  ["cup only advances after match completion", html.includes("function completeCupMatch()") && html.includes("completeCupMatch();")],
  ["draw requires replay", html.includes("مسابقه جام مساوی شد؛ برای صعود همین مرحله را دوباره بازی کن.")],
  ["unfinished cup recovers safely after reload", html.includes('if(cupState.status==="playing")cupState.status="ready"')]
];
for (const [name, passed] of cupChecks) {
  if (!passed) throw new Error("Cup progression check failed: " + name);
}
for (const [name, passed] of localModeChecks) {
  if (!passed) throw new Error("Local multiplayer check failed: " + name);
}

class FakeElement {
  constructor(id = "") { this.id=id; this.textContent=""; this.innerHTML=""; this.value=id==="duration"?"7":id==="playMode"?"ai":id==="level"?"2":""; this.disabled=false; this.children=[]; this.dataset={}; this.className=""; this.style={setProperty(){}}; this.addEventListener=()=>{}; this.classList={add(){},remove(){},toggle(){},contains(){return false}}; }
  setAttribute() {}
  appendChild(x) { this.children.push(x); }
  scrollIntoView() {}
}
const elements = new Map();
const get = id => { if (!elements.has(id)) elements.set(id,new FakeElement(id)); return elements.get(id); };
const board = new FakeElement("board");
const document = {
  getElementById:get,
  createElement:()=>new FakeElement(),
  querySelector:sel=>sel===".board"?board:new FakeElement(sel),
  querySelectorAll:()=>[]
};
const localStorage = {getItem:()=> "1", setItem(){}, removeItem(){}};
vm.runInNewContext(match[1], {
  document, localStorage, console, Math, JSON, Number, String, Array, Object,
  setInterval:()=>1, setTimeout:()=>1, clearTimeout(){}, confirm:()=>true
}, {timeout:3000});
const report = get("ruleHealth").textContent;
if (!/\d+ موفق/.test(report) || report.includes("ناموفق") || report.includes("خطا:")) {
  console.error("Rule smoke tests failed:", report);
  process.exit(1);
}
console.log("Rule smoke tests passed:", report);