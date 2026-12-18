// AI ARENA v15
// Back to v13's proven interface. Targeted improvements only:
//  ✦ Agent slots always visible — empty slots show as clickable "+" cards
//  ✦ Remove button directly on agent card (agents 3 & 4 only)
//  ✦ Progress bar (fixed top, calls/budget)
//  ✦ Status text on speaking agent card ("Writing rebuttal R2…")
//  ✦ Copy Result button on judge verdict card
//  ✦ copyResult() to clipboard (clean readable text)
//  ✦ All v13 bug fixes retained (judgeRan, concession, stream timeout, 429 fallback, etc.)

/** @jsx createElement */
import { createElement, Fragment, useReducer, useRef, useEffect, useCallback, useState, useMemo } from "react";

const FONT = `@import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700&family=Rajdhani:wght@500;700;900&display=swap');`;

// ════════════════════════════════════════════
// CONFIG
// ════════════════════════════════════════════
const MODELS = [
  { id:"claude",    name:"Claude",   tag:"LIVE", style:"calibrated, precise, intellectually honest" },
  { id:"gpt4",     name:"GPT-4.1",  tag:"SIM",  style:"structured, systematic, step-by-step" },
  { id:"gemini",   name:"Gemini",   tag:"SIM",  style:"expansive, multimodal, broad synthesis" },
  { id:"grok",     name:"Grok",     tag:"SIM",  style:"contrarian, blunt, anti-consensus" },
  { id:"deepseek", name:"DeepSeek", tag:"SIM",  style:"rigorous, mathematical, first-principles" },
  { id:"mistral",  name:"Mistral",  tag:"SIM",  style:"efficient, pragmatic, tightly reasoned" },
];

const PERSONALITIES = [
  { id:"logician",    name:"Logician",    color:"#60a5fa", icon:"Λ", prompt:"Reason through formal logical structures. Identify fallacies by name. Build from axioms. Never skip steps." },
  { id:"contrarian",  name:"Contrarian",  color:"#f87171", icon:"⊘", prompt:"Attack the weakest assumption first. Use hard counterexamples. Aggressively reframe the premise." },
  { id:"scientist",   name:"Scientist",   color:"#34d399", icon:"⚗", prompt:"Demand evidence. Make only falsifiable assertions. Cite mechanisms not outcomes." },
  { id:"lawyer",      name:"Lawyer",      color:"#fbbf24", icon:"⚖", prompt:"Define terms to your advantage. Shift burden of proof. Use precedent and analogy." },
  { id:"philosopher", name:"Philosopher", color:"#a78bfa", icon:"φ", prompt:"Trace to first principles. Demand conceptual clarity. Deploy thought experiments at the edges." },
  { id:"hacker",      name:"Red Teamer",  color:"#fb923c", icon:"⛓", prompt:"Find the edge case that breaks the structure. Think adversarially, not rhetorically." },
  { id:"strategist",  name:"Strategist",  color:"#2dd4bf", icon:"◈", prompt:"Think in second-order effects. Concede small to win large. Never sacrifice position for one exchange." },
  { id:"chaos",       name:"Chaos Agent", color:"#e879f9", icon:"∿", prompt:"Reject the frame entirely. Come from directions the opponent cannot anticipate." },
];

const STRATEGIES = [
  { id:"aggressive",   name:"Aggressive",   desc:"Attack first, always" },
  { id:"defensive",    name:"Defensive",    desc:"Hold ground, overextend them" },
  { id:"analytical",   name:"Analytical",   desc:"Decompose every claim" },
  { id:"socratic",     name:"Socratic",     desc:"Answer with questions" },
  { id:"exploitative", name:"Exploitative", desc:"Hammer the one weak point" },
  { id:"recursive",    name:"Recursive",    desc:"Turn their logic against them" },
];

const MODES = [
  { id:"auto",     icon:"◉", label:"Auto",     desc:"Meta-router decides",                color:"#ffffff" },
  { id:"debate",   icon:"⚔", label:"Debate",   desc:"Fight until concession",             color:"#ff4f4f" },
  { id:"discuss",  icon:"◎", label:"Discuss",  desc:"Collaborative exploration",          color:"#34d399" },
  { id:"research", icon:"◈", label:"Research", desc:"Deep synthesis",                     color:"#a78bfa" },
  { id:"swarm",    icon:"⬡", label:"Swarm",    desc:"Hierarchical subtask decomposition", color:"#f0a500" },
  { id:"code",     icon:"⌨", label:"Code",     desc:"Generate + review",                  color:"#60a5fa" },
  { id:"upgrade",  icon:"⚡", label:"Upgrade",  desc:"Adversarially improve",              color:"#ffd700" },
];

const COST_CAPS = { auto:6, debate:14, discuss:3, research:4, swarm:8, code:3, upgrade:5 };
const DEPTHS = {
  quick:    { label:"Quick",    rounds:2, debateCap:2, extraCalls:0 },
  standard: { label:"Standard", rounds:3, debateCap:3, extraCalls:2 },
  deep:     { label:"Deep",     rounds:5, debateCap:5, extraCalls:4 },
};
const LANGS = ["Python","JavaScript","TypeScript","Rust","Go","C","C++","Java","Swift","SQL","Bash"];

const MOVE_TAGS = {
  ATTACK:  { color:"#ff4f4f", desc:"direct refutation" },
  REFRAME: { color:"#a78bfa", desc:"shift the frame" },
  EVIDENCE:{ color:"#34d399", desc:"empirical grounding" },
  TRAP:    { color:"#fbbf24", desc:"logical trap" },
  EXPLOIT: { color:"#fb923c", desc:"hammer weakness" },
  PIVOT:   { color:"#2dd4bf", desc:"strategic redirect" },
};

const AGENT_PRESETS = [
  { id:"A", name:"ALPHA", color:"#00c8ff", pIdx:0, sIdx:2 },
  { id:"B", name:"BETA",  color:"#ff4f4f", pIdx:1, sIdx:0 },
  { id:"C", name:"GAMMA", color:"#ffd700", pIdx:4, sIdx:3 },
  { id:"D", name:"DELTA", color:"#e879f9", pIdx:5, sIdx:4 },
];
const mkAgent = p => ({ id:p.id, name:p.name, color:p.color, model:MODELS[0], personality:PERSONALITIES[p.pIdx], strategy:STRATEGIES[p.sIdx] });

const PRESETS = {
  auto:    ["Should social media be regulated like utilities?","Build a real-time chat app in React","How does mRNA vaccination actually work?","Is consciousness computational?"],
  debate:  ["AI will eliminate more jobs than it creates","Nuclear energy is essential for decarbonisation","Social media causes net harm to democracy","Universal basic income would reduce work incentive"],
  discuss: ["What makes a life genuinely meaningful?","What would a post-scarcity society actually look like?","Does art require human intention to be art?","What is the relationship between language and thought?"],
  research:["How does the blood-brain barrier work?","The Fermi Paradox and the Great Filter hypothesis","How CRISPR gene editing actually works","What caused the 2008 financial crisis?"],
  swarm:   ["Economic, social, and environmental impact of remote work","Multi-dimensional risks of advanced AI: safety, economics, power","Root causes, consequences, and solutions to the housing crisis","How social media affects democracy, mental health, and society"],
  code:    ["Implement an LRU cache in Python","Build a React drag-and-drop kanban board","Write a Rust concurrent file watcher CLI","Implement a token bucket rate limiter"],
  upgrade: [],
};

// Intelligence Squared-style jury panel — 3 jurors with distinct worldviews
const JURY_PERSONAS = [
  { id:"J1", name:"JUROR 1", role:"Skeptical Policymaker",  bg:"demands empirical evidence, suspicious of rhetoric and vague claims" },
  { id:"J2", name:"JUROR 2", role:"Philosophy Professor",   bg:"values logical coherence, internal consistency, and first-principles reasoning" },
  { id:"J3", name:"JUROR 3", role:"Risk Analyst",           bg:"weighs second-order consequences, unintended effects, and burden of proof" },
];

// Turn status descriptions shown on speaking agent card
const turnStatus = (role, round, phase) => {
  if (phase === "GENERATE")           return "Generating code…";
  if (phase === "REVIEW")             return "Reviewing code…";
  if (phase === "OVERVIEW")           return "Writing landscape overview…";
  if (phase === "MECHANISM")          return "Writing mechanism analysis…";
  if (phase === "OPENING STATEMENTS") return role==="A"?"Opening FOR the motion…":"Opening AGAINST the motion…";
  if (phase === "CROSS-EXAMINATION")  return role==="A"?"Cross-examining opponent…":"Answering cross-examination…";
  if (phase === "CLOSING STATEMENTS") return "Closing statement…";
  if (phase?.startsWith("REBUTTAL"))  return `${phase.toLowerCase()}…`;
  if (round === 0) return role==="A"?"Opening argument…":"Counter-argument…";
  return `Rebuttal (round ${round+1})…`;
};

// ════════════════════════════════════════════
// API
// ════════════════════════════════════════════
const API_URL  = "https://api.anthropic.com/v1/messages";
const MODEL_ID = "claude-sonnet-4-20250514";
const HDRS     = { "Content-Type":"application/json", "anthropic-dangerous-direct-browser-access":"true" };

/** Shared SSE line parser — handles both Anthropic and OpenAI-compatible formats */
function parseSSELine(line) {
  if (!line.startsWith("data: ")) return null;
  const raw = line.slice(6).trim();
  if (raw === "[DONE]") return { done: true };
  try {
    const j = JSON.parse(raw);
    if (j.type === "content_block_delta" && j.delta?.type === "text_delta") return { token: j.delta.text };
    const tok = j.choices?.[0]?.delta?.content;
    if (tok) return { token: tok };
  } catch {}
  return null;
}

async function claudeCall(system, content, maxTokens = 1000) {
  for (let att = 0; att < 3; att++) {
    const ctrl = new AbortController(), tid = setTimeout(() => ctrl.abort(), 30_000);
    try {
      const res = await fetch(API_URL, { method:"POST", headers:HDRS, signal:ctrl.signal, body:JSON.stringify({ model:MODEL_ID, max_tokens:maxTokens, system, messages:[{role:"user",content}] }) });
      clearTimeout(tid);
      if (res.status === 429) { await new Promise(r => setTimeout(r, Math.pow(2,att)*5000 + Math.random()*2000)); continue; }
      if (!res.ok) { const t = await res.text().catch(()=>""); throw new Error(`HTTP ${res.status}: ${t.slice(0,120)}`); }
      const d = await res.json(), text = d?.content?.[0]?.text;
      if (!text) throw new Error("Empty response from API");
      return text;
    } catch(e) {
      clearTimeout(tid);
      if (e.name === "AbortError") throw new Error("TIMEOUT: call exceeded 30 s");
      if (att === 2) throw e;
      await new Promise(r => setTimeout(r, 1200*(att+1)));
    }
  }
}

async function claudeStream(system, content, onToken, abortRef = null) {
  const ctrl = new AbortController(), tid = setTimeout(() => ctrl.abort(), 50_000);
  try {
    const res = await fetch(API_URL, { method:"POST", headers:HDRS, signal:ctrl.signal, body:JSON.stringify({ model:MODEL_ID, max_tokens:1000, stream:true, system, messages:[{role:"user",content}] }) });
    if (res.status === 429) { clearTimeout(tid); const t = await claudeCall(system, content, 1000); onToken(t); return t; }
    if (!res.ok) { clearTimeout(tid); throw new Error(`HTTP ${res.status}`); }
    const reader = res.body.getReader(), dec = new TextDecoder();
    let buf = "", full = "";
    try {
      while (true) {
        if (abortRef?.current) { reader.cancel(); break; }
        const { done, value } = await reader.read(); if (done) break;
        buf += dec.decode(value, { stream:true });
        const lines = buf.split("\n"); buf = lines.pop();
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const raw = line.slice(6).trim();
          if (raw === "[DONE]") { reader.cancel(); clearTimeout(tid); return full; }
          try { const j = JSON.parse(raw); if (j.type==="content_block_delta"&&j.delta?.type==="text_delta") { full += j.delta.text; onToken(j.delta.text); } } catch {}
        }
      }
    } finally { clearTimeout(tid); }
    return full;
  } catch(e) {
    clearTimeout(tid);
    if (e.name === "AbortError") throw new Error("TIMEOUT: stream exceeded 50 s");
    if (!e.message?.startsWith("HTTP") && !e.message?.startsWith("TIMEOUT")) {
      try { const t = await claudeCall(system, content, 1000); onToken(t); return t; } catch {}
    }
    throw e;
  }
}

// ════════════════════════════════════════════
// vllm-sr  —  OpenAI-compatible local backend
// ════════════════════════════════════════════

// Fetch live model list from vllm-sr /v1/models
async function fetchVllmSRModels(baseUrl, apiKey) {
  const headers = apiKey ? { Authorization:`Bearer ${apiKey}` } : {};
  const ctrl = new AbortController(), tid = setTimeout(()=>ctrl.abort(), 10_000);
  try {
    const res = await fetch(`${baseUrl}/v1/models`, { headers, signal:ctrl.signal });
    clearTimeout(tid);
    if (!res.ok) throw new Error(`HTTP ${res.status} — is vllm-sr running at ${baseUrl}?`);
    const d = await res.json();
    const list = (d.data || d.models || []).map(m => ({
      id:    m.id,
      name:  m.id.includes("/") ? m.id.split("/").at(-1) : m.id,
      tag:  "LOCAL",
      style:"local inference via vllm-sr",
    }));
    if (!list.length) throw new Error("vllm-sr returned an empty model list.");
    return list;
  } catch(e) { clearTimeout(tid); throw e; }
}

// Non-streaming call — OpenAI chat/completions format
async function openaiCall(baseUrl, apiKey, model, system, content, maxTokens=1000) {
  const headers = { "Content-Type":"application/json", ...(apiKey?{Authorization:`Bearer ${apiKey}`}:{}) };
  for (let att=0; att<3; att++) {
    const ctrl=new AbortController(), tid=setTimeout(()=>ctrl.abort(), 30_000);
    try {
      const res=await fetch(`${baseUrl}/v1/chat/completions`,{
        method:"POST", headers, signal:ctrl.signal,
        body:JSON.stringify({ model, max_tokens:maxTokens, stream:false,
          messages:[{role:"system",content:system},{role:"user",content}] }),
      });
      clearTimeout(tid);
      if (res.status===429){await new Promise(r=>setTimeout(r,Math.pow(2,att)*3000+Math.random()*1000));continue;}
      if (!res.ok){const t=await res.text().catch(()=>"");throw new Error(`HTTP ${res.status}: ${t.slice(0,120)}`);}
      const d=await res.json(), text=d?.choices?.[0]?.message?.content;
      if (!text) throw new Error("Empty response from vllm-sr");
      return text;
    } catch(e) {
      clearTimeout(tid);
      if (e.name==="AbortError") throw new Error("TIMEOUT: vllm-sr call exceeded 30 s");
      if (att===2) throw e;
      await new Promise(r=>setTimeout(r,1200*(att+1)));
    }
  }
}

// Streaming call — OpenAI SSE format (delta.content not delta.text)
async function openaiStream(baseUrl, apiKey, model, system, content, onToken, abortRef=null) {
  const headers={"Content-Type":"application/json",...(apiKey?{Authorization:`Bearer ${apiKey}`}:{})};
  const ctrl=new AbortController(), tid=setTimeout(()=>ctrl.abort(), 50_000);
  try {
    const res=await fetch(`${baseUrl}/v1/chat/completions`,{
      method:"POST", headers, signal:ctrl.signal,
      body:JSON.stringify({ model, max_tokens:1000, stream:true,
        messages:[{role:"system",content:system},{role:"user",content}] }),
    });
    if (res.status===429){clearTimeout(tid);const t=await openaiCall(baseUrl,apiKey,model,system,content,1000);onToken(t);return t;}
    if (!res.ok){clearTimeout(tid);throw new Error(`HTTP ${res.status}`);}
    const reader=res.body.getReader(), dec=new TextDecoder();
    let buf="",full="";
    try {
      while(true){
        if(abortRef?.current){reader.cancel();break;}
        const{done,value}=await reader.read(); if(done) break;
        buf+=dec.decode(value,{stream:true});
        const lines=buf.split("\n"); buf=lines.pop();
        for(const line of lines){
          if(!line.startsWith("data: ")) continue;
          const raw=line.slice(6).trim();
          if(raw==="[DONE]"){reader.cancel();clearTimeout(tid);return full;}
          try{
            const j=JSON.parse(raw);
            // OpenAI format: choices[0].delta.content  (not delta.text)
            const tok=j.choices?.[0]?.delta?.content;
            if(tok){full+=tok;onToken(tok);}
          }catch{}
        }
      }
    } finally{clearTimeout(tid);}
    return full;
  } catch(e){
    clearTimeout(tid);
    if(e.name==="AbortError") throw new Error("TIMEOUT: vllm-sr stream exceeded 50 s");
    if(!e.message?.startsWith("HTTP")&&!e.message?.startsWith("TIMEOUT")){
      try{const t=await openaiCall(baseUrl,apiKey,model,system,content,1000);onToken(t);return t;}catch{}
    }
    throw e;
  }
}

