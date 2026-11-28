// Compressed bytes live in the static bundle. Only the active score is decoded.
// Its independent gain envelope lets a new board enter while the old one fades.
function createBattlefieldSamples(context, bank, musicBus) {
  const effects = new Map();
  let prepared = false, selection = null, generation = 0, playing = null;

  async function decode(key) {
    const encoded = bank[key];
    if (!encoded) return null;
    try {
      const binary = atob(encoded), bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return await context.decodeAudioData(bytes.buffer);
    } catch { return null; }
  }

  function fadeOut() {
    if (!playing) return;
    const { source, gain } = playing, now = context.currentTime;
    playing = null;
    const level = gain.gain.value;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(level, now);
    gain.gain.linearRampToValueAtTime(0, now + .6);
    source.stop(now + .61);
  }

  async function setBiome(key) {
    if (key === selection) return;
    selection = key;
    const version = ++generation;
    if (!key) { fadeOut(); return; }
    const buffer = await decode('music/' + key);
    if (version !== generation) return;
    fadeOut();
    if (!buffer) return;
    const source = context.createBufferSource(), gain = context.createGain();
    source.buffer = buffer;
    source.loop = true;
    source.connect(gain);
    gain.connect(musicBus);
    const now = context.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(1, now + .6);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
    source.start(now);
    playing = { source, gain };
  }

  async function prepareEffects() {
    if (prepared) return;
    prepared = true;
    await Promise.all(Object.keys(bank).filter(key => key.startsWith('fx/')).map(async key => {
      const buffer = await decode(key);
      if (buffer) effects.set(key.slice(3), buffer);
    }));
  }

  return { setBiome, prepareEffects, effect: name => effects.get(name) };
}
