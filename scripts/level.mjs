// Spielt Level von Anfang bis Ende: Ein Spieler, der Song und Regeln kennt, drückt zur richtigen Zeit (auf Wunsch mit menschlicher Streuung).
// Prüft dabei Punkte, Dauer und Darstellung (abgeschnittener, überlappender oder zu kleiner Text, Bedienelemente außerhalb des Fensters).
// Aufruf: node scripts/level.mjs alle | arten | s1k2,s3 | tap:2,s1k1:3   Umgebung: APPS, PORT, SIZE=900x660, LANG_=en, THEME=day, MUSIC=beat|songs|mix, NOISE=1, LOOK=5 (nur 5 s ansehen), SCALE=2 (scharfe Bilder), OUT=ordner. EPL-2.0, Link-Suite.
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import electron from "electron";

const E = process.env, APPS = Number(E.APPS) || 10, PORT = Number(E.PORT) || 9400, [W, H] = (E.SIZE ?? "1240x860").split("x").map(Number), LOOK = Number(E.LOOK) || 0, OUT = E.OUT ? path.resolve(E.OUT) : null;
if (OUT) await mkdir(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* Läuft in der Seite: der Spieler und die Prüfung der Darstellung. */
const PAGE = `(()=>{
navigator.requestMIDIAccess=async()=>({inputs:new Map(),outputs:new Map()}); /* echte Controller in Ruhe lassen */
const NOISE=${E.NOISE ? 1 : 0},SIG={1:30,2:20,3:14};
const g=()=>{let u=0;while(!u)u=Math.random();return Math.sqrt(-2*Math.log(u))*Math.cos(6.283*Math.random())};
const press=code=>dispatchEvent(new KeyboardEvent("keydown",{code,key:code==="Space"?" ":code,bubbles:true}));
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const NAME={intro:/^Intro/,verse:/^(Strophe|Verse)/,build:/^Build-up/,drop:/^(Drop|Refrain|Chorus)/,break:/^Break/,outro:/^Outro/};
const last=i=>i.shift+i.grid.length-1,kindAt=(i,b)=>{let r=null;for(const p of i.phrases)if(p.beat<=b)r=p;return r};
const starts=i=>{const o=[];i.phrases.forEach((p,k)=>{const e=i.phrases[k+1]?.beat??last(i);for(let b=p.beat;b<e&&(b===p.beat||e-b>=16);b+=32)if(b%4===0)o.push(b)});return o};
const secs=i=>{const o=[];for(const p of i.phrases){const l=o.at(-1);if(l&&l.kind===p.kind)continue;if(l)l.to=p.beat;o.push({from:p.beat,to:last(i),kind:p.kind})}return o};
const R=(a,n,s=1)=>Array.from({length:n},(_,i)=>a+i*s);
let shots=null;
addEventListener("academy-game",e=>{
  const {env,id}=e.detail,L=env.level,eng=env.eng,decks=[],hits=[],info=env.song.info;window.__env=env;
  if(!eng.__o){eng.__o=eng.deck;eng.__s=eng.oneShot}
  eng.deck=(...a)=>{const d=eng.__o.apply(eng,a),st=d.start;d.start=(b,...x)=>{d.from=b;return st.call(d,b,...x)};decks.push(d);return d};
  eng.oneShot=(b,at,...x)=>{hits.push({b,at:at??eng.ctx.currentTime});return eng.__s.call(eng,b,at,...x)};
  const err=()=>NOISE?g()*SIG[L]:0;
  /* Zielpunkte [Beat, Taste] zu einer Uhr; Beat → Zeitpunkt über die laufende Uhr. */
  const play=(clock,ms,list)=>{const q=[...list].sort((a,b)=>a[0]-b[0]);let i=0;env.frame(t=>{const b=clock(t);if(b===null)return;while(i<q.length&&(q[i][0]-b)*ms()<120){const d=(q[i][0]-b)*ms()+(t-performance.now())+env.offset+err(),c=q[i][1];env.after(Math.max(0,d),()=>typeof c==="string"?press(c):c());i++}})};
  const song=list=>play(t=>decks[0].beat(t),()=>decks[0].msPerBeat(),list),sp=b=>b.map(x=>[x,"Space"]);
  const first=()=>Math.ceil((decks[0].from+8)/4)*4;
  /* Puls: Beat 0 ist der erste gelegte Klang. */
  const pulse=list=>{const t0=hits[0].at,ms=60000/env.bpm;play(t=>(eng.heard(t)-t0)*env.bpm/60,()=>ms,list)};
  const beatOf=x=>Math.round((x.at-hits[0].at)*env.bpm/60*240)/240;
  const pick=(re)=>{const b=$$(".pick"),i=b.findIndex(x=>re.test(x.textContent.replace(/^\\d/,"")));return i};
  const quiz=f=>{let seen=null;env.frame(()=>{const h=$(".sheet-game h2")?.textContent,b=$$(".pick");if(!b.length||b[0].disabled||h===seen)return;seen=h;env.after(1500,()=>{const i=f();if(i<0)window.__bad=(window.__bad||"")+" keine passende Antwort";press("Digit"+(Math.max(0,i)+1))})})};
  const A={
    tap:()=>song(sp(R(first(),[32,48,64][L-1]))),
    silence:()=>song(sp(R(first(),2*(8+[8,16,24][L-1])+4))),
    one:()=>song(sp(R(first(),[8,12,16][L-1],4))),
    clap:()=>song(sp(R(first(),[32,48,48][L-1]).filter(b=>L!==2||b%2===1).map(b=>L===3?b+.5:b))),
    fade:()=>pulse(sp(R(4,[48,48,80][L-1]))),
    echo:()=>pulse(sp(hits.filter(x=>x.b===eng.tock).map(x=>beatOf(x)+4))),
    split:()=>pulse(sp([[1,2,1,2],[1,2,3,2,3,1],[1,2,3,4,3,4,2]][L-1].flatMap((n,i)=>R(0,8*n).map(s=>4+i*8+s/n)))),
    poly:()=>{const per=L===3?3:2,n=per+1,A=per*2,B=A+4*per,C=B+4*per,both=L===1?8:12,end=C+both*per;pulse([...R(A,end-A).filter(b=>b<B||b>=C).map(b=>[b,"KeyF"]),...R(0,(4+both)*n).map(i=>[B+i*per/n,"KeyJ"])])},
    fit:()=>{let done=0;env.frame(()=>{const b=$$(".sheet-game .btn.big");if(!b.length||b[0].disabled||done)return;done=1;const x=hits.filter(q=>q.b===eng.tock).at(-1),c=hits.filter(q=>q.b===eng.click).slice(-4),m=(c[3].at-c[0].at)/3,d=(x.at-c[0].at)/m-8;env.after(700,()=>{press(d<-.01?"ArrowLeft":d>.01?"ArrowRight":"ArrowDown");env.after(400,()=>{done=0})})})},
    faster:()=>{let done=0;env.frame(()=>{const b=$$(".sheet-game .btn.big");if(!b.length||b[0].disabled||done)return;done=1;const [x,y]=hits.slice(-2);env.after(2500,()=>{press(y.b.duration<x.b.duration?"ArrowRight":"ArrowLeft");env.after(400,()=>{done=0})})})},
    bpm:()=>{let d=null,n=0;env.frame(t=>{const D=decks.at(-1);if(D!==d){d=D;n=0;const go=()=>{if(D!==d)return;if(n>=16){press("Enter");return}press("Space");n++;env.after(D.msPerBeat()+err()*.3,go)};env.after(2500,go)}})},
    pads:()=>{const plan=[{0:1},{0:1,2:2},{0:1,1:2,2:3,3:4}][L-1],f=first(),D=decks[0].from+40;song([...R(f,48).filter(b=>plan[b%4]).map(b=>[b,"Digit"+plan[b%4]]),...R(D-16,17).map(b=>[b,()=>{const s=$(".vslider");s.value=Math.round(Math.min(1,(b-(D-16)+.5)/16)*100);s.dispatchEvent(new Event("input"))}])])},
    phrase:()=>{const all=starts(info),n=[3,5,7][L-1],i=all.indexOf(decks[0].from);song(sp(all.filter(b=>b>all[i]+4&&b<=(all[i+n]??last(info)-8))))},
    /* Drückt auf die erste hörbare neue Phrase, wie ein Mensch, der die Vorgabe nicht kennt. */
    drop:()=>{let d=null;env.frame(()=>{const D=decks.filter(x=>x.info===info).at(-1);if(!D||D===d||D.from===undefined)return;d=D;const P=starts(info).find(b=>b>D.from+.5);play(t=>D===d?D.beat(t):null,()=>D.msPerBeat(),[[P,"Space"]])})},
    bass:()=>{let d=null;env.frame(()=>{const D=decks.at(-2);if(!D||D===d||decks.length%2)return;d=D;const P=D.from+16,G=L===1?16:32;play(t=>D===d?D.beat(t):null,()=>D.msPerBeat(),[[P,"Digit1"],[P+G,"Digit2"],[P+2*G,"Digit3"]])})},
    match:()=>{const [a,b]=decks,s=$(".pitch"),want=Math.round((a.bpm/env.songB.info.bpm-1)*5000)*2;let nx=performance.now()+2500,on=0;env.frame(t=>{if(t<nx)return;const v=+s.value;if(Math.abs(v-want)>1){s.value=v+Math.sign(want-v)*Math.min(20,Math.abs(want-v));s.dispatchEvent(new Event("input"));nx=t+120;return}
      const x=b.beat(t)-a.beat(t),o=(x-Math.round(x))*a.msPerBeat();if(Math.abs(o)<8||on)return;on=1;const e=$$(".hold-btn")[o>0?0:1];e.dispatchEvent(new Event("pointerdown"));const ms=Math.min(3000,Math.abs(o)/.03);env.after(ms,()=>{e.dispatchEvent(new Event("pointerup"));on=0;nx=performance.now()+700})})},
    light:()=>lights(false),mix:()=>lights(true),
    which:()=>quiz(()=>pick(NAME[kindAt(info,decks.at(-1).from).kind])),
    next:()=>quiz(()=>pick(NAME[kindAt(info,decks.at(-1).from+(L===3?8:16)).kind])),
    wave:()=>quiz(()=>{if(L===1)return pick(NAME[kindAt(info,+$(".wv-mark.focus").dataset.from).kind]);const at=decks.at(-1).from,f=$$(".wv-mark").map(x=>+x.dataset.from),i=f.filter(x=>x<=at).length-1;return i}),
    parts:()=>cards(()=>decks.at(-1).from),
    sort:()=>cards(()=>{const x=hits.at(-1).b,p=x.getChannelData(0),R0=window.__ref.getChannelData(0),bl=60/env.bpm*x.sampleRate;return [0,1,2,3].map(q=>Math.min(...[-1,0,1].map(o=>{let d=0;for(let i=1;i<bl*.9;i+=3)d+=Math.abs(p[i]-(R0[Math.round(q*bl)+i+o]||0));return d})))}),
    count:()=>{let d=null;env.frame(()=>{const D=decks.at(-1);if(!D||D===d)return;d=D;play(t=>D===d?D.beat(t):null,()=>D.msPerBeat(),[[D.from+[32,32,24][L-1],"Space"]])})},
  };
  const lights=mix=>{const F={intro:1,verse:1,outro:1,build:2,drop:3,break:4},D={intro:.6,verse:.6,outro:.6,build:1,drop:1,break:.4},s=secs(info),from=decks[0].from,l=[];
    s.forEach((x,i)=>{if(x.to<=from)return;const at=Math.max(from+1,x.from);l.push([at,"Digit"+F[x.kind]]);if(L===3&&x.kind==="drop"&&x.from>from+4)l.push([x.from-2,"Digit5"]);
      if(mix){const set=v=>()=>{const q=$(".vslider");q.value=Math.round(v*100);q.dispatchEvent(new Event("input"))};if(x.kind==="build")for(let b=at;b<x.to;b++)l.push([b+.1,set(.35+.65*(b-x.from)/Math.max(8,x.to-x.from))]);else l.push([at+.1,set(D[x.kind])]);if(x.kind==="drop")for(let b=x.from;b<x.to;b+=4)if(b>=from)l.push([b+.02,"Space"])}});song(l)};
  const cards=read=>{let h0="",busy=0;env.frame(async()=>{const h=$(".sorter h2")?.textContent,c=$$(".scard");if(busy||!c.length||c[0].disabled||h===h0)return;busy=1;h0=h;const w=ms=>new Promise(r=>env.after(ms,r));window.__ref=hits.at(-1)?.b;await w(600);const v=[];for(let i=0;i<c.length;i++){press("Digit"+(i+1));await w(500);v.push({i,v:read()})}if(Array.isArray(v[0].v)){const P=a=>a.length<2?[a]:a.flatMap((x,k)=>P([...a.slice(0,k),...a.slice(k+1)]).map(r=>[x,...r]));const o=P([0,1,2,3]).map(q=>[q.reduce((m,at,k)=>m+v[k].v[at],0),q]).sort((a,b)=>a[0]-b[0])[0][1];v.forEach((x,k)=>{x.v=o[k]})}v.sort((a,b)=>a.v-b.v);if(new Set(v.map(x=>x.v)).size<v.length)window.__bad=(window.__bad||"")+" Karten nicht unterscheidbar";
    for(const x of v.slice(0,-1)){press("Digit"+(x.i+1));await w(150);press("Enter");await w(150)}press("Enter");busy=0})};
  queueMicrotask(()=>A[id]());
});
/* Darstellung: liefert Auffälligkeiten als kurze Texte. */
window.__audit=()=>{const root=$(".over")??document.body,out=new Set(),vw=innerWidth,vh=innerHeight,game=!!$(".sheet-game"),T=[];
  for(const e of root.querySelectorAll("*")){if(e.closest("[hidden]")||e.closest("svg")||e.matches("option,select,canvas"))continue;const own=[...e.childNodes].some(n=>n.nodeType===3&&n.data.trim()),btn=e.matches("button,input");if(!own&&!btn)continue;const r=e.getBoundingClientRect(),cs=getComputedStyle(e);if(!r.width||!r.height||cs.visibility==="hidden"||+cs.opacity<.05)continue;
    const t=(e.textContent||e.className).trim().slice(0,30),n=e.tagName.toLowerCase()+"."+(e.className||"")+" „"+t+"“";
    if(own&&e.scrollWidth>e.clientWidth+2&&cs.overflowX!=="visible"&&e.clientWidth)out.add("abgeschnitten "+n);
    if(r.right>vw+1||r.left<-1)out.add("seitlich draußen "+n);if(game&&(r.bottom>vh+1||r.top<-1))out.add("nicht im Bild "+n);
    if(own&&parseFloat(cs.fontSize)<11)out.add("Schrift "+cs.fontSize+" "+n);if(btn&&game&&e.matches("button")&&Math.min(r.width,r.height)<34)out.add("kleines Ziel "+Math.round(r.width)+"x"+Math.round(r.height)+" "+n);
    if(own){const q=document.createRange();for(const c of e.childNodes)if(c.nodeType===3&&c.data.trim()){q.selectNodeContents(c);const b=q.getBoundingClientRect();if(b.width)T.push({e,b,n})}}}
  for(let i=0;i<T.length;i++)for(let k=i+1;k<T.length;k++){const a=T[i].b,b=T[k].b;if(T[i].e===T[k].e)continue;const x=Math.min(a.right,b.right)-Math.max(a.left,b.left),y=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);if(x>3&&y>4&&!T[i].e.closest(".drag")&&!T[k].e.closest(".drag"))out.add("überlappt "+T[i].n+" × "+T[k].n)}
  const b=$(".over-body");if(b&&b.scrollHeight>b.clientHeight+2)out.add((game?"Spiel":"Seite")+" muss gescrollt werden +"+(b.scrollHeight-b.clientHeight));
  return [...out]};
})()`;

async function open(k) {
  const port = PORT + k, data = await mkdtemp(path.join(tmpdir(), "linkacademy-level-"));
  await writeFile(path.join(data, "link-academy.json"), JSON.stringify({ settings: { setupDone: true, calibrated: true, showStart: false, midiLights: false, lang: E.LANG_ ?? "de", theme: E.THEME ?? "night", music: E.MUSIC ?? "mix" }, progress: { v: 1, unlockAll: true } }));
  const app = spawn(electron, [".", `--remote-debugging-port=${port}`, "--mute-audio", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", "--no-intro"], { env: { ...process.env, LINKACADEMY_DATA: data }, stdio: "ignore" });
  let ws, id = 0; const wait = new Map(), errors = [];
  for (let i = 0; !ws; i++) {
    if (i > 100) throw new Error("App startet nicht");
    await sleep(250);
    const p = (await fetch(`http://127.0.0.1:${port}/json`).then(r => r.json()).catch(() => [])).find(x => x.type === "page" && x.url.includes("index.html"));
    if (p) { ws = new WebSocket(p.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; }); }
  }
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const w = wait.get(m.id); wait.delete(m.id); m.error ? w.rej(new Error(m.error.message)) : w.res(m.result); } if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description?.slice(0, 300) ?? m.params.exceptionDetails.text); if (m.method === "Log.entryAdded" && m.params.entry.level === "error") errors.push(m.params.entry.text); };
  const cmd = (method, params = {}) => new Promise((res, rej) => { wait.set(++id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
  const js = async code => { const r = await cmd("Runtime.evaluate", { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
  const shot = async n => { if (OUT) await writeFile(path.join(OUT, `${n}.jpg`), Buffer.from((await cmd("Page.captureScreenshot", { format: "jpeg", quality: 70 })).data, "base64")); };
  await cmd("Runtime.enable"); await cmd("Log.enable"); await cmd("Page.enable");
  await cmd("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: Number(E.SCALE) || 1, mobile: false });
  await cmd("Page.addScriptToEvaluateOnNewDocument", { source: PAGE }); await cmd("Page.reload"); await sleep(1200);
  await js(`for(let i=0;i<100&&!document.querySelector(".pathbar");i++)await new Promise(r=>setTimeout(r,50));document.querySelector("#start .start-btn[data-nav='1']")?.click()`);
  // Ein echter Klick, damit der Ton anlaufen darf.
  for (const type of ["mousePressed", "mouseReleased"]) await cmd("Input.dispatchMouseEvent", { type, x: 3, y: 3, button: "left", clickCount: 1 });
  return { js, shot, errors, steps: () => js(`return [...document.querySelectorAll("[data-step]")].map(x=>x.dataset.step)`), close: async () => { ws.close(); app.kill(); await sleep(300); await rm(data, { recursive: true, force: true }); } };
}

const boot = await open(0), all = (await boot.steps()).filter(s => /^s\d+k\d+:(\d+|song)$/.test(s));
const GAMES = ["tap", "silence", "one", "bpm", "faster", "pads", "phrase", "drop", "match", "bass", "light", "clap", "fade", "echo", "split", "fit", "poly", "mix", "which", "wave", "next", "parts", "sort", "count"];
const want = process.argv[2] ?? "arten", todo = want === "alle" ? all : want === "arten" ? GAMES.flatMap(x => [1, 2, 3].map(l => `${x}:${l}`)) : want.split(",").flatMap(w => (all.filter(s => s === w || s.startsWith(w + (/k/.test(w) ? ":" : "k"))).length ? all.filter(s => s === w || s.startsWith(w + (/k/.test(w) ? ":" : "k"))) : [w]));
const rows = [], total = todo.length, t0 = Date.now();

async function level(a, item) {
  const free = /^([a-z]+):([123])$/.exec(item), tag = item.replace(":", "-"), look = new Map(), see = async w => { for (const x of await a.js(`return __audit()`)) look.set(x, w); };
  a.errors.length = 0;
  await a.js(`window.__bad="";document.querySelector(".close-btn")?.click()`);
  if (free) await a.js(`[...document.querySelectorAll(".tabs button")][1].click();document.querySelector('[data-game="${free[1]}"]').click();[...document.querySelectorAll(".srcbox .seg button")][${free[2] - 1}].click()`);
  else await a.js(`[...document.querySelectorAll(".tabs button")][0].click();const e=document.querySelector('[data-step="${item}"]');e.scrollIntoView({block:"center"});e.click()`);
  await sleep(150); await see("Start"); await a.shot(`${tag}-1start`);
  const name = await a.js(`return document.querySelector(".over h1").textContent+" | "+(document.querySelector(".srcbox")?.textContent??"")`);
  await a.js(`document.querySelector(".over .btn.primary").click();for(let i=0;i<600&&!document.querySelector(".sheet-game");i++)await new Promise(r=>setTimeout(r,20))`);
  const s0 = Date.now(); let n = 0, msg = "";
  while (Date.now() - s0 < 240_000) {
    const st = await a.js(`return document.querySelector(".result")?"fertig":document.querySelector(".sheet-game")?"spielt":"weg"`);
    if (st !== "spielt") { msg = st; break; }
    if (LOOK && n >= LOOK) { msg = "angesehen"; await see("Spiel"); await a.shot(`${tag}-2spiel`); break; }
    await see(`Spiel ${n}`);
    if ([1, 6, 14, 24].includes(n)) await a.shot(`${tag}-2spiel${n}`);
    n++; await sleep(900);
  }
  const sec = Math.round((Date.now() - s0) / 1000);
  if (msg === "fertig") { await sleep(120); await see("Ergebnis"); await a.shot(`${tag}-3ergebnis`); }
  const r = msg === "fertig" ? await a.js(`return {s:+document.querySelector(".result .bignum").textContent,l:[...document.querySelectorAll(".result li")].map(x=>x.textContent).join(" · ")}`) : msg === "angesehen" ? { s: 100, l: "nur angesehen" } : { s: -1, l: msg === "weg" ? await a.js(`return document.querySelector(".note.err")?.textContent??"weg"`) : "läuft nach 240 s noch" };
  rows.push({ item, name, sec, score: r.s, lines: r.l, bad: await a.js(`return window.__bad`), look: [...look], errors: [...a.errors] });
  const x = rows.at(-1);
  console.log(`${x.score >= (E.NOISE ? 60 : 90) && !x.bad && !x.errors.length ? "ok  " : "FAIL"} ${item.padEnd(9)} ${String(x.score).padStart(3)} ${String(sec).padStart(3)} s  ${name.slice(0, 70)} · ${x.lines}${x.bad}${x.errors.length ? " FEHLER " + x.errors[0] : ""}`);
}
const work = async (a, k) => { await sleep(k * 400); for (;;) { const item = todo.shift(); if (!item) break; try { await level(a, item); } catch (e) { rows.push({ item, score: -1, look: [], errors: [String(e)] }); console.log(`FAIL ${item} ${e}`); } } await a.close(); };
await Promise.all([work(boot, 0), ...Array.from({ length: Math.min(APPS, total) - 1 }, (_, i) => open(i + 1).then(a => work(a, i + 1)))]);
if (OUT) await writeFile(path.join(OUT, "ergebnis.json"), JSON.stringify(rows, null, 1));
const by = new Map(); for (const r of rows) for (const [x0] of r.look) { const x = x0.replace(/[\d.,]+/g, "#"); by.set(x, [...(by.get(x) ?? []), r.item]); }
console.log(`\n${rows.length} von ${total} Level in ${Math.round((Date.now() - t0) / 1000)} s. Darstellung:`);
for (const [x, l] of [...by].sort((a, b) => b[1].length - a[1].length)) console.log(`  ${l.length}× ${x}  (${[...new Set(l)].slice(0, 4).join(", ")})`);
process.exit(rows.some(r => r.score < (E.NOISE ? 60 : 90) || r.bad || r.errors.length) ? 1 : 0);
