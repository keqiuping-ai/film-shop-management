const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'public', 'realtime-calls.js'), 'utf8');

function createClient(userId, language = 'zh') {
  const elements = new Map();
  const storage = new Map();
  const pcs = [];
  const createdAudios = [];
  const levelChecks = [];
  let level = 0;
  const cameraCalls = [];

  class Element {
    constructor(id = '') {
      this.id = id; this.textContent = ''; this.dataset = {}; this.hidden = false; this.muted = false;
      this.srcObject = null; this.isConnected = true; this.style = {}; this.children = [];
      this.classList = { add() {}, remove() {}, toggle() {} };
      this.scrollTop = 0; this.scrollHeight = 100;
    }
    appendChild(child) { this.children.push(child); child.isConnected = true; return child; }
    remove() { this.isConnected = false; }
    play() { return Promise.resolve(); }
    pause() {}
    closest() { return this; }
  }
  const remoteAudio = new Element('remote-audio');

  const element = id => {
    if (!elements.has(id)) elements.set(id, new Element(id));
    return elements.get(id);
  };

  class FakeTrack {
    constructor(id) { this.id = id; this.kind = 'audio'; this.readyState = 'live'; }
    clone() { return new FakeTrack(`${this.id}-clone`); }
    stop() { this.readyState = 'ended'; }
    attach() { const audio = new Element(); audio.dataset.participantIdentity = ''; return audio; }
    detach() { return []; }
  }

  class FakeMediaStream {
    constructor(tracks = []) { this.tracks = tracks; }
    getAudioTracks() { return this.tracks.filter(track => track.kind === 'audio'); }
    getTracks() { return this.tracks; }
  }

  class FakeAudioContext {
    constructor() { this.state = 'running'; this.destination = {}; this.closed = false; }
    createMediaStreamSource(stream) { return { stream, connect() {}, disconnect() {} }; }
    createAnalyser() { return { getFloatTimeDomainData: samples => samples.fill(level) }; }
    resume() { this.state = 'running'; return Promise.resolve(); }
    close() { this.closed = true; return Promise.resolve(); }
  }

  class FakeDataChannel {
    constructor() { this.readyState = 'connecting'; this.sent = []; }
    send(value) { this.sent.push(value); }
    close() { this.readyState = 'closed'; this.onclose?.(); }
    emit(type, delta = '') { this.onmessage?.({ data:JSON.stringify({ type, delta }) }); }
  }

  class FakePeerConnection {
    constructor() { this.connectionState = 'new'; this.channel = null; this.closed = false; pcs.push(this); }
    addTrack(track, stream) { this.addedTrack = track; this.addedStream = stream; }
    createDataChannel() { this.channel = new FakeDataChannel(); return this.channel; }
    createOffer() { return Promise.resolve({ type:'offer', sdp:'fake-offer' }); }
    setLocalDescription(value) { this.localDescription = value; return Promise.resolve(); }
    setRemoteDescription(value) {
      this.remoteDescription = value; this.connectionState = 'connected';
      this.channel.readyState = 'open'; this.channel.onopen?.();
      this.ontrack?.({ streams:[new FakeMediaStream([new FakeTrack(`translated-${userId}`)])] });
      return Promise.resolve();
    }
    close() { this.closed = true; this.connectionState = 'closed'; }
  }

  const document = {
    documentElement:{ lang:language }, body:new Element('body'),
    getElementById:id => element(id),
    querySelector:() => element('active-call'),
    querySelectorAll:selector => selector.includes('language-option') ? [] : selector.includes('audio[data-participant-identity]') ? [remoteAudio] : [],
    addEventListener() {}
  };
  const state = { users:[], messageUsers:[], voiceCalls:[] };
  const fakeLivekit = { VideoPresets:{ h180:{ resolution:{ width:320, height:180 }, encoding:{ maxBitrate:160000, maxFramerate:20 } } } };
  const window = {
    __QUAD_CALL_TEST_MODE__:true,
    AudioContext:FakeAudioContext,
    LivekitClient:fakeLivekit,
    getQuadCallContext:() => ({ user:{ id:userId, name:userId }, state }),
    setQuadCallState() {},
    api:async url => url === '/api/realtime-translation/session' ? { value:`secret-${userId}` } : { calls:[] },
    addEventListener() {}, focus() {}
  };
  const context = {
    window, document, localStorage:{ getItem:key => storage.get(key) || null, setItem:(key, value) => storage.set(key, String(value)) },
    navigator:{ serviceWorker:{ addEventListener() {} } }, MutationObserver:class { observe() {} },
    MediaStream:FakeMediaStream, Audio:class extends Element { constructor() { super(); createdAudios.push(this); } }, RTCPeerConnection:FakePeerConnection, LivekitClient:fakeLivekit,
    CSS:{ escape:value => String(value) }, Notification:class {}, performance, AbortController,
    fetch:async () => ({ ok:true, text:async () => 'fake-answer' }),
    setTimeout, clearTimeout, setInterval:fn => { levelChecks.push(fn); return fn; }, clearInterval:fn => { if (levelChecks.includes(fn)) levelChecks.splice(levelChecks.indexOf(fn),1); }, alert() {}
  };
  vm.runInNewContext(source, context, { filename:'realtime-calls.js' });
  return {
    calls:window.QuadCalls, pcs, elements, remoteAudio, createdAudios, cameraCalls,
    sample: value => { level = value; levelChecks.forEach(fn => fn()); },
    setRemoteTrack(identity) {
      const track = new FakeTrack(`remote-${identity}`);
      remoteAudio.dataset.participantIdentity = identity;
      const publication = { track:{ mediaStreamTrack:track } };
      const participant = { identity, audioTrackPublications:new Map([['audio', publication]]) };
      window.QuadCalls.__test.setRoom({ remoteParticipants:new Map([[identity, participant]]) });
      return track;
    },
    setRemoteTracks(identities) {
      const participants = new Map(identities.map(identity => {
        const track = new FakeTrack(`remote-${identity}`);
        const publication = { track:{ mediaStreamTrack:track } };
        return [identity, { identity, audioTrackPublications:new Map([['audio', publication]]) }];
      }));
      window.QuadCalls.__test.setRoom({ remoteParticipants:participants });
    },
    setVideoRoom(identity = 'employee') {
      const videoTrack = new FakeTrack(`camera-${userId}`);
      videoTrack.kind = 'video';
      const publication = { track:videoTrack };
      window.QuadCalls.__test.setRoom({
        remoteParticipants:new Map([[identity, { identity }]]),
        localParticipant:{
          async setCameraEnabled(enabled, capture, publish) { cameraCalls.push({ enabled, capture, publish }); return enabled ? publication : undefined; }
        }
      });
    }
  };
}

