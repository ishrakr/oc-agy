"use strict";Object.defineProperties(exports,{__esModule:{value:!0},[Symbol.toStringTag]:{value:"Module"}});const n=require("solid-js/web"),s=require("solid-js"),G=require("@opencode/plugin/gui"),Me=require("@opencode/plugin/rpc"),te={type:"object",properties:{sessionID:{type:"string",minLength:4,maxLength:160},providerID:{type:"string"}},required:["sessionID"],additionalProperties:!1},K={type:"object",properties:{sessionID:{type:"string"},mode:{type:"string",enum:["auto","accept-edits","default","plan"]},authMethod:{type:"string"},starting:{type:"boolean"},acpSessionId:{anyOf:[{type:"string"},{type:"null"}]},connected:{type:"boolean"},busy:{type:"boolean"},modelCount:{type:"number"},lastError:{anyOf:[{type:"string"},{type:"null"}]},cooldownUntil:{anyOf:[{type:"number"},{type:"null"}]},account:{type:"string"}},required:["sessionID","mode","authMethod","starting","acpSessionId","connected","busy","modelCount","lastError","cooldownUntil","account"],additionalProperties:!1},_e=Me.Rpc.define({id:"antigravity-acp",methods:{getState:{input:te,output:K},setMode:{input:{type:"object",properties:{sessionID:te.properties.sessionID,providerID:{type:"string"},mode:{type:"string",enum:["auto","accept-edits","default","plan"]}},required:["sessionID","mode"],additionalProperties:!1},output:K},resetSession:{input:te,output:K},warmSession:{input:{type:"object",properties:{sessionID:{type:"string",maxLength:160},providerID:{type:"string"}},additionalProperties:!1},output:K},reloadModels:{input:{type:"object",properties:{providerID:{type:"string"}},additionalProperties:!1},output:{type:"object",properties:{modelCount:{type:"number"}},required:["modelCount"],additionalProperties:!1}}},events:{}}),W="oc-agy",pe="oc-agy-acp",ae="main",Ee="antigravity-acp";function Oe(t){return typeof t=="string"&&/^[a-z0-9][a-z0-9-]{0,31}$/.test(t)&&t!==ae}function Re(t){return t===ae?W:`${/^acp(-|$)/.test(t)?pe:W}-${t}`}function ze(t){if(typeof t!="string")return null;for(const c of[pe,W,Ee]){if(t===c)return ae;if(t.startsWith(`${c}-`)){const $=t.slice(c.length+1);return Oe($)?$:null}}return null}var qe=n.template('<div class=agy-pop><div class=agy-status><div class=agy-status-main><span class=agy-dot aria-hidden=true></span><span class=agy-status-text></span></div><div class=agy-meta-chips><span class=agy-chip title="Account and sign-in method"></span></div></div><div class=agy-sec><div class=agy-sec-head><span class=agy-sec-title>Approval mode</span></div><div role=group class=agy-mode-grid></div><p class=agy-hint></p></div><div class=agy-actions>'),je=n.template("<div role=alert class=agy-alert><span class=agy-alert-icon aria-hidden=true></span><span class=agy-alert-body>"),Te=n.template("<span class=agy-check-icon aria-hidden=true>"),Ue=n.template("<button type=button class=agy-seg-btn><span>");const ue=1e4,N={auto:"Auto","accept-edits":"Accept edits",default:"Ask",plan:"Plan"},re=[{id:"auto",label:"Auto",detail:"Antigravity approves safe actions and asks about the rest."},{id:"accept-edits",label:"Accept edits",detail:"Approves file edits; prompts before shell commands."},{id:"default",label:"Ask",detail:"Prompts before file edits and shell commands."},{id:"plan",label:"Plan",detail:"Creates a plan before executing changes."}];function ge(t){if(t instanceof Error)return t.message;if(typeof t=="string")return t;try{const c=JSON.stringify(t);return c===void 0?String(t):c}catch{return String(t)}}const Fe=`
.agy-pop {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 2px 4px 4px;
  box-sizing: border-box;
  color: var(--v2-text-text-base, #fafafa);
  font-family: var(--v2-font-family-sans, ui-sans-serif, system-ui, -apple-system, sans-serif);
  font-size: 13px;
  line-height: 18px;
  letter-spacing: -0.04px;
  font-variant-numeric: tabular-nums;
}

.agy-status {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 9px;
  border-radius: 7px;
  background: var(--v2-background-bg-base, #161616);
  border: 0.5px solid var(--v2-border-border-muted, rgba(255, 255, 255, 0.08));
}

.agy-status-main {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.agy-dot {
  width: 7px;
  height: 7px;
  flex-shrink: 0;
  border-radius: 999px;
  background: var(--v2-text-text-faint, #777777);
}
.agy-dot[data-state="connected"] { background: var(--v2-state-fg-success, #4ade80); }
.agy-dot[data-state="busy"] {
  background: var(--v2-state-fg-info, #60a5fa);
  animation: agy-pulse 1.5s ease-in-out infinite;
}
.agy-dot[data-state="cooldown"] { background: var(--v2-state-fg-warning, #f59e0b); }
.agy-dot[data-state="error"] { background: var(--v2-state-fg-danger, #f87171); }

@keyframes agy-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.42; }
}
:root[data-motion="reduce"] .agy-dot[data-state="busy"] { animation: none; }
@media (prefers-reduced-motion: reduce) {
  .agy-dot[data-state="busy"] { animation: none; }
}

.agy-status-text {
  font-size: 12.5px;
  font-weight: 530;
  color: var(--v2-text-text-base, #fafafa);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.agy-meta-chips {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.agy-chip {
  display: inline-flex;
  align-items: center;
  padding: 1px 6px;
  border-radius: 5px;
  background: var(--v2-background-bg-layer-02, #2e2e2e);
  color: var(--v2-text-text-muted, #aeaeae);
  font-size: 11px;
  font-weight: 500;
  line-height: 16px;
  white-space: nowrap;
}

.agy-alert {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 7px 9px;
  border-radius: 7px;
  font-size: 12px;
  line-height: 16px;
  word-break: break-word;
  border: 0.5px solid var(--v2-state-border-danger, rgba(248, 113, 113, 0.3));
  background: var(--v2-state-bg-danger, rgba(127, 29, 29, 0.35));
  color: var(--v2-state-fg-danger, #fca5a5);
}
.agy-alert[data-tone="warning"] {
  border-color: var(--v2-state-border-warning, rgba(245, 158, 11, 0.35));
  background: var(--v2-state-bg-warning, rgba(120, 53, 15, 0.35));
  color: var(--v2-state-fg-warning, #fcd34d);
}
.agy-alert-icon {
  flex-shrink: 0;
  margin-top: 1px;
}
.agy-alert-body {
  min-width: 0;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.agy-sec {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.agy-sec-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.agy-sec-title {
  font-size: 11px;
  font-weight: 530;
  line-height: 15px;
  color: var(--v2-text-text-faint, #888888);
  user-select: none;
}


.agy-mode-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 5px;
}

.agy-seg-btn {
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-block-size: 30px;
  padding: 5px 9px;
  border-radius: 6px;
  border: 0.5px solid var(--v2-border-border-muted, rgba(255, 255, 255, 0.08));
  background: var(--v2-background-bg-base, #161616);
  color: var(--v2-text-text-muted, #aeaeae);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 480;
  line-height: 16px;
  text-align: left;
  cursor: pointer;
  transition: background-color 100ms ease, border-color 100ms ease, color 100ms ease;
}
.agy-seg-btn:hover:not(:disabled, [aria-pressed="true"]) {
  background: var(--v2-overlay-simple-overlay-hover, rgba(255, 255, 255, 0.06));
  color: var(--v2-text-text-base, #fafafa);
}
.agy-seg-btn[aria-pressed="true"] {
  background: var(--v2-background-bg-layer-02, #2e2e2e);
  border-color: var(--v2-border-border-strong, rgba(255, 255, 255, 0.2));
  color: var(--v2-text-text-base, #fafafa);
  font-weight: 540;
}
.agy-seg-btn[aria-pressed="true"] .agy-check-icon {
  color: var(--v2-state-fg-success, #4ade80);
}
.agy-seg-btn:focus-visible {
  outline: 2px solid var(--v2-border-border-focus, #3b82f6);
  outline-offset: 1px;
}
.agy-seg-btn:disabled {
  opacity: 0.6;
  cursor: default;
}

.agy-hint {
  margin: 0;
  font-size: 11.5px;
  line-height: 15px;
  color: var(--v2-text-text-muted, #9a9a9a);
}

.agy-actions {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 6px;
  padding-top: 8px;
  border-top: 0.5px solid var(--v2-border-border-muted, rgba(255, 255, 255, 0.08));
}

.agy-action-btn {
  width: 100%;
  min-width: 0;
  justify-content: center;
}
`,Le=G.Plugin.define({setup(t){t.add(G.Style,Fe);const c=()=>t.client.rpc(_e),$=new Map,R=new Set,z=new Set,w=new Map,q=new Set,S=new Map,P=new Map,Q=new Map,M=new Map,j=new Map,k=new Map,_=e=>{const a=k.get(e);return a&&a!==W?{providerID:a}:{}},ne=(e,a)=>{const o=k.get(e);o!==a&&(k.set(e,a),o!==void 0&&(M.set(e,T(e)),E(e)[1](void 0),clearTimeout(S.get(e)),S.delete(e),P.delete(e),R.delete(e),q.delete(e),w.delete(e)))},T=e=>{const a=(Q.get(e)??0)+1;return Q.set(e,a),a},E=e=>{let a=$.get(e);return a||(a=s.createSignal(void 0),$.set(e,a)),a},O=e=>({...e?{location:{directory:e}}:{},signal:t.signal}),B=(e,a,o)=>{if(o<(M.get(e)??0))return;M.set(e,o);const[,d]=E(e);R.add(e),w.delete(e),d(a),a.starting||P.delete(e),a.starting&&!t.signal.aborted&&s.untrack(()=>X(e,void 0))},U=(e,a,o=!1)=>{if(!e||!k.get(e)||t.signal.aborted)return Promise.resolve();if(!o){if(R.has(e)||z.has(e))return Promise.resolve();const u=w.get(e);if(u!==void 0&&Date.now()-u<ue)return Promise.resolve()}const d=T(e);z.add(e);const p=c().getState({sessionID:e,..._(e)},O(a)).then(u=>{t.signal.aborted||B(e,u,d)}).catch(()=>{d>=(M.get(e)??0)&&w.set(e,Date.now())}).finally(()=>{z.delete(e)});return j.set(e,p),p.finally(()=>{j.get(e)===p&&j.delete(e)}),p},fe=(e,a)=>{if(!e||R.has(e)||z.has(e))return;const o=w.get(e);o!==void 0&&Date.now()-o<ue||queueMicrotask(()=>{s.untrack(()=>U(e,a,!1))})},ye=(e,a)=>{if(!e||t.signal.aborted||q.has(e))return;q.add(e);const o=T(e);c().warmSession({sessionID:e,..._(e)},O(a)).then(d=>{t.signal.aborted||B(e,d,o)}).catch(()=>{o>=(M.get(e)??0)&&w.set(e,Date.now())})},X=(e,a)=>{if(!e||t.signal.aborted||S.has(e))return;const o=P.get(e)??0;P.set(e,o+1);const d=Math.min(1500*Math.pow(2,o),12e3);S.set(e,setTimeout(()=>{if(S.delete(e),t.signal.aborted)return;if(!s.untrack(()=>E(e)[0]())?.starting){P.delete(e);return}const u=()=>U(e,a,!0),g=j.get(e);(g?g.then(u,u):u()).finally(()=>{if(t.signal.aborted)return;s.untrack(()=>E(e)[0]())?.starting&&s.untrack(()=>X(e,a))})},d))};function be(e){const a=s.createUniqueId(),[o,d]=s.createSignal(null),[p,u]=s.createSignal(!1),[g,f]=s.createSignal(null),[H,v]=s.createSignal(Date.now()),b=()=>e.session.id,Y=()=>e.session.directory,m=()=>E(b())[0]();s.createEffect(()=>{const r=b(),i=Y();s.untrack(()=>U(r,i,!0))}),s.createEffect(()=>{const r=m()?.cooldownUntil;if(!r||r<=Date.now())return;v(Date.now());const i=setInterval(()=>{const l=Date.now();v(l),l>=r&&clearInterval(i)},1e3);s.onCleanup(()=>clearInterval(i))});const Z=()=>m()?.mode??"auto",ve=()=>re.find(r=>r.id===Z())??re[0],I=()=>{const r=m()?.cooldownUntil;if(!r)return 0;const i=r-H();return i>0?Math.ceil(i/1e3):0},me=()=>{const r=m();return r?.busy||r?.starting?"busy":I()>0?"cooldown":r?.lastError?"error":r?.connected?"connected":"idle"},he=()=>{const r=m();if(r?.busy)return"Running";if(r?.starting)return"Starting...";const i=I();return i>0?`Cooldown · ${i}s`:r?.lastError?"Error":r?.connected?"Connected":"Standby"},xe=()=>{const r=g();if(r)return{tone:"danger",text:r};const i=I(),l=m();if(i>0)return{tone:"warning",text:`Circuit breaker paused requests for ${i}s after upstream API error${l?.lastError?`: ${l.lastError}`:"."}`};if(l?.lastError)return{tone:"danger",text:l.lastError}},we=()=>{const r=m(),i=r?.account&&r.account!=="Main"?r.account:void 0;return i?`${i} · Google account`:r?.authMethod??"Google account"},Se=async r=>{if(o()!==null||Z()===r)return;const i=b(),l=Y();f(null),d(r);const J=T(i);try{const F=await c().setMode({sessionID:i,mode:r,..._(i)},O(l));B(i,F,J)}catch(F){f(ge(F))}finally{d(null)}},ke=async()=>{if(p())return;const r=b(),i=Y();f(null),u(!0);try{const l=await c().reloadModels(_(r),O(i));U(r,i,!0),t.toast.show({title:"Antigravity models refreshed",description:`${l.modelCount} models for this account`,variant:"success"})}catch(l){f(ge(l))}finally{u(!1)}},ie=`${a}-mode`,se=`${a}-mode-hint`;return(()=>{var r=qe(),i=r.firstChild,l=i.firstChild,J=l.firstChild,F=J.nextSibling,Ae=l.nextSibling,Ce=Ae.firstChild,D=i.nextSibling,le=D.firstChild,$e=le.firstChild,ee=le.nextSibling,ce=ee.nextSibling,Pe=D.nextSibling;return n.insert(F,he),n.insert(Ce,we),n.insert(r,n.createComponent(s.Show,{get when(){return xe()},children:h=>(()=>{var A=je(),V=A.firstChild,x=V.nextSibling;return n.insert(V,n.createComponent(t.ui.Icon,{get name(){return h().tone==="warning"?"warning":"circle-exclamation"},size:"small"})),n.insert(x,()=>h().text),n.effect(C=>{var y=h().tone,L=h().text;return y!==C.e&&n.setAttribute(A,"data-tone",C.e=y),L!==C.t&&n.setAttribute(A,"title",C.t=L),C},{e:void 0,t:void 0}),A})()}),D),n.setAttribute($e,"id",ie),n.setAttribute(ee,"aria-labelledby",ie),n.insert(ee,n.createComponent(s.For,{each:re,children:h=>{const A=()=>Z()===h.id,V=()=>o()===h.id;return(()=>{var x=Ue(),C=x.firstChild;return x.$$click=()=>{Se(h.id)},n.setAttribute(x,"aria-describedby",se),n.insert(C,()=>h.label),n.insert(x,n.createComponent(s.Show,{get when(){return!V()},get fallback(){return n.createComponent(t.ui.Loader,{size:"small"})},get children(){return n.createComponent(s.Show,{get when(){return A()},get children(){var y=Te();return n.insert(y,n.createComponent(t.ui.Icon,{name:"check-small",size:"small"})),y}})}}),null),n.effect(y=>{var L=A(),de=o()!==null;return L!==y.e&&n.setAttribute(x,"aria-pressed",y.e=L),de!==y.t&&(x.disabled=y.t=de),y},{e:void 0,t:void 0}),x})()}})),n.setAttribute(ce,"id",se),n.insert(ce,()=>ve().detail),n.insert(Pe,n.createComponent(t.ui.Button,{size:"small",variant:"neutral",icon:"refresh",get busy(){return p()},class:"agy-action-btn",onClick:()=>{ke()},get children(){return n.memo(()=>!!m())()?`Models (${m().modelCount})`:"Refresh models"}})),n.effect(()=>n.setAttribute(J,"data-state",me())),r})()}t.add(G.ComposerPill,{id:"controls",order:-10,show(e){const a=e.screen.composer.model(),o=e.session.id,d=ze(a?.providerID);if(!d){k.has(o)&&s.untrack(()=>ne(o,""));return}s.untrack(()=>ne(o,Re(d)));const p=e.session.directory,[u]=s.untrack(()=>E(o));q.has(o)&&fe(o,p),s.untrack(()=>ye(o,p));const g=u(),f=g?.mode??"auto",H=!!(g?.cooldownUntil&&g.cooldownUntil>Date.now());g?.starting&&s.untrack(()=>X(o,p));let v=`ACP · ${N[f]}`,b;return g?.busy?(v=`ACP · ${N[f]} · Running`,b="success"):g?.starting?v=`ACP · ${N[f]} · Starting...`:H?(v="ACP · Cooldown",b="warning"):g?.lastError?(v=`ACP · ${N[f]} · Error`,b="danger"):g?.connected&&(v=`ACP · ${N[f]} · Connected`,b="success"),{icon:"brain",label:v,title:"Antigravity ACP",tone:b}},menu:e=>be(e)});const oe=()=>{const e=t.sessions.current();if(!e||!k.get(e.id)){t.toast.show({title:"Select an Antigravity model first",variant:"error"});return}const a=e.directory??e.location?.directory;return{sessionID:e.id,directory:a}};return t.add(G.Command,()=>({id:"reset",title:"Antigravity ACP: Reset Session",section:"session",slash:{name:"agy-reset"},run:async()=>{const e=oe();if(!e)return;const a=T(e.sessionID),o=await c().resetSession({sessionID:e.sessionID,..._(e.sessionID)},O(e.directory));B(e.sessionID,o,a),t.toast.show({title:"Antigravity ACP session reset",variant:"success"})}})),t.add(G.Command,()=>({id:"reload",title:"Antigravity ACP: Reload Models",section:"model",slash:{name:"agy-reload"},run:async()=>{const e=oe();if(!e)return;const a=await c().reloadModels(_(e.sessionID),O(e.directory));U(e.sessionID,e.directory,!0),t.toast.show({title:"Antigravity models refreshed",description:`${a.modelCount} models for this account`,variant:"success"})}})),()=>{$.clear(),R.clear(),z.clear(),w.clear(),q.clear(),Q.clear(),M.clear(),j.clear(),k.clear();for(const e of S.values())clearTimeout(e);S.clear(),P.clear()}}});n.delegateEvents(["click"]);exports.default=Le;
