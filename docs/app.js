import * as cloud from './firebase.js';
import { getCachedData, putCachedData } from './local-db.js';
import { initPWA, installApp, applyUpdate, isStandalone } from './pwa.js';
import { SYMPTOMS, evaluateSymptoms } from './triage.js';
import { MODEL_CONFIG } from './model-config.js';
import { classifyPlantAI, clearPlantAI } from './plant-ai.js';
import { describePlantHealth } from './plant-health.js';
import { mountFramingEditor } from './image-framing.js';
import { BUNDLED_MODEL_URL, IMPORTED_MODEL_URL, validateModelURL, loadPlantModel, loadPlantModelFromFiles, clearImportedPlantModel, classifyPlant } from './classifier.js';
import { reportHTML, downloadReport } from './report.js';
import { initTheme, renderThemeSwitch } from './theme.js';
import { initExperience, finishSplash, showLoading, updateLoading, hideLoading, loaderHTML } from './experience.js';

initTheme();
initExperience();
document.documentElement.dataset.ecoplantStarted = "true";

const $ = (s, root=document) => root.querySelector(s);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uuid = () => globalThis.crypto?.randomUUID?.() || 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const bytes=new Uint8Array(1);globalThis.crypto.getRandomValues(bytes);const r=bytes[0]%16;return (c==='x'?r:(r&3)|8).toString(16);});
const paths = {
 leaf:'M20 4c-9-1-16 2-16 9a7 7 0 0 0 7 7c7 0 10-7 9-16ZM4 20 15 9M9 15v-5m0 5h5',
 home:'m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
 plants:'M12 21v-9M12 16C4 17 2 12 3 6c7 0 10 3 9 10ZM12 12c-1-6 3-10 9-10 1 6-2 11-9 10Z',
 clock:'M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9ZM12 7v5l3 2',
 user:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a8 8 0 0 1 16 0v2',
 camera:'M8 5 9 3h6l1 2h4a1 1 0 0 1 1 1v13H3V6a1 1 0 0 1 1-1ZM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
 plus:'M12 5v14M5 12h14', right:'m9 5 7 7-7 7', back:'m15 5-7 7 7 7',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
 download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
 sun:'M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
 drop:'M12 2C10 6 5 11 5 15a7 7 0 0 0 14 0c0-4-5-9-7-13Z',
 check:'m5 12 4 4L19 6', info:'M12 11v6m0-10v.1M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
 pin:'M18 9c0 5-6 12-6 12S6 14 6 9a6 6 0 0 1 12 0Zm-4 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
 edit:'m15 4 5 5M4 20l5-1L21 7l-5-5L4 14ZM3 22h18',
 trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
 logout:'M10 4H4v16h6M8 12h13m-5-5 5 5-5 5',
 lock:'M6 10V7a6 6 0 0 1 12 0v3M4 10h16v12H4ZM12 14v4',
 eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
 gallery:'M3 3h18v18H3ZM3 17l5-5 4 4 4-6 5 7M8 7v.1',
 close:'m6 6 12 12M6 18 18 6', help:'M9 8a3 3 0 1 1 5 2c-2 1-2 2-2 4m0 4v.1M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
 spark:'m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3Z', mail:'M3 5h18v14H3Zm0 0 9 8 9-8',
 switch:'M4 8h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4', bell:'M4 17h16l-2-3V8a6 6 0 0 0-12 0v6Zm6 4h4',
 file:'M14 2H5v20h14V7ZM14 2v6h5M8 12h8M8 16h8', arrow:'M4 12h16m-6-6 6 6-6 6'
};
function icon(name, cls=''){ return `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name] || paths.leaf}"/></svg>`; }
const state = {user:null,guest:false,profile:{},plants:[],analyses:[],source:'cloud',dataError:'',scanPhoto:'',scanOriginalPhoto:'',scanSymptoms:[],scanNotes:'',scanPlantId:'',scanMethod:'',scanModelURL:null,scanFromRecord:false,draft:null,plantPhoto:null,profilePhoto:null,model:null};
let unsubscribeData=()=>{}, cameraStream=null, cameraFacing='environment', toastTimer, authResolved=false, modelLoadController=null, scanLoadController=null;
let lastRenderedRoute='';
let cameraRequest=0, guestSessionUID='';
let framingEditor=null, pendingPhotoFraming=false, framingRequest=0;
let photoRequest=0;
const pendingForms=new Set();
const ACCESS_MODE_KEY='ecoplant-access-mode';
function accessMode(){try{return localStorage.getItem(ACCESS_MODE_KEY)||'';}catch{return '';}}
function rememberAccessMode(mode){try{localStorage.setItem(ACCESS_MODE_KEY,mode);}catch{/* The current session remains usable if preferences cannot be stored. */}}
const blankData = () => ({profile:{},plants:[],analyses:[]});
const date = value => { const d=new Date(value||Date.now()); return isNaN(d)?'Data indisponível':new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'short',year:'numeric',timeZone:'America/Sao_Paulo'}).format(d); };
const name = () => state.profile.displayName || state.profile.name || state.user?.displayName || 'Seu jardim';
const firstName = () => name().split(' ')[0];
const currentRoute = () => (location.hash || (state.user?'#home':'#login')).slice(1);
const routePath = () => currentRoute().split('?')[0];
const routeParams = () => new URLSearchParams(currentRoute().split('?')[1] || '');
const findPlant = id => state.plants.find(p => p.id===id);
const sortedAnalyses = () => [...state.analyses].sort((a,b)=>Number(b.date||b.createdAt)-Number(a.date||a.createdAt));
const latest = id => sortedAnalyses().find(a=>a.plantId===id);
const photoSafe = value => typeof value==='string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value) ? value : '';
function avatar(size=''){const photo=photoSafe(state.profile.photo);return `<span class="avatar ${size}">${photo?`<img src="${esc(photo)}" alt="Foto de perfil">`:esc(firstName().slice(0,1).toUpperCase())}</span>`;}
function brand(){return `<a class="brand" href="${state.user?'#home':'#login'}"><img class="brand-logo" src="./assets/ecoplant-logo.png" width="44" height="44" alt="Logo Ecoplant"><span><strong>Ecoplant</strong><small>CUIDAR É OBSERVAR</small></span></a>`;}
function go(hash){if(location.hash===hash)render();else location.hash=hash;}
function toast(message,error=false){const t=$('#toast');t.textContent=message;t.className=`visible${error?' error':''}`;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.className='',error?6500:3600);}
function errorMessage(error){return error?.userMessage || (/^(model|classifier|plant-ai)\//.test(error?.code||'')?error.message:cloud.readableError(error));}
function customModelURL(){return state.model?.source==='files'?IMPORTED_MODEL_URL:state.profile.modelURL||'';}
function activeModelURL(){return customModelURL()||(MODEL_CONFIG.bundledModelAvailable?BUNDLED_MODEL_URL:'');}
function selectedScanMethod(){
 return ['ecoplant','plant-ai','guided','teachable-machine'].includes(state.scanMethod)?state.scanMethod:'plant-ai';
}
function scanModelURL(method=selectedScanMethod()){
 if(method==='ecoplant')return MODEL_CONFIG.bundledModelAvailable?BUNDLED_MODEL_URL:'';
 // null means a new choice; a restored empty/local URL must never use a fallback.
 return method==='teachable-machine'?(state.scanModelURL??customModelURL()):'';
}
function isBundledModelURL(url){try{return url===BUNDLED_MODEL_URL||url===validateModelURL(BUNDLED_MODEL_URL);}catch{return false;}}
function healthyClassForModel(url){
 if(isBundledModelURL(url))return String(MODEL_CONFIG.bundledHealthyClass||'');
 if(url===IMPORTED_MODEL_URL)return state.model?.source==='files'?String(state.model.healthyClass||''):'';
 try{return state.profile.modelURL&&validateModelURL(url)===validateModelURL(state.profile.modelURL)?String(state.profile.healthyClass||''):'';}catch{return '';}
}
function resumeScanRecord(record){
 const result=record.result||{},custom=result.method==='teachable-machine'&&!isBundledModelURL(result.modelURL);
 // Every import uses the same local URL. It cannot identify which file set was
 // used by an older report, even when another model is loaded in this tab.
 const originalURL=String(result.modelURL||'');
 Object.assign(state,{scanPhoto:record.photo,scanOriginalPhoto:record.photo,scanPlantId:findPlant(record.plantId)?record.plantId:'',scanNotes:String(record.notes||'').slice(0,4000),scanSymptoms:Array.isArray(record.symptoms)?[...record.symptoms]:[],scanMethod:result.method==='teachable-machine'?(custom?'teachable-machine':'ecoplant'):result.method,scanModelURL:custom?(originalURL===IMPORTED_MODEL_URL?'':originalURL):null,scanFromRecord:true});
}
function activeModelSource(){return state.model?.source==='files'?'files':state.profile.modelURL?'hosted':MODEL_CONFIG.bundledModelAvailable?'bundled':'none';}
function modelIsReady(){try{return !!state.model&&state.model.modelURL===validateModelURL(activeModelURL());}catch{return false;}}
function syncModelSource(){
 const form=$('#model-form');if(!form)return;
 const source=form.elements.modelSource.value;
 const healthyField=form.elements.healthyClass,previous=form.dataset.healthySource,bundled=source==='bundled';
 if(bundled){if(previous&&previous!=='bundled')form.dataset.customHealthyClass=healthyField.value;healthyField.value=MODEL_CONFIG.bundledHealthyClass||'';}
 else if(previous==='bundled')healthyField.value=form.dataset.customHealthyClass??(source==='files'?(state.model?.source==='files'?state.model.healthyClass||'':''):state.profile.healthyClass||'');
 form.dataset.healthySource=source;healthyField.readOnly=bundled;healthyField.disabled=false;
 healthyField.closest('.field').classList.remove('hidden');
 const help=form.querySelector('[data-healthy-help]');help.classList.remove('hidden');help.textContent=bundled?'Esta classe faz parte da configuração do modelo EcoPlant. Modelos próprios usam a classe saudável que você indicar.':'Informe uma classe que exista no treinamento. A confiança indica a escolha do modelo, não a gravidade de uma doença.';
 for(const panel of form.querySelectorAll('[data-model-source]')){
  const active=panel.dataset.modelSource===source;panel.hidden=!active;
  for(const input of panel.querySelectorAll('input')){input.disabled=!active;input.required=active;}
 }
}
function modelSettingsView(){
 const p=state.profile,requested=routeParams().get('model'),active=activeModelSource(),source=['files','hosted','bundled'].includes(requested)?requested:active==='none'?'files':active,ready=modelIsReady();
 return `<section class="panel form-panel"><div class="eyebrow" style="margin-bottom:10px">INTELIGÊNCIA TREINADA POR VOCÊ</div><h2 class="serif">Teachable Machine</h2>
 <p class="muted" style="font-size:12px;line-height:1.8;margin-bottom:22px">O modelo EcoPlant fica disponível em Analisar planta quando seus arquivos estão publicados. Aqui você também pode conectar um treinamento próprio do Teachable Machine.</p>
 ${!activeModelURL()?'<div class="notice amber" style="margin-bottom:18px"><span>Seu modelo próprio ainda não foi conectado. A IA pronta para usar continua disponível na tela Analisar planta.</span></div>':''}
 <form id="model-form">
  <label class="field" for="model-source">Origem do modelo<select id="model-source" name="modelSource">
   <option value="bundled" ${MODEL_CONFIG.bundledModelAvailable?'':'disabled'} ${source==='bundled'?'selected':''}>Modelo do EcoPlant${MODEL_CONFIG.bundledModelAvailable?'':' — aguardando arquivos'}</option>
   <option value="hosted" ${source==='hosted'?'selected':''}>Link do Teachable Machine</option>
   <option value="files" ${source==='files'?'selected':''}>Arquivos do modelo</option>
  </select></label>
  <div data-model-source="bundled" ${source==='bundled'?'':'hidden'}><div class="notice" style="margin-bottom:18px"><span>Modelo EcoPlant · ${MODEL_CONFIG.bundledLabels?.length||0} classes. Usa o treinamento publicado junto com o aplicativo, com interpretação própria das classes saudáveis e fora da avaliação de saúde.</span></div></div>
  <div data-model-source="hosted" ${source==='hosted'?'':'hidden'}>${field('Link do modelo publicado','modelURL','https://teachablemachine.withgoogle.com/models/SEU_ID/',{type:'url',maxlength:300,value:p.modelURL||''})}</div>
  <div data-model-source="files" ${source==='files'?'':'hidden'}><label class="field" for="model-files">Arquivos exportados do Teachable Machine<input id="model-files" name="modelFiles" type="file" accept=".json,.bin" multiple></label><p class="privacy-note" style="margin-bottom:18px">Descompacte o ZIP e selecione juntos <strong>model.json</strong>, <strong>metadata.json</strong> e todos os arquivos <strong>.bin</strong> dos pesos. Eles são usados somente nesta aba e precisam ser selecionados novamente após recarregar. Não são enviados ao banco de dados.</p></div>
  ${field('Nome exato da classe saudável (opcional)','healthyClass','Ex.: Saudável',{maxlength:200,value:source==='bundled'?MODEL_CONFIG.bundledHealthyClass||'':source==='files'?(state.model?.source==='files'?state.model.healthyClass||'':''):p.healthyClass||'',...(source==='bundled'?{readonly:true}:{})})}
  <p class="privacy-note" data-healthy-help>Informe uma classe que exista no treinamento. A confiança indica a escolha do modelo, não a gravidade de uma doença.</p>
  <div class="form-error" role="alert"></div><button class="btn block" type="submit">${icon('spark')}Carregar e usar modelo</button>
  ${state.model?.source==='files'||p.modelURL?`<button class="link" type="button" data-action="remove-model" style="margin-top:12px">${MODEL_CONFIG.bundledModelAvailable?'Voltar ao modelo do EcoPlant':'Desconectar modelo'}</button>`:''}
  <div id="model-status" class="notice ${ready?'':'hidden'}" role="status" aria-live="polite">${ready?esc('Modelo carregado · '+state.model.labels.length+' classes: '+state.model.labels.slice(0,6).join(', ')+(state.model.labels.length>6?'…':'')):''}</div>
 </form>
 <div class="tips-item" style="margin-top:25px">${icon('camera')}<div><h3>Seu treinamento faz a diferença</h3><p>Inclua diferentes folhas, fundos e iluminações. Separe fotos novas para verificar o desempenho antes de usar os resultados.</p></div></div><a class="link" href="https://teachablemachine.withgoogle.com/train/image" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:16px">Abrir Teachable Machine ↗</a></section>`;
}
function openDialog(title,html){framingRequest++;framingEditor?.dispose();framingEditor=null;const d=$('#dialog');stopCamera();d.innerHTML=`<div class="dialog-head"><h2 id="dialog-title">${esc(title)}</h2><button class="icon-btn" data-action="close-dialog" aria-label="Fechar">${icon('close')}</button></div>${html}`;d.showModal();return d;}
function closeDialog(){framingRequest++;stopCamera();framingEditor?.dispose();framingEditor=null;$('#dialog').close();}
async function openPhotoFraming(){
 const request=++framingRequest,source=photoSafe(state.scanOriginalPhoto||state.scanPhoto),uid=state.user?.uid;
 if(!source)throw scanFailure('Envie uma foto antes de ajustar o enquadramento.','#scan-image-button');
 const image=new Image();await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error('Não foi possível abrir a foto. Envie a imagem novamente.'));image.src=source;});
 if(request!==framingRequest||state.user?.uid!==uid||routePath()!=='scan'||source!==photoSafe(state.scanOriginalPhoto||state.scanPhoto))return;
 framingEditor?.dispose();framingEditor=null;
 const dialog=openDialog('Ajustar enquadramento',`<div class="framing-editor"><p class="dialog-copy">Coloque uma única folha inteira dentro da moldura, mantendo uma pequena margem. Arraste a foto ou use os controles abaixo.</p><canvas width="384" height="384" class="framing-preview" data-framing-preview role="img" aria-label="Prévia do enquadramento da folha"></canvas><label class="framing-control" for="framing-zoom"><span>Ampliação <output data-framing-value="zoom">1,00×</output></span><input id="framing-zoom" data-framing="zoom" type="range" min="1" max="4" step="0.05" value="1"></label><label class="framing-control" for="framing-x">Posição horizontal<input id="framing-x" data-framing="x" type="range" min="0" max="100" step="1" value="50"></label><label class="framing-control" for="framing-y">Posição vertical<input id="framing-y" data-framing="y" type="range" min="0" max="100" step="1" value="50"></label><div class="form-actions"><button type="button" class="btn" data-action="apply-photo-framing">Usar este enquadramento</button><button type="button" class="btn secondary" data-framing-reset>Reiniciar ajuste</button></div><p class="privacy-note" style="margin-top:12px">O recorte será usado apenas na próxima análise. Os relatórios já salvos permanecem com a foto original.</p></div>`);
 framingEditor=mountFramingEditor(dialog,image);
}
function authScreen(view){
 const register=view==='register',recover=view==='recover';
 return `<main class="auth"><aside class="auth-story">${brand()}<h2 class="serif">Um olhar atento.<br>Uma planta <i>mais saudável.</i></h2><p>Fotografe, descubra os sinais e acompanhe cada nova folha do seu jardim.</p><img src="./assets/garden.svg" alt="Ilustração botânica de uma planta em vaso"><footer><span>TECNOLOGIA A SERVIÇO DO VERDE</span><span>01 / SEU JARDIM COMEÇA AQUI</span></footer></aside><section class="auth-panel"><div class="auth-tools">${renderThemeSwitch()}<button class="auth-install btn secondary small" data-action="install" aria-label="Instalar Ecoplant">${icon('download')} Instalar Ecoplant</button></div><div class="auth-inner"><div class="eyebrow">${recover?'VAMOS RECUPERAR SEU ACESSO':register?'CULTIVE NOVOS HÁBITOS':'BEM-VINDO AO SEU JARDIM'}</div><h1 class="serif">${recover?'Esqueceu a senha?':register?'Crie sua conta.':'Bom te ver de novo.'}</h1><p class="intro">${recover?'Informe seu e-mail para receber o link de recuperação.':register?'Um espaço para suas plantas e para tudo o que você aprende com elas.':'Entre para acompanhar suas plantas, do primeiro registro à próxima folha.'}</p>${!register&&!recover?`<section class="auth-quick-start" aria-label="Começar sem conta"><button class="btn block" type="button" data-action="guest" data-destination="#scan">${icon('camera')}Analisar uma planta sem conta</button><p>Envie uma foto e receba o relatório. Seus registros ficam neste aparelho.</p></section>`:''}<form id="auth-form" data-view="${esc(view)}">${register?field('Nome completo','name','Seu nome',{required:true,maxlength:120,autocomplete:'name'}):''}${field('E-mail','email','voce@exemplo.com',{type:'email',required:true,autocomplete:'email'})}${recover?'':passwordField('Senha','password',register?'Crie uma senha com 8 ou mais caracteres':'Sua senha',register?'new-password':'current-password',register?8:1)}${register?passwordField('Confirmar senha','confirm','Repita a senha','new-password',8):''}${!recover?`<div class="auth-options"><label class="checkbox"><input type="checkbox" name="remember" checked>Manter conectado</label>${!register?'<a class="link" href="#recover">Esqueci minha senha</a>':''}</div>`:''}<div class="form-error" role="alert"></div><button class="btn block" type="submit">${icon(recover?'mail':register?'user':'arrow')}${recover?'Enviar link':register?'Criar conta':'Entrar'}</button></form>${!recover?`<div class="divider">OU CONTINUE COM</div><button class="btn secondary block" data-action="google"><span class="google-g" aria-hidden="true">G</span>Continuar com Google</button>`:''}<p class="auth-switch">${recover?'<a href="#login">Voltar ao login</a>':register?'Já tem uma conta? <a href="#login">Entrar</a>':'Novo por aqui? <a href="#register">Criar uma conta</a>'}</p><div class="guest-link"><button class="link" data-action="guest">Continuar neste aparelho</button><small>Sem conta, os dados ficam apenas neste dispositivo.</small></div>${register?'<p class="privacy-note" style="margin-top:20px">Ao criar a conta, você permite guardar seu perfil e seus registros de plantas. Suas fotos ficam acessíveis à sua própria conta.</p>':''}</div></section></main>`;
}
function field(label,id,placeholder='',opts={}){const value=opts.value??'';const attrs=Object.entries(opts).filter(([k])=>k!=='value'&&k!=='type').map(([k,v])=>v===true?esc(k):`${esc(k)}="${esc(v)}"`).join(' ');return `<label class="field" for="${esc(id)}">${esc(label)}<input id="${esc(id)}" name="${esc(id)}" type="${esc(opts.type||'text')}" placeholder="${esc(placeholder)}" value="${esc(value)}" ${attrs}></label>`;}
function passwordField(label,id,placeholder,autocomplete,min){return `<label class="field" for="${id}">${label}<span class="password-field"><input id="${id}" name="${id}" type="password" placeholder="${esc(placeholder)}" autocomplete="${autocomplete}" required minlength="${min}" maxlength="128"><button type="button" data-action="toggle-password" data-target="${id}" aria-label="Mostrar senha">${icon('eye')}</button></span></label>`;}
function navLink(href,label,ico,active){return `<a class="nav-link ${active?'active':''}" href="${href}">${icon(ico)}${label}${href==='#plants'&&state.plants.length?`<span class="nav-count">${state.plants.length}</span>`:''}</a>`;}
function shell(content,active='home',title='Visão geral'){
 const local=state.guest,offline=navigator.onLine===false;
 return `<div class="shell"><aside class="sidebar">${brand()}<div class="eyebrow">MEU JARDIM</div><nav>${navLink('#home','Visão geral','home',active==='home')}${navLink('#plants','Minhas plantas','plants',active==='plants')}${navLink('#history','Histórico','clock',active==='history')}${navLink('#profile','Meu perfil','user',active==='profile')}${navLink('#guide','Como usar','help',active==='guide')}</nav><div class="sidebar-bottom"><div class="install-tile">${icon('download')}<h3>Seu jardim, com você.</h3><p>${isStandalone()?'O Ecoplant já está instalado neste aparelho.':'Instale o Ecoplant na tela inicial e fique mais perto das suas plantas.'}</p><button class="btn secondary small" data-action="install">${isStandalone()?'Sobre a instalação':'Instalar aplicativo'}</button></div><a href="#profile" class="sidebar-user">${avatar()}<span><strong>${esc(name())}</strong><small>${local?'Dados neste aparelho':'Minha conta Ecoplant'}</small></span></a></div></aside><header class="topbar"><div class="breadcrumb">${icon('home')} Meu jardim <span>/</span><span>${esc(title)}</span></div><a href="#home" class="mobile-brand"><img class="mobile-logo" src="./assets/ecoplant-logo.png" width="36" height="36" alt="Logo Ecoplant"><strong>Ecoplant</strong></a><div class="topbar-right">${renderThemeSwitch()}<span class="date">${date(Date.now())}</span><span class="status-pill ${local||offline?'local':''}"><span class="status-dot"></span>${offline?'Sem conexão':local?'Neste aparelho':state.dataError?'Sincronização pendente':state.source==='cache'?'Última sincronização':'Minha conta'}</span><a href="#profile" aria-label="Meu perfil">${avatar()}</a></div></header><main class="content">${state.dataError?`<div class="notice amber app-banner">${icon('info')}<span>${esc(state.dataError)} <button class="link" data-action="retry-sync">Tentar novamente</button></span></div>`:''}${offline?`<div class="notice app-banner">${icon('info')}<span>Você está offline. Os últimos registros consultados continuam disponíveis.${state.guest?'':' Reconecte para salvar na sua conta.'}</span></div>`:''}${content}<div class="footer-caption">ECOPLANT 1.3.1 · CADA FOLHA CONTA UMA HISTÓRIA</div></main><nav class="mobile-nav" aria-label="Navegação principal"><a href="#home" class="${active==='home'?'active':''}">${icon('home')}Início</a><a href="#plants" class="${active==='plants'?'active':''}">${icon('plants')}Plantas</a><a href="#scan" class="scan-nav" aria-label="Fotografar planta">${icon('camera')}</a><a href="#history" class="${active==='history'?'active':''}">${icon('clock')}Histórico</a><a href="#profile" class="${active==='profile'?'active':''}">${icon('user')}Perfil</a></nav></div>`;
}
function heading(eyebrow,title,description='',action=''){return `<div class="page-head"><div><div class="eyebrow">${esc(eyebrow)}</div><h1 class="serif">${esc(title)}</h1>${description?`<p>${esc(description)}</p>`:''}</div>${action}</div>`;}
function empty(ico,title,copy,href,label){return `<div class="empty-state"><span class="empty-icon">${icon(ico)}</span><h3>${esc(title)}</h3><p>${esc(copy)}</p>${href?`<a class="btn secondary small" href="${esc(href)}">${icon('plus')}${esc(label)}</a>`:''}</div>`;}
function healthBadge(result, fallback='Sem análise por IA'){
 const health=describePlantHealth(result),assessed=health.status!=='unassessed';
 return `<span class="health-badge health-${assessed?health.tone:'neutral'}">${icon(health.status==='healthy'?'check':health.status==='disease'||health.status==='pest'?'info':'help')}${esc(assessed?health.shortLabel:fallback)}</span>`;
}
function plantHealthPanel(record){
 if(!record)return '';
 const health=describePlantHealth(record.result);
 if(health.status==='unassessed')return '';
 return `<section class="plant-health-panel health-${health.tone}" aria-label="Resultado da última foto"><div class="eyebrow">ÚLTIMA FOTO ANALISADA · ${date(record.date||record.createdAt)}</div>${healthBadge(record.result)}<h3>${esc(health.title)}</h3>${health.condition&&health.status!=='healthy'?`<p class="health-condition"><strong>${health.status==='pest'?'Possível praga':'Possível doença'}:</strong> ${esc(health.condition)}</p>`:''}<p>${esc(health.summary)}</p><a class="link" href="#report/${esc(record.id)}">Ver relatório completo ${icon('right')}</a></section>`;
}
function plantCard(p){const photo=photoSafe(p.photo),last=latest(p.id);return `<article class="plant-card" data-plant-search="${esc((p.name+' '+(p.species||'')+' '+(p.location||'')).toLocaleLowerCase('pt-BR'))}"><a href="#plant/${esc(p.id)}">${photo?`<img class="plant-photo" src="${esc(photo)}" alt="${esc(p.name)}" loading="lazy">`:'<div class="plant-placeholder"><img src="./assets/garden.svg" alt="Ilustração de planta"></div>'}<div class="plant-body"><h3>${esc(p.name)}</h3><p class="species">${esc(p.species||'Espécie não informada')}</p><div class="plant-meta"><span>${icon('pin')}${esc(p.location||'Meu jardim')}</span>${healthBadge(last?.result,last?(last.result?.method==='teachable-machine'?'Modelo personalizado':'Registro sem IA'):'Ainda não avaliada')}</div>${last?`<p class="health-date">Última foto · ${date(last.date||last.createdAt)}</p>`:''}</div></a></article>`;}
function recordCard(a){
 const p=findPlant(a.plantId),photo=photoSafe(a.photo),health=describePlantHealth(a.result),assessed=health.status!=='unassessed';
 const label=assessed?(health.status==='inconclusive'?health.title:[health.crop,health.condition].filter(Boolean).join(' · ')||health.title):(a.result?.method==='teachable-machine'&&a.result?.title!=='Análise inconclusiva'?a.result?.topClass||a.result?.title:a.result?.title||a.result?.topClass)||'Registro de observação';
 return `<a class="record" href="#report/${esc(a.id)}">${photo?`<img class="record-thumb" src="${esc(photo)}" alt="Foto do registro" loading="lazy">`:`<span class="record-thumb">${icon('leaf')}</span>`}<div class="record-info">${assessed?healthBadge(a.result):''}<h3>${esc(label)}</h3><p>${esc(p?.name||'Planta da foto')} · ${a.result?.method==='plant-ai'?'Análise por IA':a.result?.method==='teachable-machine'?'Teachable Machine':'Relatório de observação'}</p><time>${date(a.date||a.createdAt)}</time></div>${icon('right')}</a>`;
}
function followUpReminder(){if(state.profile.reminders===false)return '';const plant=state.plants.find(p=>{const record=latest(p.id);return record&&Date.now()-Number(record.date||record.createdAt)>3*24*60*60*1000;});return plant?`<div class="notice app-banner">${icon('clock')}<span>Que tal observar ${esc(plant.name)} novamente? Seu último registro tem mais de três dias. <a class="link" href="#scan?plant=${esc(plant.id)}">Fazer um novo registro</a></span></div>`:'';}
function home(){const now=new Date().getHours(),greeting=now<12?'Bom dia':now<18?'Boa tarde':'Boa noite';const recent=sortedAnalyses().slice(0,3);return shell(`${heading('UM NOVO DIA PARA CULTIVAR',['Meu jardim','Seu jardim'].includes(name())?'Bem-vindo ao seu jardim.':`${greeting}, ${firstName()}.`,'Que tal observar suas plantas hoje?',`<a class="btn" href="#plant/new">${icon('plus')}Nova planta</a>`)}${followUpReminder()}<section class="hero"><div class="hero-text"><div class="eyebrow">${icon('spark')} UM OLHAR MAIS DE PERTO</div><h2 class="serif">Sua planta tem<br>algo a contar.</h2><p>Veja se a folha tem aparência saudável ou sinais de possíveis doenças e pragas.</p><a href="#scan" class="btn">${icon('camera')}Analisar minha planta</a></div><img class="hero-image" src="./assets/garden.svg" alt="Planta em vaso com folhas verdes"><span class="hero-tag">Cuidar começa por observar</span></section><div class="stats"><div class="stat"><span class="stat-icon">${icon('plants')}</span><div><strong>${state.plants.length}</strong><p>Plantas no jardim</p></div></div><div class="stat"><span class="stat-icon">${icon('file')}</span><div><strong>${state.analyses.length}</strong><p>Registros salvos</p></div></div><div class="stat"><span class="stat-icon">${icon('camera')}</span><div><strong>${new Set(state.analyses.map(a=>a.plantId).filter(Boolean)).size}</strong><p>Em acompanhamento</p></div></div></div><div class="home-grid"><section><div class="section-head"><h2>Seu pequeno jardim</h2><a class="link" href="#plants">Ver todas</a></div>${state.plants.length?`<div class="plant-grid">${state.plants.slice(0,2).map(plantCard).join('')}</div>`:`<div class="panel">${empty('plants','O primeiro broto é seu.','Adicione uma planta para guardar fotos, observações e relatórios.','#plant/new','Adicionar primeira planta')}</div>`}</section><section><div class="section-head"><h2>Para observar melhor</h2><a class="link" href="#guide">Como funciona</a></div><div class="panel"><div class="tips-item">${icon('sun')}<div><h3>Boa luz faz a diferença</h3><p>Prefira iluminação natural e evite sombras sobre a folha.</p></div></div><div class="tips-item">${icon('camera')}<div><h3>Uma folha por vez</h3><p>Mostre os detalhes e mantenha a câmera firme e próxima.</p></div></div><div class="tips-item">${icon('clock')}<div><h3>Observe ao longo dos dias</h3><p>Use fotos com o mesmo enquadramento para comparar os registros.</p></div></div></div></section></div>${recent.length?`<section style="margin-top:30px"><div class="section-head"><h2>Últimos registros</h2><a href="#history" class="link">Ver histórico</a></div><div class="timeline">${recent.map(recordCard).join('')}</div></section>`:''}`);}
function plantsView(){return shell(`${heading('CADA PLANTA, UMA HISTÓRIA','Minhas plantas','Um espaço para conhecer e cuidar do seu jardim.',`<a class="btn" href="#plant/new">${icon('plus')}Adicionar planta</a>`)}${state.plants.length?`<div class="toolbar"><label class="search">${icon('search')}<input data-search placeholder="Buscar por nome, espécie ou local" aria-label="Buscar plantas"></label><span>${state.plants.length} planta${state.plants.length>1?'s':''} no jardim</span></div><div class="plant-grid">${state.plants.map(plantCard).join('')}</div><p id="search-empty" class="muted hidden" style="padding:30px;text-align:center;font-size:12px">Nenhuma planta encontrada.</p>`:`<div class="panel">${empty('plants','Seu jardim começa aqui','Dê um nome à sua planta e adicione a primeira foto.','#plant/new','Cadastrar uma planta')}</div>`}`,'plants','Minhas plantas');}
function plantForm(id){const p=id?findPlant(id):null;if(id&&!p)return missing();const photo=state.plantPhoto??p?.photo;return shell(`${heading('UM NOVO CAPÍTULO NO JARDIM',p?'Editar planta':'Nova planta','Guarde os detalhes que tornam essa planta única.')}<div class="form-layout"><section class="panel form-panel"><form id="plant-form" data-id="${esc(id||'')}"><label class="upload-box ${photoSafe(photo)?'has-photo':''}" for="plant-photo-input">${photoSafe(photo)?`<img src="${esc(photo)}" alt="Foto da planta"><span class="upload-label">Trocar foto</span>`:`${icon('camera')}<span><h3>Adicionar uma foto</h3><p>Uma boa foto ajuda a acompanhar a evolução.</p></span>`}<input id="plant-photo-input" type="file" accept="image/*" data-upload="plant" hidden></label><div class="photo-controls"><button id="plant-image-button" type="button" class="btn secondary" data-action="choose-photo" data-target="plant-photo-input">${icon('gallery')}${photoSafe(photo)?'Trocar imagem':'Enviar imagem'}</button></div><p class="privacy-note" style="margin:10px 0 18px">Escolha uma imagem do computador ou da galeria do celular. JPG, PNG ou WebP, até 15 MB. A foto será gravada ao salvar a planta.</p>${photoSafe(photo)?'<button type="button" class="link" data-action="remove-plant-photo">Remover foto</button>':''}${field('Nome da planta','plant-name','Ex.: Meu tomateiro',{required:true,maxlength:120,value:p?.name})}<div class="form-grid">${field('Espécie (opcional)','species','Ex.: Solanum lycopersicum',{maxlength:180,value:p?.species})}${field('Local de cultivo (opcional)','location','Ex.: Horta de casa',{maxlength:180,value:p?.location})}</div><label class="field">Observações (opcional)<textarea name="notes" maxlength="4000" placeholder="Anote os detalhes da sua planta">${esc(p?.notes||'')}</textarea></label><div class="form-error" role="alert"></div><div class="form-actions"><button type="submit" class="btn">${icon('check')}Salvar planta</button><a class="btn secondary" href="${p?'#plant/'+esc(p.id):'#plants'}">Cancelar</a></div></form></section><aside class="info-aside"><img src="./assets/garden.svg" alt="Ilustração botânica"><div class="eyebrow">PRIMEIRO, CONHECER</div><h3>Cada detalhe importa.</h3><p>Registre o local, a espécie e as mudanças que você percebe. Seu histórico ajuda a acompanhar o desenvolvimento da planta.</p></aside></div>`,'plants',p?'Editar planta':'Cadastrar planta');}
function plantDetail(id){const p=findPlant(id);if(!p)return missing();const records=sortedAnalyses().filter(a=>a.plantId===id);const photo=photoSafe(p.photo);return shell(`${heading(p.species||'MEU JARDIM',p.name,p.location||'Sua planta no Ecoplant',`<a class="btn secondary small" href="#plant/${esc(id)}/edit">${icon('edit')}Editar</a>`)}<div class="detail-layout"><section><div class="detail-photo ${photo?'':'placeholder'}"><img src="${photo?esc(photo):'./assets/garden.svg'}" alt="${esc(p.name)}"></div><div class="detail-info"><span class="badge">${icon('plants')}${records.length} registro${records.length===1?'':'s'}</span><dl><dt>No jardim desde</dt><dd>${date(p.createdAt)}</dd><dt>Local</dt><dd>${esc(p.location||'Não informado')}</dd><dt>Espécie</dt><dd>${esc(p.species||'Não informada')}</dd></dl>${p.notes?`<p class="detail-notes">${esc(p.notes)}</p>`:''}<button class="link" data-action="delete-plant" data-id="${esc(id)}" style="margin-top:25px;color:var(--red)">Excluir planta e registros</button></div></section><section>${plantHealthPanel(records[0])}<div class="section-head"><h2>Uma folha de cada vez</h2></div>${photo?`<button class="btn block" type="button" data-action="analyze-plant-photo" data-id="${esc(id)}">${icon('spark')}Gerar relatório com esta foto</button>`:''}<button class="btn ${photo?'secondary':''} block" style="margin-top:10px" type="button" data-action="new-plant-analysis" data-id="${esc(id)}">${icon('camera')}Analisar uma nova foto</button><div class="section-head" style="margin-top:27px"><h2>Histórico da planta</h2>${records.length>1?`<button class="link" data-action="compare" data-id="${esc(id)}">Comparar fotos</button>`:''}</div>${records.length?`<div class="timeline">${records.map(recordCard).join('')}</div>`:`<div class="panel">${empty('clock','Ainda sem registros','Fotografe uma folha para começar o acompanhamento.','','')}</div>`}</section></div>`,'plants',p.name);}
function historyView(){return shell(`${heading('O TEMPO TAMBÉM CUIDA','Histórico','Confira o resultado de cada foto e acompanhe possíveis mudanças.',`<a class="btn" href="#scan">${icon('camera')}Novo registro</a>`)}${state.analyses.length?`<div class="toolbar history-toolbar"><label class="field">Filtrar por planta<select id="history-filter"><option value="">Todas as plantas</option>${state.plants.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></label><label class="field">Filtrar por resultado<select id="history-health-filter"><option value="">Todos os resultados</option><option value="healthy">Aparência saudável</option><option value="disease">Possível doença</option><option value="pest">Possível praga</option><option value="inconclusive">Inconclusivo</option><option value="unassessed">Outros registros</option></select></label><span>${state.analyses.length} registros salvos</span></div><div class="timeline">${sortedAnalyses().map(a=>`<div data-record-plant="${esc(a.plantId||'')}" data-record-health="${describePlantHealth(a.result).status}">${recordCard(a)}</div>`).join('')}</div><p id="history-empty" class="muted" hidden>Nenhum registro corresponde aos filtros escolhidos.</p>`:`<div class="panel">${empty('clock','A história ainda vai começar','Seus registros e relatórios aparecerão aqui após a primeira avaliação.','#scan','Analisar uma folha')}</div>`}`,'history','Histórico');}
function filterHistory(){
 const plant=$('#history-filter')?.value||'',health=$('#history-health-filter')?.value||'';
 let visible=0;
 for(const row of document.querySelectorAll('[data-record-plant]')){row.hidden=!!((plant&&row.dataset.recordPlant!==plant)||(health&&row.dataset.recordHealth!==health));if(!row.hidden)visible++;}
 const empty=$('#history-empty');if(empty)empty.hidden=visible>0;
}
function customScanModelNote(){
 const url=scanModelURL('teachable-machine');
 if(state.scanFromRecord&&state.scanModelURL==='')return 'Para repetir este relatório, selecione novamente os arquivos do modelo original em Meu perfil. O modelo já carregado nesta aba não será usado automaticamente. <a class="link" href="#profile?model=files">Selecionar arquivos originais</a>';
 return `${state.scanModelURL!=null?'Esta tentativa mantém a origem do modelo do relatório.':'Usa as classes do treinamento que você conectou no perfil.'} ${url===IMPORTED_MODEL_URL&&state.model?.source!=='files'?'Os arquivos importados não estão mais nesta aba. Selecione os arquivos do mesmo modelo novamente.':url?'O modelo será carregado antes da análise.':'Conecte o modelo em Meu perfil antes de continuar.'} <a class="link" href="#profile?model=files">Conectar meu modelo</a>`;
}
function scanView(){
 const requested=state.scanPlantId||routeParams().get('plant')||'',chosen=findPlant(requested)?requested:'',hasTM=!!scanModelURL('teachable-machine');
 const method=selectedScanMethod();
 const photo=photoSafe(state.scanPhoto);
 return shell(`${heading('IDENTIFICAÇÃO E SAÚDE','Qual é a planta e como ela está?','Envie uma foto de uma folha. Veja a planta provável e se ela tem aparência saudável ou sinais de doença.')}<div class="scan-layout"><section>
  <div class="scan-step">01 / A FOTO DA FOLHA</div><div class="scan-photo">${photo?`<img src="${esc(photo)}" alt="Folha selecionada para avaliação">`:`<div class="scan-placeholder">${icon('camera')}<h3>Vamos observar uma folha?</h3><p>Fotografe uma única folha, com boa luz e fundo simples.</p></div>`}</div>
  <div class="photo-controls"><button class="btn" data-action="open-camera">${icon('camera')}Abrir câmera</button><button id="scan-image-button" type="button" class="btn secondary" data-action="choose-photo" data-target="scan-photo-input">${icon('gallery')}${photo?'Trocar imagem':'Enviar imagem'}</button><input id="scan-photo-input" type="file" accept="image/*" data-upload="scan" hidden></div>
  ${photo?`<div class="photo-controls framing-actions"><button type="button" class="btn secondary" data-action="frame-photo">${icon('edit')}Ajustar enquadramento</button>${state.scanOriginalPhoto&&state.scanOriginalPhoto!==photo?'<button type="button" class="link" data-action="restore-scan-photo">Restaurar foto original</button>':''}</div><p class="privacy-note">A folha precisa aparecer inteira e próxima. Se houver muito fundo ou outras folhas, ajuste o enquadramento antes de analisar.</p>`:''}
  <input type="file" id="camera-fallback" accept="image/*" capture="environment" data-upload="scan" hidden>
  <p class="privacy-note" style="margin:12px 0">Escolha uma imagem do computador ou da galeria do celular. JPG, PNG ou WebP, até 15 MB.</p>
  <div id="scan-ready" class="notice ${photo?'':'hidden'}" role="status" aria-live="polite">${icon('check')}<span>Foto pronta. Confira o enquadramento e o modelo escolhido antes de gerar o relatório.</span></div>
  <div class="notice" style="margin-top:14px">${icon('info')}<span>A análise por IA acontece neste navegador. A foto só é gravada no histórico quando você salva o relatório.</span></div>
 </section><section class="panel scan-panel"><div class="scan-step">02 / GERAR SEU RELATÓRIO</div>
 <form id="scan-form" novalidate>
  <label class="field">Vincular a uma planta (opcional)<select name="plantId"><option value="" ${chosen?'':'selected'}>Somente esta foto</option>${state.plants.map(p=>`<option value="${esc(p.id)}" ${p.id===chosen?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label>
  <label class="field">Como deseja gerar o relatório?<select name="method" id="analysis-method">
   <option value="plant-ai" ${method==='plant-ai'?'selected':''}>Análise completa — espécie e saúde</option>
   <option value="ecoplant" ${MODEL_CONFIG.bundledModelAvailable||method==='ecoplant'?'':'disabled'} ${method==='ecoplant'?'selected':''}>Treinamento do projeto — ${MODEL_CONFIG.bundledLabels?.length||10} classes${MODEL_CONFIG.bundledModelAvailable?'':' — indisponível'}</option>
   <option value="teachable-machine" ${hasTM||method==='teachable-machine'?'':'disabled'} ${method==='teachable-machine'?'selected':''}>Meu modelo do Teachable Machine${hasTM?'':' — conectar no perfil'}</option>
   <option value="guided" ${method==='guided'?'selected':''}>Relatório de observação — sem IA</option>
  </select></label>
  <div class="notice scan-method-note" data-scan-method="ecoplant" ${method==='ecoplant'?'':'hidden'}><span><strong>Treinamento do projeto — ${MODEL_CONFIG.bundledLabels?.length||10} classes.</strong> Usa as imagens fornecidas ao projeto. Este treinamento apresentou erros em fotos de teste e deve ser usado para comparação e revisão. ${Array.isArray(MODEL_CONFIG.bundledLabels)&&MODEL_CONFIG.bundledLabels.length?`Classes: ${esc(MODEL_CONFIG.bundledLabels.join(', '))}. `:''}A identificação da espécie é consultada separadamente na IA de 14 culturas. Para começar, prefira Análise completa — espécie e saúde.</span></div>
  <div class="health-explainer scan-method-note" data-scan-method="plant-ai" ${method==='plant-ai'?'':'hidden'}><strong>Identificação da planta + saúde da folha</strong><ul><li><span class="health-badge health-healthy">${icon('check')}Aparência saudável</span></li><li><span class="health-badge health-danger">${icon('info')}Possível doença ou praga</span></li><li><span class="health-badge health-neutral">${icon('help')}Resultado incerto</span></li></ul><p>Mostra a planta provável, sua referência botânica, o estado da folha e os próximos cuidados. A identificação da planta continua visível mesmo quando a doença não pode ser definida.</p><p class="scan-crops"><strong>Culturas atendidas:</strong> tomate, batata, milho, maçã, uva, pimentão, morango, pêssego, cereja, laranja, abóbora, soja, mirtilo e framboesa.</p><small>Algumas classes representam grupos de espécies. Plantas fora dessa lista podem ficar sem identificação. Primeiro uso: download de cerca de 24 MB; as próximas análises reutilizam os arquivos.</small></div>
  <div class="notice scan-method-note" data-scan-method="guided" ${method==='guided'?'':'hidden'}><span>Gera um registro com sua foto e observações. Os sinais são opcionais; a imagem não é interpretada por IA neste modo.</span></div>
  <div class="notice scan-method-note" data-scan-method="teachable-machine" ${method==='teachable-machine'?'':'hidden'}><span data-custom-model-note>${customScanModelNote()}</span></div>
  <details class="scan-details"><summary>Sinais que observei (opcional)</summary><div class="symptom-grid">${SYMPTOMS.map(x=>`<label class="symptom"><input type="checkbox" name="symptom" value="${esc(x.id)}" ${state.scanSymptoms.includes(x.id)?'checked':''}>${esc(x.label)}</label>`).join('')}</div></details>
  <label class="field">Suas observações (opcional)<textarea name="notes" maxlength="4000" placeholder="Quando os sinais apareceram? O que mudou nos cuidados?">${esc(state.scanNotes)}</textarea></label>
  <div class="form-error scan-error" role="alert" tabindex="-1"></div>
  <button id="scan-submit" class="btn block" type="submit">${icon('spark')}${scanSubmitLabel(method)}</button>
  <button class="btn secondary block" type="button" data-action="observation-report" style="margin-top:10px" ${method==='guided'?'hidden':''}>${icon('file')}Gerar relatório sem IA</button>
  <div id="model-recovery" class="form-actions hidden" style="margin-top:14px"><button class="link" type="button" data-action="retry-analysis">Tentar a análise novamente</button><a class="link" href="#profile?model=files" data-tm-recovery>Conectar meu modelo</a></div>
  <p class="privacy-note" style="margin-top:14px">O relatório abre nesta tela, com opções de salvar no histórico e imprimir em PDF. A IA é uma avaliação preliminar e pode errar.</p>
  <details class="scan-details"><summary>Sobre a IA e os modelos</summary><p>O Modelo EcoPlant compara a foto com as classes do treinamento publicado para este aplicativo. As classes saudáveis e fora da avaliação de saúde têm interpretação definida nesse treinamento. Um modelo próprio usa apenas suas próprias classes e configurações.</p><p>A análise completa usa DINOv2 treinado no PlantVillage: maçã, mirtilo, cereja, milho, uva, laranja, pêssego, pimentão, batata, framboesa, soja, abóbora, morango e tomate. As imagens de treinamento mostram folhas isoladas; fotos de campo podem ter desempenho menor. Mirtilo, framboesa e soja têm apenas exemplos saudáveis no treinamento. Laranja e abóbora não têm classe saudável. A avaliação não cobre todas as doenças de cada cultura.</p><p>Modelo geral de Rodayna Emad Mohamed, licença CC BY-SA 4.0. <a class="link" href="https://huggingface.co/rodynaemad/plant-disease-dinov2-small" target="_blank" rel="noopener noreferrer">Ver modelo e limitações ↗</a></p><a class="link" href="#profile?model=files">Conectar meu próprio Teachable Machine</a></details>
 </form></section></div>`,'scan','Analisar planta');
}
function scanSubmitLabel(method){return method==='guided'?'Gerar relatório de observação':method==='ecoplant'?'Comparar com o treinamento do projeto':method==='teachable-machine'?'Analisar com meu modelo e gerar relatório':'Identificar planta e avaliar saúde';}
function syncScanForm(){
 const form=$('#scan-form');if(!form)return;
 const method=form.elements.method.value;
 for(const note of form.querySelectorAll('[data-scan-method]'))note.hidden=note.dataset.scanMethod!==method;
 const customNote=form.querySelector('[data-custom-model-note]');if(customNote)customNote.innerHTML=customScanModelNote();
 const button=$('#scan-submit');if(button&&!pendingForms.has('scan-form'))button.innerHTML=icon(method==='guided'?'file':'spark')+scanSubmitLabel(method);
 const observation=form.querySelector('[data-action="observation-report"]');if(observation)observation.hidden=method==='guided';
}
function draftKey(uid=state.user?.uid){return uid?'ecoplant-report-draft:'+uid:'';}
function rememberDraft(){try{const key=draftKey();if(key&&state.draft)sessionStorage.setItem(key,JSON.stringify({version:1,record:state.draft}));}catch{/* A blocked storage must not prevent the visible report. */}}
function forgetDraft(){try{const key=draftKey();if(key)sessionStorage.removeItem(key);}catch{}}
function restoreDraft(uid){
 try{const raw=sessionStorage.getItem(draftKey(uid));if(!raw||raw.length>500000)return;const saved=JSON.parse(raw),record=saved.record;
  if(saved.version!==1||!record||typeof record.id!=='string'||!photoSafe(record.photo)||!['plant-ai','guided','teachable-machine'].includes(record.result?.method))return;
  // Restoring a saved report must not make its former method the default for a
  // new photo. The explicit retry action restores the photo and model together.
  state.draft=record;
 }catch{/* Ignore an invalid draft and keep the rest of the application available. */}
}
function scanFailure(message,field){return Object.assign(new Error(message),{userMessage:message,field});}
async function generateScanReport(data,onProgress,signal){
 const photo=photoSafe(state.scanPhoto),plantId=String(data.get('plantId')||''),method=String(data.get('method')||'');
 if(!photo)throw scanFailure('Envie uma foto da folha antes de gerar o relatório.','#scan-image-button');
 if(plantId&&!findPlant(plantId))throw scanFailure('Escolha uma planta disponível ou use Somente esta foto.','[name="plantId"]');
 const notes=String(data.get('notes')||'').trim();if(notes.length>4000)throw scanFailure('Use até 4.000 caracteres nas observações.','[name="notes"]');
 const symptoms=data.getAll('symptom').filter(value=>SYMPTOMS.some(item=>item.id===value));
 let result;
 if(method==='guided')result=evaluateSymptoms(symptoms);
 else if(method==='plant-ai'||method==='teachable-machine'||method==='ecoplant'){
  const image=new Image();await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(scanFailure('Não foi possível abrir esta foto. Selecione outra imagem.','#scan-image-button'));image.src=photo;});
  if(signal.aborted)throw Object.assign(new Error('Análise cancelada.'),{name:'AbortError'});
  if(method==='plant-ai')result=await classifyPlantAI(image,onProgress,{signal});
  else{
   const url=scanModelURL(method),healthyClass=healthyClassForModel(url),bundled=method==='ecoplant';
   if(!url)throw scanFailure(bundled?'O modelo EcoPlant está indisponível nesta versão. Escolha outro método ou tente atualizar o aplicativo.':'O modelo desta análise não está conectado. Selecione seus arquivos ou link no perfil; o aplicativo não troca de modelo automaticamente.','#analysis-method');
   result=await classifyPlant(image,url,onProgress,{signal});
   if(result.severity!=='inconclusive'&&result.title!=='Análise inconclusiva'){
    const selected=healthyClass&&Array.isArray(result.modelLabels)&&result.modelLabels.includes(healthyClass);
    const healthy=Boolean(selected&&result.topClass===healthyClass);
    const neutral=bundled&&Array.isArray(MODEL_CONFIG.bundledNeutralClasses)&&MODEL_CONFIG.bundledNeutralClasses.includes(result.topClass);
    result={...result,title:neutral?'Classe fora da avaliação de saúde':healthy?'Classe saudável no modelo':'Classe identificada pelo modelo',summary:neutral?`O modelo escolheu “${result.topClass}”, uma classe que não recebe avaliação de saúde no EcoPlant. Este resultado não indica doença nem confirma uma planta saudável. Confira se a foto mostra uma folha natural e, se necessário, envie outra imagem.`:healthy?`O modelo escolheu “${result.topClass}”, a classe saudável selecionada para esta análise. A pontuação descreve a escolha do modelo e não confirma a saúde de toda a planta.`:`O modelo escolheu “${result.topClass}” entre as classes disponíveis.${selected?` A classe saudável selecionada nesta análise foi “${healthyClass}”.`:''} A classificação depende das imagens usadas no treinamento e não confirma um diagnóstico.`};
   }
   if(bundled){
    // Species comes from its own measured model. A failed optional lookup must
    // never discard a completed project-model classification or become healthy.
    try{
     const speciesResult=await classifyPlantAI(image,(message,stage)=>onProgress?.('Identificando a planta: '+message,stage),{signal});
     if(Array.isArray(speciesResult.possibilities))result={...result,possibilities:speciesResult.possibilities.slice(0,3)};
    }catch(error){
     if(signal.aborted||error?.name==='AbortError')throw error;
     result={...result,possibilities:[{name:'Espécie não identificada',reason:'A identificação da espécie não pôde ser concluída. '+String(error?.userMessage||error?.message||'Confira a conexão e tente novamente.').slice(0,1000)}]};
    }
   }
  }
 }else throw scanFailure('Escolha um dos modelos disponíveis ou o relatório de observação.','#analysis-method');
 const now=Date.now();return {id:uuid(),plantId,photo,date:now,symptoms,result,notes,createdAt:now,updatedAt:now};
}

function profileView(){const p=state.profile;return shell(`${heading('SEU ESPAÇO VERDE','Meu perfil','Seus dados, preferências e modelo de identificação.')}<div class="form-layout"><section class="panel form-panel"><div class="profile-header">${avatar()}<div><h2>${esc(name())}</h2><p>${esc(state.guest?'Conta local neste aparelho':state.user?.email||'Conta Google')}</p><label class="link" style="display:block;margin-top:7px;font-size:10px">Alterar foto<input type="file" accept="image/*" data-upload="profile" hidden></label></div></div><form id="profile-form">${field('Nome','displayName','Seu nome',{required:true,maxlength:120,value:p.displayName||p.name||state.user?.displayName||''})}${!state.guest?field('E-mail','profile-email','',{type:'email',value:state.user?.email||'',readonly:true}):''}<label class="checkbox"><input type="checkbox" name="reminders" ${p.reminders!==false?'checked':''}>Exibir lembretes de acompanhamento no aplicativo</label><button class="btn block" type="submit">${icon('check')}Salvar alterações</button><div class="form-error" role="alert"></div></form><div class="settings-list"><button class="setting" data-action="reset-password">${icon('lock')}Recuperar / alterar senha${icon('right')}</button><button class="setting" data-action="install">${icon('download')}Instalar no celular${icon('right')}</button><a class="setting" href="#guide">${icon('help')}Como usar o Ecoplant${icon('right')}</a><button class="setting" data-action="export-data">${icon('file')}Exportar meus registros${icon('right')}</button><button class="setting" data-action="logout" style="color:var(--red)">${icon('logout')}${state.guest?'Voltar para o login':'Sair da conta'}${icon('right')}</button></div></section>${modelSettingsView()}</div>`,'profile','Meu perfil');}
function guideView(){return shell(`${heading('UM GUIA PARA COMEÇAR','Cuidar, um passo de cada vez.','Conheça o caminho da primeira foto ao relatório da sua planta.')}<div class="form-layout"><section><div class="panel help-card"><h3>1. Adicione suas plantas</h3><p>Escolha um nome, informe a espécie e o local de cultivo e adicione uma foto. Cada planta terá seu próprio histórico.</p><a class="btn secondary small" href="#plant/new" style="margin-top:15px">Cadastrar planta</a></div><div class="panel help-card"><h3>2. Escolha como analisar</h3><p>Em <strong>Analisar planta</strong>, a opção inicial é <strong>Análise completa — espécie e saúde</strong>. Ela identifica a planta provável e avalia a folha entre 14 culturas atendidas. Use uma única folha bem iluminada, com fundo simples. Os arquivos são baixados no primeiro uso e a análise acontece neste navegador. O <strong>Treinamento do projeto — 10 classes</strong> continua disponível para comparação; ele apresentou erros em fotos de teste e precisa de revisão antes de ser usado como referência geral.</p><p style="margin-top:12px">Para registrar a foto sem análise automática, escolha <strong>Relatório de observação — sem IA</strong>. Você pode acrescentar sinais e observações, mas eles são opcionais.</p><p style="margin-top:12px">Se já treinou um Teachable Machine, conecte o link ou os arquivos exportados em <strong>Meu perfil</strong> e escolha seu modelo na análise.</p><a class="btn secondary small" href="#scan" style="margin-top:15px">Analisar uma foto</a></div><div class="panel help-card"><h3>3. Fotografe e gere o relatório</h3><p>Abra a câmera ou envie uma imagem da galeria. Se a folha estiver pequena ou fora do centro, use <strong>Ajustar enquadramento</strong> para aproximar e reposicionar a foto. Vincular a uma planta cadastrada é opcional. Toque no botão de gerar: o relatório aparece no aplicativo. Na ficha de uma planta, use <strong>Gerar relatório com esta foto</strong> para aproveitar a imagem cadastrada.</p></div><div class="panel help-card"><h3>4. Entenda o resultado</h3><p><strong>Espécie provável:</strong> apresenta a planta reconhecida e sua referência botânica. Algumas classes representam um grupo de espécies. <strong>Aparência saudável:</strong> a foto se parece com folhas saudáveis do treinamento. <strong>Possível doença ou praga:</strong> o relatório destaca os sinais e a hipótese visual. <strong>Análise inconclusiva:</strong> faltou evidência para avaliar a saúde; a espécie pode continuar identificada. Uma foto de outra planta ou de um objeto pode ficar sem identificação. A avaliação se refere à folha fotografada e não confirma a saúde da planta inteira.</p><p style="margin-top:12px">Salve os relatórios e faça novos registros ao longo dos dias. Na ficha da planta, use <strong>Comparar fotos</strong> para observar a primeira e a mais recente. No relatório, <strong>Imprimir / PDF</strong> permite exportar pelo navegador.</p></div></section><aside><div class="panel help-card"><h3>Instalar no Android</h3><p>Abra no Chrome e toque em <strong>Instalar aplicativo</strong>. Se a opção não aparecer, abra o menu de três pontos e escolha <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong>.</p><button class="btn secondary small" data-action="install" style="margin-top:15px">${icon('download')}Instalar Ecoplant</button></div><div class="panel help-card"><h3>Instalar no iPhone</h3><p>Abra o endereço no Safari. Toque em <strong>Compartilhar → Adicionar à Tela de Início → Adicionar</strong>. Ative <strong>Abrir como App da Web</strong>, quando disponível.</p></div><div class="panel help-card"><h3>Seus dados e suas fotos</h3><p>Na conta, os registros são sincronizados quando há internet. No modo <strong>Neste aparelho</strong>, os dados ficam apenas no navegador atual. Você pode exportá-los no perfil. Limpar os dados do navegador pode apagar os registros locais.</p></div><div class="notice">${icon('info')}<span>O Ecoplant apoia a observação. Uma classe identificada pelo modelo é uma hipótese e pode precisar de confirmação por um profissional.</span></div></aside></div>`,'guide','Como usar');}
function missing(){return shell(`${heading('MEU JARDIM','Registro não encontrado','Este item pode ter sido excluído ou pertencer a outra conta.')}<a class="btn" href="#plants">Voltar às plantas</a>`,'plants','Registro');}
function render(){
 const path=routePath();let html;
 const savedForms=lastRenderedRoute===currentRoute()?[...document.querySelectorAll('#plant-form, #profile-form, #model-form, #scan-form')].map(form=>({id:form.id,fields:[...form.querySelectorAll('[name]')].map(el=>({name:el.name,type:el.type,value:el.value,checked:el.checked,files:el.type==='file'?el.files:null})),focused:form.contains(document.activeElement)?document.activeElement.name:null})):[];
 if(!state.user){html=authScreen(['login','register','recover'].includes(path)?path:'login');}
 else if(path==='plants')html=plantsView();
 else if(path==='plant/new')html=plantForm();
 else if(/^plant\//.test(path)){const [,id,edit]=path.split('/');html=edit==='edit'?plantForm(id):plantDetail(id);}
 else if(path==='history')html=historyView();
 else if(path==='profile')html=profileView();
 else if(path==='scan')html=scanView();
 else if(path==='guide')html=guideView();
 else if(/^report\//.test(path)){const id=path.split('/')[1],record=id==='draft'?state.draft:state.analyses.find(a=>a.id===id);html=record?shell(reportHTML(record,findPlant(record.plantId),state.profile,{draft:id==='draft'}),'history','Relatório'):missing();}
 else html=home();
 $('#app').innerHTML=html;
 for(const saved of savedForms){const form=document.getElementById(saved.id);if(!form)continue;for(const el of form.querySelectorAll('[name]')){const prior=saved.fields.find(f=>f.name===el.name&&(el.type!=='checkbox'||f.value===el.value));if(!prior)continue;if(el.type==='checkbox'||el.type==='radio')el.checked=prior.checked;else if(el.type==='file'){if(prior.files?.length)try{el.files=prior.files;}catch{/* The user can select the files again if the browser restricts this. */}}else if(el.tagName==='SELECT'){if([...el.options].some(option=>option.value===prior.value&&!option.disabled))el.value=prior.value;}else el.value=prior.value;}if(saved.focused)[...form.querySelectorAll('[name]')].find(el=>el.name===saved.focused)?.focus({preventScroll:true});}
 syncModelSource();syncScanForm();
 for(const id of pendingForms){const submit=document.querySelector(`#${id} [type="submit"]`);if(submit){submit.dataset.pendingLabel=submit.innerHTML;submit.disabled=true;submit.innerHTML=`${loaderHTML({small:true})} Só um instante…`;}}
 lastRenderedRoute=currentRoute();
 if(path==='scan'&&state.user&&pendingPhotoFraming){pendingPhotoFraming=false;void openPhotoFraming().catch(error=>toast(error.message,true));}
}
async function loadGuest({destination=location.hash}={}){
 let uid=guestSessionUID;
 try{uid=localStorage.getItem('ecoplant-guest-id')||uid;}catch{/* Camera analysis remains available when browser storage is blocked. */}
 if(!uid)uid='local-'+uuid();
 guestSessionUID=uid;
 try{localStorage.setItem('ecoplant-guest-id',uid);}catch{/* Retain the same local identity for this tab; saving reports checks storage separately. */}
 unsubscribeData();state.guest=true;rememberAccessMode('local');
 if(state.user?.uid!==uid){modelLoadController?.abort();scanLoadController?.abort();clearImportedPlantModel();lastRenderedRoute='';Object.assign(state,blankData(),{model:null,scanPhoto:'',scanOriginalPhoto:'',scanSymptoms:[],scanNotes:'',scanPlantId:'',scanMethod:'',scanModelURL:null,scanFromRecord:false,draft:null,plantPhoto:null,profilePhoto:null});}
 state.user={uid,displayName:'Meu jardim',email:''};
 const data=await getCachedData(uid)||blankData();
 if(!state.guest||state.user?.uid!==uid)return;
 Object.assign(state,data,{source:'local',dataError:''});state.profile.displayName ||= 'Meu jardim';restoreDraft(uid);
 const requested=String(destination||'');
 const destinationPath=requested.slice(1).split('?')[0];
 const allowed=['home','plants','history','profile','scan','guide'].includes(destinationPath)||/^plant\/[A-Za-z0-9_-]+(?:\/edit)?$/.test(destinationPath)||/^report\/[A-Za-z0-9_-]+$/.test(destinationPath);
 const target=destinationPath==='report/draft'&&!state.draft?'#scan':allowed?requested:'#home';
 go(target);render();finishSplash();
}
async function persistLocal(data){const uid=state.user?.uid;if(!uid)throw Object.assign(new Error(),{userMessage:'Abra seu jardim para salvar o relatório.'});const stored=await putCachedData(uid,data);if(!stored)throw Object.assign(new Error(),{userMessage:'Este navegador bloqueou o armazenamento local. Permita os dados deste site para salvar seus registros.'});if(state.user?.uid!==uid)return;Object.assign(state,data);render();}
async function saveProfile(patch){const uid=state.user?.uid;if(!uid)throw scanFailure('Abra seu jardim para salvar o perfil.');if(state.guest){await persistLocal({...blankData(),profile:{...state.profile,...patch},plants:state.plants,analyses:state.analyses});}else{await cloud.saveProfile(uid,patch);if(state.user?.uid!==uid||state.guest)return;state.profile={...state.profile,...patch};render();}}
async function savePlant(record){const uid=state.user?.uid;if(!uid)throw scanFailure('Abra seu jardim para salvar a planta.');if(state.guest){await persistLocal({profile:state.profile,plants:[record,...state.plants.filter(p=>p.id!==record.id)],analyses:state.analyses});return record;}const saved=await cloud.savePlant(uid,record);if(state.user?.uid===uid&&!state.guest)state.plants=[saved,...state.plants.filter(p=>p.id!==saved.id)];return saved;}
async function saveAnalysis(record){const uid=state.user?.uid;if(!uid)throw Object.assign(new Error(),{userMessage:'Abra seu jardim para salvar o relatório.'});if(state.guest){await persistLocal({profile:state.profile,plants:state.plants,analyses:[record,...state.analyses.filter(a=>a.id!==record.id)]});return record;}const saved=await cloud.saveAnalysis(uid,record);if(state.user?.uid===uid&&!state.guest)state.analyses=[saved,...state.analyses.filter(a=>a.id!==saved.id)];return saved;}
async function activateUser(user){if(state.guest)return;if(user)rememberAccessMode('cloud');const userChanged=state.user?.uid!==user?.uid;unsubscribeData();if(userChanged){modelLoadController?.abort();scanLoadController?.abort();clearImportedPlantModel();lastRenderedRoute='';state.scanPhoto='';state.scanOriginalPhoto='';state.scanSymptoms=[];state.scanNotes='';state.draft=null;state.model=null;state.scanPlantId='';state.scanMethod='';state.scanModelURL=null;state.scanFromRecord=false;state.plantPhoto=null;state.profilePhoto=null;}state.user=user;state.profile={};state.plants=[];state.analyses=[];state.dataError='';authResolved=true;if(!user){render();finishSplash();return;}state.profile.displayName=user.displayName||'';state.profile.email=user.email||'';if(userChanged)restoreDraft(user.uid);unsubscribeData=cloud.subscribeData(user.uid,data=>{if(state.user?.uid!==user.uid||state.guest)return;Object.assign(state,{...data,profile:{displayName:user.displayName||'',email:user.email||'',...data.profile},dataError:''});render();},error=>{if(state.user?.uid!==user.uid||state.guest)return;state.dataError=errorMessage(error);render();});if(['login','register','recover',''].includes(routePath()))go('#home');render();finishSplash();try{if(cloud.ensureProfile)await cloud.ensureProfile(user);}catch(error){if(state.user?.uid!==user.uid||state.guest)return;state.dataError=errorMessage(error);render();}}
async function resizeImage(file){if(!file||file.size>15*1024*1024)throw new Error('Escolha uma imagem de até 15 MB.');const url=URL.createObjectURL(file);try{const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(new Error('Este formato não abriu no navegador. Use uma foto JPG, PNG ou WebP.'));img.src=url;});return canvasPhoto(img);}finally{URL.revokeObjectURL(url);}}
function canvasPhoto(source){const width=source.videoWidth||source.naturalWidth||source.width,height=source.videoHeight||source.naturalHeight||source.height;if(!width||!height)throw new Error('A câmera ainda está preparando a imagem. Tente novamente.');const scale=Math.min(1,850/Math.max(width,height)),canvas=document.createElement('canvas');canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height);let q=.82,data=canvas.toDataURL('image/jpeg',q);while(data.length>230000&&q>.25){q-=.08;data=canvas.toDataURL('image/jpeg',q);}if(data.length>240000)throw new Error('A imagem ficou muito grande. Aproxime-se de uma única folha e tente de novo.');return data;}
function stopCamera(){cameraRequest++;cameraStream?.getTracks().forEach(t=>t.stop());cameraStream=null;}
async function openCamera(){
 const d=openDialog('Fotografar uma folha',`<div class="camera-view"><video id="camera-video" autoplay playsinline muted style="display:block;width:100%;aspect-ratio:1;object-fit:cover;border-radius:13px;background:#173e32"></video><p class="privacy-note" style="margin:12px 0">Uma folha por vez. Mantenha a câmera firme e use boa iluminação.</p><div class="form-actions"><button class="btn" data-action="capture-photo">${icon('camera')}Fotografar</button><button class="btn secondary" data-action="flip-camera" aria-label="Alternar câmera">${icon('switch')}</button></div><div id="camera-message" class="form-error" role="alert"></div></div>`);
 const request=++cameraRequest,video=$('#camera-video');
 const current=()=>request===cameraRequest&&d.open&&$('#camera-video')===video;
 let stream;
 try{
  if(!navigator.mediaDevices?.getUserMedia)throw new Error('Câmera indisponível neste navegador.');
  stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:cameraFacing},width:{ideal:1280},height:{ideal:1280}},audio:false});
  if(!current()){stream.getTracks().forEach(t=>t.stop());return;}
  cameraStream=stream;video.srcObject=stream;await video.play();
  if(!current())stream.getTracks().forEach(t=>t.stop());
 }catch(error){
  // An older permission request or play() rejection must never stop a newer camera.
  stream?.getTracks().forEach(t=>t.stop());
  if(!current())return;
  stopCamera();
  const m=$('#camera-message');
  if(m)m.innerHTML=`${esc(error.name==='NotAllowedError'?'Permita o acesso à câmera nas configurações do navegador ou use uma foto da galeria.':error.message||'Não foi possível abrir a câmera.')}<br><button class="link" data-action="camera-file" style="margin-top:10px">Usar câmera do aparelho / galeria</button>`;
 }
}
function getCurrentReport(){return routePath()==='report/draft'?state.draft:state.analyses.find(a=>a.id===routePath().split('/')[1]);}
async function install(){const result=await installApp();if(result.installed){toast('Ecoplant instalado. Encontre o ícone na tela inicial.');return;}if(result.dismissed||result.outcome==='dismissed')return;const instructions=Array.isArray(result.instructions)?result.instructions:[result.instructions||'Abra o menu do navegador e escolha Instalar aplicativo ou Adicionar à tela inicial.'];openDialog(isStandalone()?'Ecoplant no seu aparelho':'Instalar Ecoplant',`<p class="dialog-copy">${isStandalone()?'Você já está usando o aplicativo pela tela inicial.':'Tenha seu jardim a um toque de distância.'}</p><ol class="install-steps">${instructions.map(s=>`<li>${esc(s)}</li>`).join('')}</ol><button class="btn block" data-action="close-dialog">Entendi</button>`);}
function downloadJSON(data,filename){const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-action]');if(!b)return;const action=b.dataset.action,id=b.dataset.id;
 const actionUID=state.user?.uid,actionGuest=state.guest;
 const currentAction=()=>state.user?.uid===actionUID&&state.guest===actionGuest;
 const loadingActions={google:'Conectando sua conta Google…','confirm-reset':'Enviando o link de recuperação…','retry-sync':'Sincronizando seu jardim…','save-report':'Salvando seu relatório…','confirm-delete-plant':'Excluindo a planta e os registros…','confirm-delete-report':'Excluindo o relatório…',guest:'Abrindo seu jardim neste aparelho…'};
 const clickLoadingToken=loadingActions[action]?showLoading(loadingActions[action]):null;
 try{
  if(action==='toggle-password'){const input=document.getElementById(b.dataset.target);input.type=input.type==='password'?'text':'password';b.setAttribute('aria-label',input.type==='password'?'Mostrar senha':'Ocultar senha');return;}
  if(action==='close-dialog'){closeDialog();return;}
  if(action==='guest'){await loadGuest({destination:b.dataset.destination||location.hash});return;}
  if(action==='install'){await install();return;}
  if(action==='google'){rememberAccessMode('cloud');b.disabled=true;const remember=$('[name="remember"]')?.checked!==false;try{await cloud.loginGoogle(remember);}finally{if(b.isConnected)b.disabled=false;}return;}
  if(action==='choose-photo'){const id=b.dataset.target;if(['plant-photo-input','scan-photo-input'].includes(id))document.getElementById(id)?.click();return;}
  if(action==='frame-photo'){await openPhotoFraming();return;}
  if(action==='apply-photo-framing'){if(framingEditor){photoRequest++;state.scanOriginalPhoto=state.scanOriginalPhoto||state.scanPhoto;state.scanPhoto=canvasPhoto(framingEditor.getCanvas());closeDialog();render();toast('Enquadramento aplicado. Agora você pode analisar a folha.');}return;}
  if(action==='restore-scan-photo'){if(photoSafe(state.scanOriginalPhoto)){photoRequest++;state.scanPhoto=state.scanOriginalPhoto;render();toast('Foto original restaurada.');}return;}
  if(action==='adjust-report-photo'){const record=getCurrentReport();if(!photoSafe(record?.photo))return;photoRequest++;resumeScanRecord(record);pendingPhotoFraming=true;go('#scan');return;}
  if(action==='retry-analysis'){$('#scan-form')?.requestSubmit();return;}
  if(action==='observation-report'){const form=$('#scan-form');if(form){form.elements.method.value='guided';state.scanMethod='guided';syncScanForm();form.requestSubmit();}return;}
  if(action==='analyze-plant-photo'){const plant=findPlant(id);if(!photoSafe(plant?.photo))throw scanFailure('Esta planta ainda não tem uma foto. Envie uma imagem para analisar.');photoRequest++;state.scanPhoto=plant.photo;state.scanOriginalPhoto=plant.photo;state.scanPlantId=id;state.scanSymptoms=[];state.scanNotes='';state.scanMethod=state.scanFromRecord?'':selectedScanMethod();state.scanModelURL=null;state.scanFromRecord=false;go('#scan?plant='+encodeURIComponent(id));return;}
  if(action==='new-plant-analysis'){photoRequest++;state.scanPhoto='';state.scanOriginalPhoto='';state.scanPlantId=findPlant(id)?id:'';state.scanSymptoms=[];state.scanNotes='';state.scanMethod=state.scanFromRecord?'':selectedScanMethod();state.scanModelURL=null;state.scanFromRecord=false;go('#scan?plant='+encodeURIComponent(state.scanPlantId));return;}
  if(action==='open-camera'){await openCamera();return;}
  if(action==='flip-camera'){cameraFacing=cameraFacing==='environment'?'user':'environment';closeDialog();await openCamera();return;}
  if(action==='capture-photo'){const photo=canvasPhoto($('#camera-video'));photoRequest++;state.scanPhoto=photo;state.scanOriginalPhoto=state.scanPhoto;closeDialog();render();return;}
  if(action==='camera-file'){closeDialog();$('#camera-fallback')?.click();return;}
  if(action==='remove-plant-photo'){photoRequest++;state.plantPhoto='';render();return;}
  if(action==='logout'){rememberAccessMode('login');unsubscribeData();stopCamera();modelLoadController?.abort();scanLoadController?.abort();forgetDraft();clearImportedPlantModel();clearPlantAI();const wasGuest=state.guest;state.guest=false;state.user=null;lastRenderedRoute='';Object.assign(state,blankData(),{dataError:'',model:null,scanPhoto:'',scanOriginalPhoto:'',scanSymptoms:[],scanNotes:'',scanPlantId:'',scanMethod:'',scanModelURL:null,scanFromRecord:false,draft:null});if(!wasGuest)await cloud.logout(actionUID);if(state.user||state.guest)return;go('#login');render();return;}
  if(action==='retry-sync'){state.dataError='';if(!state.guest)await activateUser(state.user);return;}
  if(action==='reset-password'){if(state.guest){toast('Entre em uma conta para recuperar a senha.');return;}openDialog('Alterar sua senha',`<p class="dialog-copy">Vamos enviar um link de recuperação para <strong>${esc(state.user.email||'seu e-mail')}</strong>. Se você entra com Google, sua senha é gerenciada pela conta Google.</p><button class="btn block" data-action="confirm-reset">Enviar link de recuperação</button>`);return;}
  if(action==='confirm-reset'){b.disabled=true;await cloud.recover(state.user.email);if(!currentAction())return;closeDialog();toast('Se o e-mail estiver cadastrado para senha, você receberá o link.');return;}
  if(action==='remove-model'){await saveProfile({modelURL:'',healthyClass:''});if(!currentAction())return;clearImportedPlantModel();state.model=null;const form=$('#model-form');if(form){form.elements.modelSource.value=MODEL_CONFIG.bundledModelAvailable?'bundled':'files';form.elements.modelURL.value='';form.elements.healthyClass.value='';form.elements.modelFiles.value='';}state.scanMethod='';state.scanModelURL=null;state.scanFromRecord=false;toast('Modelo desconectado. A análise completa de espécie e saúde está disponível.');render();return;}
  if(action==='export-data'){downloadJSON({app:'Ecoplant',exportedAt:new Date().toISOString(),profile:state.profile,plants:state.plants,analyses:state.analyses},'ecoplant-meu-jardim.json');return;}
  if(action==='delete-plant'){openDialog('Excluir esta planta?',`<p class="dialog-copy">${esc(findPlant(id)?.name)} e os relatórios vinculados serão excluídos. Esta ação não pode ser desfeita.</p><button class="btn danger block" data-action="confirm-delete-plant" data-id="${esc(id)}">${icon('trash')}Excluir planta e relatórios</button>`);return;}
  if(action==='confirm-delete-plant'){b.disabled=true;const records=state.analyses.filter(a=>a.plantId===id);if(actionGuest){await persistLocal({profile:state.profile,plants:state.plants.filter(p=>p.id!==id),analyses:state.analyses.filter(a=>a.plantId!==id)});}else{for(const a of records){if(!currentAction())return;await cloud.deleteAnalysis(actionUID,a.id);}if(!currentAction())return;await cloud.deletePlant(actionUID,id);if(!currentAction())return;state.plants=state.plants.filter(p=>p.id!==id);state.analyses=state.analyses.filter(a=>a.plantId!==id);}if(!currentAction())return;closeDialog();go('#plants');toast('Planta excluída.');return;}
  if(action==='save-report'){if(!state.draft)return;const uid=state.user?.uid,draft=state.draft;b.disabled=true;const record=await saveAnalysis(draft);if(state.user?.uid!==uid||state.draft?.id!==draft.id)return;forgetDraft();state.draft=null;go('#report/'+record.id);toast(state.guest?'Relatório salvo neste aparelho.':'Relatório salvo na sua conta.');return;}
  if(action==='export-report'){const a=getCurrentReport();if(!a)return;const plant=findPlant(a.plantId);openDialog('Exportar relatório',`<p class="dialog-copy">${esc(plant?.name||'Sua planta')} · ${date(a.date||a.createdAt)}<br>O relatório continua disponível aqui no aplicativo. Escolha como deseja exportar.</p><div style="display:grid;gap:12px"><button class="btn block" data-action="print-report">${icon('file')}PDF · salvar ou imprimir</button><button class="btn secondary block" data-action="download-report">${icon('download')}JSON · exportar os dados</button></div><p class="privacy-note" style="margin-top:16px">Para PDF, escolha Salvar como PDF ou Compartilhar na janela de impressão do aparelho.</p>`);return;}
  if(action==='print-report'){if($('#dialog').open)closeDialog();window.print();return;}
  if(action==='download-report'){const a=getCurrentReport();if(a)downloadReport(a,findPlant(a.plantId));if($('#dialog').open)closeDialog();return;}
  if(action==='delete-report'){const a=getCurrentReport();if(!a)return;openDialog('Excluir este relatório?',`<p class="dialog-copy">O registro de ${date(a.date)} será excluído do histórico.</p><button class="btn danger block" data-action="confirm-delete-report" data-id="${esc(a.id)}">Excluir relatório</button>`);return;}
  if(action==='confirm-delete-report'){b.disabled=true;if(actionGuest)await persistLocal({profile:state.profile,plants:state.plants,analyses:state.analyses.filter(a=>a.id!==id)});else await cloud.deleteAnalysis(actionUID,id);if(!currentAction())return;state.analyses=state.analyses.filter(a=>a.id!==id);closeDialog();go('#history');toast('Relatório excluído.');return;}
  if(action==='compare'){const records=sortedAnalyses().filter(a=>a.plantId===id&&photoSafe(a.photo));if(records.length<2){toast('Adicione pelo menos duas fotos para comparar.');return;}const old=records.at(-1),recent=records[0];openDialog('Evolução da planta',`<p class="dialog-copy">${esc(findPlant(id)?.name||'Sua planta')} · Compare os registros visuais. As fotos não medem a gravidade da condição.</p><div class="compare-grid"><section><img src="${esc(old.photo)}" alt="Primeira foto"><p>Primeira foto · ${date(old.date)}</p></section><section><img src="${esc(recent.photo)}" alt="Foto mais recente"><p>Mais recente · ${date(recent.date)}</p></section></div>`);return;}
 }catch(error){if(['confirm-delete-plant','confirm-delete-report','confirm-reset','remove-model','save-report','retry-sync'].includes(action)&&!currentAction())return;if(b.isConnected)b.disabled=false;toast(errorMessage(error),true);}
 finally{if(clickLoadingToken!==null)hideLoading(clickLoadingToken);}
});
document.addEventListener('submit',async e=>{
 const operationUID=state.user?.uid,operationGuest=state.guest,operationRoute=currentRoute();const form=e.target;if(!['auth-form','plant-form','profile-form','model-form','scan-form'].includes(form.id))return;e.preventDefault();if(pendingForms.has(form.id))return;pendingForms.add(form.id);
 const currentOperation=()=>state.user?.uid===operationUID&&state.guest===operationGuest;
 const operationController=['scan-form','model-form'].includes(form.id)?new AbortController():null;
 if(form.id==='scan-form'){scanLoadController?.abort();scanLoadController=operationController;}
 if(form.id==='model-form'){modelLoadController?.abort();modelLoadController=operationController;}
 let cancelledByUser=false;
 const loadingToken=showLoading(form.id==='scan-form'?'Preparando o relatório da planta…':form.id==='model-form'?'Conectando seu modelo…':form.id==='auth-form'?'Conectando sua conta…':'Salvando seu jardim…',operationController?{onCancel:()=>{cancelledByUser=true;operationController.abort();}}:{});
 const data=new FormData(form),button=form.querySelector('[type="submit"]'),err=form.querySelector('.form-error');if(err)err.textContent='';form.querySelector('#model-recovery')?.classList.add('hidden');if(button){button.dataset.pendingLabel=button.innerHTML;button.disabled=true;button.innerHTML=`${loaderHTML({small:true})} Só um instante…`;}
 try{
  if(form.id==='auth-form'){if(form.dataset.view!=='recover')rememberAccessMode('cloud');const view=form.dataset.view,email=data.get('email'),password=data.get('password'),remember=data.get('remember')==='on';if(view==='register'){if(password!==data.get('confirm'))throw Object.assign(new Error(),{userMessage:'As senhas precisam ser iguais.'});await cloud.register(data.get('name'),email,password,remember);}else if(view==='recover'){await cloud.recover(email);openDialog('Confira sua caixa de entrada',`<p class="dialog-copy">Se o e-mail estiver cadastrado, você receberá um link para redefinir sua senha. Confira também o spam.</p><button class="btn block" data-action="close-dialog">Entendi</button>`);}else await cloud.login(email,password,remember);}
  if(form.id==='plant-form'){const old=findPlant(form.dataset.id),record={id:old?.id||uuid(),name:String(data.get('plant-name')).trim(),species:String(data.get('species')||'').trim(),location:String(data.get('location')||'').trim(),notes:String(data.get('notes')||'').trim(),photo:state.plantPhoto??old?.photo??'',createdAt:old?.createdAt||Date.now(),updatedAt:Date.now()};if(!record.name)throw Object.assign(new Error(),{userMessage:'Informe o nome da planta.'});await savePlant(record);if(!currentOperation()||currentRoute()!==operationRoute)return;state.plantPhoto=null;go('#plant/'+record.id);toast(state.guest?'Planta salva neste aparelho.':'Planta salva no seu jardim.');}
  if(form.id==='profile-form'){const displayName=String(data.get('displayName')||'').trim(),photo=state.profilePhoto;if(!state.guest)await cloud.updateUserProfile({displayName},operationUID);if(!currentOperation())return;await saveProfile({displayName,reminders:data.get('reminders')==='on',...(photo?{photo}:{})});if(!currentOperation()||currentRoute()!==operationRoute)return;state.profilePhoto=null;toast('Seu perfil foi atualizado.');}
  if(form.id==='model-form'){
   const source=String(data.get('modelSource')||'bundled'),healthyClass=source==='bundled'?String(MODEL_CONFIG.bundledHealthyClass||''):String(data.get('healthyClass')||'').trim();
   const controller=operationController;
   const progress=msg=>{updateLoading(msg,loadingToken);if(button?.isConnected)button.textContent=msg;};
   const info=source==='files'
    ?await loadPlantModelFromFiles(form.elements.modelFiles.files,progress,{signal:controller.signal,healthyClass})
    :await loadPlantModel(source==='bundled'?BUNDLED_MODEL_URL:validateModelURL(data.get('modelURL')),progress,{signal:controller.signal});
   if(healthyClass&&!info.labels.includes(healthyClass))throw Object.assign(new Error(),{userMessage:'A classe saudável precisa ter o mesmo nome de uma das classes do modelo: '+info.labels.join(', ')});
   if(controller.signal.aborted||state.user?.uid!==operationUID)return;
   if(source==='files'){state.model={...info,healthyClass};}
   else{await saveProfile({modelURL:source==='hosted'?info.modelURL:'',healthyClass:source==='bundled'?'':healthyClass});if(controller.signal.aborted||state.user?.uid!==operationUID)return;clearImportedPlantModel();state.model={...info,healthyClass};}
   state.scanMethod=source==='bundled'?'ecoplant':'teachable-machine';state.scanModelURL=null;state.scanFromRecord=false;render();toast(source==='files'?'Modelo carregado nesta aba. Você já pode analisar uma foto.':'Modelo validado e conectado.');
  }
  if(form.id==='scan-form'){
   const controller=operationController;
   const record=await generateScanReport(data,msg=>{updateLoading(msg,loadingToken);if(button?.isConnected)button.textContent=msg;},controller.signal);
   if(controller.signal.aborted||state.user?.uid!==operationUID)return;
   state.scanNotes=record.notes;state.scanSymptoms=record.symptoms;state.scanMethod=String(data.get('method'));state.scanModelURL=state.scanMethod==='teachable-machine'?record.result.modelURL:null;state.scanPlantId=record.plantId;state.draft=record;rememberDraft();scanLoadController=null;
   go('#report/draft');render();window.scrollTo({top:0,behavior:'instant'});toast('Relatório gerado. Você já pode ler e salvar em PDF.');
  }
 }catch(error){
  if(form.id!=='auth-form'&&!currentOperation())return;
  if(cancelledByUser){toast(form.id==='scan-form'?'Análise cancelada. Sua foto e observações foram mantidas.':'Carregamento cancelado. Você pode tentar novamente.');return;}
  if(error?.name==='AbortError'&&((form.id==='scan-form'&&routePath()!=='scan')||(form.id==='model-form'&&routePath()!=='profile')))return;
  const message=errorMessage(error),visibleError=document.querySelector(`#${form.id} .form-error`);
  if(visibleError){visibleError.textContent=message;visibleError.scrollIntoView({behavior:'smooth',block:'center'});visibleError.focus?.({preventScroll:true});}else toast(message,true);
  if(form.id==='scan-form'){
   const recovery=$('#model-recovery');recovery?.classList.remove('hidden');const tmLink=recovery?.querySelector('[data-tm-recovery]');if(tmLink)tmLink.hidden=state.scanMethod!=='teachable-machine';
   if(error.field)document.querySelector(error.field)?.focus({preventScroll:true});
  }
 }finally{
  if(form.id==='model-form'&&modelLoadController===operationController)modelLoadController=null;if(form.id==='scan-form'&&scanLoadController===operationController)scanLoadController=null;
  hideLoading(loadingToken);pendingForms.delete(form.id);const current=document.querySelector(`#${form.id} [type="submit"]`);if(current){current.disabled=false;if(current.dataset.pendingLabel!==undefined){current.innerHTML=current.dataset.pendingLabel;delete current.dataset.pendingLabel;}}syncScanForm();
 }
});
document.addEventListener('change',async e=>{
 const input=e.target;
 if(input.id==='model-source'){syncModelSource();return;}
 if(input.matches('[data-upload]')){
  const file=input.files?.[0];if(!file)return;
  const request=++photoRequest,uid=state.user?.uid,guest=state.guest,route=currentRoute(),target=input.dataset.upload;
  const current=()=>request===photoRequest&&state.user?.uid===uid&&state.guest===guest&&currentRoute()===route;
  try{
   const image=await resizeImage(file);if(!current())return;
   if(target==='scan'){state.scanPhoto=image;state.scanOriginalPhoto=image;}
   else if(target==='plant'){
    // Preserve typed fields while repainting the photograph.
    const form=$('#plant-form'),values=form?new FormData(form):null;state.plantPhoto=image;render();if(values)for(const [key,val] of values){const element=$(`[name="${key}"]`);if(element&&typeof val==='string')element.value=val;}$('#plant-image-button')?.focus({preventScroll:true});return;
   }else{state.profilePhoto=image;await saveProfile({photo:image});if(!current())return;state.profilePhoto=null;toast('Foto do perfil atualizada.');}
   render();if(target==='scan')$('#scan-image-button')?.focus({preventScroll:true});
  }catch(error){if(current())toast(error.message||'Não foi possível abrir a imagem.',true);}
  return;
 }
 if(input.name==='plantId')state.scanPlantId=input.value;
 if(input.id==='analysis-method'){state.scanMethod=input.value;state.scanModelURL=null;state.scanFromRecord=false;syncScanForm();}
 if(input.id==='history-filter'||input.id==='history-health-filter')filterHistory();
 if(input.name==='symptom'){const boxes=[...document.querySelectorAll('[name="symptom"]')];if(input.value==='healthy'&&input.checked)boxes.filter(b=>b!==input).forEach(b=>b.checked=false);else if(input.checked)boxes.find(b=>b.value==='healthy')?.removeAttribute('checked');const healthy=boxes.find(b=>b.value==='healthy');if(input.value!=='healthy'&&input.checked&&healthy)healthy.checked=false;state.scanSymptoms=boxes.filter(b=>b.checked).map(b=>b.value);}
});
document.addEventListener('input',e=>{if(e.target.matches('[data-search]')){const q=e.target.value.toLocaleLowerCase('pt-BR').trim();let count=0;document.querySelectorAll('[data-plant-search]').forEach(el=>{el.hidden=!el.dataset.plantSearch.includes(q);if(!el.hidden)count++;});$('#search-empty')?.classList.toggle('hidden',count>0);}if(e.target.matches('#scan-form textarea'))state.scanNotes=e.target.value;});
window.addEventListener('hashchange',()=>{photoRequest++;framingRequest++;stopCamera();if(routePath()!=='scan')scanLoadController?.abort();if($('#dialog').open)$('#dialog').close();state.plantPhoto=null;if(routePath()==='scan'&&routeParams().get('plant')){const plantId=routeParams().get('plant');if(plantId!==state.scanPlantId){state.scanPhoto='';state.scanOriginalPhoto='';state.scanSymptoms=[];state.scanNotes='';}state.scanPlantId=plantId;}render();window.scrollTo({top:0,behavior:'instant'});});
$('#dialog').addEventListener('close',()=>{if(!$('#dialog').open){framingRequest++;stopCamera();framingEditor?.dispose();framingEditor=null;}});
initPWA({onOnlineChange:()=>render(),onUpdateAvailable:()=>{openDialog('Uma nova folha por aqui',`<p class="dialog-copy">Há uma nova versão do Ecoplant. Salve seus registros antes de atualizar.</p><button class="btn block" data-action="update-app">Atualizar aplicativo</button>`);}});
document.addEventListener('click',e=>{if(e.target.closest('[data-action="update-app"]'))applyUpdate();});
render();
// A chosen local garden takes precedence over a cached Firebase login. Its UID
// and records remain separate; returning to the login clears this preference.
if(accessMode()==='local'&&!/^#(?:login|register|recover)(?:\?|$)/.test(location.hash)){
 void loadGuest({destination:location.hash}).catch(error=>{state.guest=false;state.user=null;rememberAccessMode('login');render();finishSplash();toast(errorMessage(error),true);});
}else{
 // The sign-in screen and the no-account entry are ready without waiting for
 // a slow Firebase connection. Authentication can restore in the background.
 finishSplash();
}
cloud.subscribeAuth(activateUser,error=>{authResolved=true;finishSplash();console.warn('Ecoplant: autenticação indisponível.',error?.code||'network');});

cloud.ready.then(result=>{if(!result.ok)finishSplash();});