// ════════════════════════════════════════════
// UTILITIES
// ════════════════════════════════════════════
const wordOverlap = (a, b) => {
  const words = t => new Set(t.toLowerCase().replace(/[^a-z0-9\s]/g,"").split(/\s+/).filter(w=>w.length>4));
  const sA = words(a), sB = words(b); if (!sA.size||!sB.size) return 0;
  let n = 0; for (const w of sA) if (sB.has(w)) n++;
  return n / Math.min(sA.size, sB.size);
};
const isRepeating = (text, history, role) => { const own = history.filter(t=>t.role===role); return own.length>0 && wordOverlap(text,own[own.length-1].content)>0.65; };
const calcMomentum = (text, history, id) => {
  let d = 0;
  const others = history.filter(t=>t.role!==id), own = history.filter(t=>t.role===id);
  if (others.length>0 && wordOverlap(text,others[others.length-1].content)>0.2) d+=1.5;
  const len=text.length; if(len>150&&len<500)d+=0.5;else if(len>700)d-=0.3;
  if (own.length>0 && wordOverlap(text,own[own.length-1].content)>0.55) d-=1.5;
  if (/^\[(ATTACK|REFRAME|EVIDENCE|TRAP|EXPLOIT|PIVOT)\]/i.test(text.trim())) d+=0.4;
  return d;
};
const parseMovetag = text => {
  const m = text.trim().match(/^\[(ATTACK|REFRAME|EVIDENCE|TRAP|EXPLOIT|PIVOT)\][\s\n]*/i);
  return m ? { tag:m[1].toUpperCase(), content:text.trim().slice(m[0].length).trim() } : { tag:null, content:text };
};
const isConcession = (raw, stripped) => {
  const chk = s => /^(CONCEDE:|LGTM:)/i.test((s||"").trim());
  return chk(raw) || chk(stripped);
};
const fmtErr = e => {
  const m = (e?.message||"").toLowerCase();
  if (m.includes("rate")||m.includes("429")) return "Rate limit hit. Wait 30 s then retry — or use Quick depth.";
  if (m.includes("timeout")) return "Request timed out. Try Quick depth or a shorter topic.";
  if (m.includes("failed to fetch")||m.includes("network")) return "Network error. Check your connection.";
  if (m.includes("http 5")) return "Anthropic API server error. Try again in a moment.";
  return `Error: ${(e?.message||"Unknown.").slice(0,150)}`;
};
const truncHist = history => history.slice(-8).map(t => ({ ...t, content:t.content.length>500?t.content.slice(0,500)+"…":t.content }));

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  try {
    const el = document.createElement("textarea");
    Object.assign(el.style,{position:"fixed",opacity:"0",top:"0",left:"0"});
    el.value=text; document.body.appendChild(el); el.select();
    document.execCommand("copy"); document.body.removeChild(el); return true;
  } catch { return false; }
}
async function copyResult(judgeOut, summaryOut, topic, agents, mode) {
  const lines = [`AI ARENA — ${mode.toUpperCase()} RESULT`,`Topic: ${topic}`,`Agents: ${agents.map(a=>a.name).join(" vs ")}`,"","VERDICT","─".repeat(40),judgeOut||"(no verdict)",""];
  if (summaryOut) lines.push("SUMMARY","─".repeat(40),summaryOut,"");
  return copyText(lines.join("\n"));
}
function exportTranscript(feed, judgeOut, summaryOut, topic, agents, mode) {
  const hr = "═".repeat(54);
  const lines = [hr,"  AI ARENA v15  —  TRANSCRIPT",hr,`  Topic : ${topic}`,`  Mode  : ${mode.toUpperCase()}`,`  Agents: ${agents.map(a=>`${a.name} (${a.personality.name})`).join(", ")}`,`  Date  : ${new Date().toLocaleString()}`,hr,""];
  for (const item of feed) {
    if (item.itemType==="divider") lines.push(`${"─".repeat(25)} ROUND ${item.round+1} ${"─".repeat(25)}`,"");
    else if (item.itemType==="comment") lines.push(`  ◈ ${item.comment}`,"");
    else { lines.push(`── ${item.label}${item.tag?` [${item.tag}]`:""} · R${item.round+1} · ${item.personality}/${item.strategy} ──`); lines.push(item.content,""); }
  }
  if (judgeOut)   lines.push(hr,"JUDGE VERDICT","─".repeat(40),judgeOut,"");
  if (summaryOut) lines.push(hr,"PLAIN SUMMARY","─".repeat(40),summaryOut,"");
  lines.push(hr);
  const blob=new Blob([lines.join("\n")],{type:"text/plain;charset=utf-8"}), url=URL.createObjectURL(blob), a=document.createElement("a");
  a.href=url; a.download=`arena-${Date.now()}.txt`;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}

// ════════════════════════════════════════════
// PROMPTS
// ════════════════════════════════════════════
const ROLES = {
  debate:{
    A_open:"OPENING: State your position with full conviction. 2-3 strongest reasons. No hedging. 3-5 sentences.",
    B_open:"OPPOSING OPENING: Counter the position clearly. 2-3 strongest counterpoints. 3-5 sentences.",
    A_rebuttal:"REBUTTAL: Quote their weakest claim. Dismantle it. Press your strongest unaddressed point. 3-5 sentences.",
    B_rebuttal:"REBUTTAL: Quote their weakest claim. Dismantle it. Press your strongest unaddressed point. 3-5 sentences.",
  },
  upgrade:{ A:"Defend strongest elements. ONE improvement with exact wording. End: MY CHANGE: [wording] or NO CHANGE: [reason].", B:"Find the single weakest element. Explain exactly how it fails. Concrete replacement. End: MY CHANGE: [wording]." },
  discuss:{ A:"Explorer: 2-3 genuinely new dimensions. Open with EXTENDS: or OPENS:.", B:"Synthesizer: find the hidden pattern. Open with LINKS: or REVEALS:." },
  research:{ A:"LANDSCAPE PASS: breadth — origins, frameworks, perspectives, current state. 4-6 sentences.", B:"MECHANISM PASS: depth — how it works, what most misunderstand, edge cases. 4-6 sentences." },
  code:{ A:"Write the best implementation. Markdown code blocks. Explain key decisions.", B:"Review critically. Find every flaw. Rewrite better. If optimal: LGTM: + reason." },
};
const JUDGE_PROMPTS = {
  debate:`Master debate judge. Evaluate: logical rigor, evidence quality, engagement, rebuttal strength.\n\nVERDICT: [Winner + decisive reason, 2 sentences. STALEMATE only if truly indistinguishable.]\nWINNING ARGUMENT: [The single strongest argument]\nFATAL WEAKNESS: [Biggest logical failure by any side]`,
  upgrade:"Synthesize all changes.\n\nVERDICT: [what the adversarial process revealed — 2 sentences]\n\nUPGRADED VERSION:\n[final best version, clean, no meta-commentary]",
  discuss:"Synthesize the exploration.\n\nCORE IDEA: [sharpest 1-sentence definition]\nKEY DIMENSIONS:\n[4-5 bullets]\nUNEXPECTED CONNECTIONS:\n[2-3]\nOPEN QUESTIONS:\n[2-3 threads]",
  swarm:   "Synthesize the specialist analyses into one coherent answer.\n\nSYNTHESIS GOAL: {goal}\n\nFINAL ANSWER:\n[Integrate all specialist findings into a unified, well-structured response. Highlight key agreements, tensions between dimensions, and the most important overall insight. 5-7 sentences.]\n\nKEY INSIGHT: [The single most important cross-cutting finding]",
  research:"OVERVIEW: [2-3 sentences]\nKEY CONCEPTS:\n[4-6 bullets]\nMECHANISMS: [how it works]\nPERSPECTIVES: [major schools]\nOPEN QUESTIONS: [unsettled]",
  code:"DECISION: [what made the winning version better]\n\nFINAL CODE:\n[best complete implementation in a properly-labeled code block]",
};
const buildSummaryPrompt = (agents, mode) =>
  `Summarize this ${mode} in plain language.\n\nTOPIC: [one sentence]\n${agents.map(a=>`${a.name} ARGUED: [2 bullet points from the actual exchange]`).join("\n")}\nPOINTS OF AGREEMENT: [or "None"]\nKEY TENSION: [one sentence]\nTAKEAWAY: [2 plain sentences, no jargon]`;

const META_ROUTER = `Meta-router for a reasoning engine. Output ONLY valid JSON, no markdown.
Schema: {"mode":"debate"|"discuss"|"research"|"code"|"swarm","reasoning":"one sentence","estimated_calls":number}
Routing rules:
- debate: contestable claim, comparative, or binary FOR/AGAINST statement
- discuss: open question, idea exploration, philosophical or ethical what-if
- research: factual explanation, how-X-works, historical or scientific question  
- code: any coding, scripting, algorithm, or software task
- swarm: complex multi-dimensional topic with 3+ clearly separable aspects (economic + social + technical, causes + effects + solutions, etc.)
Do NOT route to swarm unless the topic clearly benefits from parallel specialist analysis across distinct dimensions. max 6 calls.`;
const COMMENTATOR = `Sharp debate commentator. ONE sentence only, max 18 words. Name the actual strategic move — never say "good point".`;

// Named debate phases (Intelligence Squared format)
function getPhaseName(round, cap) {
  if (round === 0)               return "OPENING STATEMENTS";
  if (round === cap - 1)         return "CLOSING STATEMENTS";
  if (round === cap - 2 && cap >= 4) return "CROSS-EXAMINATION";
  return `REBUTTAL ${round}`;
}

function getPhasePrompt(phase, isFor) {
  if (phase === "OPENING STATEMENTS")
    return isFor
      ? "OPENING STATEMENT FOR THE MOTION: Argue in favor with your 3 strongest, most specific points. No hedging. 3-5 sentences."
      : "OPENING STATEMENT AGAINST THE MOTION: Argue against with your 3 strongest, most specific counterpoints. No hedging. 3-5 sentences.";
  if (phase === "CROSS-EXAMINATION")
    return isFor
      ? "CROSS-EXAMINATION: Ask your opponent ONE sharp, targeted question that exposes the most critical weakness in their argument. Make it specific and hard to dodge. 1-2 sentences only."
      : "CROSS-EXAMINATION RESPONSE: Answer the question your opponent just asked — directly and honestly, do not dodge. Then immediately use your answer to advance your own strongest point. 3-4 sentences.";
  if (phase === "CLOSING STATEMENTS")
    return "CLOSING STATEMENT: Concisely summarize your two strongest arguments. Directly address the most compelling point your opponent made. End with a clear appeal to the jury. 3-4 sentences.";
  return isFor
    ? "REBUTTAL FOR: Quote their weakest claim. Dismantle it with a specific counterexample or logical flaw. Press your strongest unaddressed point. 3-5 sentences."
    : "REBUTTAL AGAINST: Quote their weakest claim. Dismantle it with a specific counterexample or logical flaw. Press your strongest unaddressed point. 3-5 sentences.";
}

// ════════════════════════════════════════════
// BUILDERS
// ════════════════════════════════════════════
function buildSystem(agent, role, mode, isAdversarial, round=0, opts={}) {
  const { numAgents=2, isFirst=false, phasePrompt=null } = opts;
  const stop = mode==="code" ? "LGTM:" : "CONCEDE:";
  const concede = isAdversarial ? `\nIf the argument against you is irrefutable, start with "${stop}" + one sentence. Do NOT use "${stop}" otherwise.` : "";
  // Skip move tags during structured debate phases (Opening/Closing are not "attacks")
  const moveTag = isAdversarial && mode!=="code" && !phasePrompt ? "\nOpen with ONE strategic tag on its own line: [ATTACK] [REFRAME] [EVIDENCE] [TRAP] [EXPLOIT] [PIVOT]" : "";
  let rolePrompt;
  if (phasePrompt) {
    rolePrompt = phasePrompt; // Named phase overrides generic round logic
  } else if (numAgents>2 && mode==="debate") {
    rolePrompt = round===0 ? (isFirst ? "OPENING STATEMENT: 2-3 crisp, defensible claims. 3-4 sentences." : "COUNTER-OPENING: Challenge the last speaker's central claim. Assert your own position. 3-4 sentences.") : "REBUTTAL: Quote the last speaker's weakest point. Dismantle it. Advance your strongest argument. 3-4 sentences.";
  } else if (mode==="debate") {
    rolePrompt = round===0 ? ROLES.debate[role==="A"?"A_open":"B_open"] : ROLES.debate[role==="A"?"A_rebuttal":"B_rebuttal"];
  } else {
    rolePrompt = ROLES[mode]?.[role] || ROLES.debate.A_open;
  }
  return [`Style: ${agent.model.style||"precise and direct"}.`,`[${agent.personality.name}] ${agent.personality.prompt}`,`[${agent.strategy.name}] ${agent.strategy.desc}.`,moveTag,`\n${rolePrompt}`,concede].join("\n");
}
function buildCtx(history, topic, mode, lang, extraAgents=null) {
  const label = {debate:"topic",upgrade:"input",discuss:"idea",code:"task",research:"topic"}[mode]||"topic";
  const lNote = mode==="code"&&lang?` (${lang})`:"";
  const pNote = extraAgents?`\nParticipants: ${extraAgents.map(a=>a.name).join(", ")}`:"";
  if (!history.length) return `The ${label} is:\n\n"${topic}"${lNote}${pNote}\n\nBegin.`;
  const safe = truncHist(history);
  return `${label[0].toUpperCase()+label.slice(1)}:\n\n"${topic}"${lNote}${pNote}\n\nExchange so far:\n${safe.map(t=>`[${t.label}]: ${t.content}`).join("\n\n")}\n\nYour turn. Directly engage the most recent argument before making your own.`;
}
function buildPreviewPlan(mode) {
  if (mode==="auto") return null;
  const desc = { debate:"Runs until concession or round cap — judge decides.", discuss:"Agents collaboratively expand the idea.", research:"Breadth pass + depth pass. Judge synthesizes.", code:"Generate then adversarially review.", upgrade:"Agents adversarially improve the input. Judge merges best changes." };
  return { mode, reasoning:desc[mode]||"Manual mode.", estimated_calls:COST_CAPS[mode]||4 };
}

// ════════════════════════════════════════════
// REDUCER
// ════════════════════════════════════════════
const INIT = {
  mode:"auto", topic:"", lang:"Python", depth:"standard",
  agents:AGENT_PRESETS.slice(0,2).map(mkAgent),
  feed:[], streamBuffer:"",
  judgeOut:null, summaryOut:null,
  winner:null, stopReason:null,
  status:"idle", speaker:null, statusText:"", error:null,
  routerPlan:null, previewPlan:null,
  calls:0, momentum:{}, roundInfo:{current:0,total:0},
  configTab:null, cfgSec:"model",
  customs:[], showCF:false,
  draft:{name:"",prompt:"",color:"#c084fc"},
  autoMode:null, commentatorEnabled:true,
  showSettings:false,
  swarmPlan:null,
  juryPre:[], juryPost:[], persuasion:null, motionWinner:null,
  vllmSR:{
    enabled:   false,
    baseUrl:   "http://localhost:8888",
    apiKey:    "",
    models:    [],        // [{id,name,tag:"LOCAL",style}] — fetched on demand
    fetchState:"idle",    // "idle"|"fetching"|"ok"|"error"
    fetchError:"",
  },
};