async function runTranslationRound(client, targetLanguage, localInput, remoteOutput) {
  await client.calls.setTranslationMode('translate');
  await client.calls.setTranslationLanguage(targetLanguage);
  const remotePc = client.pcs.at(-1);
  assert(remotePc);
  assert.match(remotePc.addedTrack.id, /^remote-.*-clone$/);
  assert.equal(client.remoteAudio.muted, false);
  assert.equal(client.remoteAudio.volume, 1);
  remotePc.channel.emit('session.input_transcript.delta', localInput);
  remotePc.channel.emit('session.output_transcript.delta', remoteOutput);
  assert.equal(client.elements.get('quadCallSourceTranscript').textContent, localInput);
  assert.equal(client.elements.get('quadCallTranslatedTranscript').textContent, remoteOutput);
  assert.match(client.elements.get('quadCallTranslationStatus').textContent, /实时翻译已开启|live translation/i);
  return { remotePc };
}

test('two independent accounts can translate in opposite directions for repeated rounds', async () => {
  const owner = createClient('owner');
  const employee = createClient('employee', 'en');
  owner.setRemoteTrack('employee');
  employee.setRemoteTrack('owner');

  await Promise.all([
    runTranslationRound(owner, 'zh', 'How are you?', '你好吗？'),
    runTranslationRound(employee, 'en', '今天可以施工。', 'We can do the installation today.')
  ]);
  assert.equal(owner.calls.__test.translationState().sidecars.length, 1);
  assert.equal(employee.calls.__test.translationState().sidecars.length, 1);

  await Promise.all([owner.calls.setTranslationMode('direct'), employee.calls.setTranslationMode('direct')]);
  assert.equal(owner.calls.__test.translationState().sidecars.length, 0);
  assert.equal(employee.calls.__test.translationState().sidecars.length, 0);
  await new Promise(resolve => setTimeout(resolve, 320));
  assert(owner.pcs.every(pc => pc.closed), 'Owner translation peer connections must be released after direct mode');
  assert(employee.pcs.every(pc => pc.closed), 'Employee translation peer connections must be released after direct mode');

  await Promise.all([
    runTranslationRound(owner, 'zh', 'Good morning.', '早上好。'),
    runTranslationRound(employee, 'en', '谢谢。', 'Thank you.')
  ]);
  assert.equal(owner.calls.__test.translationState().sidecars.length, 1);
  assert.equal(employee.calls.__test.translationState().sidecars.length, 1);
  assert.equal(owner.pcs.length, 2, 'Owner must establish one fresh remote translation session for the second round');
  assert.equal(employee.pcs.length, 2, 'Employee must establish one fresh remote translation session for the second round');

  await Promise.all([owner.calls.setTranslationMode('direct'), employee.calls.setTranslationMode('direct')]);
});

