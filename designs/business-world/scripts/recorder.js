// The footage recorder: the stage's canvas (and optionally a soundtrack's audio) into a file.
// Data: data/broadcast.json "footage". Usage: const r = new SFXRecorder(canvas, footage, audioStream?); await r.start(); const blob = await r.stop();
//   SFXRecorder.supported() -> mime type or null; await SFXRecorder.chooseFolder(); await SFXRecorder.save(folderOrNull, fileName, blob).
(function () {
  'use strict';

  function supported(footage) {
    if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return null;
    var list = (footage && footage.mimeTypes) || SFXRecorder.mimeTypes || [];
    for (var i = 0; i < list.length; i++) if (MediaRecorder.isTypeSupported(list[i])) return list[i];
    return null;
  }

  function SFXRecorder(canvas, footage, audio) {
    this.canvas = canvas;
    this.footage = footage;
    this.audio = audio || null;
    this.chunks = [];
    this.rec = null;
    this.mime = null;
  }

  // supported() takes no arguments in the pinned API: the media types come from the footage of the last recorder made, or are set on SFXRecorder.mimeTypes.
  SFXRecorder.mimeTypes = [];
  SFXRecorder.supported = function () { return supported(null); };

  SFXRecorder.prototype.start = async function () {
    SFXRecorder.mimeTypes = this.footage.mimeTypes;
    this.mime = supported(this.footage);
    if (!this.mime) throw new Error('no supported recording type');
    var stream = this.canvas.captureStream(this.footage.fps);
    if (this.audio) this.audio.getAudioTracks().forEach(function (t) { stream.addTrack(t); });
    this.chunks = [];
    this.rec = new MediaRecorder(stream, { mimeType: this.mime, videoBitsPerSecond: this.footage.bitsPerSecond });
    var self = this;
    this.rec.ondataavailable = function (e) { if (e.data && e.data.size) self.chunks.push(e.data); };
    this.rec.start();
  };

  SFXRecorder.prototype.stop = function () {
    var self = this;
    return new Promise(function (resolve) {
      self.rec.onstop = function () {
        self.rec.stream.getTracks().forEach(function (t) { t.stop(); });
        resolve(new Blob(self.chunks, { type: self.mime }));
      };
      self.rec.stop();
    });
  };

  SFXRecorder.chooseFolder = async function () {
    if (typeof window.showDirectoryPicker !== 'function') return null;
    try { return await window.showDirectoryPicker({ mode: 'readwrite' }); } catch (err) { return null; }
  };

  SFXRecorder.save = async function (folder, fileName, blob) {
    if (folder) {
      var handle = await folder.getFileHandle(fileName, { create: true });
      var w = await handle.createWritable();
      await w.write(blob);
      await w.close();
      return;
    }
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  };

  window.SFXRecorder = SFXRecorder;
})();