function reducer(s, { type, ...p }) {
  switch(type) {
    case"SET_MODE":      return{...s,mode:p.mode,previewPlan:buildPreviewPlan(p.mode),autoMode:null};
    case"SET_TOPIC":     return{...s,topic:p.v};
    case"SET_LANG":      return{...s,lang:p.v};
    case"SET_DEPTH":     return{...s,depth:p.v};
    case"UPDATE_AGENT":  return{...s,agents:s.agents.map((a,i)=>i===p.idx?{...a,[p.key]:p.val}:a)};
    case"RENAME_AGENT":  return{...s,agents:s.agents.map((a,i)=>i===p.idx?{...a,name:p.name}:a)};
    case"ADD_AGENT":     return s.agents.length>=4?s:{...s,agents:[...s.agents,mkAgent(AGENT_PRESETS[s.agents.length])]};
    case"REMOVE_AGENT":  return s.agents.length<=2?s:{...s,agents:s.agents.slice(0,-1),configTab:s.configTab===s.agents[s.agents.length-1]?.id?null:s.configTab};
    case"SET_SPEAKER":   return{...s,speaker:p.v,statusText:p.text||""};
    case"APPEND_STREAM": return{...s,streamBuffer:s.streamBuffer+p.tok};
    case"CLEAR_STREAM":  return{...s,streamBuffer:""};
    case"ADD_TURN":      return{...s,feed:[...s.feed,{...p.turn,itemType:"turn"}],streamBuffer:""};
    case"ADD_DIVIDER":   return{...s,feed:[...s.feed,{itemType:"divider",round:p.round,phase:p.phase}]};
    case"ADD_COMMENT":   return{...s,feed:[...s.feed,{itemType:"comment",round:p.round,comment:p.comment}]};
    case"SET_JUDGE":     return{...s,judgeOut:p.v,streamBuffer:""};
    case"SET_SUMMARY":   return{...s,summaryOut:p.v,streamBuffer:""};
    case"SET_JURY_PRE":  return{...s,juryPre:p.v};
    case"SET_JURY_POST": return{...s,juryPost:p.v,persuasion:p.persuasion,motionWinner:p.motionWinner};
    case"SET_SWARM_PLAN":return{...s,swarmPlan:p.v};
    case"SET_WINNER":    return{...s,winner:p.v};
    case"SET_STOP":      return{...s,stopReason:p.v};
    case"SET_STATUS":    return{...s,status:p.v};
    case"SET_PLAN":      return{...s,routerPlan:p.plan,autoMode:p.plan?.mode||null};
    case"INC_CALLS":     return{...s,calls:s.calls+1};
    case"UPD_MOMENTUM":  return{...s,momentum:{...s.momentum,[p.id]:(s.momentum[p.id]||0)+p.delta}};
    case"SET_ROUND":     return{...s,roundInfo:{current:p.current,total:p.total}};
    case"SET_ERROR":     return{...s,error:p.v,status:"error"};
    case"CLEAR_ERROR":   return{...s,error:null};
    case"SET_CFG_TAB":   return{...s,configTab:p.v,cfgSec:"model"};
    case"SET_CFG_SEC":   return{...s,cfgSec:p.v};
    case"SET_CUSTOMS":   return{...s,customs:p.v};
    case"SET_SHOW_CF":   return{...s,showCF:p.v};
    case"SET_DRAFT":     return{...s,draft:{...s.draft,...p.v}};
    case"TOGGLE_COMM":      return{...s,commentatorEnabled:!s.commentatorEnabled};
    case"TOGGLE_SETTINGS":  return{...s,showSettings:!s.showSettings};
    case"SET_VLLM":         return{...s,vllmSR:{...s.vllmSR,...p.v}};
    case"RESET": return{...INIT,mode:s.mode,agents:s.agents,customs:s.customs,lang:s.lang,depth:s.depth,previewPlan:s.previewPlan,commentatorEnabled:s.commentatorEnabled,vllmSR:s.vllmSR};
    default: return s;
  }
}

// ════════════════════════════════════════════
// ENGINE  (v13 core — all bug fixes included)
// ════════════════════════════════════════════
async function runArena({ topic, lang, agents, mode, depth, dispatch, abortRef, commentatorEnabled, vllmSR }) {
  const history = []; let resolvedMode = mode, calls = 0;
  const depthCfg = DEPTHS[depth]||DEPTHS.standard;
  const maxCalls = Math.round((COST_CAPS[mode]||5)*(Math.max(agents.length,2)/2))+depthCfg.extraCalls;
  const abort = ()=>abortRef.current, track = ()=>{calls++;dispatch({type:"INC_CALLS"});};
  const getAgent = id=>agents.find(a=>a.id===id);
  let judgeRan = false;

  // Route every call to Anthropic or vllm-sr depending on settings
  const useVllm  = vllmSR?.enabled || false;
  const vllmBase = vllmSR?.baseUrl  || "http://localhost:8888";
  const vllmKey  = vllmSR?.apiKey   || "";
  // Meta-model used for router / judge / commentator when vllm-sr is active
  const metaModel = vllmSR?.models?.[0]?.id || "vllm-sr/auto";

  const apiCall = (modelId, sys, ctx, maxTok=1000) =>
    useVllm ? openaiCall(vllmBase, vllmKey, modelId, sys, ctx, maxTok)
            : claudeCall(sys, ctx, maxTok);

  const apiStream = (modelId, sys, ctx, onTok) =>
    useVllm ? openaiStream(vllmBase, vllmKey, modelId, sys, ctx, onTok, abortRef)
            : claudeStream(sys, ctx, onTok, abortRef);

  const streamTurn = async (agentId, system, ctx, role, round, extra={}) => {
    const agent = getAgent(agentId); if (!agent) return null;
    const st = turnStatus(role, round, extra.phase);
    // Use agent's selected model; fall back to metaModel if vllm-sr enabled but agent
    // still has a built-in model id (e.g. "claude") that vllm-sr won't recognise
    const isLocalOrSlug = ["LOCAL", "ROUTE", "FUSE"].includes(agent.model.tag);
    const modelId = (useVllm && !isLocalOrSlug) ? metaModel : agent.model.id;
    for (let att=0; att<2; att++) {
      dispatch({type:"SET_SPEAKER",v:agentId,text:st});
      dispatch({type:"CLEAR_STREAM"});
      let full = "";
      try {
        full = await apiStream(modelId, system, ctx, tok=>{if(!abort())dispatch({type:"APPEND_STREAM",tok});});
      } catch(e) {
        if (abort()) return null;
        if (att===0 && !e.message?.includes("TIMEOUT")) { await new Promise(r=>setTimeout(r,1500)); dispatch({type:"CLEAR_STREAM"}); continue; }
        throw e;
      }
      track(); if (abort()||!full) return null;
      const { tag, content } = parseMovetag(full);
      const turn = { role, label:agent.name, content, round, color:agent.color, personality:agent.personality.name, strategy:agent.strategy.name, personalityIcon:agent.personality.icon, tag, ...extra };
      history.push(turn); dispatch({type:"ADD_TURN",turn}); return full;
    }
    return null;
  };

  const streamSpecial = async (label, system, ctx, actionType, st="") => {
    dispatch({type:"SET_SPEAKER",v:label,text:st}); dispatch({type:"CLEAR_STREAM"});
    let out = "";
    try { out = await apiStream(metaModel, system, ctx, tok=>{if(!abort())dispatch({type:"APPEND_STREAM",tok});}); }
    catch { try { out = await apiCall(metaModel, system, ctx); } catch {} }
    track(); if (!abort()&&out) dispatch({type:actionType,v:out});
  };

  let swarmPlanLocal = null; // keeps swarm plan for tryJudge without touching React state

  const tryJudge = async () => {
    if (judgeRan||abort()||history.length<2||calls>=maxCalls) return;
    judgeRan = true;
    try {
      const ctx=`Topic: "${topic}"\n\nExchange:\n${truncHist(history).map(t=>`[${t.label} — ${t.personality}/${t.strategy}${t.tag?` [${t.tag}]`:""}]: ${t.content}`).join("\n\n")}\n\nSynthesize.`;
      let judgePrompt = JUDGE_PROMPTS[resolvedMode]||JUDGE_PROMPTS.debate;
      if (resolvedMode==="swarm" && swarmPlanLocal?.synthesis_goal) {
        judgePrompt = judgePrompt.replace("{goal}", swarmPlanLocal.synthesis_goal);
      }
      await streamSpecial("JUDGE", judgePrompt, ctx, "SET_JUDGE", resolvedMode==="swarm"?"Synthesizing findings…":"Rendering verdict…");
    } catch {}
  };

  try {
    // ROUTING
    let plan;
    if (mode==="auto") {
      dispatch({type:"SET_SPEAKER",v:"ROUTER",text:"Analyzing your question…"});
      try { const raw=await apiCall(metaModel, META_ROUTER,`Route:\n\n"${topic}"`); plan=JSON.parse(raw.replace(/```json|```/g,"").trim()); }
      catch { plan={mode:"research",reasoning:"Router failed — defaulting to research.",estimated_calls:3}; }
      track(); if(abort()) return; resolvedMode=plan.mode;
    } else {
      plan=buildPreviewPlan(mode); plan.estimated_calls=COST_CAPS[mode]||4;
    }
    dispatch({type:"SET_PLAN",plan:{...plan,mode:resolvedMode}}); if(abort()) return;

    if (resolvedMode==="discuss") {
      const [aA,aB]=agents;
      const rA=await streamTurn("A",buildSystem(aA,"A","discuss",false,0),buildCtx([],topic,"discuss",null),"A",0); if(abort()||!rA) return;
      await streamTurn("B",buildSystem(aB,"B","discuss",false,0),buildCtx(history,topic,"discuss",null),"B",0);
      dispatch({type:"SET_STOP",v:"saturation"});
    } else if (resolvedMode==="swarm") {
      // ── SWARM: Hierarchical decomposition (Ruflo-inspired) ─────────────
      // Step 1: Coordinator decomposes topic into N subtasks
      dispatch({type:"SET_SPEAKER",v:"ROUTER",text:"Decomposing topic into subtasks…"});
      let plan = { subtasks:agents.map((_,i)=>`Analyze dimension ${i+1} of: ${topic}`), synthesis_goal:"comprehensive multi-perspective synthesis" };
      try {
        const nTasks = Math.min(agents.length, 4);
        const raw = await apiCall(metaModel,
          `You are a research coordinator. Decompose the given topic into exactly ${nTasks} distinct, non-overlapping sub-questions that together give comprehensive coverage. Each must be independently answerable by a specialist. Respond ONLY with valid JSON: {"subtasks":["q1","q2",...],"synthesis_goal":"one sentence describing what the synthesis should achieve"}`,
          `Topic: "${topic}"\n\nDecompose into ${nTasks} specialist sub-questions.`, 250);
        plan = JSON.parse(raw.replace(/```json|```/g,"").trim());
      } catch {}
      track();
      if (abort()) return;
      dispatch({type:"SET_SWARM_PLAN",v:plan});
      swarmPlanLocal = plan;
      dispatch({type:"ADD_DIVIDER",round:0,phase:"TASK DECOMPOSITION"});

      // Step 2: Each agent tackles their assigned subtask in parallel (sequential streaming)
      for (let i=0; i<agents.length && i<(plan.subtasks||[]).length && !abort() && calls<maxCalls-2; i++) {
        const agent = agents[i];
        const subtask = plan.subtasks[i];
        const sys = `You are a specialist researcher with this profile:\n[${agent.personality.name}] ${agent.personality.prompt}\nFocus EXCLUSIVELY on your assigned sub-question. Be thorough, specific, and direct. 4-6 sentences.`;
        const ctx = `Parent topic: "${topic}"\n\nYour assigned sub-question: "${subtask}"\n\nProvide expert analysis of this specific aspect only.`;
        await streamTurn(agent.id, sys, ctx, agent.id, i, {phase:`SUBTASK ${i+1}`});
        if (i===0) dispatch({type:"ADD_DIVIDER",round:1,phase:"SPECIALIST ANALYSIS"});
      }
      dispatch({type:"SET_STOP",v:"saturation"});

    } else if (resolvedMode==="research") {
      const [aA,aB]=agents;
      const rA=await streamTurn("A",buildSystem(aA,"A","research",false,0),buildCtx([],topic,"research",null),"A",0,{phase:"OVERVIEW"}); if(abort()||!rA) return;
      await streamTurn("B",buildSystem(aB,"B","research",false,0),buildCtx(history,topic,"research",null),"B",0,{phase:"MECHANISM"});
      dispatch({type:"SET_STOP",v:"saturation"});
    } else if (resolvedMode==="code") {
      const [aA,aB]=agents;
      const rA=await streamTurn("A",buildSystem(aA,"A","code",true,0),buildCtx([],topic,"code",lang),"A",0,{phase:"GENERATE"}); if(abort()||!rA) return;
      if (rA.length>500 && calls<maxCalls-1) {
        const rB=await streamTurn("B",buildSystem(aB,"B","code",true,0),buildCtx(history,topic,"code",lang),"B",0,{phase:"REVIEW"}); if(abort()||!rB) return;
        const lgtm = /^(LGTM:)/i.test((history.at(-1)?.content||rB).trim());
        dispatch({type:"SET_WINNER",v:lgtm?"A":null}); dispatch({type:"SET_STOP",v:lgtm?"lgtm":"reviewed"});
      } else { dispatch({type:"SET_WINNER",v:"A"}); dispatch({type:"SET_STOP",v:"single_pass"}); }
    } else {
      const cap=resolvedMode==="debate"?depthCfg.debateCap:depthCfg.rounds;
      const isMulti=agents.length>2, eliminated=new Set(); let r=0;

      // ── PRE-DEBATE JURY VOTE (2-agent debate only) ──────────────────
      let preVotes = [];
      if (resolvedMode==="debate" && !isMulti && calls<maxCalls-4) {
        dispatch({type:"SET_SPEAKER",v:"JURY",text:"Recording pre-debate positions…"});
        for (const juror of JURY_PERSONAS) {
          if (abort()) break;
          try {
            const sys=`You are ${juror.name} — ${juror.role}. ${juror.bg}. You are about to judge a debate.`;
            const ctx=`Motion: "This house believes ${topic}"\n\nBEFORE hearing any arguments, record your initial vote.\nRespond with ONLY valid JSON (no markdown): {"vote":"FOR","confidence":5,"reason":"one sentence"}`;
            const raw=await apiCall(metaModel,sys,ctx,120);
            const parsed=JSON.parse(raw.replace(/```json|```/g,"").trim());
            preVotes.push({...juror,vote:parsed.vote||"ABSTAIN",confidence:parsed.confidence||5,reason:parsed.reason||""});
          } catch { preVotes.push({...juror,vote:"ABSTAIN",confidence:5,reason:""}); }
          track();
        }
        if (!abort()) dispatch({type:"SET_JURY_PRE",v:preVotes});
      }

      dispatch({type:"SET_ROUND",current:0,total:cap});

      while (r<cap && !abort() && calls<maxCalls-1) {
        const active=agents.filter(a=>!eliminated.has(a.id)); if(active.length<2) break;
        // Named phase for this round (Intelligence Squared format)
        const phaseName = resolvedMode==="debate"&&!isMulti ? getPhaseName(r,cap) : null;
        dispatch({type:"ADD_DIVIDER",round:r,phase:phaseName});
        dispatch({type:"SET_ROUND",current:r+1,total:cap});
        let roundBroken=false; const roundTurns=[];

        for (let ai=0; ai<agents.length; ai++) {
          const agent=agents[ai]; if(eliminated.has(agent.id)||abort()||calls>=maxCalls-1) continue;
          const role=isMulti?agent.id:(agent.id==="A"?"A":"B");
          // Use phase-specific prompt for structured 2-agent debate
          const phasePrompt = resolvedMode==="debate"&&!isMulti&&phaseName
            ? getPhasePrompt(phaseName, agent.id==="A") : null;
          const sys=buildSystem(agent,role,resolvedMode,true,r,{numAgents:agents.length,isFirst:ai===0,phasePrompt});
          const ctx=buildCtx(history,topic,resolvedMode,lang,isMulti?active:null);
          const rFull=await streamTurn(agent.id,sys,ctx,agent.id,r,{phase:phaseName||undefined});
          if(abort()||!rFull){roundBroken=true;break;}
          if (isConcession(rFull, history.at(-1)?.content||"")) {
            eliminated.add(agent.id);
            const remaining=active.filter(a=>a.id!==agent.id);
            if (remaining.length===1){dispatch({type:"SET_WINNER",v:remaining[0].id});dispatch({type:"SET_STOP",v:"concession"});roundBroken=true;break;}
          }
          dispatch({type:"UPD_MOMENTUM",id:agent.id,delta:calcMomentum(rFull,history.slice(0,-1),agent.id)});
          roundTurns.push({agent,text:rFull});
          if (resolvedMode==="upgrade"&&agents.length===2&&r>=1&&ai===1) {
            if (isRepeating(history.at(-2)?.content||"",history.slice(0,-2),"A")&&isRepeating(rFull,history.slice(0,-1),"B")){dispatch({type:"SET_STOP",v:"saturation"});roundBroken=true;break;}
          }
        }
        if (roundBroken) break;

        // Commentator — only on rebuttal rounds, skip Opening/Cross/Closing
        const isRebuttalRound = !phaseName || phaseName.startsWith("REBUTTAL");
        if (commentatorEnabled&&!abort()&&roundTurns.length>0&&resolvedMode==="debate"&&isRebuttalRound) {
          try {
            const snip=roundTurns.map(rt=>`[${rt.agent.name}]: ${rt.text.slice(0,90)}`).join("\n");
            const c=await apiCall(metaModel,COMMENTATOR,`Round ${r+1}:\n${snip}\nComment:`,60);
            track(); if(!abort()) dispatch({type:"ADD_COMMENT",round:r,comment:c.trim()});
          } catch { try{track();}catch{} }
        }
        r++; if(r===cap&&!eliminated.size) dispatch({type:"SET_STOP",v:"round_limit"});
      }

      // ── POST-DEBATE JURY VOTE ───────────────────────────────────────
      if (resolvedMode==="debate"&&!isMulti&&preVotes.length>0&&history.length>=2&&!abort()&&calls<maxCalls-1) {
        dispatch({type:"SET_SPEAKER",v:"JURY",text:"Jury deliberating…"});
        const transcript=truncHist(history).map(t=>`[${t.label}]: ${t.content}`).join("\n\n");
        const postVotes=[];
        for (const juror of JURY_PERSONAS) {
          if (abort()) break;
          const pre=preVotes.find(p=>p.id===juror.id)||{vote:"ABSTAIN",confidence:5};
          try {
            const sys=`You are ${juror.name} — ${juror.role}. ${juror.bg}.\nBefore this debate you voted ${pre.vote} (confidence ${pre.confidence}/10).`;
            const ctx=`Motion: "This house believes ${topic}"\n\nDebate transcript:\n${transcript}\n\nHaving heard the debate, what is your final vote?\nRespond ONLY with valid JSON: {"vote":"FOR","confidence":7,"key_argument":"most compelling argument","flipped":false}`;
            const raw=await apiCall(metaModel,sys,ctx,200);
            const parsed=JSON.parse(raw.replace(/```json|```/g,"").trim());
            const flipped=parsed.vote!==pre.vote&&pre.vote!=="ABSTAIN";
            postVotes.push({...juror,vote:parsed.vote||pre.vote,confidence:parsed.confidence||5,key_argument:parsed.key_argument||"",flipped});
          } catch { postVotes.push({...juror,vote:pre.vote,confidence:pre.confidence,key_argument:"",flipped:false}); }
          track();
        }
        if (!abort()&&postVotes.length>0) {
          const forV=postVotes.filter(v=>v.vote==="FOR").length;
          const agaV=postVotes.filter(v=>v.vote==="AGAINST").length;
          const motionWinner=forV>agaV?"FOR":agaV>forV?"AGAINST":"TIE";
          const persuasion=postVotes.filter(v=>v.flipped).length;
          dispatch({type:"SET_JURY_POST",v:postVotes,persuasion,motionWinner});
        }
      }
    }
    await tryJudge();
    if (!abort()&&history.length&&["debate","upgrade"].includes(resolvedMode)) {
      const sp=buildSummaryPrompt(agents,resolvedMode);
      const ctx=`Topic: "${topic}"\n\nFull exchange:\n${truncHist(history).map(t=>`[${t.label}]: ${t.content}`).join("\n\n")}\n\nSummarize as instructed.`;
      await streamSpecial("SUMMARY",sp,ctx,"SET_SUMMARY","Writing plain summary…");
    }
  } catch(e) {
    await tryJudge();
    if (!abort()) dispatch({type:"SET_ERROR",v:fmtErr(e)});
  } finally {
    dispatch({type:"SET_SPEAKER",v:null,text:""});
    if (!abort()) dispatch({type:"SET_STATUS",v:"done"});
    dispatch({type:"CLEAR_STREAM"});
  }
}

