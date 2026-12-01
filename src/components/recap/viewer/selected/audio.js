const sound = { context: null, buffers: null, music: null, level: null, output: null, effects: [] };

const stopEffects = () => {
  for (const source of sound.effects.splice(0)) source.stop();
};

const stopMusic = () => {
  sound.music?.stop();
  sound.music = null;
};

const audible = () => sound.buffers && !state.muted && running();

const playEffect = (cue, when) => {
  const source = sound.context.createBufferSource();
  const level = sound.context.createGain();
  source.buffer = sound.buffers[cue.sample];
  source.playbackRate.value = cue.rate ?? 1;
  level.gain.setValueAtTime(cue.gain, when);
  if (cue.length) {
    level.gain.setValueAtTime(cue.gain, when + cue.length * 0.75);
    level.gain.linearRampToValueAtTime(0, when + cue.length);
  }
  source.connect(level).connect(sound.output);
  source.start(when);
  if (cue.length) source.stop(when + cue.length + 0.02);
  sound.effects.push(source);
};

const scheduleEffects = () => {
  stopEffects();
  if (!audible()) return;
  const now = sound.context.currentTime + 0.03;
  for (const cue of cuesFor(current())) {
    if (cue.start >= state.local - 0.02) playEffect(cue, now + Math.max(0, cue.start - state.local));
  }
};

const scheduleDuck = () => {
  if (!sound.music) return;
  const gain = sound.level.gain;
  const now = sound.context.currentTime;
  const full = TIMELINE.music.gain;
  const silence = silenceFor(current());
  gain.cancelScheduledValues(now);
  const inside = silence && state.local >= silence.from && state.local < silence.to;
  gain.setValueAtTime(inside ? 0 : full, now);
  if (!silence || state.local >= silence.to) return;
  const at = (local) => now + 0.03 + Math.max(0, local - state.local);
  if (!inside) {
    gain.setValueAtTime(full, at(silence.from));
    gain.linearRampToValueAtTime(0, at(silence.from) + 0.08);
  }
  gain.setValueAtTime(0, at(silence.to));
  gain.linearRampToValueAtTime(full, at(silence.to) + 0.05);
};

const startMusic = () => {
  stopMusic();
  if (!audible()) return;
  const source = sound.context.createBufferSource();
  sound.level = sound.context.createGain();
  source.buffer = sound.buffers.music;
  source.loop = true;
  source.loopEnd = Math.min(TIMELINE.loop, source.buffer.duration);
  source.connect(sound.level).connect(sound.output);
  source.start(sound.context.currentTime + 0.03, (current().start + state.local) % TIMELINE.loop);
  sound.music = source;
  scheduleDuck();
};

const decode = async () => Object.fromEntries(await Promise.all(Object.entries(AUDIO).map(async ([name, uri]) => {
  const response = await fetch(uri, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`Audio returned HTTP ${response.status}`);
  return [name, await sound.context.decodeAudioData(await response.arrayBuffer())];
})));

const unlockSound = async () => {
  if (!state.muted) {
    try {
      sound.context ??= new AudioContext();
      if (!sound.output) {
        sound.output = sound.context.createDynamicsCompressor();
        sound.output.threshold.value = -8;
        sound.output.knee.value = 6;
        sound.output.ratio.value = 8;
        sound.output.attack.value = 0.003;
        sound.output.release.value = 0.18;
        sound.output.connect(sound.context.destination);
      }
      await sound.context.resume();
      sound.buffers ??= await decode();
    } catch {
      state.muted = true;
      $('#status').textContent = UI[state.locale].audio;
    }
  }
};

const toggleSound = async () => {
  state.muted = !state.muted;
  remember('recap-muted', state.muted);
  $('#status').textContent = '';
  if (state.started) await unlockSound();
  rebase();
};
