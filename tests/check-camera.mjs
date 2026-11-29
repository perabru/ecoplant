import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../dist/app.js', import.meta.url), 'utf8');
const cameraSource = source.slice(source.indexOf('function stopCamera('), source.indexOf('\nfunction getCurrentReport('));
const guestSource = source.slice(source.indexOf('async function loadGuest('), source.indexOf('\nasync function persistLocal('));
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};
function stream() {
  const track = { stopped: false, stop() { this.stopped = true; } };
  return { getTracks: () => [track], track };
}
function cameraContext() {
  const requests = [], dialog = { open: false };
  const c = {
    cameraStream: null, cameraRequest: 0, cameraFacing: 'environment',
    icon: () => '', esc: value => String(value),
    navigator: { mediaDevices: { getUserMedia() {
      const request = deferred(); requests.push(request); return request.promise;
    } } },
    $(selector) { return selector === '#camera-video' ? c.video : c.message; },
    openDialog() {
      c.stopCamera(); dialog.open = true;
      c.video = { srcObject: null, play: () => Promise.resolve() };
      c.message = { innerHTML: '' }; return dialog;
    }
  };
  vm.createContext(c); vm.runInContext(cameraSource, c);
  return { c, requests, dialog };
}

// Permissions can complete in reverse order after the user switches cameras.
{
  const { c, requests } = cameraContext();
  const first = c.openCamera(), second = c.openCamera();
  const older = stream(), active = stream();
  requests[1].resolve(active); await second;
  requests[0].resolve(older); await first;
  assert.equal(older.track.stopped, true);
  assert.equal(active.track.stopped, false);
  assert.equal(c.cameraStream, active);
  assert.equal(c.video.srcObject, active);
  c.stopCamera(); assert.equal(active.track.stopped, true);
}

// Rejecting an obsolete permission request must not tear down a newer stream.
{
  const { c, requests } = cameraContext();
  const first = c.openCamera(), second = c.openCamera(), active = stream();
  requests[1].resolve(active); await second;
  requests[0].reject(Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' }));
  await first;
  assert.equal(active.track.stopped, false);
  assert.equal(c.cameraStream, active);
  assert.equal(c.message.innerHTML, '');
}

// A pending video.play() also belongs to its original camera request.
{
  const { c, requests } = cameraContext();
  const playback = deferred(), playing = deferred(), first = c.openCamera(), older = stream();
  c.video.play = () => { playing.resolve(); return playback.promise; };
  requests[0].resolve(older); await playing.promise;
  const second = c.openCamera(), active = stream();
  requests[1].resolve(active); await second;
  playback.reject(new Error('Playback interrupted')); await first;
  assert.equal(older.track.stopped, true);
  assert.equal(active.track.stopped, false);
  assert.equal(c.cameraStream, active);
  assert.equal(c.message.innerHTML, '');
}

// Closing a dialog before consent arrives releases the eventual stream.
{
  const { c, requests, dialog } = cameraContext();
  const pending = c.openCamera(), late = stream();
  dialog.open = false; c.stopCamera();
  requests[0].resolve(late); await pending;
  assert.equal(late.track.stopped, true);
  assert.equal(c.cameraStream, null);
}

// A current permission failure still offers the phone's native image picker.
{
  const { c, requests } = cameraContext();
  const pending = c.openCamera();
  requests[0].reject(Object.assign(new Error('Denied'), { name: 'NotAllowedError' })); await pending;
  assert.match(c.message.innerHTML, /Permita o acesso/);
  assert.match(c.message.innerHTML, /camera-file/);
}
console.log('PASS camera request ownership, late permissions, late playback, track cleanup and error recovery');

for (const storageFailure of ['read', 'write', 'both']) {
  let serial = 0;
  const c = {
    guestSessionUID: '', state: { user: null, profile: {}, plants: [], analyses: [] },
    location: { hash: '#scan' },
    localStorage: {
      getItem() { if (storageFailure !== 'write') throw new Error('Storage blocked'); return null; },
      setItem() { if (storageFailure !== 'read') throw new Error('Quota exceeded'); }
    },
    uuid: () => String(++serial), unsubscribeData() {}, rememberAccessMode() {}, stopBundledPreparation() {},
    modelLoadController: null, scanLoadController: null, clearImportedPlantModel() {}, lastRenderedRoute: '',
    blankData: () => ({ profile: {}, plants: [], analyses: [] }), getCachedData: async () => null,
    restoreDraft() {}, go(hash) { c.location.hash = hash; }, render() {}, finishSplash() {}
  };
  vm.createContext(c); vm.runInContext(guestSource, c);
  await c.loadGuest();
  const firstID = c.state.user.uid;
  assert.equal(c.state.guest, true); assert.equal(c.location.hash, '#scan');
  c.state.guest = false; c.state.user = null;
  await c.loadGuest();
  assert.equal(c.state.user.uid, firstID, 'Re-entry must keep the same guest identity in this tab.');
  assert.equal(serial, 1);
}
console.log('PASS analysis opens with blocked localStorage and preserves the guest identity in the current tab');