// ════════════════════════════════════════════
// PERSISTENT HISTORY  (window.storage)
// ════════════════════════════════════════════
const HISTORY_KEY = "arena-history-v1";

async function loadHistory() {
  try {
    if (typeof window !== "undefined" && window.storage?.get) {
      const r = await window.storage.get(HISTORY_KEY);
      return r ? JSON.parse(r.value) : [];
    }
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

async function saveHistory(topic, mode, outcome, agentNames) {
  try {
    const existing = await loadHistory();

    const entry = {
      id: Date.now(),
      topic: topic.slice(0, 120),
      mode,
      outcome,
      agents: agentNames,
      ts: new Date().toLocaleString(),
    };

    const next = [
      entry,
      ...existing.filter(e => e.topic !== entry.topic)
    ].slice(0, 12);

    if (typeof window !== "undefined" && window.storage?.set) {
      await window.storage.set(HISTORY_KEY, JSON.stringify(next));
    } else {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    }

    return next;
  } catch {
    return [];
  }
}

// ════════════════════════════════════════════
// SYNOD STATION — VISUAL ENGINE
// ════════════════════════════════════════════

function LivingStationCanvas({ status="idle", activeColor="#00c8ff" }) {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext("2d"); let animId;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let width = (canvas.width = canvas.offsetWidth);
    let height = (canvas.height = canvas.offsetHeight);
    const onResize = () => { if (!canvas) return; width = canvas.width = canvas.offsetWidth; height = canvas.height = canvas.offsetHeight; };
    window.addEventListener("resize", onResize);
    const count = Math.min(Math.floor((width * height) / 18000), 45);
    const particles = Array.from({ length: count }, () => ({ x: Math.random()*width, y: Math.random()*height, vx: (Math.random()-.5)*.35, vy: (Math.random()-.5)*.35, radius: Math.random()*1.5+.5, alpha: Math.random()*.3+.1 }));
    const render = () => {
      ctx.clearRect(0,0,width,height);
      const isRunning = status==="running", sp = isRunning?1.8:.6;
      for (let i=0;i<count;i++) {
        const p=particles[i];
        p.x+=p.vx*sp; p.y+=p.vy*sp;
        if(p.x<0)p.x=width; if(p.x>width)p.x=0; if(p.y<0)p.y=height; if(p.y>height)p.y=0;
        ctx.beginPath(); ctx.arc(p.x,p.y,p.radius,0,Math.PI*2);
        ctx.fillStyle=isRunning?activeColor:"#ffffff"; ctx.globalAlpha=isRunning?p.alpha*.8:p.alpha*.3; ctx.fill();
        for (let j=i+1;j<count;j++) {
          const p2=particles[j], d=Math.hypot(p.x-p2.x,p.y-p2.y);
          if(d<110){ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p2.x,p2.y);ctx.strokeStyle=isRunning?activeColor:"#ffffff";ctx.globalAlpha=(1-d/110)*(isRunning?.12:.04);ctx.lineWidth=.8;ctx.stroke();}
        }
      }
      ctx.globalAlpha=1; animId=requestAnimationFrame(render);
    };
    render();
    return () => { cancelAnimationFrame(animId); window.removeEventListener("resize",onResize); };
  }, [status, activeColor]);
  return (<canvas ref={canvasRef} style={{position:"fixed",inset:0,width:"100vw",height:"100vh",pointerEvents:"none",zIndex:0,opacity:.75}}/>);
}

const AGENT_LIFE_STATES = {
  IDLE:      { label:"IDLE",      color:"#64748b", icon:"●" },
  THINKING:  { label:"THINKING",  color:"#38bdf8", icon:"◉" },
  ANALYZING: { label:"ANALYZING", color:"#6366f1", icon:"⌕" },
  ATTACKING: { label:"ATTACKING", color:"#f43f5e", icon:"⚡" },
  DEFENDING: { label:"DEFENDING", color:"#34d399", icon:"⛨" },
  CONVINCED: { label:"CONVINCED", color:"#10b981", icon:"✓" },
  COMPLETED: { label:"STANDBY",   color:"#94a3b8", icon:"■" },
};

function resolveAgentState(agentId, s) {
  if (s.status==="idle") return AGENT_LIFE_STATES.IDLE;
  if (s.status==="done") return s.winner===agentId ? AGENT_LIFE_STATES.CONVINCED : AGENT_LIFE_STATES.COMPLETED;
  if (s.speaker===agentId) {
    const t=(s.statusText||"").toUpperCase();
    if (t.includes("REBUTTAL")||t.includes("CROSS")) return AGENT_LIFE_STATES.ATTACKING;
    if (t.includes("REVIEW")||t.includes("MECHANISM")) return AGENT_LIFE_STATES.ANALYZING;
    return AGENT_LIFE_STATES.THINKING;
  }
  const last=s.feed?.filter(f=>f.itemType==="turn").at(-1);
  if (last && last.role!==agentId && s.status==="running") return AGENT_LIFE_STATES.DEFENDING;
  return AGENT_LIFE_STATES.IDLE;
}

function AgentStateBadge({ state }) {
  return (<span style={{display:"inline-flex",alignItems:"center",gap:4,fontSize:8,letterSpacing:2,padding:"2px 6px",borderRadius:2,background:`${state.color}15`,color:state.color,border:`1px solid ${state.color}35`}}><span>{state.icon}</span><span>{state.label}</span></span>);
}

const PIPELINES = {
  debate:   ["OPENINGS","REBUTTALS","CROSS-EXAM","CLOSING","VERDICT"],
  research: ["LANDSCAPE","MECHANISMS","CONTRADICTIONS","SYNTHESIS"],
  code:     ["PLAN","GENERATE","RED-TEAM","PATCH","LGTM"],
  swarm:    ["DECOMPOSE","SPECIALIZE","CROSS-ANALYZE","INTEGRATE"],
  discuss:  ["EXPLORE","CONNECT","REVEAL","SYNTHESIZE"],
  upgrade:  ["WEAKNESS","MUTATE","ADVERSARIAL EVAL","CONVERGENCE"],
};

function ModePipelineTrack({ mode, roundInfo, status }) {
  const steps = PIPELINES[mode] || PIPELINES.debate;
  const total = steps.length;
  const currentIdx = status==="done" ? total : Math.min(roundInfo?.current||0, total-1);
  return (
    <div style={{display:"flex",alignItems:"center",gap:6,padding:"8px 12px",background:"#08081a",borderRadius:4,border:"1px solid #ffffff0c",marginBottom:12,overflowX:"auto"}}>
      <span style={{fontSize:8,letterSpacing:3,color:"#ffffff25",flexShrink:0}}>PIPELINE:</span>
      {steps.map((st,i) => {
        const isDone=i<currentIdx, isCurrent=i===currentIdx&&status==="running";
        const color=isDone?"#34d399":isCurrent?"#00c8ff":"#ffffff20";
        return (<Fragment key={st}>
          <div style={{display:"flex",alignItems:"center",gap:4,flexShrink:0}}>
            <div style={{width:5,height:5,borderRadius:"50%",background:color,boxShadow:isCurrent?`0 0 6px ${color}`:"none"}}/>
            <span style={{fontSize:8,letterSpacing:2,color,fontWeight:isCurrent?700:400}}>{st}</span>
          </div>
          {i<steps.length-1&&<span style={{color:"#ffffff10",fontSize:8}}>─</span>}
        </Fragment>);
      })}
    </div>
  );
}

