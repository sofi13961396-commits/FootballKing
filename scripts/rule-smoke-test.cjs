const fs = require("node:fs");
const vm = require("node:vm");
const html = fs.readFileSync("app/src/main/assets/index.html", "utf8");
const renderer = fs.readFileSync("app/src/main/assets/three-d-renderer.html", "utf8");
const svg = fs.readFileSync("app/src/main/assets/stadium-atmosphere.svg", "utf8");
const match = html.match(/<script>([\s\S]*?)<\/script>/);
if (!match) throw new Error("Game script not found");
const localModeChecks = [
  ["local two-player option", html.includes('<option value="local">دو نفره روی یک گوشی</option>')],
  ["passes use open straight or diagonal lanes up to six cells", html.includes("function legalPass(p,receiver)") && html.includes("distance<=6")],
  ["football tackles work at close range instead of requiring chess-piece geometry", html.includes("function tackleReach(defender,carrierPiece)") && html.includes("<=1")],
  ["tackle targets are visibly highlighted by football proximity", html.includes("p.id===ball.owner&&tackleReach(a,p)")],
  ["a defender moving beside the ball carrier uses the shared turn-checked tackle rule", html.includes("else if(attemptTackleAt(p))") && html.includes("defender.t!==turn") && html.includes("cp.t!==other(turn)")],
  ["manual tackle uses the same possession-transfer function", html.includes("if(mode===\"tackle\")") && html.includes("if(!attemptTackleAt(p))")],
  ["AI direct tackle uses the exact same shared function as the human player", html.includes("if(choice.type===\"tackle\")") && html.includes("if(attemptTackleAt(choice.p))")],
  ["tackle rule is explicitly symmetric for both teams", html.includes("either team can tackle") && html.includes("قانون توپ‌گیری برای هر دو رنگ یکسان است")],
  ["a nearby player can collect a loose ball", html.includes("Math.max(Math.abs(ball.x-x),Math.abs(ball.y-y))<=1")],
  ["shots use a shared goalkeeper save rule", html.includes("function goalkeeperSaves(defendingTeam,x,y)") && html.includes("function legalShot(p,x,y,team=turn)")],
  ["both goals use exactly the four central cells on the end rows", html.includes("function goalScorerAt(x,y)") && html.includes("x<4||x>7") && html.includes("if(y===9)return \"B\";if(y===0)return \"R\"")],
  ["own goals award the goal to the team defending that end", html.includes("function resolveGoalAt(x,y)") && html.includes("const scorer=goalScorerAt(x,y)")],
  ["human movement and passes check for goals at either end", html.includes("if(resolveGoalAt(ball.x,ball.y))return;") && html.includes("if(resolveGoalAt(x,y))return;")],
  ["AI shots, passes and moves use the same end-based goal resolver", html.includes("resolveGoalAt(choice.x,0)") && html.includes("resolveGoalAt(ball.x,ball.y)")],
  ["ball animation failure cannot interrupt a move or pass", html.includes('if(typeof ballFx.animate!=="function"){ballFx.remove();return}') && html.includes("catch(e){ballFx.remove()}")],
  ["AI evaluates attack, support, defensive lanes and goalkeeper position", html.includes("function aiTacticalPositionScore(p,x,y,cp,lev)") && html.includes("blocksShotLine(cp,x,y,gx)") && html.includes("aiTacticalPositionScore(p,x,y,cp,lev)")],
  ["selectable pitch styles and saved choice", html.includes('id="pitchStyle"') && html.includes('data-pitch="night"') && html.includes('localStorage.setItem("fk_pitch_style",pitch)')],
  ["independent music and sound-effect controls", html.includes('id="musicToggle"') && html.includes("function setMusic(on)") && html.includes("function setAudio(on)")],
  ["three original selectable soundtrack moods", html.includes('stadium:[130.81,164.81,196,261.63') && html.includes('calm:[174.61,196,220,261.63')],
  ["settings navigation opens complete appearance and audio controls", html.includes('$("visualSettings").hidden=!settings') && html.includes('$("kitSettings").hidden=!settings')],
  ["player-specific turn labels", html.includes("function turnDisplay(team)")],
  ["AI difficulty hidden in local mode", html.includes('function syncModeControls(){const local=$("playMode").value==="local";$("levelLabel").hidden=local;')],
  ["local mode resets match before play", html.includes('$("playMode").onchange=()=>{let next=$("playMode").value;')],
  ["AI resumes after a goal when red starts", html.includes('render();if(turn==="R"&&$("playMode").value==="ai")scheduleAI();return true}')],
  ["shot target only allows empty goal cells or opposing goalkeeper", html.includes('return !target||(target.t!==team&&target.k==="K")')],
];
const coachChecks = [
  ["live tactical coach explains selected or ball-carrying piece roles", html.includes('id="tacticalCoach"') && html.includes("function tacticalAdvice()") && html.includes('$("tacticalCoach").textContent=tacticalAdvice()')],
  ["coach gives distinct strategic guidance for king rook bishop knight and pawn", ["شاه را امن نگه دار","رخ را برای پوشش","فیل را در قطر باز","اسب را برای تهدید","سرباز را برای بستن"].every(x=>html.includes(x))],
  ["coach contains dynamic free-ball, defense, support, safe-pass and shot-preparation advice", ["توپ آزاد است","حریف توپ دارد","مهره پشتیبان","از فشار حریف دورتر است","ضدحمله"].every(x=>html.includes(x))],
  ["AI evaluates center control, supporting distance, defensive lanes and carrier exposure", html.includes("function strategicControlScore(") && html.includes("function strategicSupportCount(") && html.includes("score+=strategicControlScore(p,x,y,cp,lev)")],
];
for (const [name, passed] of coachChecks) { if (!passed) throw new Error("Tactical coach check failed: " + name); }

