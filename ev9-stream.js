// On Apple devices the native HLS player handles the local VOD playlists.
// Other browsers read the same keyframe-aligned audio/video fragments.
(() => {
  const mime = 'video/mp4; codecs="avc1.640028, mp4a.40.2"';
  if (!window.MediaSource?.isTypeSupported(mime)) return;
  async function read(url) {
    for (let attempt = 0; ; attempt++) {
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return await response.arrayBuffer();
      } catch (err) {
        if (attempt === 2) throw err;
        await new Promise(resolve => setTimeout(resolve, 450 * (attempt + 1)));
      }
    }
  }

  for (const video of document.querySelectorAll('.ev9-doc video[src*=".m3u8"]')) {
    // Prefer native HLS on Safari and MSE on Chromium for reliable scrubbing.
    if (navigator.vendor === 'Apple Computer, Inc.' && video.canPlayType('application/vnd.apple.mpegurl')) continue;
    const url = video.src;
    const source = new MediaSource();
    let busy = false, buffer, list, initialized = false;
    const has = t => {
      const ranges = buffer.buffered;
      for (let i = 0; i < ranges.length; i++) {
        if (t >= ranges.start(i) && t < ranges.end(i)) return true;
      }
      return false;
    };
    const append = bytes => new Promise(resolve => {
      buffer.addEventListener('updateend', resolve, {once:true});
      buffer.appendBuffer(bytes);
    });
    async function pump() {
      if (busy || source.readyState === 'closed' || (video.paused && !video.seeking)) return;
      if (source.readyState === 'ended') {
        if (!initialized || !video.seeking) return;
        // A user can seek back to an earlier, unloaded segment after the end.
        buffer.timestampOffset = -.083;
      }
      busy = true;
      try {
        if (!initialized) {
          const data = new TextDecoder().decode(await read(url));
          const init = data.match(/#EXT-X-MAP:URI="([^"]+)"/)[1];
          let duration = 0;
          list = Array.from(data.matchAll(/#EXTINF:([\d.]+),[^\n]*\n([^\s]+)/g), match => {
            const start = duration;
            duration += Number(match[1]);
            return {start, end:duration, url:new URL(match[2],url)};
          });
          buffer = source.addSourceBuffer(mime);
          // The five original streams carry a common two-frame B-frame lead-in.
          buffer.timestampOffset = -.083;
          source.duration = duration;
          await append(await read(new URL(init,url)));
          initialized = true;
        }
        while (source.readyState === 'open' && (!video.paused || video.seeking)) {
          const now = video.currentTime;
          const next = list.find(part => part.end > now - .2 && part.start <= now + 12
            && !has((part.start + part.end) / 2));
          if (!next) break;
          await append(await read(next.url));
        }
        const last = list[list.length - 1];
        if (video.currentTime >= last.start - 0.2 && has((last.start + last.end) / 2)) {
          source.endOfStream();
        }
      } catch (err) {
        if (source.readyState === 'open' && !buffer?.updating) source.endOfStream('network');
      } finally {
        busy = false;
      }
    }
    source.addEventListener('sourceopen',pump);
    for (const event of ['play','timeupdate','seeking','waiting']) video.addEventListener(event,pump);
    video.src = URL.createObjectURL(source);
  }
})();
