"use strict";Object.defineProperties(exports,{__esModule:{value:!0},[Symbol.toStringTag]:{value:"Module"}});const n=require("solid-js/web"),s=require("solid-js"),N=require("@opencode/plugin/gui"),Me=require("@opencode/plugin/rpc"),ee={type:"object",properties:{sessionID:{type:"string",minLength:4,maxLength:160},providerID:{type:"string"}},required:["sessionID"],additionalProperties:!1},V={type:"object",properties:{sessionID:{type:"string"},mode:{type:"string",enum:["auto","accept-edits","default","plan"]},authMethod:{type:"string"},starting:{type:"boolean"},acpSessionId:{anyOf:[{type:"string"},{type:"null"}]},connected:{type:"boolean"},busy:{type:"boolean"},modelCount:{type:"number"},lastError:{anyOf:[{type:"string"},{type:"null"}]},cooldownUntil:{anyOf:[{type:"number"},{type:"null"}]},account:{type:"string"}},required:["sessionID","mode","authMethod","starting","acpSessionId","connected","busy","modelCount","lastError","cooldownUntil","account"],additionalProperties:!1},_e=Me.Rpc.define({id:"antigravity-acp",methods:{getState:{input:ee,output:V},setMode:{input:{type:"object",properties:{sessionID:ee.properties.sessionID,providerID:{type:"string"},mode:{type:"string",enum:["auto","accept-edits","default","plan"]}},required:["sessionID","mode"],additionalProperties:!1},output:V},resetSession:{input:ee,output:V},warmSession:{input:{type:"object",properties:{sessionID:{type:"string",maxLength:160},providerID:{type:"string"}},additionalProperties:!1},output:V},reloadModels:{input:{type:"object",properties:{providerID:{type:"string"}},additionalProperties:!1},output:{type:"object",properties:{modelCount:{type:"number"}},required:["modelCount"],additionalProperties:!1}}},events:{}}),re="antigravity-acp",pe="main",de=`${re}-`;function Ee(t){return typeof t=="string"&&/^[a-z0-9][a-z0-9-]{0,31}$/.test(t)&&t!==pe}function Oe(t){return Re(t)!==null}function Re(t){if(t===re)return pe;if(typeof t=="string"&&t.startsWith(de)){const u=t.slice(de.length);return Ee(u)?u:null}return null}var ze=n.template('<div class=agy-pop><div class=agy-status><div class=agy-status-main><span class=agy-dot aria-hidden=true></span><span class=agy-status-text></span></div><div class=agy-meta-chips><span class=agy-chip title="Account and sign-in method"></span></div></div><div class=agy-sec><div class=agy-sec-head><span class=agy-sec-title>Approval mode</span></div><div role=group class=agy-mode-grid></div><p class=agy-hint></p></div><div class=agy-actions>'),qe=n.template("<div role=alert class=agy-alert><span class=agy-alert-icon aria-hidden=true></span><span class=agy-alert-body>"),je=n.template("<span class=agy-check-icon aria-hidden=true>"),Te=n.template("<button type=button class=agy-seg-btn><span>");const ue=1e4,L={auto:"Auto","accept-edits":"Accept edits",default:"Ask",plan:"Plan"},te=[{id:"auto",label:"Auto",detail:"Antigravity approves safe actions and asks about the rest."},{id:"accept-edits",label:"Accept edits",detail:"Approves file edits; prompts before shell commands."},{id:"default",label:"Ask",detail:"Prompts before file edits and shell commands."},{id:"plan",label:"Plan",detail:"Creates a plan before executing changes."}];function ge(t){if(t instanceof Error)return t.message;if(typeof t=="string")return t;try{const u=JSON.stringify(t);return u===void 0?String(t):u}catch{return String(t)}}const Fe=`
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
`,Ue=N.Plugin.define({setup(t){t.add(N.Style,Fe);const u=()=>t.client.rpc(_e),K=new Map,O=new Set,R=new Set,x=new Map,z=new Set,w=new Map,P=new Map,W=new Map,$=new Map,q=new Map,S=new Map,M=e=>{const r=S.get(e);return r&&r!==re?{providerID:r}:{}},ae=(e,r)=>{const o=S.get(e);o!==r&&(S.set(e,r),o!==void 0&&($.set(e,j(e)),_(e)[1](void 0),clearTimeout(w.get(e)),w.delete(e),P.delete(e),O.delete(e),z.delete(e),x.delete(e)))},j=e=>{const r=(W.get(e)??0)+1;return W.set(e,r),r},_=e=>{let r=K.get(e);return r||(r=s.createSignal(void 0),K.set(e,r)),r},E=e=>({...e?{location:{directory:e}}:{},signal:t.signal}),B=(e,r,o)=>{if(o<($.get(e)??0))return;$.set(e,o);const[,d]=_(e);O.add(e),x.delete(e),d(r),r.starting||P.delete(e),r.starting&&!t.signal.aborted&&s.untrack(()=>X(e,void 0))},T=(e,r,o=!1)=>{if(!e||!S.get(e)||t.signal.aborted)return Promise.resolve();if(!o){if(O.has(e)||R.has(e))return Promise.resolve();const l=x.get(e);if(l!==void 0&&Date.now()-l<ue)return Promise.resolve()}const d=j(e);R.add(e);const p=u().getState({sessionID:e,...M(e)},E(r)).then(l=>{t.signal.aborted||B(e,l,d)}).catch(()=>{d>=($.get(e)??0)&&x.set(e,Date.now())}).finally(()=>{R.delete(e)});return q.set(e,p),p.finally(()=>{q.get(e)===p&&q.delete(e)}),p},fe=(e,r)=>{if(!e||O.has(e)||R.has(e))return;const o=x.get(e);o!==void 0&&Date.now()-o<ue||queueMicrotask(()=>{s.untrack(()=>T(e,r,!1))})},ye=(e,r)=>{if(!e||t.signal.aborted||z.has(e))return;z.add(e);const o=j(e);u().warmSession({sessionID:e,...M(e)},E(r)).then(d=>{t.signal.aborted||B(e,d,o)}).catch(()=>{o>=($.get(e)??0)&&x.set(e,Date.now())})},X=(e,r)=>{if(!e||t.signal.aborted||w.has(e))return;const o=P.get(e)??0;P.set(e,o+1);const d=Math.min(1500*Math.pow(2,o),12e3);w.set(e,setTimeout(()=>{if(w.delete(e),t.signal.aborted)return;if(!s.untrack(()=>_(e)[0]())?.starting){P.delete(e);return}const l=()=>T(e,r,!0),f=q.get(e);(f?f.then(l,l):l()).finally(()=>{if(t.signal.aborted)return;s.untrack(()=>_(e)[0]())?.starting&&s.untrack(()=>X(e,r))})},d))};function ve(e){const r=s.createUniqueId(),[o,d]=s.createSignal(null),[p,l]=s.createSignal(!1),[f,k]=s.createSignal(null),[y,h]=s.createSignal(Date.now()),G=()=>e.session.id,Q=()=>e.session.directory,v=()=>_(G())[0]();s.createEffect(()=>{const a=G(),i=Q();s.untrack(()=>T(a,i,!0))}),s.createEffect(()=>{const a=v()?.cooldownUntil;if(!a||a<=Date.now())return;h(Date.now());const i=setInterval(()=>{const c=Date.now();h(c),c>=a&&clearInterval(i)},1e3);s.onCleanup(()=>clearInterval(i))});const Y=()=>v()?.mode??"auto",be=()=>te.find(a=>a.id===Y())??te[0],Z=()=>{const a=v()?.cooldownUntil;if(!a)return 0;const i=a-y();return i>0?Math.ceil(i/1e3):0},me=()=>{const a=v();return a?.busy||a?.starting?"busy":Z()>0?"cooldown":a?.lastError?"error":a?.connected?"connected":"idle"},he=()=>{const a=v();if(a?.busy)return"Running";if(a?.starting)return"Starting...";const i=Z();return i>0?`Cooldown · ${i}s`:a?.lastError?"Error":a?.connected?"Connected":"Standby"},xe=()=>{const a=f();if(a)return{tone:"danger",text:a};const i=Z(),c=v();if(i>0)return{tone:"warning",text:`Circuit breaker paused requests for ${i}s after upstream API error${c?.lastError?`: ${c.lastError}`:"."}`};if(c?.lastError)return{tone:"danger",text:c.lastError}},we=()=>{const a=v(),i=a?.account&&a.account!=="Main"?a.account:void 0;return i?`${i} · Google account`:a?.authMethod??"Google account"},Se=async a=>{if(o()!==null||Y()===a)return;const i=G(),c=Q();k(null),d(a);const H=j(i);try{const F=await u().setMode({sessionID:i,mode:a,...M(i)},E(c));B(i,F,H)}catch(F){k(ge(F))}finally{d(null)}},ke=async()=>{if(p())return;const a=G(),i=Q();k(null),l(!0);try{const c=await u().reloadModels(M(a),E(i));T(a,i,!0),t.toast.show({title:"Antigravity models refreshed",description:`${c.modelCount} models for this account`,variant:"success"})}catch(c){k(ge(c))}finally{l(!1)}},oe=`${r}-mode`,ie=`${r}-mode-hint`;return(()=>{var a=ze(),i=a.firstChild,c=i.firstChild,H=c.firstChild,F=H.nextSibling,Ae=c.nextSibling,Ce=Ae.firstChild,I=i.nextSibling,se=I.firstChild,Pe=se.firstChild,D=se.nextSibling,le=D.nextSibling,$e=I.nextSibling;return n.insert(F,he),n.insert(Ce,we),n.insert(a,n.createComponent(s.Show,{get when(){return xe()},children:b=>(()=>{var A=qe(),J=A.firstChild,m=J.nextSibling;return n.insert(J,n.createComponent(t.ui.Icon,{get name(){return b().tone==="warning"?"warning":"circle-exclamation"},size:"small"})),n.insert(m,()=>b().text),n.effect(C=>{var g=b().tone,U=b().text;return g!==C.e&&n.setAttribute(A,"data-tone",C.e=g),U!==C.t&&n.setAttribute(A,"title",C.t=U),C},{e:void 0,t:void 0}),A})()}),I),n.setAttribute(Pe,"id",oe),n.setAttribute(D,"aria-labelledby",oe),n.insert(D,n.createComponent(s.For,{each:te,children:b=>{const A=()=>Y()===b.id,J=()=>o()===b.id;return(()=>{var m=Te(),C=m.firstChild;return m.$$click=()=>{Se(b.id)},n.setAttribute(m,"aria-describedby",ie),n.insert(C,()=>b.label),n.insert(m,n.createComponent(s.Show,{get when(){return!J()},get fallback(){return n.createComponent(t.ui.Loader,{size:"small"})},get children(){return n.createComponent(s.Show,{get when(){return A()},get children(){var g=je();return n.insert(g,n.createComponent(t.ui.Icon,{name:"check-small",size:"small"})),g}})}}),null),n.effect(g=>{var U=A(),ce=o()!==null;return U!==g.e&&n.setAttribute(m,"aria-pressed",g.e=U),ce!==g.t&&(m.disabled=g.t=ce),g},{e:void 0,t:void 0}),m})()}})),n.setAttribute(le,"id",ie),n.insert(le,()=>be().detail),n.insert($e,n.createComponent(t.ui.Button,{size:"small",variant:"neutral",icon:"refresh",get busy(){return p()},class:"agy-action-btn",onClick:()=>{ke()},get children(){return n.memo(()=>!!v())()?`Models (${v().modelCount})`:"Refresh models"}})),n.effect(()=>n.setAttribute(H,"data-state",me())),a})()}t.add(N.ComposerPill,{id:"controls",order:-10,show(e){const r=e.screen.composer.model(),o=e.session.id;if(!Oe(r?.providerID)){S.has(o)&&s.untrack(()=>ae(o,""));return}s.untrack(()=>ae(o,r.providerID));const d=e.session.directory,[p]=s.untrack(()=>_(o));z.has(o)&&fe(o,d),s.untrack(()=>ye(o,d));const l=p(),f=l?.mode??"auto",k=!!(l?.cooldownUntil&&l.cooldownUntil>Date.now());l?.starting&&s.untrack(()=>X(o,d));let y=`ACP · ${L[f]}`,h;return l?.busy?(y=`ACP · ${L[f]} · Running`,h="success"):l?.starting?y=`ACP · ${L[f]} · Starting...`:k?(y="ACP · Cooldown",h="warning"):l?.lastError?(y=`ACP · ${L[f]} · Error`,h="danger"):l?.connected&&(y=`ACP · ${L[f]} · Connected`,h="success"),{icon:"brain",label:y,title:"Antigravity ACP",tone:h}},menu:e=>ve(e)});const ne=()=>{const e=t.sessions.current();if(!e||!S.get(e.id)){t.toast.show({title:"Select an Antigravity model first",variant:"error"});return}const r=e.directory??e.location?.directory;return{sessionID:e.id,directory:r}};return t.add(N.Command,()=>({id:"reset",title:"Antigravity ACP: Reset Session",section:"session",slash:{name:"agy-reset"},run:async()=>{const e=ne();if(!e)return;const r=j(e.sessionID),o=await u().resetSession({sessionID:e.sessionID,...M(e.sessionID)},E(e.directory));B(e.sessionID,o,r),t.toast.show({title:"Antigravity ACP session reset",variant:"success"})}})),t.add(N.Command,()=>({id:"reload",title:"Antigravity ACP: Reload Models",section:"model",slash:{name:"agy-reload"},run:async()=>{const e=ne();if(!e)return;const r=await u().reloadModels(M(e.sessionID),E(e.directory));T(e.sessionID,e.directory,!0),t.toast.show({title:"Antigravity models refreshed",description:`${r.modelCount} models for this account`,variant:"success"})}})),()=>{K.clear(),O.clear(),R.clear(),x.clear(),z.clear(),W.clear(),$.clear(),q.clear(),S.clear();for(const e of w.values())clearTimeout(e);w.clear(),P.clear()}}});n.delegateEvents(["click"]);exports.default=Ue;
