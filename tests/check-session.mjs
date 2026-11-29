import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source=await readFile(new URL('../dist/app.js',import.meta.url),'utf8');
const saveSource=source.slice(source.indexOf('async function saveProfile('),source.indexOf('async function saveAnalysis('));
const activateSource=source.slice(source.indexOf('async function activateUser('),source.indexOf('\nasync function resizeImage('));
const submitSource=source.slice(source.indexOf("document.addEventListener('submit',async e=>{"),source.indexOf("document.addEventListener('change',async e=>{"));
const changeSource=source.slice(source.indexOf("document.addEventListener('change',async e=>{"),source.indexOf("document.addEventListener('input',e=>{"));
const clickSource=source.slice(source.indexOf("document.addEventListener('click',async e=>{"),source.indexOf("document.addEventListener('submit',async e=>{"));
const routeSource=source.slice(source.indexOf("window.addEventListener('hashchange',"),source.indexOf("$('#dialog').addEventListener('close'"));
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
function context(){
 const events={},c={events,state:{user:{uid:'account-a'},guest:false,profile:{displayName:'Account A'},plants:[],analyses:[],scanPhoto:'',profilePhoto:null},route:'profile',photoRequest:0,framingRequest:0,cloud:{},
  render(){c.renders++;},renders:0,toast(message){c.messages.push(message);},messages:[],go(route){c.navigation=route;},currentRoute:()=>c.route,routePath:()=>c.route.split('?')[0],routeParams:()=>new URLSearchParams(),
  errorMessage:e=>e.message,scanFailure:message=>new Error(message),blankData:()=>({profile:{},plants:[],analyses:[]}),persistLocal:async()=>{},
  document:{addEventListener:(event,handler)=>{events[event]=handler;},querySelector:()=>null},window:{addEventListener:(event,handler)=>{events[event]=handler;},scrollTo(){}},
  $:selector=>selector==='#dialog'?{open:false}:null,stopCamera(){},stopBundledPreparation(){},unsubscribeData(){},rememberAccessMode(){},clearImportedPlantModel(){},restoreDraft(){},finishSplash(){},
  modelLoadController:null,scanLoadController:null,lastRenderedRoute:'',authResolved:false,pendingForms:new Set(),
  showLoading:()=>1,hideLoading(){},updateLoading(){},loaderHTML:()=>'',syncScanForm(){},findPlant:()=>null,uuid:()=> 'new-plant',FormData:class{constructor(form){this.form=form;}get(key){return this.form.values[key]??null;}},console
 };
 vm.createContext(c);return c;
}
function switchUser(c){c.state.user={uid:'account-b'};c.state.profile={displayName:'Account B'};c.state.plants=[{id:'plant-b'}];}

for(const operation of ['saveProfile','savePlant']){
 const c=context(),pending=deferred();c.cloud[operation]=()=>pending.promise;
 vm.runInContext(saveSource,c);
 const record=operation==='saveProfile'?{displayName:'Saved A'}:{id:'plant-a',name:'Plant A'};
 const call=c[operation](record);switchUser(c);pending.resolve(record);await call;
 assert.equal(c.state.profile.displayName,'Account B');assert.deepEqual(c.state.plants,[{id:'plant-b'}]);assert.equal(c.renders,0);
}
{
 const c=context();c.cloud.saveProfile=async()=>{};c.cloud.savePlant=async(uid,record)=>record;vm.runInContext(saveSource,c);
 await c.saveProfile({displayName:'Updated A'});await c.savePlant({id:'plant-a'});
 assert.equal(c.state.profile.displayName,'Updated A');assert.equal(c.state.plants[0].id,'plant-a');
}
console.log('PASS profile and plant saves update only the initiating account');

{
 const c=context(),pending=deferred();let onData,onError;
 c.cloud.subscribeData=(uid,success,failure)=>{onData=success;onError=failure;return ()=>{};};c.cloud.ensureProfile=()=>pending.promise;
 vm.runInContext(activateSource,c);const call=c.activateUser({uid:'account-a',displayName:'Account A'});switchUser(c);c.state.dataError='';
 const rendered=c.renders;onData({profile:{displayName:'Late A'},plants:[{id:'old'}],analyses:[]});onError(new Error('Old subscription error'));
 pending.reject(new Error('Old profile error'));await call;
 assert.equal(c.state.profile.displayName,'Account B');assert.equal(c.state.dataError,'');assert.equal(c.renders,rendered);
}
console.log('PASS obsolete subscription data and errors cannot replace the current account');

