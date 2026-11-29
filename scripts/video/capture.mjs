// Browser-side capture for scripts/video/produce.mjs. The worker installs this function in its isolated export tab.
// Runs in the export tab. The normal scene player owns the geometry, poses, timeline, in-world text and camera.
export async function recorder({ width, height, fps, videoBitrate, captureCodec, selections, card }) {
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
    planes: data.planes,
    effects: data.sound.clips,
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

  // The title card, drawn once at full strength on its own canvas: a soft shade behind it, the site's mark and name, the title and its subtitle,
  // each row centred on the policy's place for it, sized as shares of the frame's height (narrowed together only if the widest row would leave the frame).
  const titled = card ? await drawCard(card) : null;
  const composite = titled ? Object.assign(document.createElement('canvas'), { width, height }) : null;
  const over = composite && composite.getContext('2d');
  async function drawCard(c) {
    const S = c.style;
    const face = new FontFace(S.font.family, 'url(data:font/woff2;base64,' + c.font + ')', { weight: '100 900' });
    await face.load();
    document.fonts.add(face);
    const mark = new Image();
    mark.src = 'data:image/svg+xml;base64,' + btoa(c.mark);
    await mark.decode();
    const out = Object.assign(document.createElement('canvas'), { width, height }),
      g = out.getContext('2d');
    const rgba = (hex, a) => 'rgba(' + [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',') + ',' + a + ')';
    const rows = [{ brand: true, text: c.name, type: S.name }, { text: c.title, type: S.heading }].concat(
      c.subtitle ? [{ text: c.subtitle, type: S.subtitle }] : []
    );
    const setType = (t, k) => {
      g.font = t.weight + ' ' + t.size * height * k + 'px "' + S.font.family + '"';
      g.letterSpacing = t.tracking * t.size * height * k + 'px';
    };
    const measure = (k) =>
      rows.map((r) => {
        setType(r.type, k);
        const w = g.measureText(r.text).width;
        return r.brand ? w + (S.mark.size + S.gap) * height * k : w;
      });
    const widest = Math.max(...measure(1)),
      k = Math.min(1, (width - 2 * S.mark.size * height) / widest);
    const widths = measure(k),
      gap = S.gap * height * k,
      markPx = S.mark.size * height * k;
    const tall = rows.map((r) => (r.brand ? Math.max(markPx, r.type.size * height * k) : r.type.size * height * k));
    const total = tall.reduce((a, b) => a + b, 0) + gap * (rows.length - 1);
    const cx = S.at[0] * width,
      cy = S.at[1] * height,
      reach = S.scrim.reach * height;
    // The shade: an ellipse round the card, darkest at its middle, gone at its reach beyond the card's edges.
    g.save();
    const rx = Math.max(...widths) / 2 + reach,
      ry = total / 2 + reach;
    g.translate(cx, cy);
    g.scale(rx / ry, 1);
    const shade = g.createRadialGradient(0, 0, 0, 0, 0, ry);
    shade.addColorStop(0, rgba(S.scrim.color, S.scrim.opacity));
    shade.addColorStop(1, rgba(S.scrim.color, 0));
    g.fillStyle = shade;
    g.fillRect(-ry, -ry, 2 * ry, 2 * ry);
    g.restore();
    g.shadowColor = S.shadow.color;
    g.shadowBlur = S.shadow.blur * height * k;
    g.textBaseline = 'middle';
    let y = cy - total / 2;
    rows.forEach((r, i) => {
      const mid = y + tall[i] / 2;
      setType(r.type, k);
      g.fillStyle = r.type.color;
      if (r.brand) {
        const x = cx - widths[i] / 2;
        g.drawImage(mark, x, mid - markPx / 2, markPx, markPx);
        g.textAlign = 'left';
        g.fillText(r.text, x + markPx + gap, mid);
      } else {
        g.textAlign = 'center';
        g.fillText(r.text, cx, mid);
      }
      y += tall[i] + gap;
    });
    return out;
  }
  // How strongly the card shows at a second of the film: eased in over fadeIn, held, eased out over fadeOut.
  const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
  const shown = (t) => {
    if (!titled) return 0;
    const u = t - card.start;
    return u < card.fadeIn ? ease(u / card.fadeIn) : u < card.fadeIn + card.hold ? 1 : 1 - ease((u - card.fadeIn - card.hold) / card.fadeOut);
  };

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

  // The scene at an authored second: its branch where the edition chose one, else the latest alternative begun; the player draws it.
  const showAt = async (a) => {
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
  };

  // A still at full resolution, as a PNG: the scene at an authored second, with a card over it when one is given (a thumbnail).
  window.captureStill = async (a, still) => {
    await showAt(a);
    const out = Object.assign(document.createElement('canvas'), { width, height }),
      g = out.getContext('2d');
    g.drawImage(canvas, 0, 0);
    if (still) g.drawImage(await drawCard(still), 0, 0);
    return out.toDataURL('image/png').slice('data:image/png;base64,'.length);
  };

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
        await showAt(s.from + (s.to - s.from) * Math.min(1, (time - s.start) / (s.end - s.start)));
        if (error) throw error;
        // The scene's frame, with the title card over it while it shows.
        const strength = shown(time);
        let picture = canvas;
        if (strength > 0) {
          over.globalAlpha = 1;
          over.drawImage(canvas, 0, 0);
          over.globalAlpha = strength;
          over.drawImage(titled, 0, 0);
          picture = composite;
        }
        const frame = new VideoFrame(picture, {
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
