export type SignLocale = "en" | "ja";

export const signFile = (locale: SignLocale) => locale === "ja" ? "room-sign.ja.html" : "room-sign.html";
export const signPath = (locale: SignLocale) => "/room-sign/" + signFile(locale);

// A complete file, including the controls. Keep the script usable without a
// server, account, storage, app install, web font or network connection.
export function roomSignHTML(locale: SignLocale) {
  const ja = locale === "ja";
  const copy = ja ? {
    title: "部屋の空き表示", label: "部屋の状況", free: "空いています",
    busy: "集中中", time: "現在時刻", left: "残り時間",
    test: "10秒テスト", end: "終了して空きに戻す", unit: "分", start: "集中する時間を選択",
    live: "空きに戻る時刻",
  } : {
    title: "Room sign", label: "Room status", free: "Available",
    busy: "Focus", time: "Local time", left: "Time left",
    test: "Test 10 sec", end: "End early", unit: " min", start: "Choose focus time",
    live: "Available at",
  };
  return `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${copy.title}</title>
<link rel="icon" href="data:,">
<style>
*{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0;color:#122624;background:#eff3e8;font:600 16px/1.28 system-ui,sans-serif;--signal:#0e7255;--soft:#ccebd8}
body.busy{color:#301c14;background:#fff1d9;--signal:#984118;--soft:#ffd9ab}
main{min-height:100vh;display:flex;flex-direction:column;justify-content:center;gap:14px;padding:18px 22px;margin:auto;width:100%;max-width:1600px}
header,.readout{display:flex;align-items:center;justify-content:space-between;gap:8px}
header{color:var(--signal);font-size:14px;text-transform:uppercase;letter-spacing:.08em}
header span{display:flex;align-items:center;gap:8px}
.dot{width:15px;height:15px;background:currentColor;border-radius:100%;box-shadow:0 0 0 4px var(--soft);margin:4px}
.busy .dot{border-radius:2px}
.slots{width:53px;height:15px;background:repeating-linear-gradient(115deg,transparent 0,transparent 4px,currentColor 4px,currentColor 7px)}
h1{margin:0;font-size:17vw;line-height:1.1;letter-spacing:-.055em;font-weight:750}
:lang(ja) h1{font-size:13vw;letter-spacing:-.045em;line-height:1.28}
.readout{color:var(--signal)}
#number{font-size:10vw;line-height:1;letter-spacing:-.045em;font-weight:660;font-variant-numeric:tabular-nums}
#label{font-size:16px}
.track{height:7px;background:var(--soft);overflow:hidden;border-radius:2px}
#bar{height:100%;background:var(--signal);width:100%}
#options{display:grid;grid-template-columns:1.32fr 1fr 1fr 1fr;gap:8px}
button{min-height:48px;font:inherit;font-size:15px;background:transparent;border:1.5px solid currentColor;color:inherit;border-radius:10px;cursor:pointer;touch-action:manipulation;padding:8px 4px}
button:hover{background:var(--soft)}
#end,button:first-child{background:#132b29;border-color:#132b29;color:#fff}
#end:hover,button:first-child:hover{background:#244b46}
button:focus-visible{outline:3px solid #125dd5;outline-offset:2px}
#active{display:grid;grid-template-columns:1fr auto;gap:10px;align-items:center}
#end{padding-inline:18px}
#back{font-variant-numeric:tabular-nums}
#active,#options{margin-top:4px}
@media(max-width:450px){
  main{padding:15px;gap:14px}
  #options{grid-template-columns:1fr 1fr}
  #active{grid-template-columns:1fr;min-height:104px}
  h1{font-size:18vw}
  #number{font-size:13vw}
}
@media(min-width:761px) and (min-height:480px){
  main{gap:4vh;padding:4vh 5vw}
  h1{font-size:min(17vw,28vh,260px)}
  :lang(ja) h1{font-size:min(13vw,27vh,206px)}
  #number{font-size:min(10vw,18vh,153px)}
  header,#label,#active{font-size:clamp(16px,2vw,40px)}
  button{font-size:clamp(16px,2.5vw,36px)}
  #options button,#end{min-height:64px}
  .track{height:12px}
}
@media(min-width:451px) and (max-height:479px){
  h1{font-size:min(16vw,25vh)}
  :lang(ja) h1{font-size:min(13vw,24vh)}
  #number{font-size:min(10vw,14vh)}
  main{gap:11px}
}
</style></head>
<body>
<main>
<header><span><i class="dot" aria-hidden="true"></i>${copy.label}</span><i class="slots" aria-hidden="true"></i></header>
<h1 aria-live="polite" aria-atomic="true" id="status">${copy.free}</h1>
<div class="readout"><span id="label">${copy.time}</span><span id="number" role="timer" aria-live="off">–:–</span></div>
<div class="track" aria-hidden="true"><div id="bar"></div></div>
<div id="options" role="group" aria-label="${copy.start}">
<button data-seconds="10">${copy.test}</button>
${[5,25,45].map(m => `<button data-seconds="${60*m}">${m}${copy.unit}</button>`).join("\n")}
</div>
<div id="active" hidden><span id="back"></span><button id="end">${copy.end}</button></div>
<noscript>${ja ? "表示を切り替えるにはJavaScriptが必要です。" : "The timer needs JavaScript."}</noscript>
</main>
<script>
(function () {
  "use strict";
  function el(id) { return document.getElementById(id); }
  function two(n) { return (n < 10 ? "0" : "") + n; }
  function clock(date) { return two(date.getHours()) + ":" + two(date.getMinutes()); }
  var status = el("status"), label = el("label"), options = el("options"), active = el("active");
  var deadline = 0, duration = 0, trigger = null;
  function report(action) {
    if (window.parent !== window && location.protocol !== "file:") {
      parent.postMessage({type: "hackshop-room-sign", action: action, seconds: duration}, location.origin);
    }
  }
  function refresh() {
    var now = Date.now();
    var ms = deadline - now;
    if (deadline && ms <= 0) finish(true);
    var seconds = Math.max(0, Math.ceil(ms / 1000));
    var text = deadline ? two(Math.floor(seconds / 60)) + ":" + two(seconds % 60) : clock(new Date(now));
    if (el("number").textContent !== text) el("number").textContent = text;
    var fill = deadline ? Math.min(100, 100 * ms / (duration * 1000)) : 100;
    if (el("bar").style.width !== fill + "%") el("bar").style.width = fill + "%";
  }
  function start() {
    trigger = this;
    duration = Number(this.getAttribute("data-seconds"));
    deadline = Date.now() + duration * 1000;
    var until = new Date(deadline);
    status.textContent = "${copy.busy}";
    document.body.className = "busy";
    label.textContent = "${copy.left}";
    el("back").textContent = "${copy.live} " + clock(until) + ":" + two(until.getSeconds());
    options.hidden = true;
    active.hidden = false;
    refresh();
    el("end").focus({preventScroll:true});
    report("start");
  }
  function finish(elapsed) {
    var restore = document.activeElement === el("end") && document.hasFocus();
    deadline = 0;
    document.body.className = "";
    status.textContent = "${copy.free}";
    label.textContent = "${copy.time}";
    active.hidden = true;
    options.hidden = false;
    if (restore && trigger) trigger.focus({preventScroll:true});
    report(elapsed ? "elapsed" : "stop");
  }
  var buttons = options.querySelectorAll("button");
  for (var i = 0; i < buttons.length; i++) buttons[i].addEventListener("click",start);
  el("end").addEventListener("click",function(){ if (deadline) { finish(false); refresh(); } });
  document.addEventListener("visibilitychange",refresh);
  window.addEventListener("pageshow",refresh);
  refresh();
  setInterval(refresh,500);
})();
</script></body></html>`;
}