function form(id,values={}){return {id,dataset:{},values,querySelector:()=>null};}
{
 const c=context(),pending=deferred();let profileWrites=0;
 c.cloud.updateUserProfile=()=>pending.promise;c.saveProfile=async()=>{profileWrites++;};vm.runInContext(submitSource,c);
 const call=c.events.submit({target:form('profile-form',{displayName:'Updated A',reminders:'on'}),preventDefault(){}});
 switchUser(c);pending.resolve();await call;assert.equal(profileWrites,0);assert.equal(c.messages.length,0);
}
for(const outcome of ['success','failure']){
 const c=context(),pending=deferred();c.route='plant/new';c.savePlant=()=>pending.promise;vm.runInContext(submitSource,c);
 const call=c.events.submit({target:form('plant-form',{'plant-name':'Plant A'}),preventDefault(){}});
 switchUser(c);if(outcome==='success')pending.resolve({id:'plant-a'});else pending.reject(new Error('Old write failed'));
 await call;assert.equal(c.navigation,undefined);assert.equal(c.messages.length,0);assert.equal(c.pendingForms.size,0);
}
console.log('PASS pending form saves neither write to nor navigate a replacement session');

for(const outcome of ['success','failure']){
 const c=context(),pending=deferred();c.route='plant/new';c.savePlant=()=>pending.promise;
 const oldButton={dataset:{},innerHTML:'Salvar planta da conta A',disabled:false};
 const oldForm=form('plant-form',{'plant-name':'Plant A'});oldForm.querySelector=selector=>selector==='[type="submit"]'?oldButton:null;
 vm.runInContext(submitSource,c);const call=c.events.submit({target:oldForm,preventDefault(){}});
 assert.equal(oldButton.disabled,true);
 switchUser(c);
 const newButton={dataset:{},innerHTML:'Salvar planta da conta B',disabled:false};
 c.document.querySelector=selector=>selector==='#plant-form [type="submit"]'?newButton:null;
 // Render the replacement session's submit using the production pending-state loop.
 const pendingRender=source.slice(source.indexOf(' for(const id of pendingForms){'),source.indexOf('\n lastRenderedRoute=currentRoute();'));
 vm.runInContext(pendingRender,c);assert.equal(newButton.disabled,true);
 if(outcome==='success')pending.resolve({id:'plant-a'});else pending.reject(new Error('Old write failed'));
 await call;
 assert.equal(newButton.disabled,false);assert.equal(newButton.innerHTML,'Salvar planta da conta B');
 assert.equal(newButton.dataset.pendingLabel,undefined);assert.equal(c.messages.length,0);assert.equal(c.navigation,undefined);
}
console.log('PASS a replacement account form recovers its own submit label after an older save settles');

function photoEvent(target,name){return {target:{id:'photo-'+name,dataset:{upload:target},files:[{name}],matches:selector=>selector==='[data-upload]'}};}
{
 const c=context(),first=deferred(),second=deferred();c.route='scan';c.resizeImage=file=>file.name==='first'?first.promise:second.promise;vm.runInContext(changeSource,c);
 const old=c.events.change(photoEvent('scan','first')),newer=c.events.change(photoEvent('scan','second'));
 second.resolve('photo-new');await newer;first.resolve('photo-old');await old;
 assert.equal(c.state.scanPhoto,'photo-new');assert.equal(c.state.scanOriginalPhoto,'photo-new');
}
for(const target of ['scan','plant','profile']){
 const c=context(),pending=deferred();let saves=0;c.resizeImage=()=>pending.promise;c.saveProfile=async()=>{saves++;};vm.runInContext(changeSource,c);
 const call=c.events.change(photoEvent(target,'old'));switchUser(c);pending.resolve('old-photo');await call;
 assert.equal(c.state.scanPhoto,'');assert.equal(c.state.plantPhoto,undefined);assert.equal(c.state.profilePhoto,null);assert.equal(saves,0);assert.equal(c.renders,0);
}
{
 const c=context(),pending=deferred();c.route='scan';c.resizeImage=()=>pending.promise;vm.runInContext(changeSource+'\n'+routeSource,c);
 const call=c.events.change(photoEvent('scan','old'));c.route='history';c.events.hashchange();c.route='scan';c.events.hashchange();pending.resolve('old-photo');await call;
 assert.equal(c.state.scanPhoto,'');
}
console.log('PASS stale photo decodes are ignored after a new selection, navigation or account change');

