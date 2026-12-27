// Spielt die gebaute App wirklich durch (Chrome DevTools Protocol, eigener Datenordner, ohne echte CDJs) und macht
// Bildschirmfotos. Die „Spieler“ lesen nur, was auf dem Bildschirm steht. Aufruf: npm run e2e [-- nur,diese,teile]
// Ohne Angabe laufen alle Teile gleichzeitig, jeder in einer eigenen App mit eigenem Datenordner.
// EPL-2.0, Link-Suite.
import { spawn } from "node:child_process";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import electron from "electron";

const only = process.argv[2]?.split(",");
if (!only) {
  const PARTS = ["lektion,tap,silence", "faster,one", "pads,drop", "bass,bpm", "phrase", "fit", "light", "mix", "match,clap,fade", "echo,split", "genres,drive", "mikro,ansicht", "timing", "midi", "poly", "pfad", "musik", "einrichten,touch", "which,wave,next", "parts,sort", "count", "songs", "songpads,ziehen", "marken", "stufe1", "stufe2", "stufe3"];
  const t0 = Date.now(), codes = await Promise.all(PARTS.map((p, i) => new Promise(res => {
    const c = spawn(process.execPath, [process.argv[1], p], { env: { ...process.env, LINKACADEMY_PORT: String(9340 + i) } });
    let out = ""; c.stdout.on("data", d => { out += d; }); c.stderr.on("data", d => { out += d; });
    c.on("exit", code => { console.log(`---- ${p} (${Math.round((Date.now() - t0) / 1000)} s)\n${out.trimEnd()}`); res(code); });
  })));
  process.exit(codes.some(c => c !== 0) ? 1 : 0);
}
const PORT = Number(process.env.LINKACADEMY_PORT) || 9337, part = n => only.includes(n);
const SHOTS = path.resolve("docs/screenshots"), data = await mkdtemp(path.join(tmpdir(), "linkacademy-e2e-"));
await mkdir(SHOTS, { recursive: true });
// Einrichten ist schon erledigt, außer im Teil, der genau das prüft. „pfad“ beginnt am Ende der ersten Kategorie.
await writeFile(path.join(data, "link-academy.json"), JSON.stringify({ settings: { setupDone: !part("einrichten"), music: ["pfad", "musik", "stufe1", "stufe2", "stufe3"].some(part) ? "mix" : "beat" }, progress: part("musik") ? { v: 1, done: ["l:beat"] } : part("pfad") ? { v: 1, done: ["l:beat", ...[2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => `s1k1:${i}`)], best: { "l:beat": 100, ...Object.fromEntries([2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => [`s1k1:${i}`, i === 2 ? 62 : i === 4 ? 65 : 95])) } } : { v: 1, unlockAll: only.some(p => p.startsWith("stufe")) } }));
// Falsches Mikrofon: ein Klatscher alle 0,55 s.
const SR = 48000, WAV = path.join(data, "klatschen.wav"), n = Math.round(SR * 0.55) * 8, wav = Buffer.alloc(44 + n * 2);
wav.write("RIFF", 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(n * 2, 40);
for (let i = 0; i < n; i++) { const t = (i % Math.round(SR * 0.55)) / SR; wav.writeInt16LE(Math.round((Math.random() * 2 - 1) * 14000 * Math.exp(-t * 90)), 44 + i * 2); }
await writeFile(WAV, wav);
const app = spawn(electron, [".", `--remote-debugging-port=${PORT}`, "--mute-audio", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", "--no-intro", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--disable-features=AudioServiceSandbox", // sonst darf der Tondienst die Datei nicht lesen
   `--use-file-for-fake-audio-capture=${WAV}`], { env: { ...process.env, LINKACADEMY_DATA: data }, stdio: ["ignore", "ignore", "pipe"] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0, failed = 0, ending = false;
app.on("exit", (c, s) => { if (!ending) { console.log(`FAIL App beendet sich mitten im Lauf (${c ?? s})`); process.exit(1); } });
setTimeout(() => { console.log("FAIL Zeitgrenze 170 s"); app.kill(); process.exit(1); }, 170_000).unref();
const wait = new Map(), errors = [];
const cmd = (method, params = {}) => new Promise((res, rej) => { wait.set(++id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
const js = async code => { const r = await cmd("Runtime.evaluate", { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
const shot = async n => { const { data: d } = await cmd("Page.captureScreenshot", { format: "png" }); await writeFile(path.join(SHOTS, `${n}.png`), Buffer.from(d, "base64")); };
const key = async code => { const k = code === "Space" ? " " : code.replace(/^Digit/, ""); await cmd("Input.dispatchKeyEvent", { type: "rawKeyDown", code, key: k }); await cmd("Input.dispatchKeyEvent", { type: "keyUp", code, key: k }); };
// Echter Klick (gilt als Benutzergeste, sonst bleibt der Ton gesperrt).
const click = async (sel, text = "") => {
  const p = await js(`const root=document.querySelector(".over,.modal-back")??document;const e=[...root.querySelectorAll(${JSON.stringify(sel)})].find(x=>x.textContent.includes(${JSON.stringify(text)}));if(!e)return null;e.scrollIntoView({block:"center"});await new Promise(r=>setTimeout(r,60));const b=e.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2,off:e.disabled===true}`);
  if (!p || p.off) throw new Error(`nicht klickbar: ${sel} ${text}`);
  await cmd("Input.dispatchMouseEvent", { type: "mousePressed", ...p, button: "left", clickCount: 1 });
  await cmd("Input.dispatchMouseEvent", { type: "mouseReleased", ...p, button: "left", clickCount: 1 });
  await sleep(120);
};
const ok = (n, c, info = "") => { console.log(`${c ? "ok  " : "FAIL"} ${n} ${info}`); if (!c) failed++; };

// Jeder Spieler gehört zu genau einem Spiel: `live()` wird falsch, sobald das Ergebnis da ist oder ein neues Spiel beginnt.
const PRESS = `const run=window.__run=(window.__run||0)+1,$=s=>document.querySelector(s),live=()=>window.__run===run&&!$(".result")&&!!$(".sheet-game");
const press=c=>{if(live())window.dispatchEvent(new KeyboardEvent("keydown",{code:c,bubbles:true}))},txt=s=>$(s)?.textContent??"",len=60000/(window.__bpm||120);
const each=f=>new Promise(r=>{const t=()=>{if(!live())return r();f();requestAnimationFrame(t)};t()});
const watch=(sel,on)=>{let last=-1;return()=>{const i=[...document.querySelectorAll(sel)].findIndex(x=>x.classList.contains("on"));if(i!==last){last=i;if(i>=0)on(i)}}};
const at=(t,c)=>setTimeout(()=>press(c),Math.max(0,t+(window.__shift||0)-performance.now()));
/* Beat-Uhr aus den Punkten: früheste Anzeige je Beat, danach mit bekanntem Tempo weiter. */
const clock=(sel)=>{let t0=0,n=0,k=-1;const w=watch(sel,i=>{const t=performance.now();if(!t0){t0=t;n=i;return}const b=Math.round((t-t0)/len);t0=Math.min(t0,t-b*len)});return{tick:w,beat:()=>t0?n+(performance.now()-t0)/len:-1,time:b=>t0+(b-n)*len}};
const every=(c,from,step,code)=>{let next=from;return()=>{c.tick();while(c.beat()>=0&&c.beat()>next-1){at(c.time(next),code);next+=step}}};`;
// Spieler je Spiel: drücken, was die Anzeige verlangt.
const D = '".tap-stage .dots i"';
const BOTS = {
  tap: `await each(every(clock(${D}),4,1,"Space"))`,
  silence: `await each(every(clock(${D}),4,1,"Space"))`,
  one: `await each(every(clock(${D}),8,4,"Space"))`,
  bpm: `await each((()=>{let next=0;return()=>{const t=performance.now(),f=[...document.querySelectorAll(".center-col .btn")].find(x=>!x.disabled&&x.offsetParent);if(f){f.click();return}if(t>=next&&$(".tap-pad")){next=t+484;press("Space")}}})())`,
  pads: `await each((()=>{const w=every(clock(".mpads .mpad:nth-child(-n+4)"),8,4,"Digit1");return()=>{w();const k=$(".knob-want"),s=$(".vslider");const v=Math.round(parseFloat(k.style.height||"0"));if(v>0&&v>=+s.value){s.value=v;s.dispatchEvent(new Event("input"))}}})())`,
  phrase: `await each(every(clock(${D}),32,32,"Space"))`,
  drop: `await each((()=>{let last="";return()=>{const t=txt(".tap-msg");if(t==="1"&&last!=="1")at(performance.now()+len-8,"Space");last=t}})())`,
  match: `const s=$(".pitch");await each((()=>{let next=0;return()=>{const t=performance.now();if(t<next)return;const [a,b]=[...document.querySelectorAll(".deck b")].map(x=>parseFloat(x.textContent));if(!a||!b)return;const h=txt(".tap-sub");
    if(/Tempo hoch|Tempo runter/.test(h)){s.value=+s.value+(/hoch/.test(h)?1:-1)*Math.max(4,Math.round(Math.abs(a/b-1)*10000));s.dispatchEvent(new Event("input"));next=t+200;return}
    const off=(parseFloat($(".phase-bar i").style.left)-50)/100;if(Math.abs(off)>.03){const e=document.querySelectorAll(".match-ctl .big")[off>0?0:1];e.dispatchEvent(new Event("pointerdown"));const d=Math.min(2500,Math.abs(off)*(60000/a)/.03);setTimeout(()=>e.dispatchEvent(new Event("pointerup")),d);next=t+d+500}}})())`,
  bass: `await each((()=>{let last="";return()=>{const t=txt(".tap-sub"),m=/in (\\d+) /.exec(t);if(m&&m[1]==="1"&&t!==last){const i=[...document.querySelectorAll(".act")].findIndex(x=>x.classList.contains("next"));at(performance.now()+len-20,"Digit"+(i+1))}last=t}})())`,
  light: `const L=()=>{let cur="";return()=>{const h=parseFloat($(".song-line .head").style.left||"0"),s=[...document.querySelectorAll(".sec")].filter(x=>parseFloat(x.style.left)<=h+.01).at(-1);const k=s?.className;if(k&&k!==cur){cur=k;press("Digit"+(["s-warm","s-build","s-drop","s-break"].findIndex(c=>s.classList.contains(c))+1))}}};await each(L())`,
  faster: `await each((()=>{let d=false;return()=>{const b=$(".sheet-game .btn.big");if(b&&!b.disabled&&!d){d=true;press("ArrowRight")}if(b?.disabled)d=false}})())`,
  clap: `await each(every(clock(${D}),8,1,"Space"))`,
  fade: `await each(every(clock(${D}),4,1,"Space"))`,
  // Echo: liest das Muster aus der Zeile und spielt es einen Takt später nach.
  echo: `const c=clock(${D});let done=-1;await each(()=>{c.tick();const b=c.beat(),r=Math.floor((b-4)/8);if(b>=4&&(b-4)%8>=1&&(b-4)%8<4&&r!==done){done=r;[...document.querySelectorAll(".strip i")].forEach((x,i)=>{if(x.classList.contains("want"))at(c.time(4+r*8+4+i/4),"Space")})}})`,
  split: `const c=clock(${D}),P=[1,2,1,2];let next=4;await each(()=>{c.tick();while(c.beat()>=0&&c.beat()>next-1&&next<36){at(c.time(next),"Space");next+=1/P[Math.floor((next-4+1e-6)/8)]}})`,
  fit: BOT_FIT(),
  poly: `const c={t0:0};let a=4,b=12,go=false;const w=watch(".lanes .strip:nth-of-type(1) i",i=>{const t=performance.now();if(!c.t0&&i===0)c.t0=t});await each(()=>{w();if(!c.t0)return;const B=(performance.now()-c.t0)/len,T=x=>c.t0+x*len;while(B>a-1&&a<36){if(a<12||a>=20)at(T(a),"KeyF");a++}while(B>b-1&&b<36-1e-6){at(T(b),"KeyJ");b+=2/3}})`,
  // Fragen: Die Lösung kommt aus dem Aufbau des einfachen Beats, nicht aus der App.
  which: BOT_ASK(0), wave: BOT_ASK(0), next: BOT_ASK(16),
  // Karten: Die Lösung kommt aus dem abgespielten Ton. Song: Startstelle im Song. Beat: Vergleich mit dem ganzen Takt.
  parts: BOT_CARDS(`const at=__src.at(-1).off;`, `(a,b)=>a.v-b.v`),
  sort: BOT_CARDS(`const x=__src.at(-1).buf,p=x.getChannelData(0),R=ref.getChannelData(0),bl=60/95*x.sampleRate;let at=0,m=1e9;for(let q=0;q<4;q++)for(const o of [-1,0,1]){let d=0;for(let i=1;i<bl*.9;i+=3)d+=Math.abs(p[i]-R[Math.round(q*bl)+i+o]);if(d<m){m=d;at=q}}`, `(a,b)=>a.v-b.v`),
  count: `let n=0,ts=[];await each(()=>{const k=document.querySelectorAll(".bars i.on").length;if(k<n){n=0;ts=[]}if(k>n){n=k;ts.push(performance.now());if(k===8)at(ts[7]+(ts[7]-ts[1])/6-8,"Space")}})`,
  mix: `const c={};let cur="",d=0,fl=0;await each(()=>{const h=parseFloat($(".song-line .head").style.left||"0"),s=[...document.querySelectorAll(".sec")].filter(x=>parseFloat(x.style.left)<=h+.01).at(-1),k=s?.className;if(k&&k!==cur){cur=k;press("Digit"+(["s-warm","s-build","s-drop","s-break"].findIndex(c=>s.classList.contains(c))+1));fl=performance.now()}
    const w=$(".knob-want"),v=$(".mix-row .vslider");v.value=Math.round(parseFloat(w.style.height||"60"));v.dispatchEvent(new Event("input"));if(/s-drop/.test(cur)&&performance.now()>=fl-8){press("Space");fl+=4*len}})`,
};
// „Passt der Schlag?“ klingt nur: Der Spieler rät immer dasselbe und trifft genau ein Drittel.
function BOT_FIT() { return `await each((()=>{let d=false;return()=>{const b=$(".sheet-game .btn.big");if(b&&!b.disabled&&!d){d=true;press("ArrowDown")}if(b?.disabled)d=false}})())`; }
function BOT_ASK(add) { return `const F=[["Intro",8],["Strophe",8],["Build-up",8],["Drop",16],["Break",8],["Build-up",8],["Drop",16],["Outro",8]],name=b=>{let e=0;for(const [k,n] of F){e+=n*4;if(b<e)return k}};
  await each((()=>{let q="";return()=>{const t=txt(".sheet-game h2"),m=$(".wv-mark"),p=[...document.querySelectorAll(".pick")];if(t===q||!m||!p.length||p[0].disabled)return;q=t;const w=name(+m.dataset.from+${add}),i=p.findIndex(x=>x.textContent.slice(1)===w);setTimeout(()=>press("Digit"+(i+1)),700)}})())`; }
function BOT_CARDS(read, cmp) { return `let round="";while(live()){const h=txt(".sorter h2"),cs=[...document.querySelectorAll(".scard")];if(!cs.length||h===round||cs[0].disabled){await new Promise(r=>setTimeout(r,60));continue}round=h;const W=ms=>new Promise(r=>setTimeout(r,ms)),ref=__src.at(-1)?.buf,v=[];
  for(let i=0;i<cs.length;i++){press("Digit"+(i+1));await W(120);${read}v.push({i,v:at})}v.sort(${cmp});for(const x of v.slice(0,-1)){press("Digit"+(x.i+1));await W(60);press("Enter");await W(60)}press("Enter")}`; }
const MIN = { which: 100, wave: 100, next: 100, parts: 100, sort: 100, count: 90, tap: 80, silence: 80, one: 80, pads: 80, phrase: 80, drop: 60, match: 60, bass: 80, light: 80, clap: 80, fade: 80, echo: 80, split: 80, fit: 30, poly: 80, mix: 75 };

try {
  for (let i = 0; !ws; i++) {
    if (i > 60) throw new Error("App startet nicht");
    await sleep(250);
    const t = await fetch(`http://127.0.0.1:${PORT}/json`).then(r => r.json()).catch(() => []);
    const p = t.find(x => x.type === "page" && x.url.includes("index.html"));
    if (p) { ws = new WebSocket(p.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; }); }
  }
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id) { const w = wait.get(m.id); wait.delete(m.id); m.error ? w.rej(new Error(m.error.message)) : w.res(m.result); }
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === "Log.entryAdded" && m.params.entry.level === "error") errors.push(m.params.entry.text);
  };
  await cmd("Runtime.enable"); await cmd("Log.enable"); await cmd("Page.enable");
  // Gedachter Akai LPD8: window.__midi(status, note, wert) schickt eine Nachricht, wie ein echtes Gerät am Web MIDI.
  await cmd("Page.addScriptToEvaluateOnNewDocument", { source: `{const i={name:"LPD8 (gedacht)",state:"connected",onmidimessage:null};navigator.requestMIDIAccess=async()=>({inputs:new Map([["a",i]]),outputs:new Map()});window.__midi=(...d)=>i.onmidimessage?.({data:Uint8Array.from(d),timeStamp:performance.now()});window.__pad=n=>{__midi(0x99,35+n,100);setTimeout(()=>__midi(0x89,35+n,0),40)}}` });
  // Merkt sich, was wann aus welcher Stelle abgespielt wird, und die dekodierten Songs.
  await cmd("Page.addScriptToEvaluateOnNewDocument", { source: `{window.__src=[];window.__dec=[];const S=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(w,o,...x){__src.push({buf:this.buffer,off:o??0});return o===undefined?S.call(this,w):S.call(this,w,o,...x)};const D=BaseAudioContext.prototype.decodeAudioData;BaseAudioContext.prototype.decodeAudioData=async function(d){const b=await D.call(this,d);__dec.push(b);return b}}` });
  // „einrichten“: Was aus dem Lautsprecher kommt, hört das Mikrofon 90 ms später; __knock lässt einen Anschlag hören.
  if (part("einrichten") || part("musik")) await cmd("Page.addScriptToEvaluateOnNewDocument", { source: `{const C=AudioNode.prototype.connect;let bus;AudioNode.prototype.connect=function(d,...x){if(d instanceof AudioDestinationNode&&!bus){const c=this.context,dl=c.createDelay(1);dl.delayTime.value=.09;const o=c.createMediaStreamDestination();C.call(dl,o);bus={c,dl,o}}if(d instanceof AudioDestinationNode&&!window.__deaf)C.call(this,bus.dl);return C.call(this,d,...x)};
    navigator.mediaDevices.getUserMedia=async()=>bus.o.stream.clone();window.__knock=at=>{const c=bus.c,b=c.createBuffer(1,2400,c.sampleRate),p=b.getChannelData(0);for(let i=0;i<2400;i++)p[i]=(Math.random()*2-1)*.5*Math.exp(-i/250);const s=c.createBufferSource();s.buffer=b;C.call(s,bus.o);s.start(at)};window.__now=()=>bus.c.currentTime;window.__lat=()=>bus.c.outputLatency||bus.c.baseLatency||0}` });
  await cmd("Page.reload"); await sleep(600);
  await js(`for(let i=0;i<100&&!document.querySelector(".pathbar");i++)await new Promise(r=>setTimeout(r,50))`);
  ok("Startbildschirm im Suite-Stil", await js(`return !document.querySelector("#start").hidden&&document.querySelectorAll("#start .start-btn").length`) === 7);
  await sleep(500);
  if (part("ansicht")) {
    await shot("startbildschirm");
    ok("Startbildschirm nennt das Ausgabegerät und den Controller", await js(`for(let i=0;i<60&&document.querySelector(".start-out").textContent.length<3;i++)await new Promise(r=>setTimeout(r,50));return document.querySelector(".start-out").textContent.length>2&&/LPD8/.test(document.querySelector("#start").textContent)`), await js(`return document.querySelector(".start-out").textContent`));
    await click("#start .seg button", "Tag"); await sleep(200); await shot("startbildschirm-tag"); await click("#start .seg button", "Nacht");
  }
  await click("#start .start-btn", "Lernweg"); if (part("ansicht")) await shot("lernweg");
  ok("Lernweg: drei Stufen mit je 10 Kategorien, je 10 Level, echter Beat, Review und Wiederholung", await js(`const u=[...document.querySelectorAll(".unit")];return [document.querySelectorAll(".stage-title").length,u.length,u.every(x=>x.querySelectorAll(".step").length===13&&x.querySelectorAll(".step.real").length===1&&x.querySelectorAll(".step.end").length===2)].join()`) === "3,30,true");

  if (part("einrichten")) {
    await click('.pathbar .btn.primary');
    ok("Vor der ersten Lektion kommt das Einrichten", await js(`return document.querySelector(".setup")?.dataset.setup`) === "sound"); await sleep(300); await shot("einrichten-ton");
    await click(".btn", "Ton testen"); await sleep(300); await click(".setup .btn.primary"); await sleep(300); await shot("einrichten-messen");
    await click(".setup .btn.primary", "Messen");
    await js(`for(let i=0;i<400&&!document.querySelector(".setup .tap-pad");i++)await new Promise(r=>setTimeout(r,50))`); await shot("einrichten-tippen");
    // Taste drücken, der Anschlag ist 40 ms nach dem Tastensignal am Mikrofon.
    await js(`for(let i=0;i<8;i++){const t=__now();window.dispatchEvent(new KeyboardEvent("keydown",{code:"Space",key:" ",bubbles:true}));__knock(t+.04);await new Promise(r=>setTimeout(r,420+i*13))}`);
    await js(`for(let i=0;i<60&&!document.querySelector(".three-ways");i++)await new Promise(r=>setTimeout(r,50))`); await shot("einrichten-fertig");
    const m = await js(`return {v:[...document.querySelectorAll(".three-ways .bignum")].map(x=>parseInt(x.textContent)),lat:Math.round(__lat()*1000),note:document.querySelector(".setup .note")?.textContent??""}`);
    // Der gedachte Mikrofonweg hat selbst eine unbekannte kleine Verzögerung. Klicks (90 ms Weg) und Anschläge (40 ms) müssen unabhängig dieselbe ergeben.
    const own = m.v[2] + m.lat - 90, own2 = m.v[2] - m.v[0] - 40;
    ok("Verzögerung über die Klicks plausibel", own >= 0 && own <= 45, `${m.v[2]} ms, dazu ${m.lat} ms vom System, Rest ${own} ms ${m.note}`);
    ok("Tasten getrennt vom Mikrofon gemessen", Math.abs(own - own2) <= 12, `${m.v[0]} ms, Rest ${own2} ms`);
    await sleep(800); await click(".setup .btn.primary"); await sleep(200);
    ok("Dann kommt der erkannte Controller", await js(`return document.querySelector(".setup")?.dataset.setup+/LPD8/.test(document.querySelector(".setup").textContent)`) === "miditrue"); await js(`__pad(3)`); await shot("einrichten-midi");
    await click(".setup .btn.primary"); ok("Danach beginnt die Lektion", await js(`return !!document.querySelector(".lcard")`));
    await js(`document.querySelector('.close-btn').click()`); await click('.pathbar .btn.primary'); ok("Einrichten kommt nur einmal", await js(`return !!document.querySelector(".lcard")`)); await js(`document.querySelector('.close-btn').click()`);
    // Nach dem Messen nur klatschen: Der Klatscher fällt am Mikrofon mit dem Beat aus dem Lautsprecher zusammen (Weg 90 ms). Tasten zählen dabei nicht.
    await click(".tabs button", "Üben"); await click('[data-game="clap"]');
    ok("Nach dem Messen ist Klatschen voreingestellt", await js(`return document.querySelector(".over h1").textContent`) === "Klatsch mit");
    await js(`window.__bpm=120`); await click(".over .btn.primary"); await js(`for(let i=0;i<200&&!document.querySelector(".sheet-game");i++)await new Promise(r=>setTimeout(r,50))`);
    await js(PRESS + `const c=clock('.tap-stage .dots i');let next=8;await each(()=>{c.tick();while(c.beat()>=0&&c.beat()>next-.5){__knock(__now()+(c.time(next)-performance.now())/1000+.09-__lat());if(next===10)press("Space");next++}})`);
    const cl = await js(`return {s:+document.querySelector(".result .bignum").textContent,l:document.querySelector(".result ul").textContent}`);
    ok("Nur mit Klatschen gespielt, im Takt gewertet", cl.s >= 80, `${cl.s} Punkte – ${cl.l}`);
    await js(`document.querySelector('.close-btn').click()`);
    // Tippen nicht zu hören: nichts raten, sondern im Takt mittippen lassen. Hier tippt jemand gleichmäßig 60 ms nach dem Klick.
    const row = () => click('.status-btns [aria-label="Einstellungen"]').then(() => js(`await new Promise(r=>setTimeout(r,300));const r=[...document.querySelectorAll(".setrow")].find(x=>/^Verzögerung/.test(x.textContent));const t=r.textContent;r.querySelector(".btn").click();return t`));
    await row(); await sleep(300); await click(".setup .btn.primary", "Messen"); await js(`for(let i=0;i<400&&!document.querySelector(".setup .tap-pad");i++)await new Promise(r=>setTimeout(r,50));for(let i=0;i<8;i++){window.dispatchEvent(new KeyboardEvent("keydown",{code:"Space",key:" ",bubbles:true}));await new Promise(r=>setTimeout(r,420))}await new Promise(r=>setTimeout(r,900))`);
    ok("Leises Tippen: nichts geschätzt, sondern Mittippen angeboten", /zu leise/.test(await js(`return document.querySelector(".setup h1").textContent`)), await js(`return document.querySelector(".setup h1").textContent`)); await shot("einrichten-leise");
    await click(".setup .btn.primary"); await sleep(800);
    await js(`const S=AudioBufferSourceNode.prototype.start;window.__starts=[];AudioBufferSourceNode.prototype.start=function(t,...x){__starts.push(t);return S.call(this,t,...x)}`); await click(".over .btn.primary", "Starten");
    await js(`await new Promise(r=>setTimeout(r,300));const n=performance.now()/1000,c=__now();for(const t of __starts)setTimeout(()=>window.dispatchEvent(new KeyboardEvent("keydown",{code:"Space",key:" ",bubbles:true})),(t-c+__lat()+.06)*1000);await new Promise(r=>setTimeout(r,12500))`);
    const tapd = await js(`return document.querySelector(".over .lead").textContent`); ok("Mittippen stellt die Tasten ein", (n => n >= 52 && n <= 72)(+(/(-?\d+) ms/.exec(tapd)?.[1] ?? 0)), tapd);
    await click(".over .btn.primary", "Fertig"); await sleep(400); await js(`document.querySelector('.close-btn')?.click()`); await sleep(200); await js(`document.querySelector('.close-btn')?.click()`);
    // Stummer Lautsprecher: klare Meldung statt falscher Werte.
    await click('.status-btns [aria-label="Einstellungen"]'); await js(`document.querySelector(".set-box input[type=range]").value=0;document.querySelector(".set-box input[type=range]").dispatchEvent(new Event("input"));[...document.querySelectorAll(".setrow")].find(x=>/^Verzögerung/.test(x.textContent)).querySelector(".btn").click()`); await sleep(300);
    await click(".setup .btn.primary", "Messen"); await js(`for(let i=0;i<400&&!document.querySelector(".setup .note.err");i++)await new Promise(r=>setTimeout(r,50))`);
    ok("Nicht gehört: Meldung statt falscher Werte", /nicht sicher gehört/.test(await js(`return document.querySelector(".setup .note.err")?.textContent??""`)));
    await js(`document.querySelector('.close-btn').click()`); await sleep(200); await js(`document.querySelector('.close-btn')?.click()`);
  }
  // Jedes Spiel-Level einer Stufe einmal starten: Song, Tempo und Level müssen zusammenpassen und das Spiel muss laufen.
  for (const n of [1, 2, 3]) if (part(`stufe${n}`)) {
    const ids = await js(`return [...document.querySelectorAll('[data-step^="s${n}k"]:not(.end)')].map(x=>x.dataset.step)`), bad = [];
    await cmd("Input.dispatchMouseEvent", { type: "mousePressed", x: 5, y: 5, button: "left", clickCount: 1 }); await cmd("Input.dispatchMouseEvent", { type: "mouseReleased", x: 5, y: 5, button: "left", clickCount: 1 });
    for (const id of ids) {
      const e = await js(`const w=ms=>new Promise(r=>setTimeout(r,ms)),$=s=>document.querySelector(s);$('[data-step="${id}"]').click();await w(20);const t=$(".over .srcbox")?.textContent??"";$(".over .btn.primary").click();
        for(let i=0;i<300&&!$(".sheet-game");i++)await w(20);if(!$(".sheet-game"))return "startet nicht: "+t;await w(350);const f=$(".sheet-game")?"":"bricht ab: "+($(".note.err")?.textContent??"");$(".close-btn").click();await w(10);return f`);
      if (e) bad.push(`${id} ${e}`);
    }
    ok(`Stufe ${n}: alle ${ids.length} Spiel-Level starten`, ids.length === 100 && !bad.length, bad.join(" | "));
  }
  if (part("pfad")) {
    ok("Nach den Leveln kommt „Und jetzt am ganzen Song“", await js(`return document.querySelector(".step:has(.go)").dataset.step`) === "s1k1:song"); await sleep(300); await shot("lernweg-echt");
    await click('[data-step="s1k1:song"]'); await shot("echter-beat"); await js(`window.__bpm=128`); await click(".over .btn.primary");
    await js(`for(let i=0;i<300&&!document.querySelector(".sheet-game");i++)await new Promise(r=>setTimeout(r,50))`); await js(PRESS + BOTS.tap);
    ok("Echter Song: im Takt gewertet", await js(`return +document.querySelector(".result .bignum").textContent`) >= 90, await js(`return document.querySelector(".result ul").textContent`)); await js(`document.querySelector('.close-btn').click()`); await sleep(300);
    ok("Lernweg steht am Review", await js(`return document.querySelector(".step:has(.go)").dataset.step`) === "s1k1:review"); await sleep(300); await shot("lernweg-review");
    await click('[data-step="s1k1:review"]'); await shot("review"); await click(".btn.primary");
    let wrong = true;
    for (let i = 0; i < 4; i++) {
      const q = await js(`return document.querySelector(".over h1").textContent`), a = /jedem Beat/.test(q) ? "Bassdrum" : /spät/.test(q) ? "Mitzählen" : "verzögern";
      if (wrong) { await js(`[...document.querySelectorAll(".opt")].find(x=>!x.textContent.includes("${a}")).click()`); wrong = false; } else await click(".opt", a);
      await click(".btn.primary");
    }
    ok("Review: falsche Frage kommt noch einmal, Wertung stimmt", /2 von 3/.test(await js(`return document.querySelector(".result")?.textContent??""`)), await js(`return document.querySelector(".result li")?.textContent??"kein Ergebnis"`));
    await sleep(800); await click(".result .btn.primary"); await shot("wiederholung");
    ok("Wiederholung wählt die schwächsten Übungen", /100 BPM.*62.*120 BPM.*65/.test(await js(`return document.querySelector(".recap").textContent`)), await js(`return document.querySelector(".recap").textContent`));
    await click(".btn.primary");
    for (const bpm of [100, 120]) {
      if (bpm === 100) await shot("lernweg-spielstart");
      await js(`window.__bpm=${bpm}`); await click(".btn.primary");
      await js(`for(let i=0;i<200&&!document.querySelector(".sheet-game");i++)await new Promise(r=>setTimeout(r,50))`);
      await js(PRESS + BOTS.tap); await sleep(800); await click(".result .btn.primary");
    }
    ok("Kategorie geschafft", /Kategorie|fertig/.test(await js(`return document.querySelector(".result")?.textContent??""`)), await js(`return document.querySelector(".result ul")?.textContent??""`)); await shot("kategorie-geschafft");
    await js(`document.querySelector('.close-btn').click()`); await sleep(200);
    ok("Nächste Kategorie ist offen", await js(`return document.querySelector(".step:has(.go)").dataset.step`) === "l:takt");
  }

  if (part("lektion")) {
    await click('[data-step="l:beat"]'); await shot("lektion");
    for (let i = 0; i < 3; i++) await click(".btn.primary");
    for (const a of ["Bassdrum", "Mitzählen", "verzögern"]) { await click(".opt", a); if (a === "Bassdrum") await shot("quiz"); await click(".btn.primary"); }
    ok("Lektion 1 geschafft", (await js(`return document.querySelector(".result .bignum")?.textContent`)) === "100");
    await js(`document.querySelector('.close-btn').click()`);
    ok("nächster Schritt offen", await js(`return !document.querySelector('[data-step="s1k1:2"]').disabled&&document.querySelector('[data-step="s1k1:3"]').disabled`));
    await click('.pathbar [data-stage="3"]'); await sleep(300); await shot("stufe-profi");
    ok("Sprung zur Stufe Profi: direkt offen, ohne CDJ-Abschnitt", await js(`return document.querySelector('.pathbar [data-stage="3"]').classList.contains("on")&&!document.querySelector('[data-step="l:live"]').disabled&&!document.querySelector('[data-step="l:cdj"]')`));
  }

  await click(".tabs button", "Üben"); if (part("ansicht")) await shot("ueben");
  for (const g of Object.keys(BOTS)) {
    if (!part(g)) continue;
    await click(".tabs button", "Üben"); await click(`[data-game="${g}"]`);
    if (g === "tap" || g === "fade") await shot(`spielstart-${g}`);
    await js(`window.__bpm=parseFloat(document.querySelector(".tempo")?.value)||0`);
    const t0 = Date.now();
    await click(".btn.primary");
    await js(`for(let i=0;i<200&&!document.querySelector(".sheet-game");i++)await new Promise(r=>setTimeout(r,50))`);
    const bot = js(PRESS + BOTS[g]);
    setTimeout(() => shot(`spiel-${g}`).catch(() => {}), g === "parts" ? 1200 : g === "sort" ? 5000 : g === "light" || g === "mix" ? 30_000 : g === "pads" ? 16_000 : g === "bass" ? 14_000 : 9000);
    await Promise.race([bot, sleep(200_000).then(() => { throw new Error(`${g} endet nicht`); })]);
    const r = await js(`return {s:+document.querySelector(".result .bignum").textContent,l:[...document.querySelectorAll(".result li")].map(x=>x.textContent).join(" | ")}`);
    ok(`Spiel ${g}`, r.s >= (MIN[g] ?? 0), `${r.s} Punkte in ${Math.round((Date.now() - t0) / 1000)} s – ${r.l}`);
    if (g === "tap") await shot("ergebnis");
    await js(`document.querySelector('.close-btn').click()`);
  }

  if (part("songs")) {
    // Übungssongs: laden, Teile anhören, und die Kicks müssen auch nach dem Umwandeln auf dem Raster liegen.
    await click(".tabs button", "Musik"); await sleep(200);
    const n = await js(`return document.querySelectorAll("[data-track]").length`), bpms = { fader1: [128, 24], fader2: [128, 38], champion1: [100, 20], champion2: [100, 21], champion3: [100, 20], lights1: [120, 20], lights2: [120, 20], dark1: [135, 16], bars1: [90, 8], glitter1: [125, 25] };
    for (let i = 0; i < n; i++) {
      const id = await js(`return document.querySelectorAll("[data-track]")[${i}].dataset.track`), [bpm, bar] = bpms[id.slice(5)] ?? [0, 0], box = `[data-track="${id}"]`;
      await click(`${box} .btn`, "Teile anhören"); await js(`for(let i=0;i<200&&!document.querySelector('${box} .chip');i++)await new Promise(r=>setTimeout(r,50))`);
      await click(`${box} .chip`, "Drop"); await sleep(900);
      const run = await js(`return document.querySelector('${box} [role=status]')?.textContent??""`);
      ok(`${id}: Drop läuft`, /Läuft: .*Drop.*Takt 1/.test(run), run); if (i === 0 || i === 3) await shot(`uebungssong-${id.slice(5)}`);
      if (bpm) {
        const ms = await js(`const b=__dec.at(-1),x=b.getChannelData(0),sr=b.sampleRate,spb=60/${bpm},E=t=>{const a=Math.round(t*sr),n=Math.round(sr/1000);let s=0;for(let i=0;i<n;i++)s+=x[a+i]**2;return Math.sqrt(s/n)};const r=[];
          for(let k=${bar * 4};k<${bar * 4 + 32};k++){let m=0,at=0;for(let d=-25;d<=25;d++){const t=k*spb+d/1000,u=(E(t)+E(t+.001)+E(t+.002))/3-(E(t-.001)+E(t-.002)+E(t-.003)+E(t-.004))/4;if(u>m){m=u;at=d}}r.push(at)}r.sort((a,b)=>a-b);return r[16]`);
        ok(`${id}: Kicks nach dem Umwandeln am Raster`, Math.abs(ms) <= 5, `${ms} ms`);
      }
      await click(`${box} .btn`, "Stopp"); await click(`${box} .btn`, "Teile anhören");
    }
  }

  if (part("timing")) {
    // Gleichmäßig 35 ms zu früh (der Spieler liest den Beat vom Bild ab, also ± ein paar ms): einmal ausgleichen, danach sitzt es. Einmal mit der Taste, einmal mit dem Pad; jede Eingabe hat ihren Wert.
    const play = async pad => {
      await click(".tabs button", "Üben"); await click('[data-game="tap"]'); await js(`window.__bpm=120;window.__shift=-35`); await click(".over .btn.primary");
      await js(`for(let i=0;i<200&&!document.querySelector(".sheet-game");i++)await new Promise(r=>setTimeout(r,50))`);
      await js(pad ? PRESS.replace('window.dispatchEvent(new KeyboardEvent("keydown",{code:c,bubbles:true}))', '__pad(2)') + BOTS.tap : PRESS + BOTS.tap);
      return js(`return {fit:document.querySelector(".fit")?.textContent??"",l:document.querySelector(".result ul").textContent}`);
    };
    for (const pad of [false, true]) {
      const a = await play(pad); ok(`${pad ? "Pad" : "Taste"}: Ausgleich wird angeboten`, (n => n >= 29 && n <= 39)(+(/(\d+) ms zu früh/.exec(a.fit)?.[1] ?? 0)), a.fit); if (!pad) await shot("timing");
      await sleep(800); await click(".fit .btn"); ok("Ausgleich bestätigt", /Eingestellt für/.test(await js(`return document.querySelector(".fit").textContent`))); await js(`document.querySelector('.close-btn').click()`);
      const b = await play(pad); ok("Danach sitzt es und es wird nichts mehr angeboten", !b.fit && /genau drauf|[0-4] ms zu/.test(b.l), b.l); await js(`document.querySelector('.close-btn').click()`);
    }
  }
  if (part("ziehen")) {
    // Drag and Drop mit Maus und Finger: ablegen, tauschen, zurücknehmen, danach beide Runden richtig ziehen.
    await click(".tabs button", "Üben"); await click('[data-game="parts"]'); await js(`window.__bpm=120`); await click(".btn.primary");
    await js(`for(let i=0;i<200&&!document.querySelector(".scard");i++)await new Promise(r=>setTimeout(r,50))`); await sleep(300);
    const mid = q => js(`const r=document.querySelector('${q}').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}`), card = k => `.scard[data-k="${k}"]`, slot = i => `.sslot:nth-child(${i + 1})`;
    const state = () => js(`return [...document.querySelectorAll(".sslot")].map(s=>s.querySelector(".scard")?.dataset.k??"-").join("")`);
    const mouse = (type, p) => cmd("Input.dispatchMouseEvent", { type, x: p.x, y: p.y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1 }), finger = (type, p) => cmd("Input.dispatchTouchEvent", { type, touchPoints: p ? [{ ...p, id: 1 }] : [] });
    const way = async (a, b, f) => { for (let i = 1; i <= 5; i++) await f({ x: a.x + (b.x - a.x) * i / 5, y: a.y + (b.y - a.y) * i / 5 }); };
    const pull = async (from, to, pic) => { const a = await mid(from), b = await mid(to); await mouse("mousePressed", a); await way(a, b, p => mouse("mouseMoved", p)); if (pic) { await shot(pic); ok("Ziehen: nur der Zielplatz leuchtet, alle bleiben an ihrem Ort", await js(`const s=[...document.querySelectorAll(".sslot")],w=s.map(x=>Math.round(x.getBoundingClientRect().width));return document.querySelectorAll(".sslot.aim").length===1&&new Set(w).size===1`)); } await mouse("mouseReleased", b); await sleep(60); };
    const is = async (name, want) => { const s = await state(); ok(`Ziehen: ${name}`, s === want, s); };
    const c0 = await mid(card(0)); await mouse("mousePressed", c0); await mouse("mouseReleased", c0); await is("Antippen hört nur an", "----");
    await pull(card(0), slot(2), "ziehen"); await is("Karte auf Platz 3", "--0-"); await pull(card(0), slot(0)); await is("auf Platz 1 verschoben", "0---");
    await pull(card(1), slot(0)); await is("auf belegten Platz ersetzt", "1---"); await pull(card(1), ".sorter h2"); await is("zurück nach oben", "----");
    { const a = await mid(card(3)), b = await mid(slot(1)); await finger("touchStart", a); await way(a, b, p => finger("touchMove", p)); await finger("touchEnd"); await sleep(60); } await is("mit dem Finger", "-3--");
    await pull(card(0), slot(0)); await pull(card(1), slot(2)); await is("letzte Karte legt sich selbst", "0312"); await pull(card(0), slot(3)); await is("zwei getauscht", "2310");
    await js(`${PRESS}press("Backspace")`); await is("Rücktaste", await state()); for (let k = 0; k < 4; k++) if ((await state()).includes(k)) await pull(card(k), ".sorter h2"); await is("alles wieder oben", "----");
    for (let r = 0; r < 2; r++) {
      const v = []; for (let k = 0; k < 4; k++) { const p = await mid(card(k)); await mouse("mousePressed", p); await mouse("mouseReleased", p); await sleep(150); v.push({ k, at: await js(`return __src.at(-1).off`) }); }
      v.sort((a, b) => a.at - b.at); for (const [i, x] of v.slice(0, -1).entries()) await pull(card(x.k), slot(i)); await click(".sorter .btn.primary", "Prüfen"); if (!r) { await sleep(200); await shot("ziehen-fertig"); await sleep(2300); }
    }
    await js(`for(let i=0;i<200&&!document.querySelector(".result .bignum");i++)await new Promise(r=>setTimeout(r,50))`); ok("Ziehen: Song nur mit der Maus sortiert", await js(`return +document.querySelector(".result .bignum").textContent`) === 100); await js(`document.querySelector('.close-btn').click()`);
  }
  if (part("marken")) {
    // Bilder der markierten Stellen: Waveform lesen Level 1 und 3, Was kommt jetzt.
    for (const [g, lv] of [["wave", 1], ["wave", 3], ["next", 1]]) {
      await click(".tabs button", "Üben"); await click(`[data-game="${g}"]`); if (lv > 1) await click(".seg button", String(lv)); await click(".btn.primary");
      await js(`for(let i=0;i<200&&!document.querySelector(".wv-mark.focus");i++)await new Promise(r=>setTimeout(r,50))`); await sleep(500);
      ok(`Markierte Stelle hervorgehoben: ${g} ${lv}`, (await js(`return document.querySelectorAll(".wv-mark.focus").length`)) >= 1); await shot(`marke-${g}${lv}`); await js(`document.querySelector('.close-btn').click()`); await sleep(200);
    }
  }
  if (part("songpads")) {
    // Die neuen Spiele nur mit Pads: Zahl = Pad, Ablegen = Pad 8.
    const pads = PRESS.replace('window.dispatchEvent(new KeyboardEvent("keydown",{code:c,bubbles:true}))', '__pad(c==="Enter"?8:+c.slice(5))');
    for (const g of ["parts", "which"]) {
      await click(".tabs button", "Üben"); await click(`[data-game="${g}"]`); await js(`window.__bpm=120`); await click(".btn.primary");
      await js(`for(let i=0;i<200&&!document.querySelector(".sheet-game");i++)await new Promise(r=>setTimeout(r,50))`); await js(pads + BOTS[g]);
      ok(`Nur mit Pads: ${g}`, await js(`return +document.querySelector(".result .bignum").textContent`) === 100); await js(`document.querySelector('.close-btn').click()`);
    }
  }
  if (part("musik")) {
    // Musikwahl: Der Umschalter im Lernweg gilt überall, der auf der Startseite nur für dieses Level.
    const songs = () => js(`return [...document.querySelectorAll(".step .lab small")].filter(x=>x.textContent.includes("♪")).length`), set = v => js(`document.querySelector('[data-music] [data-v="${v}"]').click()`);
    await click(".tabs button", "Lernen"); await sleep(200);
    const mix = await songs(); await set("beat"); const beat = await songs(); await set("songs"); const all = await songs(); await sleep(200); await shot("lernweg-songs"); await set("mix");
    ok("Lernweg: gemischt, nur Beats, überall Songs", mix > 150 && beat === 0 && all > 240, `${mix}, ${beat}, ${all} von 300 mit Song`);
    await js(`document.querySelector('[data-step="s1k1:2"]')?.click()`); await sleep(200); await shot("musikwahl-beat");
    const src = () => js(`return document.querySelector("[data-src].on")?.dataset.src+"|"+(document.querySelector("[data-song]")?.selectedOptions[0].textContent??"")`);
    ok("Erstes Level: Standard-Beat", (await src()) === "demo|", await src()); await js(`document.querySelector('[data-src="songs"]').click()`); await sleep(100); await shot("musikwahl-song");
    ok("Umgestellt auf Song", /^songs\|\S/.test(await src()), await src());
    await js(`const s=document.querySelector("[data-song]");s.value="song:lights1";s.dispatchEvent(new Event("change"));window.__bpm=120`); await click(".over .btn.primary");
    await js(`for(let i=0;i<300&&!document.querySelector(".sheet-game");i++)await new Promise(r=>setTimeout(r,50))`); await js(PRESS + BOTS.tap);
    ok("Level mit gewähltem Song gespielt", await js(`return +document.querySelector(".result .bignum").textContent`) >= 90, await js(`return document.querySelector(".result ul").textContent`)); await js(`document.querySelector('.close-btn').click()`);
    ok("Schritt zählt auch mit anderer Musik", await js(`return document.querySelector('[data-step="s1k1:2"]').classList.contains("done")`));

    // Verzögerung von Hand: Tonausgabe steckt in allem, Mikrofon und MIDI kommen dazu.
    const val = () => js(`return [...document.querySelectorAll("[data-delay]")].map(x=>x.value).join()`), put = (k, v) => js(`const i=document.querySelector('[data-delay="${k}"]');i.value="${v}";i.dispatchEvent(new Event("change"))`);
    await click('.status-btns [aria-label="Einstellungen"]'); await sleep(200); await click('[data-sec="delay"]'); await sleep(200);
    await put("out", 80); await put("mic", 25); await put("midi", -10); await put("out", 100); ok("Verzögerung von Hand: Werte bleiben getrennt", (await val()) === "100,25,-10", await val());
    await js(`[...document.querySelectorAll(".delay-ctl")][0].querySelector(".btn").click()`); ok("Knopf −5", (await val()) === "95,25,-10", await val());
    // Wer 60 ms nach dem Klang drückt, sieht bei 95 ms Einstellung 35 ms zu früh und kann das ausgleichen.
    await js(`const S=AudioBufferSourceNode.prototype.start;window.__starts=[];AudioBufferSourceNode.prototype.start=function(t,...x){__starts.push(t);return S.call(this,t,...x)}`); await click(".delay-test .btn.primary");
    await js(`await new Promise(r=>setTimeout(r,300));const seen=new Set();for(let k=0;k<14;k++){const n=__now();for(const t of __starts)if(!seen.has(t)&&t>n+.1){seen.add(t);setTimeout(()=>window.dispatchEvent(new KeyboardEvent("keydown",{code:"Space",key:" ",bubbles:true})),(t-n+__lat()+.06)*1000)}await new Promise(r=>setTimeout(r,500))}`);
    const early = await js(`return document.querySelector('[data-kind="key"]')?.textContent??""`); ok("Klickprobe zeigt den Fehler", (x => x >= 22 && x <= 45)(+(/(\d+) ms zu früh/.exec(early)?.[1] ?? 0)), early); await shot("verzoegerung");
    await click('[data-kind="key"] .btn'); const v2 = (await val()).split(",").map(Number); ok("Ausgleichen übernimmt den Wert, Rest bleibt", v2[0] >= 50 && v2[0] <= 73 && v2[1] === 25 && v2[2] === -10, v2.join());
    ok("Danach passt es", /passt genau/.test(await js(`return document.querySelector('[data-kind="key"]').textContent`))); await js(`document.querySelector('.close-btn').click()`);
  }
  if (part("genres")) {
    // Jedes Genre und ein anderes Tempo: gleiches Spiel, gleiche Wertung.
    for (const [genre, bpm] of [["demo:hinterhof", 84], ["demo:tunnelblick", 176]]) {
      await click(".tabs button", "Üben"); await click('[data-game="clap"]');
      await js(`const s=document.querySelector("select");s.value="${genre}";s.dispatchEvent(new Event("change"));await new Promise(r=>setTimeout(r,100));const t=document.querySelector(".tempo");t.value=${bpm};t.dispatchEvent(new Event("input"));window.__bpm=${bpm}`);
      await click(".btn.primary");
      await js(`for(let i=0;i<200&&!document.querySelector(".sheet-game");i++)await new Promise(r=>setTimeout(r,50))`);
      await js(PRESS + BOTS.clap);
      const s = await js(`return +document.querySelector(".result .bignum").textContent`);
      ok(`Genre ${genre} mit ${bpm} BPM`, s >= 80, `${s} Punkte`);
      await js(`document.querySelector('.close-btn').click()`);
    }
  }
  if (part("mikro")) {
    // Mikrofon: Klatscher erkennen, einstellen, damit spielen.
    await click('.status-btns [aria-label="Einstellungen"]'); await sleep(400);
    await js(`[...document.querySelectorAll(".setrow")].find(x=>/Mikrofon zum Klatschen/.test(x.textContent)).querySelector(".sw").click()`);
    await sleep(4000); await shot("einstellungen");
    ok("Mikrofon erkennt Klatscher", await js(`return +(/erkannt: (\\d+)/.exec(document.body.textContent)?.[1]??0)`) >= 4, await js(`return /Klatscher erkannt: \\d+/.exec(document.body.textContent)?.[0]??""`));
    await js(`document.querySelector('.close-btn').click()`);
    // Klatscher alle 0,55 s = 109,09 BPM; bei 109 BPM kommt je Beat ein Klatscher an. Seine Lage zum Beat ist zufällig, darum zählen Treffer und „daneben“ zusammen.
    await click(".tabs button", "Üben"); await click('[data-game="clap"]'); await shot("spielstart-klatschen");
    const look = () => js(`return [document.querySelector(".over-head b").textContent,document.querySelector(".over h1").textContent,document.querySelector(".over .lead").textContent,document.querySelectorAll(".ways>div").length].join("|")`);
    ok("Mit Mikrofon heißt es „Klatsch mit“", (await look()) === "Klatsch mit|Klatsch mit|Klatsch zum Song mit.|1", await look());
    await click(".seg button", "Drücken"); ok("Ohne Mikrofon heißt es „Drück mit“", (await look()) === "Drück mit|Drück mit|Drück zum Song mit.|3", await look()); await shot("spielstart-druecken");
    await click(".seg button", "Klatschen"); await sleep(400);
    await js(`const s=document.querySelector("select");s.value="demo:lampenfieber";s.dispatchEvent(new Event("change"));await new Promise(r=>setTimeout(r,100));const t=document.querySelector(".tempo");t.value=109;t.dispatchEvent(new Event("input"))`);
    await click(".btn.primary");
    await js(`for(let i=0;i<200&&!document.querySelector(".sheet-game");i++)await new Promise(r=>setTimeout(r,50))`);
    await js(`for(let i=0;i<120&&!/Klatsch!/.test(document.querySelector(".tap-pad").textContent);i++)await new Promise(r=>setTimeout(r,50))`); ok("Im Spiel steht „Klatsch!“", /Klatsch!/.test(await js(`return document.querySelector(".tap-pad").textContent`))); setTimeout(() => shot("spiel-klatschen").catch(() => {}), 8000);
    await js(`for(let i=0;i<800&&!document.querySelector(".result");i++)await new Promise(r=>setTimeout(r,50))`);
    ok("Klatschen kommt im Spiel an", await js(`const m=document.querySelector(".result li").textContent.match(/\\d+/g).map(Number);return m[0]+m[2]`) >= 24, await js(`return document.querySelector(".result").textContent`));
    await js(`document.querySelector('.close-btn').click()`);
    await click('.status-btns [aria-label="Einstellungen"]'); await sleep(400);
    await js(`[...document.querySelectorAll(".setrow")].find(x=>/Mikrofon zum Klatschen/.test(x.textContent)).querySelector(".sw").click()`);
    await js(`document.querySelector('.close-btn').click()`);
  }
  if (part("drive")) {
    await click(".tabs button", "CDJ-Drive");
    ok("CDJ-Drive ist aus", !(await js(`return document.querySelector("#drive").checked`)));
    await js(`document.querySelector("#drive").click();await new Promise(r=>setTimeout(r,150))`); await click(".btn", "Demo-Player"); await sleep(3500); await shot("cdj-drive");
    ok("Demo-Player laufen", await js(`return document.querySelectorAll(".lplayer").length`) === 2);
    await click(".tabs button", "Üben"); await click('[data-game="one"]'); await click(".seg button", "CDJ-Drive"); await shot("spielstart-cdj");
    await js(`window.__bpm=124`); await click(".btn.primary");
    await js(`for(let i=0;i<100&&!document.querySelector(".sheet-game");i++)await new Promise(r=>setTimeout(r,50))`);
    await js(PRESS + BOTS.one);
    const s = await js(`return +document.querySelector(".result .bignum").textContent`);
    ok("Finde die Eins über CDJ-Drive (Demo-Player)", s >= 80, `${s} Punkte`);
    await js(`document.querySelector('.close-btn').click()`);
    await click(".tabs button", "CDJ-Drive"); await js(`document.querySelector("#drive").click()`);
    await click(".tabs button", "Musik"); await shot("musik");
  }
  if (part("midi")) {
    // ---- Nur mit dem MIDI-Controller: vom Startbildschirm bis ins Ergebnis, ohne Maus und Tastatur
    const pad = async n => { await js(`__pad(${n})`); await sleep(250); };
    await click('.status-btns [aria-label="Startbildschirm"]'); await pad(8);
    ok("MIDI: Pad 8 öffnet den nächsten Schritt", await js(`return !!document.querySelector(".over")&&document.querySelector("#start").hidden`)); await shot("midi-spielstart");
    await js(`document.querySelector('.close-btn').click()`);
    await click(".tabs button", "Üben"); await click('[data-game="match"]'); await pad(8);
    await js(`for(let i=0;i<200&&!document.querySelector(".sheet-game");i++)await new Promise(r=>setTimeout(r,50))`);
    await js(`let next=0;const T=s=>document.querySelector(s)?.textContent??"";while(!document.querySelector(".result")){await new Promise(r=>setTimeout(r,20));const t=performance.now();if(t<next)continue;const [a,b]=[...document.querySelectorAll(".deck b")].map(x=>parseFloat(x.textContent)),p=document.querySelector(".pitch");if(!a||!b||!p)continue;
      if(/Tempo hoch|Tempo runter/.test(T(".tap-sub"))){const want=+p.value+Math.round((a/b-1)*10000);if(Math.abs(want-p.value)>12)__midi(0xb9,1,Math.round((want/1000+.5)*127));else __pad(want>p.value?4:3);next=t+250;continue}
      const off=(parseFloat(document.querySelector(".phase-bar i").style.left)-50)/100;if(Math.abs(off)>.03){const n=off>0?1:2;__midi(0x99,35+n,100);const d=Math.min(2500,Math.abs(off)*(60000/a)/.03);setTimeout(()=>__midi(0x89,35+n,0),d);next=t+d+500}}`);
    ok("MIDI: Beatmatch nur mit Regler und Pads", await js(`return +document.querySelector(".result .bignum").textContent`) >= 60, await js(`return document.querySelector(".result ul").textContent`));
    await js(`document.querySelector('.close-btn').click()`);
    await click('[data-game="bpm"]'); await sleep(800); await pad(8); // kurz nach einem Ergebnis nehmen Menüs noch keine Pads an
    await js(`for(let i=0;i<200&&!document.querySelector(".sheet-game");i++)await new Promise(r=>setTimeout(r,50));let n=0;while(!document.querySelector(".result")){if(document.querySelector(".tap-pad")){__pad(n%7+1);if(++n%14===0){await new Promise(r=>setTimeout(r,100));__pad(8)}}await new Promise(r=>setTimeout(r,480))}`);
    ok("MIDI: BPM-Jäger mit Pad 8 für „Fertig“", await js(`return document.querySelectorAll(".result li").length`) === 3);
    await js(`document.querySelector('.close-btn').click()`);
  }
  if (part("touch")) {
    // ---- Touch: echte Berührungen, auch zwei Finger zugleich
    await click(".tabs button", "Üben"); await cmd("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
    const pos = sel => js(`const b=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2,h:b.height}`);
    const touch = (type, pts) => cmd("Input.dispatchTouchEvent", { type, touchPoints: pts });
    await click('[data-game="poly"]'); await click(".btn.primary");
    await js(`for(let i=0;i<200&&!document.querySelector(".sheet-game");i++)await new Promise(r=>setTimeout(r,50))`); await sleep(600);
    const l = await pos(".mpad.wide:nth-of-type(1)"), r2 = await pos(".mpad.wide:nth-of-type(2)");
    await js(`window.__hits=[];document.querySelectorAll(".mpad.wide").forEach((x,i)=>x.addEventListener("pointerdown",e=>__hits.push(i+e.pointerType)))`);
    await touch("touchStart", [{ ...l, id: 1 }]); await touch("touchStart", [{ ...l, id: 1 }, { ...r2, id: 2 }]); await touch("touchEnd", []);
    ok("Touch: zwei Finger zugleich", (await js(`return __hits.join()`)) === "0touch,1touch", await js(`return __hits.join()`));
    await js(`document.querySelector('.close-btn').click()`);
    await click('[data-game="pads"]'); await click(".btn.primary");
    await js(`for(let i=0;i<200&&!document.querySelector(".sheet-game");i++)await new Promise(r=>setTimeout(r,50))`); await sleep(300);
    const v = await pos(".vslider");
    await touch("touchStart", [{ x: v.x, y: v.y + v.h / 2 - 8, id: 1 }]);
    for (let k = 1; k <= 8; k++) await touch("touchMove", [{ x: v.x, y: v.y + v.h / 2 - 8 - (v.h - 16) * k / 8, id: 1 }]);
    await touch("touchEnd", []);
    ok("Touch: Regler hochziehen", await js(`return +document.querySelector(".vslider").value`) >= 90, await js(`return document.querySelector(".vslider").value`));
    await js(`document.querySelector('.close-btn').click()`);
    await cmd("Emulation.setTouchEmulationEnabled", { enabled: false });
  }
  if (part("ansicht")) {
    await click('.status-btns [aria-label="Einstellungen"]'); await click(".set-nav button", "MIDI"); await shot("einstellungen-midi");
    await click(".set-nav button", "Oberfläche"); await click(".set-box .seg button", "Tag"); await click(".set-box .seg button", "English"); await shot("settings-day-en");
    ok("Englisch vollständig umgestellt", await js(`const t=document.body.innerText;return /Start animation/.test(t)&&!/[äöüß]|Einstellungen|Startbild|Darstellung/i.test(t)`), await js(`return document.body.innerText.match(/.*([äöüß]|Einstellungen|Startbild|Darstellung).*/gi)?.join(" | ")??""`));
    await js(`document.querySelector('.close-btn').click()`); await sleep(200); await click(".tabs button", "Learn"); await sleep(200); await shot("path-day-en");
    ok("Learning path in English", !(await js(`return /[äöüß]|Stufe|Übung|Wiederholung|Lektion/.test(document.querySelector("main").innerText)`)));
  }
  ok("keine Fehler in der Konsole", errors.length === 0, errors.join("\n"));
} catch (e) { ok("Ablauf", false, e.stack); await shot(`fehler-${only.join("-")}`).catch(() => {}); if (errors.length) console.log(errors.join("\n")); }
ending = true; app.kill();
await sleep(500);
await rm(data, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