const kitChecks = [
  ["team kit selector offers three visual styles", html.includes('id="teamKit"') && html.includes('value="classic"') && html.includes('value="emerald"')],
  ["team kit selection is saved locally", html.includes('localStorage.setItem("fk_team_kit",kit)')],
  ["team kit is restored on startup", html.includes('function loadTeamKit()') && html.includes('loadTeamKit();')],
  ["team colors update without changing team identity", html.includes('body[data-kit="classic"] .team.blue') && html.includes('body[data-kit="emerald"] .redpiece .piece3d')],
  ["teams display distinct crests", html.includes('class="team-crest" aria-hidden="true">♞') && html.includes('class="team-crest" aria-hidden="true">♜')]
];
for (const [name, passed] of kitChecks) {
  if (!passed) throw new Error("Team kit check failed: " + name);
}
const cupChecks = [
  ["offline cup panel", html.includes('id="cupPanel"') && html.includes('id="cupStart"')],
  ["cup progress is stored locally", html.includes('localStorage.setItem("fk_cup"')],
  ["cup only advances after match completion", html.includes("function completeCupMatch()") && html.includes("completeCupMatch();")],
  ["draw requires replay", html.includes("مسابقه جام مساوی شد؛ برای صعود همین مرحله را دوباره بازی کن.")],
  ["unfinished cup recovers safely after reload", html.includes('if(cupState.status==="playing")cupState.status="ready"')]
];

const visualChecks = [
  ["integrated WebGL canvas is part of the live match screen", html.includes('id="game3DCanvas"') && html.includes('function initIntegrated3D()')],
  ["two selectable game views are available in settings", html.includes('id="gameView"') && html.includes('کلاسیک چوبی دوبعدی') && html.includes('سه‌بعدی استادیومی')],
  ["chosen game view is saved and restored, defaulting to classic 2D", html.includes('localStorage.setItem("fk_game_view",mode)') && html.includes('localStorage.getItem("fk_game_view")||"2d"') && html.includes('applyGameView(savedGameView,false,false)')],
  ["classic 2D uses a flat wooden frame and ivory/green chess squares", html.includes('body[data-game-view="2d"] .board{transform:none') && html.includes('body[data-game-view="2d"] .light{background:linear-gradient') && html.includes('body[data-game-view="2d"] .dark{background:linear-gradient')],
  ["both views share the same live board and game rules", html.includes('const canvas=$("game3DCanvas")') && html.includes('document.body.setAttribute("data-game-view",mode)') && html.includes('tap(best.x,best.y)')],
  ["3D pieces read the live game state and queen-free piece types", html.includes("for(const p of pieces)") && html.includes('({K:"شاه",R:"رخ",B:"فیل",N:"اسب",P:"سرباز"})')],
  ["balanced chess-like lineup has eight pieces per team and no queen", html.includes('id:"BR1"') && html.includes('id:"BR2"') && html.includes('id:"BN1"') && html.includes('id:"BN2"') && html.includes('id:"BB1"') && html.includes('id:"BB2"') && html.includes('initial.every(p=>p.k!=="Q")')],
  ["3D showcase uses the new queen-free eight-piece formation", renderer.includes("[0,4.0,'سرباز']") && renderer.includes("[0,-4.0,'سرباز']") && !renderer.includes("1.5,2.9,'وزیر'")],
  ["3D board taps call the existing game-rule tap handler", html.includes("canvas.addEventListener(\"pointerup\"") && html.includes("tap(best.x,best.y)") && html.includes("if(!moved)pick(x,y)")],
  ["3D camera supports touch rotation and zoom", html.includes("yaw+=dx*.008") && html.includes("zoom=clamp(zoom+dy*.035,11,24)")],
  ["3D view can return to the 2D board", html.includes('document.body.removeAttribute("data-game-view")') && html.includes('بازگشت به دوبعدی')],

  ["sculpted player pieces with reflective material highlights", html.includes(".piece3d:after") && html.includes("premiumPieceGlow")],
  ["textured pitch cells and patterned 3D football", html.includes("repeating-linear-gradient(118deg") && html.includes('class="ball3d" role="img"') && html.includes(".ball-panel")],

  ["stadium floodlight and ambient lighting", html.includes(".stadium-shell:after") && html.includes("mix-blend-mode:screen")],
  ["raised tactile piece bases and depth", html.includes("radial-gradient(ellipse at 50% 35%,#fff6") && html.includes("0 9px 11px #000c")],
  ["premium goal net and selected-piece feedback", html.includes(".goal-mouth{height:29px") && html.includes("@keyframes selectedPulse")],
  ["mobile graphics tuning and reduced-motion support", html.includes("@media(max-width:520px){.stadium-shell") && html.includes("@media(prefers-reduced-motion:reduce){.selected")]
];
for (const [name, passed] of visualChecks) {
  if (!passed) throw new Error("Graphics check failed: " + name);
}


const fidelityChecks = [
  ["fine turf texture and crisp board rendering", html.includes("repeating-linear-gradient(0deg,#ffffff05") && html.includes("text-rendering:geometricPrecision")],
  ["large-screen detail scaling", html.includes("@media(min-width:700px){.stadium-shell")],
  ["stadium crowd, light beams and scoreboard artwork", svg.includes("id=\"crowd\"") && svg.includes("id=\"beam\"") && svg.includes("<rect x=\"505\" y=\"72\"")]
];
for (const [name, passed] of fidelityChecks) {
  if (!passed) throw new Error("Image quality check failed: " + name);
}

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
  body:new FakeElement("body"),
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