test('Spanish translation and captions duck only audible translated speech and restore original sound', async () => {
  const client = createClient('owner');
  client.setRemoteTrack('employee');
  const { remotePc } = await runTranslationRound(client, 'es', 'Three meters', 'Tres metros');
  assert.equal(client.calls.__test.translationState().sidecars[0].targetLanguage, 'es');
  client.sample(0);
  assert.equal(client.remoteAudio.volume, 1);
  client.sample(0.1);
  assert.equal(client.remoteAudio.volume, 0.12);
  await new Promise(resolve => setTimeout(resolve, 260));
  client.sample(0);
  assert.equal(client.remoteAudio.volume, 1);
  client.sample(0.1);
  remotePc.channel.close();
  assert.equal(client.remoteAudio.volume, 1);
  assert.equal(client.calls.__test.normalizeCallTranscript('词控建设膜和漆面保护模'), '磁控溅射膜和漆面保护膜');
});

test('a stopped translation session cannot overwrite the direct-call state with a stale callback', async () => {
  const client = createClient('owner');
  client.setRemoteTrack('employee');

  const { remotePc:stalePc } = await runTranslationRound(client, 'en', 'Hello.', '你好。');
  await client.calls.setTranslationMode('direct');
  const status = client.elements.get('quadCallTranslationStatus');
  assert.match(status.textContent, /直接通话|direct call/i);

  stalePc.channel.readyState = 'open';
  stalePc.channel.onopen?.();
  stalePc.ontrack?.({ streams:[] });

  assert.match(status.textContent, /直接通话|direct call/i, 'A stale OpenAI callback must not show translation as ready');
  assert.equal(client.calls.__test.translationState().sidecars.length, 0);
});

test('an unexpected translation channel close restores direct audio and reports the disconnect', async () => {
  const client = createClient('owner');
  client.setRemoteTrack('employee');

  const { remotePc:pc } = await runTranslationRound(client, 'en', 'Hello.', '你好。');
  pc.channel.close();

  assert.equal(client.remoteAudio.muted, false);
  assert.equal(client.calls.__test.translationState().sidecars.length, 0);
  assert.match(client.elements.get('quadCallTranslationStatus').textContent, /已断开|disconnected/i);
});

test('Safari translation playback accepts a remote track without an event stream', async () => {
  const client = createClient('owner');
  client.setRemoteTrack('employee');

  await client.calls.setTranslationMode('translate');
  await client.calls.setTranslationLanguage('en');
  const pc = client.pcs.findLast(item => /^remote-.*-clone$/.test(item.addedTrack.id));
  pc.ontrack({ streams:[], track:{ id:'translated-track' } });

  assert.equal(pc.channel.readyState, 'open');
  const translatedAudio = client.createdAudios.at(-1);
  assert.equal(translatedAudio.srcObject.getTracks()[0].id, 'translated-track');
});

test('optional video starts at 360p 15fps and stops without touching translation', async () => {
  const client = createClient('owner');
  client.setVideoRoom();

  await client.calls.toggleCamera();
  assert.equal(client.calls.__test.cameraState().enabled, true);
  assert.equal(client.cameraCalls[0].capture.resolution.width, 640);
  assert.equal(client.cameraCalls[0].capture.resolution.height, 360);
  assert.equal(client.cameraCalls[0].capture.frameRate, 15);
  assert.equal(client.cameraCalls[0].publish.videoEncoding.maxBitrate, 400_000);
  assert.equal(client.cameraCalls[0].publish.videoEncoding.maxFramerate, 15);
  assert.equal(client.cameraCalls[0].publish.simulcast, true);
  assert.equal(client.calls.__test.translationState().sidecars.length, 0);

  await client.calls.toggleCamera();
  assert.equal(client.calls.__test.cameraState().enabled, false);
  assert.equal(client.cameraCalls[1].enabled, false);
  assert.equal(client.calls.__test.translationState().sidecars.length, 0);
});

test('group calls keep the speakers separate and pair each original with its translation', async () => {
  const client = createClient('owner');
  client.setRemoteTracks(['employee', 'manager']);
  await client.calls.setTranslationMode('translate');
  await client.calls.setTranslationLanguage('zh');
  const state = client.calls.__test.translationState();
  assert.deepEqual(Array.from(state.sidecars, entry => entry.participantIdentity), ['employee', 'manager']);
  assert.deepEqual(client.pcs.map(pc => pc.addedTrack.id), ['remote-employee-clone', 'remote-manager-clone']);
  client.pcs[0].channel.emit('session.input_transcript.delta', 'Three meters');
  client.pcs[1].channel.emit('session.input_transcript.delta', 'Five rolls');
  client.pcs[1].channel.emit('session.output_transcript.delta', '五卷');
  client.pcs[0].channel.emit('session.output_transcript.delta', '三米');
  assert.equal(client.elements.get('quadCallSourceTranscript').textContent, 'Three meters\nFive rolls');
  assert.equal(client.elements.get('quadCallTranslatedTranscript').textContent, '三米\n五卷');
  await client.calls.setTranslationMode('direct');
  assert.equal(client.calls.__test.translationState().sidecars.length, 0);
  assert.equal(client.remoteAudio.muted, false);
});
