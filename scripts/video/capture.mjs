// Browser-side capture for scripts/video/produce.mjs. The worker installs this function in its isolated export tab.
// Runs in the export tab. The normal scene player owns the geometry, poses, timeline, in-world text and camera.
export async function recorder({ width, height, fps, videoBitrate, captureCodec, selections }) {
  const data = JSON.parse(document.querySelector('[data-sl-data]').textContent);
  const scene = data.scene,
    settings = data.layer,
    voice = data.voice;
  const timeline = window.SFXTimeline.make(scene, {
    turnSeconds: settings.motion.turnSeconds,
    dwell: settings.flow.dwell,
    arrive: settings.flow.arrive,
    say: settings.say,
    direction: settings.direction,
    pacing: settings.pacing,
    ways: data.ways,
    types: data.types,
    voice: {
      gap: voice.gap,
      rate: voice.rate,
      seconds: Object.fromEntries(Object.entries(voice.clips).map(([k, c]) => [k, c.seconds]))
    }
  });
  const style = document.createElement('style');
  style.textContent =
    '[data-sl-host]{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;max-height:none!important;border:0!important;border-radius:0!important;z-index:2147483640!important}[data-sl-host]>:not(canvas){display:none!important}';
  document.head.append(style);
  await document.fonts.ready;
  const nextPaint = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  await nextPaint();
  const figure = document.querySelector('[data-sl-figure]');
  const canvas = figure.querySelector('canvas');
  const gl = canvas.getContext('webgl');
  if (!gl || canvas.width !== width || canvas.height !== height)
    throw new Error('Full-resolution WebGL canvas unavailable.');

  // Change the branch at the editorial cut. Keep the most recent alternative for later chapters.
  const choices = (scene.choices || []).map((c) => ({ ...c, options: [...c.options].sort((a, b) => a.from - b.from) }));
  let oldKey, active;
  const config = {
    codec: captureCodec,
    width,
    height,
    framerate: fps,
    bitrate: videoBitrate,
    latencyMode: 'realtime',
    avc: { format: 'annexb' }
  };
  if (!(await VideoEncoder.isConfigSupported(config)).supported)
    throw new Error('H.264 WebCodecs does not support this delivery profile.');

  // Each segment begins with a keyframe and is closed before it is checkpointed. CDP transfers encoded bytes only.
  window.captureSceneSegment = async (start, end, spans) => {
    let error,
      count = 0,
      last = -1;
    const buffers = [];
    const encoder = new VideoEncoder({
      output: (chunk) => {
        if (chunk.timestamp <= last) {
          error = new Error('Encoder returned non-monotonic frames.');
          return;
        }
        last = chunk.timestamp;
        const bytes = new Uint8Array(chunk.byteLength);
        chunk.copyTo(bytes);
        buffers.push(bytes);
        count++;
      },
      error: (e) => {
        error = e;
      }
    });
    encoder.configure(config);
    try {
      for (let i = start; i < end; i++) {
        const time = i / fps,
          s = spans.find((s) => time < s.end) || spans.at(-1);
        const a = s.from + (s.to - s.from) * Math.min(1, (time - s.start) / (s.end - s.start));
        const chosen = Object.fromEntries(
          choices.map((c) => [c.id, selections[c.id] ?? (c.options.findLast((o) => o.from <= a) ?? c.options[0]).id])
        );
        const key = JSON.stringify(chosen),
          changed = key !== oldKey;
        if (changed) {
          active = timeline.path(chosen);
          oldKey = key;
        }
        figure.dispatchEvent(
          new CustomEvent('sl-show', {
            detail: {
              at: active.played(a),
              ...(changed ? { choose: chosen } : {}),
              captions: false,
              play: false
            }
          })
        );
        await nextPaint();
        if (gl.isContextLost()) throw new Error('WebGL context lost during capture.');
        if (error) throw error;
        const frame = new VideoFrame(canvas, {
          timestamp: Math.round((i * 1000000) / fps),
          duration: Math.round(1000000 / fps)
        });
        try {
          encoder.encode(frame, { keyFrame: i === start });
        } finally {
          frame.close();
        }
        if (encoder.encodeQueueSize > 5) await encoder.flush();
      }
      await encoder.flush();
      if (error) throw error;
      if (count !== end - start) throw new Error('Encoder did not return every rendered frame.');
      const bytes = new Uint8Array(buffers.reduce((sum, b) => sum + b.length, 0));
      let offset = 0;
      for (const b of buffers) {
        bytes.set(b, offset);
        offset += b.length;
      }
      let binary = '';
      for (let p = 0; p < bytes.length; p += 16384) binary += String.fromCharCode(...bytes.subarray(p, p + 16384));
      return btoa(binary);
    } finally {
      encoder.close();
    }
  };
  return JSON.stringify(data);
}