function clickEvent(action,id='plant-a'){return {target:{closest:()=>({dataset:{action,id},isConnected:false})}};}
{
 const c=context(),pending=deferred(),calls=[];c.state.analyses=[{id:'report-1',plantId:'plant-a'},{id:'report-2',plantId:'plant-a'}];
 c.cloud.deleteAnalysis=(uid,id)=>{calls.push([uid,id]);return pending.promise;};c.cloud.deletePlant=async(uid,id)=>{calls.push([uid,id]);};vm.runInContext(clickSource,c);
 const call=c.events.click(clickEvent('confirm-delete-plant'));switchUser(c);pending.resolve();await call;
 assert.deepEqual(calls,[['account-a','report-1']]);assert.deepEqual(c.state.plants,[{id:'plant-b'}]);assert.equal(c.navigation,undefined);assert.equal(c.messages.length,0);
}
for(const action of ['confirm-delete-report','remove-model','confirm-reset']){
 const c=context(),pending=deferred();c.cloud.deleteAnalysis=()=>pending.promise;c.cloud.recover=()=>pending.promise;c.saveProfile=()=>pending.promise;c.state.model={name:'Model A'};vm.runInContext(clickSource,c);
 const call=c.events.click(clickEvent(action));switchUser(c);c.state.model={name:'Model B'};pending.resolve();await call;
 assert.equal(c.navigation,undefined);assert.equal(c.state.model.name,'Model B');assert.equal(c.messages.length,0);
}
{
 const c=context(),calls=[];c.state.analyses=[{id:'report-1',plantId:'plant-a'},{id:'report-2',plantId:'plant-a'}];c.state.plants=[{id:'plant-a'}];c.closeDialog=()=>{};
 c.cloud.deleteAnalysis=async(uid,id)=>calls.push([uid,id]);c.cloud.deletePlant=async(uid,id)=>calls.push([uid,id]);vm.runInContext(clickSource,c);
 await c.events.click(clickEvent('confirm-delete-plant'));assert.deepEqual(calls,[['account-a','report-1'],['account-a','report-2'],['account-a','plant-a']]);assert.equal(c.state.plants.length,0);assert.equal(c.state.analyses.length,0);assert.equal(c.navigation,'#plants');
}
for(const action of ['capture-photo','remove-plant-photo','apply-photo-framing']){
 const c=context(),pending=deferred();c.route='scan';c.resizeImage=()=>pending.promise;c.canvasPhoto=()=> 'new-explicit-photo';c.closeDialog=()=>{};c.framingEditor={getCanvas:()=>({})};
 vm.runInContext(changeSource+'\n'+clickSource,c);const call=c.events.change(photoEvent(action==='remove-plant-photo'?'plant':'scan','old'));
 await c.events.click(clickEvent(action));pending.resolve('old-photo');await call;
 if(action==='remove-plant-photo')assert.equal(c.state.plantPhoto,'');else assert.equal(c.state.scanPhoto,'new-explicit-photo');
}
console.log('PASS account changes stop remaining deletes and obsolete actions; explicit photo edits win over pending uploads');

const firebase=await readFile(new URL('../dist/firebase.js',import.meta.url),'utf8');
const profileSource=firebase.slice(firebase.indexOf('export async function updateUserProfile('),firebase.indexOf('\nfunction safeId(')).replace('export ','');
const logoutSource=firebase.slice(firebase.indexOf('export async function logout('),firebase.indexOf('\nexport async function recover(')).replace('export ','');
const transportSource=firebase.slice(firebase.indexOf('async function write('),firebase.indexOf('\nexport function ensureProfile('));
const firebaseContext=()=>{
 const calls=[],user={uid:'account-a',getIdToken:async()=> 'token-a'};
 const c={auth:{currentUser:user},user,calls,requireFirebase:async()=>{},requirePrivateDatabase:async()=>{},online:()=>true,problem:code=>Object.assign(new Error(code),{code}),
  sdkAuth:{updateProfile:async(target,changes)=>{calls.push({target,changes});},signOut:async()=>calls.push('sign-out')},
  safeId:id=>id,clean:v=>v,config:{databaseURL:'https://example.test'},NAMESPACE:'users',AbortController,setTimeout,clearTimeout,
  fetch:async(url,options)=>{calls.push({url,options});return {ok:true,status:200,json:async()=>({}),headers:{get:()=> 'etag'}};}};
 vm.createContext(c);vm.runInContext(profileSource+'\n'+logoutSource+'\n'+transportSource,c);return c;
};
{
 const c=firebaseContext(),pending=deferred();c.requireFirebase=()=>pending.promise;const call=c.updateUserProfile({displayName:'Old name'},'account-a');c.auth.currentUser={uid:'account-b'};pending.resolve();
 await assert.rejects(call,{code:'app/auth-required'});assert.equal(c.calls.length,0);
}
{
 const c=firebaseContext();await c.updateUserProfile({displayName:'Updated A'},'account-a');assert.equal(c.calls[0].target,c.user);
 await assert.rejects(c.updateUserProfile({displayName:'Wrong target'},'account-b'),{code:'app/auth-required'});assert.equal(c.calls.length,1);
}
{
 const c=firebaseContext(),pending=deferred();c.requireFirebase=()=>pending.promise;const call=c.logout('account-a');c.auth.currentUser={uid:'account-b'};pending.resolve();assert.equal(await call,false);assert.equal(c.calls.length,0);
}
for(const operation of ['write','readOwnProfile'])for(const phase of ['private-check','token']){
 const c=firebaseContext(),started=deferred(),pending=deferred();
 if(phase==='private-check')c.requirePrivateDatabase=()=>{started.resolve();return pending.promise;};
 else c.user.getIdToken=()=>{started.resolve();return pending.promise;};
 const call=operation==='write'?c.write('account-a','profile',{displayName:'Updated'}):c.readOwnProfile('account-a');
 await started.promise;c.auth.currentUser={uid:'account-b'};pending.resolve('token-a');await assert.rejects(call,{code:'app/auth-required'});assert.equal(c.calls.length,0);
}
console.log('PASS Firebase profile/logout/read/write keep the original user across initialization, privacy checks and token refresh');