function DebateArenaFloor({ agentA, agentB, stateA, stateB, activeSpeaker }) {
  if (!agentA||!agentB) return null;
  return (
    <div style={{display:"grid",gridTemplateColumns:"1fr auto 1fr",gap:12,alignItems:"center",padding:"16px",background:"#070719",border:"1px solid #ffffff10",borderRadius:6,marginBottom:14}}>
      <div style={{borderLeft:`3px solid ${agentA.color}`,padding:"10px",background:activeSpeaker===agentA.id?`${agentA.color}0a`:"transparent",borderRadius:4,transition:"all .25s"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:4}}>
          <span style={{fontSize:13,fontWeight:700,color:agentA.color,letterSpacing:2}}>{agentA.name}</span>
          <AgentStateBadge state={stateA}/>
        </div>
        <div style={{fontSize:8,color:"#ffffff30",letterSpacing:1}}>{agentA.personality?.name}</div>
      </div>
      <div style={{textAlign:"center",minWidth:60}}>
        <div style={{fontSize:8,letterSpacing:4,color:"#ffffff20",marginBottom:4}}>VS</div>
        <div style={{fontSize:18,color:activeSpeaker?"#ffffff80":"#ffffff20"}}>⚔</div>
      </div>
      <div style={{borderRight:`3px solid ${agentB.color}`,padding:"10px",background:activeSpeaker===agentB.id?`${agentB.color}0a`:"transparent",borderRadius:4,textAlign:"right",transition:"all .25s"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:4,flexDirection:"row-reverse"}}>
          <span style={{fontSize:13,fontWeight:700,color:agentB.color,letterSpacing:2}}>{agentB.name}</span>
          <AgentStateBadge state={stateB}/>
        </div>
        <div style={{fontSize:8,color:"#ffffff30",letterSpacing:1}}>{agentB.personality?.name}</div>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════
// COMPONENTS
// ════════════════════════════════════════════
function CodeBlock({lang,code}){
  return(
    <div style={{margin:"10px 0",borderRadius:4,overflow:"hidden",border:"1px solid #ffffff10"}}>
      {lang&&<div style={{background:"#ffffff08",padding:"3px 12px",fontSize:9,letterSpacing:2,color:"#ffffff40"}}>{lang.toUpperCase()}</div>}
      <pre style={{margin:0,padding:14,background:"#04040e",fontSize:12,overflowX:"auto",lineHeight:1.6,color:"#88c0ff",fontFamily:"'JetBrains Mono',monospace",whiteSpace:"pre"}}>{code}</pre>
    </div>
  );
}
// Inline markdown: **bold**, *italic*, `code`
function parseInline(text, key="") {
  const parts = [];
  const rx = /(\*\*(.+?)\*\*|\*(.+?)\*|`(.+?)`)/g;
  let last = 0, m, idx = 0;
  while ((m = rx.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[0].startsWith("**"))      parts.push(<strong key={key+idx}>{m[2]}</strong>);
    else if (m[0].startsWith("*")) parts.push(<em key={key+idx}>{m[3]}</em>);
    else                            parts.push(<code key={key+idx} style={{background:"#ffffff10",padding:"1px 5px",borderRadius:3,fontSize:"0.9em",fontFamily:"'JetBrains Mono',monospace"}}>{m[4]}</code>);
    last = m.index + m[0].length; idx++;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

// Block markdown: section labels, headers, bullets, paragraphs
function MarkdownBlock({text}) {
  if (!text) return null;
  const lines = text.split("\n");
  const els = [];
  let bullets = [], bi = 0;
  const flushBullets = (i) => {
    if (!bullets.length) return;
    els.push(<ul key={`ul${i}`} style={{margin:"6px 0 6px 0",paddingLeft:0,listStyle:"none"}}>{bullets}</ul>);
    bullets = [];
  };
  lines.forEach((line, i) => {
    // ALL-CAPS section label: VERDICT: / WINNING ARGUMENT: etc.
    const sectionM = line.match(/^([A-Z][A-Z\s\/]{2,}):\s*(.*)$/);
    if (sectionM) {
      flushBullets(i);
      const [, label, rest] = sectionM;
      els.push(
        <div key={i} style={{marginTop:14,marginBottom:rest?2:6}}>
          <span style={{fontSize:8,letterSpacing:4,color:"#ffd70090",display:"block",marginBottom:rest?4:0}}>{label}</span>
          {rest && <div style={{fontSize:13,lineHeight:1.7,color:"#e8e8d0"}}>{parseInline(rest,`${i}`)}</div>}
        </div>
      );
    // Bullet points
    } else if (/^[-•]\s/.test(line)) {
      const content = line.replace(/^[-•]\s/,"");
      bullets.push(<li key={bi++} style={{padding:"2px 0 2px 12px",position:"relative",color:"#d0d0e8"}}><span style={{position:"absolute",left:0,color:"#ffffff40"}}>·</span>{parseInline(content,`b${i}`)}</li>);
    // Numbered list
    } else if (/^\d+\.\s/.test(line)) {
      const content = line.replace(/^\d+\.\s/,"");
      const num = line.match(/^(\d+)/)[1];
      bullets.push(<li key={bi++} style={{padding:"2px 0 2px 20px",position:"relative",color:"#d0d0e8"}}><span style={{position:"absolute",left:0,color:"#ffffff40",fontSize:9}}>{num}.</span>{parseInline(content,`n${i}`)}</li>);
    // Empty line
    } else if (line.trim()==="") {
      flushBullets(i);
      if (els.length && els[els.length-1]?.key !== `br${i-1}`) els.push(<div key={`br${i}`} style={{height:8}}/>);
    // Regular line
    } else {
      flushBullets(i);
      els.push(<div key={i} style={{color:"#d0d0e8",lineHeight:1.75}}>{parseInline(line,`${i}`)}</div>);
    }
  });
  flushBullets(lines.length);
  return (<div>{els}</div>);
}

// Full rich text: code blocks + markdown
function RichText({text}) {
  if (!text) return null;
  const parts = [], rx = /```(\w*)\n([\s\S]*?)```/g;
  let last = 0, m;
  while ((m = rx.exec(text)) !== null) {
    if (m.index > last) parts.push(<MarkdownBlock key={`md${m.index}`} text={text.slice(last, m.index)}/>);
    parts.push(<CodeBlock key={`cb${m.index}`} lang={m[1]} code={m[2].trimEnd()}/>);
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(<MarkdownBlock key="md-tail" text={text.slice(last)}/>);
  return (<>{parts}</>);
}

// Legacy Rendered kept for streaming buffer (plain text only — no flicker from markdown parsing)
function Rendered({text}){
  if(!text) return null;
  const parts=[],regex=/```(\w*)\n([\s\S]*?)```/g; let last=0,m;
  while((m=regex.exec(text))!==null){if(m.index>last)parts.push({type:"text",content:text.slice(last,m.index)});parts.push({type:"code",lang:m[1],content:m[2]});last=m.index+m[0].length;}
  if(last<text.length)parts.push({type:"text",content:text.slice(last)});
  return (<>{parts.map((p,i)=>p.type==="code"?<CodeBlock key={i} lang={p.lang} code={p.content.trimEnd()}/>:<span key={i} style={{whiteSpace:"pre-wrap"}}>{p.content}</span>)}</>);
}
function MoveTag({tag}){
  if(!tag||!MOVE_TAGS[tag]) return null;
  const{color}=MOVE_TAGS[tag];
  return (<span style={{fontSize:8,letterSpacing:2,color,background:color+"18",border:`1px solid ${color}40`,padding:"2px 6px",borderRadius:2}}>{tag}</span>);
}
function TurnCard({turn,isCollab,resolvedMode}){
  const[expanded,setExpanded]=useState(false);
  const[copied,setCopied]=useState(false);
  const LIMIT=520;
  const isLong=turn.content.length>LIMIT;
  const isEnd=!isCollab&&/^(CONCEDE:|LGTM:)/i.test((turn.content||"").trim());
  const shown=!expanded&&isLong?turn.content.slice(0,LIMIT)+"…":turn.content;
  const copy=async()=>{if(await copyText(turn.content)){setCopied(true);setTimeout(()=>setCopied(false),1800);}};
  return(
    <div style={{padding:"14px 18px",borderRadius:5,border:`1px solid ${isEnd?"#ffffff15":turn.color+"1a"}`,borderLeft:`3px solid ${isEnd?"#ffffff50":turn.color}`,background:isEnd?"#ffffff04":turn.color+"07"}} className="fadeIn">
      <div style={{display:"flex",alignItems:"center",gap:7,marginBottom:8,flexWrap:"wrap"}}>
        <span style={{fontFamily:"'Rajdhani',sans-serif",fontSize:13,fontWeight:700,letterSpacing:3,color:turn.color}}>{turn.label}</span>
        {turn.personalityIcon&&<span style={{fontSize:16,color:turn.color,opacity:.7,lineHeight:1}}>{turn.personalityIcon}</span>}
        <span style={{fontSize:9,color:"#ffffff25"}}>{turn.personality} · {turn.strategy}</span>
        {turn.tag&&<MoveTag tag={turn.tag}/>}
        {turn.phase&&<span style={{fontSize:8,letterSpacing:2,color:"#a78bfa",background:"#a78bfa10",border:"1px solid #a78bfa20",padding:"2px 5px",borderRadius:2}}>{turn.phase}</span>}
        {isEnd&&<span style={{fontSize:8,letterSpacing:2,color:"#ffffff45",background:"#ffffff08",padding:"2px 5px",borderRadius:2}}>{resolvedMode==="code"?"LGTM":"CONCEDES"}</span>}
        <span style={{fontSize:9,color:"#ffffff15",marginLeft:"auto"}}>R{turn.round+1}</span>
        <button onClick={copy} title="Copy" style={{background:"none",border:"none",cursor:"pointer",color:copied?"#34d399":"#ffffff22",fontSize:12,padding:"2px 5px",transition:"color .2s"}}>{copied?"✓":"⎘"}</button>
      </div>
      <div style={{fontSize:13,lineHeight:1.78,color:isEnd?"#ffffff40":"#d0d0e8",fontStyle:isEnd?"italic":"normal"}}><Rendered text={shown}/></div>
      {isLong&&<button onClick={()=>setExpanded(!expanded)} style={{background:"transparent",border:"1px solid #ffffff10",borderRadius:2,color:"#ffffff30",fontFamily:"'JetBrains Mono',monospace",fontSize:8,letterSpacing:2,padding:"4px 10px",marginTop:10,cursor:"pointer"}}>{expanded?"▲ COLLAPSE":"▼ SHOW FULL"}</button>}
    </div>
  );
}
function RoundDivider({round, phase}){
  const label = phase || `ROUND ${round+1}`;
  const isKey = phase==="OPENING STATEMENTS"||phase==="CLOSING STATEMENTS"||phase==="CROSS-EXAMINATION";
  return(
    <div style={{display:"flex",alignItems:"center",gap:10,margin:"10px 0 4px"}} className="fadeIn">
      <div style={{height:1,background:isKey?"#ffffff14":"#ffffff07",flex:1}}/>
      <span style={{fontSize:8,letterSpacing:4,fontWeight:isKey?700:400,color:isKey?"#ffffff50":"#ffffff22",fontFamily:"'Rajdhani',sans-serif",flexShrink:0}}>{label}</span>
      <div style={{height:1,background:isKey?"#ffffff14":"#ffffff07",flex:1}}/>
    </div>
  );
}
function RoundComment({comment}){
  return (<div style={{textAlign:"center",padding:"3px 20px 6px"}} className="fadeIn"><span style={{fontSize:11,color:"#ffffff28",fontStyle:"italic"}}>"{comment}"</span></div>);
}

function SwarmPlanCard({plan}){
  if (!plan?.subtasks?.length) return null;
  return (
    <div style={{border:"1px solid #f0a50025",borderLeft:"3px solid #f0a500",borderRadius:5,background:"#f0a50008",padding:"14px 18px"}} className="fadeIn">
      <div style={{fontSize:8,letterSpacing:4,color:"#f0a50080",marginBottom:10}}>⬡ SWARM DECOMPOSITION PLAN</div>
      <div style={{display:"flex",flexDirection:"column",gap:6,marginBottom:plan.synthesis_goal?10:0}}>
        {plan.subtasks.map((t,i)=>(
          <div key={i} style={{display:"flex",gap:10,alignItems:"flex-start"}}>
            <span style={{fontSize:9,color:"#f0a500",background:"#f0a50020",border:"1px solid #f0a50040",borderRadius:2,padding:"1px 6px",flexShrink:0,letterSpacing:1}}>S{i+1}</span>
            <span style={{fontSize:12,color:"#e0c080",lineHeight:1.5}}>{t}</span>
          </div>
        ))}
      </div>
      {plan.synthesis_goal&&(
        <div style={{paddingTop:8,borderTop:"1px solid #ffffff08",fontSize:9,color:"#ffffff30"}}>
          <span style={{color:"#f0a50060",marginRight:6,letterSpacing:2}}>GOAL:</span>{plan.synthesis_goal}
        </div>
      )}
    </div>
  );
}

function JuryCard({ pre = [], post = [], persuasion, motionWinner }) {
  const vClr = v => v==="FOR"?"#34d399":v==="AGAINST"?"#ff4f4f":"#ffffff35";
  const mClr = motionWinner==="FOR"?"#34d399":motionWinner==="AGAINST"?"#ff4f4f":"#ffffff50";
  return(
    <div style={{border:"1px solid #a78bfa25",borderLeft:"3px solid #a78bfa",borderRadius:5,background:"#a78bfa07",padding:"16px 18px",marginTop:4}} className="fadeIn">
      {/* Motion verdict */}
      {motionWinner&&(
        <div style={{textAlign:"center",padding:"12px 16px",marginBottom:16,borderRadius:4,background:mClr+"0c",border:`1px solid ${mClr}30`}}>
          <div style={{fontSize:8,letterSpacing:4,color:mClr+"80",marginBottom:5}}>⚖ JURY VERDICT</div>
          <div style={{fontFamily:"'Rajdhani',sans-serif",fontSize:22,fontWeight:900,letterSpacing:5,color:mClr}}>
            {motionWinner==="FOR"?"MOTION CARRIED":motionWinner==="AGAINST"?"MOTION REJECTED":"TIED"}
          </div>
          {persuasion>0&&<div style={{fontSize:9,color:"#ffffff35",marginTop:4,letterSpacing:2}}>{persuasion} JUROR{persuasion!==1?"S":""} PERSUADED</div>}
          {persuasion===0&&post.length>0&&<div style={{fontSize:9,color:"#ffffff25",marginTop:4,letterSpacing:2}}>NO JURORS CHANGED POSITION</div>}
        </div>
      )}
      {/* Individual votes */}
      <div style={{fontSize:8,letterSpacing:4,color:"#ffffff20",marginBottom:8}}>JUROR VOTES</div>
      <div style={{display:"flex",flexDirection:"column",gap:7}}>
        {JURY_PERSONAS.map((j,i)=>{
          const preV=pre[i], postV=post[i];
          return(
            <div key={j.id} style={{display:"flex",alignItems:"center",gap:8}}>
              <div style={{minWidth:60}}>
                <div style={{fontSize:9,color:"#ffffff50",letterSpacing:1}}>{j.name}</div>
                <div style={{fontSize:8,color:"#ffffff25"}}>{j.role}</div>
              </div>
              {preV&&<span style={{fontSize:9,letterSpacing:2,color:vClr(preV.vote),background:vClr(preV.vote)+"14",padding:"2px 6px",borderRadius:2}}>{preV.vote}</span>}
              {postV&&preV&&<span style={{fontSize:9,color:"#ffffff20"}}>→</span>}
              {postV&&<span style={{fontSize:10,fontWeight:700,letterSpacing:2,color:vClr(postV.vote),background:vClr(postV.vote)+"14",padding:"2px 6px",borderRadius:2}}>{postV.vote}</span>}
              {postV?.flipped&&<span style={{fontSize:7,letterSpacing:2,color:"#ffd700",background:"#ffd70015",border:"1px solid #ffd70030",padding:"1px 5px",borderRadius:2}}>FLIPPED</span>}
              {postV&&!postV.flipped&&pre[i]&&<span style={{fontSize:7,letterSpacing:1,color:"#ffffff20"}}>held</span>}
            </div>
          );
        })}
      </div>
      {/* Key arguments from each juror */}
      {post.some(v=>v.key_argument)&&(
        <div style={{marginTop:12,paddingTop:10,borderTop:"1px solid #ffffff08"}}>
          <div style={{fontSize:8,letterSpacing:3,color:"#ffffff20",marginBottom:8}}>DECISIVE ARGUMENTS</div>
          {post.map((v,i)=>v.key_argument&&(
            <div key={i} style={{fontSize:11,color:"#ffffff35",marginBottom:6,lineHeight:1.5}}>
              <span style={{color:"#a78bfa60",marginRight:6,fontSize:9,letterSpacing:1}}>{JURY_PERSONAS[i]?.name}:</span>
              <em>"{v.key_argument}"</em>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// NEW: Agent slot card shown for empty slots
function AddAgentSlot({ onClick }) {
  const [hover, setHover] = useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={()=>setHover(true)}
      onMouseLeave={()=>setHover(false)}
      style={{ border:`1px dashed ${hover?"#ffffff30":"#ffffff14"}`, borderRadius:6, background:hover?"#ffffff05":"transparent", cursor:"pointer", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:8, padding:"24px 16px", transition:"all .2s", minHeight:110, width:"100%", boxSizing:"border-box" }}>
      <span style={{ fontSize:22, color:hover?"#ffffff50":"#ffffff20", lineHeight:1 }}>+</span>
      <span style={{ fontSize:9, letterSpacing:3, color:hover?"#ffffff40":"#ffffff20", fontFamily:"'JetBrains Mono',monospace" }}>ADD AGENT</span>
    </button>
  );
}

// Scoreboard (compact)
function Scoreboard({agents,momentum}){
  const scores=agents.map(a=>({...a,v:momentum[a.id]||0}));
  const maxV=Math.max(...scores.map(s=>Math.abs(s.v)),1);
  const maxScore=Math.max(...scores.map(s=>s.v));
  const leader=scores.find(s=>s.v===maxScore);
  const isTied=scores.filter(s=>Math.abs(s.v-maxScore)<0.5).length>1;
  return(
    <div style={{padding:"12px 16px",background:"#08081a",border:"1px solid #ffffff08",borderRadius:5,marginBottom:10}}>
      <div style={{display:"flex",justifyContent:"space-between",marginBottom:10}}>
        <div style={{fontSize:8,letterSpacing:4,color:"#ffffff18"}}>LIVE MOMENTUM</div>
        {isTied?<div style={{fontSize:8,letterSpacing:2,color:"#ffffff30"}}>TIED</div>:leader&&leader.v>0.5&&<div style={{fontSize:8,letterSpacing:2,color:leader.color+"70"}}>{leader.name} ↑</div>}
      </div>
      {scores.map(a=>(
        <div key={a.id} style={{marginBottom:scores[scores.length-1].id!==a.id?8:0}}>
          <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
            <span style={{fontSize:9,color:a.color,letterSpacing:2,fontFamily:"'Rajdhani',sans-serif",fontWeight:700}}>{a.name}</span>
            <span style={{fontSize:9,color:a.color+"70",fontFamily:"'JetBrains Mono',monospace"}}>{a.v>=0?"+":""}{a.v.toFixed(1)}</span>
          </div>
          <div style={{height:3,background:"#ffffff08",borderRadius:2,overflow:"hidden"}}>
            <div style={{height:"100%",width:`${Math.max(2,Math.abs(a.v)/maxV*100)}%`,background:a.color,borderRadius:2,transition:"width .5s ease"}}/>
          </div>
        </div>
      ))}
    </div>
  );
}

// Progress bar fixed at top
function ProgressBar({calls,mode,depth,agentCount}){
  const maxC=Math.round((COST_CAPS[mode]||5)*(Math.max(agentCount,2)/2))+(DEPTHS[depth]?.extraCalls||0);
  const pct=maxC>0?Math.min(0.97,calls/maxC):0;
  return(
    <div style={{position:"fixed",top:0,left:0,right:0,height:2,background:"#ffffff06",zIndex:1000,pointerEvents:"none"}}>
      <div style={{height:"100%",width:`${pct*100}%`,background:"linear-gradient(90deg,#00c8ff,#a78bfa)",transition:"width .6s ease"}}/>
    </div>
  );
}

const μ  = {fontSize:8,letterSpacing:5,color:"#ffffff20"};
const μ2 = {fontSize:8,letterSpacing:3,color:"#ffffff30",marginBottom:7};
const BTN = {background:"transparent",border:"1px solid #ffffff15",color:"#ffffff35",fontFamily:"'JetBrains Mono',monospace",fontSize:9,letterSpacing:2,borderRadius:2,cursor:"pointer",transition:"all .2s"};
const INP = {width:"100%",background:"#0c0c1a",border:"1px solid #ffffff12",color:"#e0e0f0",padding:"10px 12px",fontFamily:"'JetBrains Mono',monospace",fontSize:11,borderRadius:4,outline:"none",boxSizing:"border-box"};
const CSS=`
@keyframes fadeIn{from{opacity:0;transform:translateY(7px)}to{opacity:1;transform:translateY(0)}}
@keyframes bounce{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
@keyframes blink{0%,100%{opacity:1}50%{opacity:0}}
@keyframes slideDown{from{opacity:0;transform:translateY(-5px)}to{opacity:1;transform:translateY(0)}}
.fadeIn{animation:fadeIn .3s ease}.slideDown{animation:slideDown .2s ease}
textarea::placeholder,input::placeholder{color:#ffffff16!important}
textarea:focus,input:focus,select:focus{border-color:#ffffff22!important;outline:none}
select option{background:#0c0c1a}
::-webkit-scrollbar{width:3px;height:3px}
::-webkit-scrollbar-track{background:transparent}
::-webkit-scrollbar-thumb{background:#ffffff12;border-radius:2px}
`;

// ════════════════════════════════════════════
// MAIN COMPONENT
// ════════════════════════════════════════════
export default function AIArena() {
  const [s, dispatch] = useReducer(reducer, INIT);
  const abortRef = useRef(false), runLock = useRef(false), bottomRef = useRef(null);
  const allP = useMemo(()=>[...PERSONALITIES,...s.customs],[s.customs]);

  useEffect(()=>{ const id=requestAnimationFrame(()=>bottomRef.current?.scrollIntoView({behavior:"smooth"})); return()=>cancelAnimationFrame(id); },[s.feed.length,s.streamBuffer,s.judgeOut,s.summaryOut]);
  useEffect(()=>()=>{abortRef.current=true;},[]);

  const snapRef = useRef({});
  snapRef.current = { topic:s.topic, lang:s.lang, agents:s.agents, mode:s.mode, depth:s.depth, status:s.status, commentatorEnabled:s.commentatorEnabled, vllmSR:s.vllmSR };

  const start = useCallback(()=>{
    const snap = snapRef.current;
    if (!snap.topic.trim()||snap.status!=="idle"||runLock.current) return;
    runLock.current=true; abortRef.current=false;
    const captured = { topic:snap.topic, lang:snap.lang, agents:snap.agents, mode:snap.mode, depth:snap.depth, commentatorEnabled:snap.commentatorEnabled, vllmSR:snap.vllmSR };
    dispatch({type:"RESET"});
    dispatch({type:"SET_TOPIC",v:captured.topic});
    dispatch({type:"SET_STATUS",v:"running"});
    // Save to recent topics (keep last 5, deduplicated)
    setRecentTopics(prev => {
      const entry = {topic:captured.topic, mode:captured.mode};
      return [entry, ...prev.filter(t=>t.topic!==captured.topic)].slice(0,5);
    });
    setTimeout(()=>runArena({...captured,dispatch,abortRef}).finally(()=>{runLock.current=false;}),30);
  },[]);
  const stop  = useCallback(()=>{ abortRef.current=true; runLock.current=false; dispatch({type:"SET_STATUS",v:"done"}); dispatch({type:"SET_SPEAKER",v:null,text:""}); dispatch({type:"CLEAR_STREAM"}); },[]);
  const reset = useCallback(()=>{ abortRef.current=true; runLock.current=false; dispatch({type:"RESET"}); },[]);

  function saveCustom(){
    if(!s.draft.name||!s.draft.prompt) return;
    const p={id:`c-${Date.now()}`,name:s.draft.name,color:s.draft.color,icon:"★",prompt:s.draft.prompt,custom:true};
    dispatch({type:"SET_CUSTOMS",v:[...s.customs,p]}); dispatch({type:"SET_DRAFT",v:{name:"",prompt:"",color:"#c084fc"}}); dispatch({type:"SET_SHOW_CF",v:false});
  }

  // Fetch live model list from vllm-sr — plain async, no useCallback (avoids stale closure)
  async function handleRefreshModels() {
    dispatch({type:"SET_VLLM",v:{fetchState:"fetching",fetchError:""}});
    try {
      const models = await fetchVllmSRModels(s.vllmSR.baseUrl, s.vllmSR.apiKey);
      dispatch({type:"SET_VLLM",v:{models,fetchState:"ok",fetchError:""}});
    } catch(e) {
      dispatch({type:"SET_VLLM",v:{fetchState:"error",fetchError:e.message||"Connection failed — is vllm-sr running?"}});
    }
  }

  // Available models: vllm-sr list (when enabled) or built-in list
  const availableModels = s.vllmSR.enabled && s.vllmSR.models.length > 0
    ? s.vllmSR.models
    : MODELS;

  const resolvedMode = s.autoMode||s.mode;
  const isCollab     = ["discuss","research","swarm"].includes(resolvedMode);
  const mI           = MODES.find(m=>m.id===s.mode)||MODES[0];
  const rMI          = MODES.find(m=>m.id===resolvedMode)||mI;
  const displayPlan  = s.routerPlan||s.previewPlan;
  const cfgAgent     = s.configTab?s.agents.find(a=>a.id===s.configTab):null;
  const cfgIdx       = cfgAgent?s.agents.findIndex(a=>a.id===s.configTab):-1;
  const hasMomentum  = Object.keys(s.momentum).length>0;
  const winnerAgent  = s.agents.find(a=>a.id===s.winner);
  const isRunning    = s.status==="running";
  const spkColor = s.speaker==="JUDGE"?"#ffd700":s.speaker==="SUMMARY"?"#00ccff":s.speaker==="ROUTER"?"#ffffff":s.speaker==="JURY"?"#a78bfa":s.agents.find(a=>a.id===s.speaker)?.color||"#6a8ab0";
  // In 2-agent debate mode label agents as FOR / AGAINST
  const isDebate2 = resolvedMode==="debate" && s.agents.length===2;
  const agentSide = id => isDebate2 ? (id==="A"?"FOR":"AGAINST") : null;
  const presets      = PRESETS[s.mode]||[];
  const isAdversarial= ["debate","upgrade","auto"].includes(s.mode);

  const [judgeCopied, setJudgeCopied] = useState(false);
  const [elapsed, setElapsed]         = useState(0);
  const [recentTopics, setRecentTopics] = useState([]);
  const [persistHistory, setPersistHistory] = useState([]); // from window.storage

  // Load persistent history on mount
  useEffect(() => { loadHistory().then(setPersistHistory); }, []);

  // Save completed run to persistent history
  useEffect(() => {
    if (s.status === "done" && s.topic && s.stopReason) {
      const outcome = s.motionWinner || (s.winner ? s.agents.find(a=>a.id===s.winner)?.name : null) || s.stopReason;
      saveHistory(s.topic, resolvedMode, outcome, s.agents.map(a=>a.name))
        .then(setPersistHistory);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.status]);
  const timerRef = useRef(null);

  // Tick elapsed seconds while running
  useEffect(() => {
    if (s.status === "running") {
      setElapsed(0);
      timerRef.current = setInterval(() => setElapsed(e => e + 1), 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [s.status]);

  const fmtTime = secs => {
    const m = Math.floor(secs / 60), s2 = secs % 60;
    return m > 0 ? `${m}m ${String(s2).padStart(2,"0")}s` : `${s2}s`;
  };
  const handleCopyResult = async () => {
    await copyResult(s.judgeOut, s.summaryOut, s.topic, s.agents, resolvedMode);
    setJudgeCopied(true); setTimeout(()=>setJudgeCopied(false),2000);
  };

  return(
    <div style={{minHeight:"100vh",background:"#060612",color:"#e0e0f0",fontFamily:"'JetBrains Mono',monospace",position:"relative"}}>
      <style>{FONT+CSS}</style>
      <LivingStationCanvas status={s.status} activeColor={spkColor} />
      {isRunning&&<ProgressBar calls={s.calls} mode={resolvedMode} depth={s.depth} agentCount={s.agents.length}/>}
      <div style={{position:"fixed",left:0,top:0,width:"50vw",height:"60vh",pointerEvents:"none",zIndex:0,background:`radial-gradient(ellipse,${s.agents[0].color}12 0%,transparent 60%)`}}/>
      <div style={{position:"fixed",right:0,top:0,width:"50vw",height:"60vh",pointerEvents:"none",zIndex:0,background:`radial-gradient(ellipse,${s.agents[s.agents.length-1].color}12 0%,transparent 60%)`}}/>

      <div style={{position:"relative",zIndex:1,maxWidth:840,margin:"0 auto",padding:"28px 16px 80px"}}>

        {/* HEADER */}
        <div style={{textAlign:"center",marginBottom:20,position:"relative"}}>
          <div style={{...μ,marginBottom:4}}>REASONING COUNCIL & DELIBERATION · v16</div>
          <h1 style={{fontSize:"clamp(32px,7vw,52px)",fontWeight:900,margin:"5px 0 2px",letterSpacing:7,fontFamily:"'Rajdhani',sans-serif",background:"linear-gradient(90deg,#00c8ff,#fff 50%,#a78bfa)",WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent"}}>SYNOD STATION</h1>
          <div style={{fontSize:9,color:"#ffffff18",letterSpacing:3,marginTop:2}}>
            {s.agents.length}-AGENT · {resolvedMode.toUpperCase()} · {DEPTHS[s.depth]?.label.toUpperCase()}
            {s.vllmSR.enabled && <span style={{color:"#34d399",marginLeft:8}}>· vllm-sr{s.vllmSR.models.length>0?` (${s.vllmSR.models.length} models)`:""}</span>}
          </div>
          {/* Settings toggle */}
          <button onClick={()=>dispatch({type:"TOGGLE_SETTINGS"})} title="Backend settings"
            style={{position:"absolute",top:0,right:0,background:s.showSettings?"#ffffff10":"transparent",border:`1px solid ${s.showSettings?"#ffffff30":"#ffffff15"}`,borderRadius:4,color:s.vllmSR.enabled?"#34d399":"#ffffff35",cursor:"pointer",padding:"6px 10px",fontSize:14,lineHeight:1,transition:"all .2s"}}>
            ⚙
          </button>
        </div>

        {/* SETTINGS PANEL */}
        {s.showSettings&&(
          <div style={{border:"1px solid #ffffff12",borderRadius:6,background:"#08081a",marginBottom:16,overflow:"hidden"}} className="slideDown">
            {/* Source selector */}
            <div style={{display:"flex",borderBottom:"1px solid #ffffff08"}}>
              <button onClick={()=>dispatch({type:"SET_VLLM",v:{enabled:false}})}
                style={{flex:1,padding:"11px 16px",border:"none",cursor:"pointer",fontFamily:"'JetBrains Mono',monospace",fontSize:9,letterSpacing:2,background:!s.vllmSR.enabled?"#ffffff08":"transparent",color:!s.vllmSR.enabled?"#e0e0f0":"#ffffff30",borderRight:"1px solid #ffffff08",transition:"all .2s"}}>
                🔑 ANTHROPIC API
              </button>
              <button onClick={()=>dispatch({type:"SET_VLLM",v:{enabled:true}})}
                style={{flex:1,padding:"11px 16px",border:"none",cursor:"pointer",fontFamily:"'JetBrains Mono',monospace",fontSize:9,letterSpacing:2,background:s.vllmSR.enabled?"#34d39914":"transparent",color:s.vllmSR.enabled?"#34d399":"#ffffff30",transition:"all .2s"}}>
                ⚡ vllm-sr (LOCAL)
              </button>
            </div>

            {/* vllm-sr config */}
            {s.vllmSR.enabled&&(
              <div style={{padding:"14px 16px",display:"flex",flexDirection:"column",gap:10}}>
                {/* Base URL */}
                <div>
                  <div style={{...μ,marginBottom:5}}>BASE URL</div>
                  <input value={s.vllmSR.baseUrl}
                    onChange={e=>dispatch({type:"SET_VLLM",v:{baseUrl:e.target.value,fetchState:"idle"}})}
                    placeholder="http://localhost:8888"
                    style={{...INP,fontFamily:"'JetBrains Mono',monospace"}}/>
                  <div style={{fontSize:9,color:"#ffffff20",marginTop:4}}>Default port: 8888. Configurable via <code style={{color:"#ffffff35"}}>listeners</code> in config.yaml.</div>
                </div>
                {/* API Key */}
                <div>
                  <div style={{...μ,marginBottom:5}}>API KEY <span style={{color:"#ffffff20",letterSpacing:1}}>(optional — leave empty for local)</span></div>
                  <input value={s.vllmSR.apiKey} type="password"
                    onChange={e=>dispatch({type:"SET_VLLM",v:{apiKey:e.target.value}})}
                    placeholder="Leave empty for local deployments"
                    style={{...INP,fontFamily:"'JetBrains Mono',monospace"}}/>
                </div>
                {/* Refresh + status */}
                <div style={{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}}>
                  <button onClick={handleRefreshModels} disabled={s.vllmSR.fetchState==="fetching"}
                    style={{...BTN,padding:"9px 16px",color:"#34d399",borderColor:"#34d39940",background:"#34d39910",opacity:s.vllmSR.fetchState==="fetching"?.5:1}}>
                    {s.vllmSR.fetchState==="fetching"?"↻ Fetching…":"↻ Refresh Models"}
                  </button>
                  {s.vllmSR.fetchState==="ok"&&(
                    <span style={{fontSize:9,color:"#34d399",letterSpacing:2}}>
                      ● {s.vllmSR.models.length} model{s.vllmSR.models.length!==1?"s":""} loaded
                    </span>
                  )}
                  {s.vllmSR.fetchState==="error"&&(
                    <span style={{fontSize:9,color:"#ff4f4f",letterSpacing:1}}>⚠ {s.vllmSR.fetchError}</span>
                  )}
                </div>
                {/* Loaded model list */}
                {s.vllmSR.models.length>0&&(
                  <div style={{display:"flex",flexWrap:"wrap",gap:5}}>
                    {s.vllmSR.models.map(m=>(
                      <span key={m.id} style={{fontSize:9,color:"#34d39980",background:"#34d39910",border:"1px solid #34d39925",padding:"2px 8px",borderRadius:2,letterSpacing:1}}>
                        {m.name}
                      </span>
                    ))}
                  </div>
                )}
                {/* Special vllm-sr slugs */}
                <div style={{paddingTop:8,borderTop:"1px solid #ffffff08"}}>
                  <div style={{fontSize:9,color:"#ffffff20",letterSpacing:3,marginBottom:6}}>vllm-sr SPECIAL SLUGS</div>
                  <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                    {[{id:"vllm-sr/auto",desc:"Smart auto-router"},{id:"vllm-sr/fusion",desc:"Multi-model deliberation"},{id:"vllm-sr/mom-v1-flash",desc:"Flash recipe"}].map(slug=>(
                      <span key={slug.id} title={slug.desc}
                        style={{fontSize:9,color:"#a78bfa80",background:"#a78bfa0a",border:"1px solid #a78bfa20",padding:"2px 8px",borderRadius:2,letterSpacing:1,cursor:"default"}}>
                        {slug.id}
                      </span>
                    ))}
                  </div>
                  <div style={{fontSize:9,color:"#ffffff18",marginTop:6}}>Assign these as the model on any agent card to use vllm-sr's native routing.</div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* MODE BAR */}
        <div style={{display:"flex",justifyContent:"center",gap:2,marginBottom:16,borderBottom:"1px solid #ffffff0c"}}>
          {MODES.map(m=>{
            const active = s.mode===m.id;
            return(
              <button key={m.id} onClick={()=>s.status==="idle"&&dispatch({type:"SET_MODE",mode:m.id})} title={m.desc}
                style={{display:"flex",flexDirection:"column",alignItems:"center",gap:4,padding:"10px 14px",fontFamily:"inherit",border:"none",cursor:"pointer",transition:"all .2s",minWidth:44,background:active?m.color+"0e":"transparent",borderBottom:`2px solid ${active?m.color:"transparent"}`}}>
                {/* Icon: always colored, full brightness when active, 55% when not */}
                <span style={{fontSize:22,color:active?m.color:m.color+"8c",transition:"color .2s",lineHeight:1}}>{m.icon}</span>
                <span style={{fontSize:9,letterSpacing:2,color:active?m.color:"#ffffff40",transition:"color .2s"}}>{m.label.toUpperCase()}</span>
              </button>
            );
          })}
        </div>

        {/* FLAGSHIP DEBATE ARENA (2-Agent Mode) */}
        {isDebate2&&(
          <DebateArenaFloor
            agentA={s.agents[0]}
            agentB={s.agents[1]}
            stateA={resolveAgentState("A",s)}
            stateB={resolveAgentState("B",s)}
            activeSpeaker={s.speaker}
          />
        )}

        {/* AGENT GRID — always 2 columns, empty slots show as "+" cards */}
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:10}}>
          {/* Filled agent cards */}
          {s.agents.map((agent,idx)=>{
            const isSpeaking=s.speaker===agent.id, isOpen=s.configTab===agent.id;
            const isLast=idx===s.agents.length-1;
            return(
              <div key={agent.id} style={{padding:"14px 16px",borderRadius:6,background:"#08081a",border:`1px solid ${isOpen?agent.color+"70":isSpeaking?agent.color+"55":agent.color+"18"}`,boxShadow:isSpeaking?`0 0 24px ${agent.color}1e`:"none",transition:"all .25s"}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:10}}>
                  {/* Left: big personality icon + agent label + name */}
                  <div style={{display:"flex",alignItems:"center",gap:10,flex:1,minWidth:0}}>
                    <span style={{fontSize:28,color:agent.personality.color,lineHeight:1,flexShrink:0,filter:`drop-shadow(0 0 6px ${agent.personality.color}60)`}}>{agent.personality.icon}</span>
                    <div style={{minWidth:0}}>
                      <div style={{fontSize:8,letterSpacing:4,color:"#ffffff20",marginBottom:1}}>AGENT {agent.id}</div>
                      <div style={{fontSize:17,fontWeight:700,color:agent.color,letterSpacing:3,fontFamily:"'Rajdhani',sans-serif",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>
                        {agent.name}
                        {agentSide(agent.id) && (
                          <span style={{fontSize:9,marginLeft:8,padding:"2px 6px",borderRadius:2,background:agent.id==="A"?"#34d39920":"#ff4f4f20",color:agent.id==="A"?"#34d399":"#ff4f4f",border:`1px solid ${agent.id==="A"?"#34d39940":"#ff4f4f40"}`}}>
                            {agentSide(agent.id)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  {/* Right: controls */}
                  <div style={{display:"flex",gap:5,alignItems:"center",flexShrink:0}}>
                    <label style={{cursor:"pointer"}} title="Change color">
                      <div style={{width:11,height:11,borderRadius:"50%",background:agent.color,border:"1px solid #ffffff20"}}/>
                      <input type="color" value={agent.color} onChange={e=>dispatch({type:"UPDATE_AGENT",idx,key:"color",val:e.target.value})} style={{opacity:0,width:0,position:"absolute"}}/>
                    </label>
                    <button onClick={()=>dispatch({type:"SET_CFG_TAB",v:isOpen?null:agent.id})}
                      style={{...BTN,color:isOpen?agent.color:"#ffffff35",borderColor:isOpen?agent.color+"50":"#ffffff15",background:isOpen?agent.color+"10":"transparent",padding:"5px 8px",fontSize:8}}>
                      {isOpen?"▲":"▼"}
                    </button>
                    {idx>=2&&isLast&&s.status==="idle"&&(
                      <button onClick={()=>dispatch({type:"REMOVE_AGENT"})} title={`Remove ${agent.name}`}
                        style={{...BTN,color:"#ff4f4f60",borderColor:"#ff4f4f25",padding:"5px 8px",fontSize:10,lineHeight:1}}>×</button>
                    )}
                  </div>
                </div>
                {/* Info chips */}
                <div style={{display:"flex",flexWrap:"wrap",gap:4}}>
                  <span style={{fontSize:9,color:agent.personality.color,border:`1px solid ${agent.personality.color}30`,background:agent.personality.color+"0c",padding:"2px 8px",borderRadius:2,letterSpacing:1}}>{agent.personality.name}</span>
                  <span style={{fontSize:9,color:"#ffffff35",border:"1px solid #ffffff10",padding:"2px 8px",borderRadius:2,letterSpacing:1}}>{agent.strategy.name}</span>
                  <span style={{fontSize:9,color:"#ffffff25",border:"1px solid #ffffff08",padding:"2px 8px",borderRadius:2,letterSpacing:1}}>{agent.model.name}</span>
                </div>
                {isSpeaking&&(
                  <div style={{marginTop:10,display:"flex",alignItems:"center",gap:6}}>
                    {[0,1,2].map(d=><div key={d} style={{width:4,height:4,borderRadius:"50%",background:agent.color,animation:`bounce .9s ${d*.15}s infinite`}}/>)}
                    <span style={{fontSize:9,color:agent.color+"90",letterSpacing:1}}>{s.statusText||"reasoning…"}</span>
                  </div>
                )}
              </div>
            );
          })}

          {/* Empty slot — shows when <4 agents and idle */}
          {s.agents.length<4 && s.status==="idle" && (
            <AddAgentSlot onClick={()=>dispatch({type:"ADD_AGENT"})}/>
          )}
        </div>

        {/* CONFIG PANEL */}
        {cfgAgent&&s.status==="idle"&&(
          <div style={{padding:"16px 18px",border:`1px solid ${cfgAgent.color}20`,borderRadius:6,background:"#070718",marginBottom:12}} className="slideDown">
            <div style={{display:"flex",gap:0,borderBottom:"1px solid #ffffff0a",marginBottom:14}}>
              {["model","personality","strategy"].map(sec=>(
                <button key={sec} onClick={()=>dispatch({type:"SET_CFG_SEC",v:sec})}
                  style={{padding:"10px 14px",fontFamily:"inherit",fontSize:8,letterSpacing:3,border:"none",cursor:"pointer",background:"transparent",color:s.cfgSec===sec?"#fff":"#ffffff30",borderBottom:`2px solid ${s.cfgSec===sec?cfgAgent.color:"transparent"}`,transition:"all .2s"}}>
                  {sec.toUpperCase()}
                </button>
              ))}
              <div style={{flex:1}}/>
              <span style={{fontSize:9,color:cfgAgent.color,letterSpacing:3,display:"flex",alignItems:"center",paddingRight:8}}>{cfgAgent.personality.icon} {cfgAgent.name}</span>
            </div>

            {s.cfgSec==="model"&&(
              <div style={{display:"flex",flexDirection:"column",gap:6}}>
                {/* vllm-sr hint when no models fetched yet */}
                {s.vllmSR.enabled && s.vllmSR.models.length===0 && (
                  <div style={{padding:"10px 12px",background:"#34d39908",border:"1px solid #34d39920",borderRadius:4,fontSize:9,color:"#34d39970",marginBottom:4}}>
                    ↻ Open ⚙ settings and click "Refresh Models" to load your vllm-sr model list.
                  </div>
                )}
                {availableModels.map(m=>{const sel=cfgAgent.model.id===m.id;return(
                  <button key={m.id} onClick={()=>dispatch({type:"UPDATE_AGENT",idx:cfgIdx,key:"model",val:m})}
                    style={{padding:"10px 12px",border:`1px solid ${sel?cfgAgent.color:"#ffffff10"}`,borderRadius:3,cursor:"pointer",fontFamily:"inherit",background:sel?cfgAgent.color+"12":"transparent",color:sel?cfgAgent.color:"#ffffff40",display:"flex",justifyContent:"space-between",alignItems:"center",transition:"all .15s",textAlign:"left"}}>
                    <span style={{fontSize:11,fontWeight:700,wordBreak:"break-all"}}>{m.name}</span>
                    <span style={{fontSize:8,letterSpacing:3,color:m.tag==="LIVE"?"#34d399":m.tag==="LOCAL"?"#60a5fa":"#ffffff25",flexShrink:0,marginLeft:8}}>{m.tag}</span>
                  </button>
                );})}
                {/* Always offer vllm-sr special slugs when connected */}
                {s.vllmSR.enabled && s.vllmSR.models.length>0 && (
                  <div style={{marginTop:6,paddingTop:8,borderTop:"1px solid #ffffff08"}}>
                    <div style={{fontSize:8,letterSpacing:3,color:"#ffffff20",marginBottom:6}}>vllm-sr SPECIAL</div>
                    {[{id:"vllm-sr/auto",name:"auto",tag:"ROUTE",style:"vllm-sr smart router"},{id:"vllm-sr/fusion",name:"fusion",tag:"FUSE",style:"multi-model deliberation"}].map(m=>{
                      const sel=cfgAgent.model.id===m.id;
                      return(
                        <button key={m.id} onClick={()=>dispatch({type:"UPDATE_AGENT",idx:cfgIdx,key:"model",val:m})}
                          style={{padding:"10px 12px",border:`1px solid ${sel?"#a78bfa":"#a78bfa20"}`,borderRadius:3,cursor:"pointer",fontFamily:"inherit",background:sel?"#a78bfa14":"transparent",color:sel?"#a78bfa":"#ffffff35",display:"flex",justifyContent:"space-between",alignItems:"center",transition:"all .15s",marginBottom:4,width:"100%"}}>
                          <span style={{fontSize:11,fontWeight:700}}>{m.id}</span>
                          <span style={{fontSize:8,letterSpacing:2,color:"#a78bfa60"}}>{m.tag}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {s.cfgSec==="personality"&&(
              <div>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
                  <div style={μ2}>SELECT PERSONALITY</div>
                  <button onClick={()=>dispatch({type:"SET_SHOW_CF",v:!s.showCF})} style={{...BTN,padding:"6px 10px"}}>{s.showCF?"▲ cancel":"+ custom"}</button>
                </div>
                {s.showCF&&(
                  <div style={{padding:"12px",background:"#04040d",border:"1px solid #ffffff0a",borderRadius:4,marginBottom:12,display:"flex",flexDirection:"column",gap:8}} className="slideDown">
                    <div style={{display:"flex",gap:8}}>
                      <input placeholder="Name…" value={s.draft.name} onChange={e=>dispatch({type:"SET_DRAFT",v:{name:e.target.value}})} style={{...INP,flex:1}}/>
                      <label style={{cursor:"pointer",display:"flex",alignItems:"center",flexShrink:0}}>
                        <div style={{width:28,height:28,borderRadius:"50%",background:s.draft.color,border:"1px solid #ffffff20"}}/>
                        <input type="color" value={s.draft.color} onChange={e=>dispatch({type:"SET_DRAFT",v:{color:e.target.value}})} style={{opacity:0,width:0,position:"absolute"}}/>
                      </label>
                    </div>
                    <textarea placeholder="How this personality reasons and argues…" value={s.draft.prompt} rows={3} onChange={e=>dispatch({type:"SET_DRAFT",v:{prompt:e.target.value}})} style={{...INP,resize:"vertical"}}/>
                    <div style={{display:"flex",justifyContent:"flex-end"}}>
                      <button onClick={saveCustom} disabled={!s.draft.name||!s.draft.prompt} style={{...BTN,padding:"7px 14px",opacity:s.draft.name&&s.draft.prompt?1:.4}}>SAVE</button>
                    </div>
                  </div>
                )}
                <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:7}}>
                  {allP.map(p=>{const sel=cfgAgent.personality.id===p.id;return(
                    <button key={p.id} onClick={()=>dispatch({type:"UPDATE_AGENT",idx:cfgIdx,key:"personality",val:p})}
                      style={{padding:"12px 10px",border:`1px solid ${sel?p.color:"#ffffff0a"}`,borderRadius:5,cursor:"pointer",textAlign:"left",fontFamily:"inherit",background:sel?p.color+"14":"#06060f",boxShadow:sel?`0 0 12px ${p.color}15`:"none",transition:"all .15s"}}>
                      <div style={{display:"flex",justifyContent:"space-between",marginBottom:6}}>
                        <span style={{fontSize:26,color:p.color,lineHeight:1,filter:sel?`drop-shadow(0 0 8px ${p.color}80)`:""}}>{p.icon||"★"}</span>
                        {p.custom&&<button onClick={e=>{e.stopPropagation();dispatch({type:"SET_CUSTOMS",v:s.customs.filter(c=>c.id!==p.id)});}} style={{background:"none",border:"none",color:"#ffffff25",cursor:"pointer",fontSize:11,padding:0}}>✕</button>}
                      </div>
                      <div style={{fontSize:10,fontWeight:700,color:sel?p.color:"#ffffff50",letterSpacing:1,fontFamily:"'Rajdhani',sans-serif"}}>{p.name}</div>
                    </button>
                  );})}
                </div>
              </div>
            )}

            {s.cfgSec==="strategy"&&(
              <div style={{display:"flex",flexWrap:"wrap",gap:7}}>
                {STRATEGIES.map(str=>{const sel=cfgAgent.strategy.id===str.id;return(
                  <button key={str.id} onClick={()=>dispatch({type:"UPDATE_AGENT",idx:cfgIdx,key:"strategy",val:str})}
                    style={{padding:"9px 13px",border:`1px solid ${sel?cfgAgent.color:"#ffffff12"}`,borderRadius:3,cursor:"pointer",fontFamily:"inherit",transition:"all .15s",background:sel?cfgAgent.color+"12":"#06060f",color:sel?cfgAgent.color:"#ffffff40"}}>
                    <span style={{fontSize:11,fontWeight:700}}>{str.name}</span>
                    <span style={{fontSize:8,color:sel?cfgAgent.color+"70":"#ffffff20",marginLeft:5}}>{str.desc}</span>
                  </button>
                );})}
              </div>
            )}
          </div>
        )}

        {/* MOTION BANNER — shown in 2-agent debate mode */}
        {isDebate2&&s.topic.trim()&&(
          <div style={{padding:"10px 16px",background:"#ffffff05",border:"1px solid #ffffff0c",borderRadius:4,marginBottom:10,textAlign:"center"}}>
            <div style={{fontSize:7,letterSpacing:5,color:"#ffffff25",marginBottom:5}}>THIS HOUSE BELIEVES</div>
            <div style={{fontSize:13,color:"#ffffff60",fontStyle:"italic",lineHeight:1.5}}>"{s.topic.length>100?s.topic.slice(0,98)+"…":s.topic}"</div>
            <div style={{display:"flex",justifyContent:"center",gap:16,marginTop:8}}>
              <span style={{fontSize:9,color:"#34d399",letterSpacing:3,background:"#34d39910",border:"1px solid #34d39930",padding:"3px 10px",borderRadius:2}}>{s.agents[0]?.name} — FOR</span>
              <span style={{fontSize:9,color:"#ff4f4f",letterSpacing:3,background:"#ff4f4f10",border:"1px solid #ff4f4f30",padding:"3px 10px",borderRadius:2}}>{s.agents[1]?.name} — AGAINST</span>
            </div>
          </div>
        )}
        {displayPlan&&s.status==="idle"&&(
          <div style={{padding:"10px 14px",background:"#0b0b1a",border:`1px solid ${rMI?.color||"#fff"}18`,borderRadius:4,marginBottom:10,opacity:.8}}>
            <div style={{display:"flex",gap:14,alignItems:"flex-start",flexWrap:"wrap"}}>
              <div><div style={μ}>EXECUTION PREVIEW</div><div style={{fontSize:11,color:rMI?.color,fontFamily:"'Rajdhani',sans-serif",fontWeight:700,letterSpacing:2,marginTop:2}}>{rMI?.icon} {resolvedMode.toUpperCase()}</div></div>
              <div style={{flex:1}}><div style={{fontSize:7,letterSpacing:3,color:"#ffffff30",marginBottom:3}}>WHAT WILL HAPPEN</div><div style={{fontSize:10,color:"#ffffff40",lineHeight:1.5}}>{displayPlan.reasoning}</div></div>
              <div><div style={{fontSize:7,letterSpacing:3,color:"#ffffff30"}}>~CALLS</div><div style={{fontSize:14,fontWeight:700,color:"#ffffff60",fontFamily:"'Rajdhani',sans-serif"}}>{displayPlan.estimated_calls}</div></div>
            </div>
          </div>
        )}

        {/* ACTIVE PLAN / CONTROLS */}
        {s.routerPlan&&s.status!=="idle"&&(
          <div style={{padding:"8px 14px",background:"#0b0b1a",border:`1px solid ${rMI?.color||"#fff"}18`,borderRadius:4,marginBottom:10,display:"flex",gap:12,alignItems:"center",flexWrap:"wrap"}}>
            <span style={{fontSize:9,color:rMI?.color,letterSpacing:3,fontFamily:"'Rajdhani',sans-serif",fontWeight:700}}>{rMI?.icon} {resolvedMode.toUpperCase()}{s.mode==="auto"?" ← AUTO":""}{s.roundInfo.total>0?` · R${s.roundInfo.current}/${s.roundInfo.total}`:""}</span>
            <span style={{fontSize:9,color:"#ffffff30",flex:1}}>{s.routerPlan.reasoning}</span>
            <span style={{fontSize:9,color:"#ffd700"}}>calls: {s.calls}</span>
            {isRunning&&<span style={{fontSize:9,color:"#ffffff30"}}>{fmtTime(elapsed)}</span>}
            {s.status==="running"&&<button onClick={stop} style={{...BTN,color:"#ff4f4f",borderColor:"#ff4f4f40",padding:"6px 12px"}}>■ STOP</button>}
            {(s.status==="done"||s.status==="error")&&<button onClick={reset} style={{...BTN,padding:"6px 12px"}}>↺ RESET</button>}
            {(s.status==="done"||s.status==="error")&&s.feed.length>0&&<button onClick={()=>exportTranscript(s.feed,s.judgeOut,s.summaryOut,s.topic,s.agents,resolvedMode)} style={{...BTN,padding:"6px 12px",color:"#ffffff45"}}>↓ EXPORT</button>}
          </div>
        )}

        {/* DEPTH + COMMENTARY */}
        {isAdversarial&&(
          <div style={{marginBottom:12}}>
            <div style={{...μ,marginBottom:6}}>DEPTH</div>
            <div style={{display:"flex",gap:6}}>
              {Object.entries(DEPTHS).map(([key,d])=>{const sel=s.depth===key;const col=key==="quick"?"#34d399":key==="standard"?"#60a5fa":"#f87171";return(
                <button key={key} onClick={()=>s.status==="idle"&&dispatch({type:"SET_DEPTH",v:key})}
                  style={{flex:1,padding:"9px 6px",border:`1px solid ${sel?col+"60":"#ffffff12"}`,borderRadius:4,cursor:"pointer",background:sel?col+"10":"transparent",color:sel?col:"#ffffff30",fontFamily:"inherit",fontSize:10,letterSpacing:1,transition:"all .2s",textAlign:"center"}}>
                  <div style={{fontFamily:"'Rajdhani',sans-serif",fontWeight:700,fontSize:12,letterSpacing:2}}>{d.label.toUpperCase()}</div>
                  <div style={{fontSize:8,marginTop:2,opacity:.7}}>{key==="quick"?"2 rounds":key==="standard"?"3 rounds":"5 rounds"}</div>
                </button>
              );})}
              <button onClick={()=>s.status==="idle"&&dispatch({type:"TOGGLE_COMM"})} title="Round commentary after each exchange"
                style={{...BTN,padding:"9px 12px",fontSize:8,letterSpacing:2,color:s.commentatorEnabled?"#ffffff55":"#ffffff20",borderColor:s.commentatorEnabled?"#ffffff25":"#ffffff10",background:s.commentatorEnabled?"#ffffff07":"transparent"}}>
                ◈{s.commentatorEnabled?" ON":" OFF"}
              </button>
            </div>
            {s.depth==="deep"&&<div style={{marginTop:6,padding:"7px 10px",background:"#f8717108",border:"1px solid #f8717130",borderRadius:3}}><span style={{fontSize:10,color:"#f87171"}}>⚠ </span><span style={{fontSize:10,color:"#f8717190"}}>Slower on mobile. 5 rounds may timeout.</span></div>}
          </div>
        )}

        {/* INPUT */}
        <div style={{marginBottom:14}}>
          <div style={{...μ,marginBottom:5}}>{mI?.icon} {mI?.label.toUpperCase()} — {mI?.desc.toUpperCase()}</div>
          {s.mode==="code"&&<select value={s.lang} onChange={e=>dispatch({type:"SET_LANG",v:e.target.value})} style={{...INP,marginBottom:6}}>{LANGS.map(l=><option key={l} value={l}>{l}</option>)}</select>}
          <textarea value={s.topic} disabled={isRunning}
            onChange={e=>dispatch({type:"SET_TOPIC",v:e.target.value})}
            onKeyDown={e=>e.key==="Enter"&&e.ctrlKey&&start()}
            rows={["upgrade","code"].includes(s.mode)?4:2}
            placeholder={{auto:"Type anything — meta-router decides the best mode…",debate:"Enter a topic, claim, or contested position…",upgrade:"Paste any prompt, idea, or text to adversarially improve…",discuss:"Describe an idea you want fully explored…",code:"Describe what you want built, or paste code to improve…",research:"Enter any topic you want deeply researched…"}[s.mode]}
            style={{...INP,lineHeight:1.65,fontSize:13,width:"100%",display:"block"}}/>
          {s.status==="idle"&&presets.length>0&&(
            <div style={{display:"flex",flexWrap:"wrap",gap:6,marginTop:8}}>
              {presets.map((p,i)=>(
                <button key={i} onClick={()=>dispatch({type:"SET_TOPIC",v:p})}
                  style={{...BTN,padding:"5px 10px",fontSize:9,color:"#ffffff35",borderColor:"#ffffff12",letterSpacing:1}}>
                  {p.length>36?p.slice(0,34)+"…":p}
                </button>
              ))}
            </div>
          )}
          {/* Recent topics — show when input is empty */}
          {s.status==="idle"&&!s.topic.trim()&&recentTopics.length>0&&(
            <div style={{marginTop:10}}>
              <div style={{fontSize:8,letterSpacing:4,color:"#ffffff18",marginBottom:6}}>RECENT</div>
              <div style={{display:"flex",flexWrap:"wrap",gap:5}}>
                {recentTopics.map((rt,i)=>{
                  const mi=MODES.find(m=>m.id===rt.mode)||MODES[0];
                  return(
                    <button key={i}
                      onClick={()=>{dispatch({type:"SET_MODE",mode:rt.mode});dispatch({type:"SET_TOPIC",v:rt.topic});}}
                      style={{...BTN,padding:"5px 10px",fontSize:9,color:mi.color+"80",borderColor:mi.color+"25",background:mi.color+"08",letterSpacing:1,display:"flex",alignItems:"center",gap:5}}>
                      <span>{mi.icon}</span>
                      <span>{rt.topic.length>34?rt.topic.slice(0,32)+"…":rt.topic}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {/* Persistent history from window.storage */}
          {s.status==="idle"&&!s.topic.trim()&&persistHistory.length>0&&(
            <div style={{marginTop:12}}>
              <div style={{fontSize:8,letterSpacing:4,color:"#ffffff14",marginBottom:6}}>HISTORY</div>
              <div style={{display:"flex",flexDirection:"column",gap:4}}>
                {persistHistory.slice(0,6).map((h,i)=>{
                  const mi=MODES.find(m=>m.id===h.mode)||MODES[0];
                  return(
                    <button key={h.id||i}
                      onClick={()=>{dispatch({type:"SET_MODE",mode:h.mode});dispatch({type:"SET_TOPIC",v:h.topic});}}
                      style={{...BTN,padding:"6px 10px",fontSize:9,display:"flex",alignItems:"center",gap:8,textAlign:"left",color:"#ffffff30",borderColor:"#ffffff0c",background:"transparent"}}>
                      <span style={{color:mi.color+"60",flexShrink:0}}>{mi.icon}</span>
                      <span style={{flex:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{h.topic}</span>
                      {h.outcome&&<span style={{fontSize:8,color:"#ffffff20",flexShrink:0,letterSpacing:1}}>{String(h.outcome).slice(0,12).toUpperCase()}</span>}
                      <span style={{fontSize:7,color:"#ffffff15",flexShrink:0}}>{h.ts?.split(",")[0]||""}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {s.status === "idle" && (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12 }}>
              <span style={{fontSize:8,color:"#ffffff18",letterSpacing:2}}>Ctrl+Enter to run</span>
              <button onClick={start} disabled={!s.topic.trim()}
                style={{background:"#ffffff09",border:`1px solid ${mI?.color||"#fff"}40`,color:mI?.color||"#fff",padding:"12px 28px",fontFamily:"'Rajdhani',sans-serif",fontSize:14,fontWeight:700,letterSpacing:3,borderRadius:4,cursor:s.topic.trim()?"pointer":"default",opacity:s.topic.trim()?1:.3,transition:"all .2s"}}>
                {mI?.icon} {{auto:"ANALYZE",debate:"FIGHT",upgrade:"UPGRADE",discuss:"EXPLORE",swarm:"DEPLOY",code:"GENERATE",research:"RESEARCH"}[s.mode]}
              </button>
            </div>
          )}
        </div>

        {/* ERROR */}
        {(s.error||s.status==="error")&&(
          <div style={{padding:"14px 16px",background:"#ff4f4f0c",border:"1px solid #ff4f4f50",borderRadius:5,marginBottom:14,display:"flex",flexDirection:"column",gap:8}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:10}}>
              <div><div style={{fontSize:10,color:"#ff4f4f",fontWeight:700,letterSpacing:2,marginBottom:4}}>⚠ ERROR</div><div style={{fontSize:12,color:"#ff8080",lineHeight:1.6}}>{s.error||"Something went wrong."}</div></div>
              <button onClick={()=>dispatch({type:"CLEAR_ERROR"})} style={{...BTN,color:"#ff4f4f",borderColor:"#ff4f4f40",padding:"7px 12px",flexShrink:0}}>✕</button>
            </div>
            <button onClick={()=>{dispatch({type:"CLEAR_ERROR"});start();}} style={{background:"#ff4f4f12",border:"1px solid #ff4f4f40",color:"#ff4f4f",fontFamily:"'Rajdhani',sans-serif",fontSize:12,fontWeight:700,letterSpacing:2,padding:"8px",borderRadius:4,cursor:"pointer"}}>↺ RETRY</button>
          </div>
        )}

        {/* SCOREBOARD */}
        {hasMomentum&&<Scoreboard agents={s.agents} momentum={s.momentum}/>}

        {/* FEED */}
        <div style={{display:"flex",flexDirection:"column",gap:8}}>
          {s.feed.map((item,i)=>{
            if(item.itemType==="divider") return (<RoundDivider key={i} round={item.round} phase={item.phase}/>);
            if(item.itemType==="comment") return (<RoundComment key={i} comment={item.comment}/>);
            return (<TurnCard key={i} turn={item} isCollab={isCollab} resolvedMode={resolvedMode}/>);
          })}

          {/* LIVE STREAM */}
          {s.speaker&&s.speaker!=="ROUTER"&&s.speaker!=="JURY"&&(
            <div style={{padding:"14px 18px",borderRadius:5,border:`1px solid ${spkColor}20`,borderLeft:`3px solid ${spkColor}`}}>
              <div style={{fontSize:11,letterSpacing:3,color:spkColor,marginBottom:s.streamBuffer?8:0}}>{s.speaker==="JUDGE"?"◆ JUDGE":s.speaker==="SUMMARY"?"◑ SUMMARY":s.agents.find(a=>a.id===s.speaker)?.name||s.speaker}</div>
              {s.streamBuffer?(
                <div style={{fontSize:13,lineHeight:1.78,color:"#d0d0e8",whiteSpace:"pre-wrap"}}>
                  <Rendered text={s.streamBuffer}/>
                  <span style={{display:"inline-block",width:2,height:13,background:spkColor,marginLeft:2,verticalAlign:"middle",animation:"blink .8s infinite"}}/>
                </div>
              ):(
                <div style={{display:"flex",gap:4}}>{[0,1,2].map(d=><div key={d} style={{width:5,height:5,borderRadius:"50%",background:spkColor,opacity:.5,animation:`bounce .9s ${d*.15}s infinite`}}/>)}</div>
              )}
            </div>
          )}

          {s.speaker==="ROUTER"&&(
            <div style={{padding:"12px 18px",borderRadius:5,border:"1px solid #ffffff12",borderLeft:"3px solid #ffffff40"}}>
              <div style={{fontSize:9,letterSpacing:3,color:"#ffffff50",marginBottom:8}}>◉ META-ROUTER — ANALYZING</div>
              <div style={{display:"flex",gap:4}}>{[0,1,2].map(d=><div key={d} style={{width:5,height:5,borderRadius:"50%",background:"#ffffff",opacity:.3,animation:`bounce .9s ${d*.15}s infinite`}}/>)}</div>
            </div>
          )}

          {/* SWARM DECOMPOSITION PLAN */}
          {s.swarmPlan&&<SwarmPlanCard plan={s.swarmPlan}/>}

          {/* JURY SPINNER */}
          {s.speaker==="JURY"&&(
            <div style={{padding:"12px 18px",borderRadius:5,border:"1px solid #a78bfa25",borderLeft:"3px solid #a78bfa"}}>
              <div style={{fontSize:9,letterSpacing:3,color:"#a78bfa",marginBottom:8}}>{s.statusText||"⚖ JURY DELIBERATING…"}</div>
              <div style={{display:"flex",gap:5}}>
                {JURY_PERSONAS.map((j,d)=>(<div key={j.id} style={{display:"flex",alignItems:"center",gap:4}}><div style={{width:5,height:5,borderRadius:"50%",background:"#a78bfa",opacity:.4,animation:`bounce .9s ${d*.2}s infinite`}}/><span style={{fontSize:8,color:"#a78bfa60",letterSpacing:1}}>{j.name}</span></div>))}
              </div>
            </div>
          )}

          {/* JUDGE — with Copy Result button */}
          {s.judgeOut&&(
            <div style={{padding:"16px 18px",border:"1px solid #ffd70022",borderLeft:"3px solid #ffd700",borderRadius:5,background:"#ffd70007"}} className="fadeIn">
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12,flexWrap:"wrap",gap:8}}>
                <div style={{fontSize:12,fontWeight:700,letterSpacing:3,color:"#ffd700"}}>◆ {isCollab?"SYNTHESIS":"JUDGE — ANALYSIS"}</div>
                <button onClick={handleCopyResult}
                  style={{background:judgeCopied?"#34d39914":"#ffd70010",border:`1px solid ${judgeCopied?"#34d39960":"#ffd70040"}`,color:judgeCopied?"#34d399":"#ffd700",fontFamily:"'JetBrains Mono',monospace",fontSize:8,letterSpacing:2,padding:"5px 10px",borderRadius:2,cursor:"pointer",transition:"all .2s"}}>
                  {judgeCopied?"✓ COPIED":"⎘ COPY RESULT"}
                </button>
              </div>
              <div style={{fontSize:13,lineHeight:1.8,color:"#e8e8d0"}}><RichText text={s.judgeOut}/></div>
            </div>
          )}

          {/* JURY CARD — Intelligence Squared verdict */}
          {s.juryPost.length>0&&(
            <JuryCard pre={s.juryPre} post={s.juryPost} persuasion={s.persuasion} motionWinner={s.motionWinner}/>
          )}

          {/* SUMMARY */}
          {s.summaryOut&&(
            <div style={{padding:"16px 18px",border:"1px solid #00ccff22",borderLeft:"3px solid #00ccff",borderRadius:5,background:"#00ccff06"}} className="fadeIn">
              <div style={{fontSize:12,fontWeight:700,letterSpacing:3,color:"#00ccff",marginBottom:12}}>◑ PLAIN SUMMARY</div>
              <div style={{fontSize:13,lineHeight:1.85,color:"#d8f0f4",whiteSpace:"pre-wrap"}}><RichText text={s.summaryOut}/></div>
            </div>
          )}

          {/* RESULT BANNER */}
          {s.status==="done"&&!isCollab&&s.stopReason&&(
            <div style={{padding:20,textAlign:"center",border:`1px solid ${winnerAgent?winnerAgent.color+"40":s.motionWinner?"#a78bfa30":"#ffd70030"}`,borderRadius:6,background:winnerAgent?winnerAgent.color+"0b":s.motionWinner?"#a78bfa08":"#ffd70008",boxShadow:winnerAgent?`0 0 40px ${winnerAgent.color}10`:"none",marginTop:4}} className="fadeIn">
              <div style={{...μ}}>RESULT</div>
              {s.motionWinner&&!winnerAgent?(
                // Jury decided — no concession
                <div style={{fontFamily:"'Rajdhani',sans-serif",fontSize:26,fontWeight:900,letterSpacing:5,marginTop:4,color:s.motionWinner==="FOR"?"#34d399":s.motionWinner==="AGAINST"?"#ff4f4f":"#ffffff60"}}>
                  {s.motionWinner==="FOR"?"MOTION CARRIED":s.motionWinner==="AGAINST"?"MOTION REJECTED":"TIED"}
                  <div style={{fontSize:10,color:"#ffffff30",marginTop:3,letterSpacing:1,fontFamily:"'JetBrains Mono',monospace",fontWeight:400}}>
                    {s.persuasion>0?`${s.persuasion} juror${s.persuasion!==1?"s":""} persuaded · `:""}
                    {s.juryPost.filter(v=>v.vote==="FOR").length}–{s.juryPost.filter(v=>v.vote==="AGAINST").length} jury vote
                  </div>
                </div>
              ):winnerAgent?(
                <div style={{fontFamily:"'Rajdhani',sans-serif",fontSize:28,fontWeight:900,letterSpacing:6,marginTop:4,color:winnerAgent.color}}>
                  {winnerAgent.name} WINS
                  <div style={{fontSize:10,color:"#ffffff30",marginTop:3,letterSpacing:1,fontFamily:"'JetBrains Mono',monospace",fontWeight:400}}>via concession</div>
                </div>
              ):(
                <div style={{fontFamily:"'Rajdhani',sans-serif",fontSize:22,fontWeight:900,letterSpacing:4,marginTop:4,color:"#ffd700"}}>
                  JUDGE DECIDES
                  <div style={{fontSize:10,color:"#ffffff30",marginTop:3,letterSpacing:1,fontFamily:"'JetBrains Mono',monospace",fontWeight:400}}>see analysis above</div>
                </div>
              )}
              <div style={{fontSize:9,color:"#ffffff20",marginTop:8,letterSpacing:2}}>{s.agents.length}-AGENT · CALLS: {s.calls} · {(s.stopReason||"—").replace(/_/g," ").toUpperCase()}</div>
              <div style={{marginTop:14,display:"flex",gap:8,justifyContent:"center"}}>
                <button onClick={handleCopyResult} style={{...BTN,padding:"8px 18px",color:judgeCopied?"#34d399":"#ffffff50",borderColor:judgeCopied?"#34d39940":"#ffffff20",fontSize:9}}>{judgeCopied?"✓ COPIED":"⎘ COPY RESULT"}</button>
                <button onClick={()=>exportTranscript(s.feed,s.judgeOut,s.summaryOut,s.topic,s.agents,resolvedMode)} style={{...BTN,padding:"8px 18px",color:"#ffffff45",fontSize:9}}>↓ EXPORT .TXT</button>
                <button onClick={reset} style={{...BTN,padding:"8px 18px",fontSize:9}}>↺ NEW BATTLE</button>
              </div>
            </div>
          )}

          {!s.feed.length&&s.status==="idle"&&!displayPlan&&(
            <div style={{textAlign:"center",color:"#ffffff08",fontSize:11,marginTop:28,letterSpacing:3}}>{s.mode==="auto"?"TYPE ANYTHING — ROUTER DECIDES":"CONFIGURE · INPUT · BEGIN"}</div>
          )}

          <div ref={bottomRef}/>
        </div>
      </div>
    </div>
  );
}
