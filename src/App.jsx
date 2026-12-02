import { useEffect, useMemo, useRef, useState } from 'react';
import { sampleBrightness, layout, demoPortrait } from './engine.js';
import { listRepos, fetchCode, lineUrl, normalizeUsername } from './github.js';
import { buildPage } from './export.js';
import { createPortraitFrameLoop } from './animation.js';
import { exportGif, exportVideo, getVideoFormat } from './animationExport.js';
import { HeroCursorField, HeroDemo } from './HeroVisual.jsx';

const DEFAULTS = { density: 110, brightness: 0, contrast: 1.4, fontSize: 9, fg: '#ece8df', bg: '#0a0a0a' };

export default function App() {
  const [img, setImg] = useState(null);
  const [sources, setSources] = useState([]);
  const [portraitReady, setPortraitReady] = useState(false);
  const [settings, setSettings] = useState(DEFAULTS);
  const [user, setUser] = useState('');
  const [profile, setProfile] = useState('');
  const [repos, setRepos] = useState([]);
  const [picked, setPicked] = useState([]);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [hover, setHover] = useState(null);
  const [pin, setPin] = useState(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [previewImage, setPreviewImage] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [motionMode, setMotionMode] = useState('wave');
  const [playing, setPlaying] = useState(false);
  const [motionSpeed, setMotionSpeed] = useState(0.8);
  const [motionIntensity, setMotionIntensity] = useState(0.65);
  const [exportDuration, setExportDuration] = useState(3);
  const [exportQuality, setExportQuality] = useState(1);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportResult, setExportResult] = useState('');
  const [reducedMotion, setReducedMotion] = useState(false);
  const [cursorMotionEnabled, setCursorMotionEnabled] = useState(true);
  const canvas = useRef();
  const studio = useRef();
  const heroCopy = useRef(null);
  const animationClock = useRef({ seconds: 0 });
  const pointer = useRef(null);
  const animationLoop = useRef(null);
  const renderConfig = useRef(null);
  const demo = useMemo(demoPortrait, []);
  const videoFormat = useMemo(getVideoFormat, []);
  const generated = Boolean(portraitReady && img && sources.length);
  const set = key => event => setSettings(current => ({
    ...current, [key]: event.target.type === 'range' ? Number(event.target.value) : event.target.value,
  }));

  const field = useMemo(
    () => sampleBrightness(img || demo, settings.density, settings),
    [img, demo, settings.density, settings.brightness, settings.contrast],
  );
  const cells = useMemo(() => layout(field, generated ? sources : []), [field, generated, sources]);
  const segments = useMemo(() => {
    if (!generated) return [];
    return cells.flatMap((cell, index) => cell?.seg && cell.seg.c0 === index % field.w ? [cell.seg] : []);
  }, [cells, field.w, generated]);

  renderConfig.current = {
    field, cells, settings, mode: motionMode, speed: motionSpeed, intensity: motionIntensity,
    playing, cursorMotionEnabled, cursorRef: pointer, clock: animationClock,
  };

  useEffect(() => {
    if (!canvas.current) return undefined;
    const loop = createPortraitFrameLoop(canvas.current, renderConfig);
    animationLoop.current = loop;
    loop.wake();
    return () => {
      loop.stop();
      animationLoop.current = null;
    };
  }, []);

  useEffect(() => {
    if (!cursorMotionEnabled) pointer.current = null;
    animationLoop.current?.wake();
  }, [field, cells, settings, generated, playing, motionMode, motionSpeed, motionIntensity, cursorMotionEnabled]);

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      setReducedMotion(preference.matches);
      if (preference.matches) {
        setPlaying(false);
        setCursorMotionEnabled(false);
      }
    };
    update();
    if (preference.addEventListener) {
      preference.addEventListener('change', update);
      return () => preference.removeEventListener('change', update);
    }
    preference.addListener(update);
    return () => preference.removeListener(update);
  }, []);

  const run = async (label, action) => {
    setErr('');
    setBusy(label);
    try {
      await action();
    } catch (error) {
      setErr(error.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy('');
    }
  };

  const loadRepos = event => {
    event.preventDefault();
    setRepos([]);
    setPicked([]);
    setSources([]);
    setPortraitReady(false);
    setProfile('');
    setPlaying(false);
    pointer.current = null;
    setPin(null);
    setHover(null);
    setShowPreview(false);
    animationClock.current.seconds = 0;
    run('Loading public repositories…', async () => {
      const username = normalizeUsername(user);
      const result = await listRepos(username);
      setRepos(result);
      setPicked([]);
      setSources([]);
      setPortraitReady(false);
      setProfile(result[0]?.owner?.login || username);
      setShowPreview(false);
    });
  };

  const loadSource = () => run('Reading selected source files…', async () => {
    const selected = repos.filter(repo => picked.includes(repo.id));
    const lines = [];
    setSources([]);
    setPortraitReady(false);
    setPin(null);
    setHover(null);
    setPlaying(false);
    pointer.current = null;
    animationClock.current.seconds = 0;
    for (let index = 0; index < selected.length; index++) {
      setBusy(`Reading ${selected[index].name} (${index + 1}/${selected.length})…`);
      lines.push(...await fetchCode(selected[index]));
    }
    if (!lines.length) throw new Error('No supported source lines were found. Try repositories with JavaScript, TypeScript, Python, C/C++, C#, Java, HTML, CSS, PHP, Ruby, Swift, Kotlin, Dart, Shell, SQL, R, Go, or Rust files.');
    setSources(lines);
    setPin(null);
    setShowPreview(false);
  });

  const upload = async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    setErr('');
    let bitmap;
    try {
      bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 2048 / Math.max(bitmap.width, bitmap.height));
      const image = document.createElement('canvas');
      image.width = Math.max(1, Math.round(bitmap.width * scale));
      image.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = image.getContext('2d');
      if (!context) throw new Error('Image canvas is unavailable.');
      context.drawImage(bitmap, 0, 0, image.width, image.height);
      setImg(image);
      setPortraitReady(false);
      setPin(null);
      setPlaying(false);
      animationClock.current.seconds = 0;
      pointer.current = null;
      setShowPreview(false);
    } catch {
      setErr('Could not read that image. Choose a valid image file and try again.');
    } finally {
      bitmap?.close();
    }
  };

  const locate = event => {
    const bounds = canvas.current.getBoundingClientRect();
    const column = Math.floor((event.clientX - bounds.left) / bounds.width * field.w);
    const row = Math.floor((event.clientY - bounds.top) / bounds.height * field.h);
    if (column < 0 || column >= field.w || row < 0 || row >= field.h) return null;
    const cell = cells[row * field.w + column];
    return cell && cell.ch !== ' ' && cell.seg ? cell : null;
  };

  const selectSegment = segment => {
    if (!segment) return;
    setPin(segment);
    setHover(null);
    const index = segments.indexOf(segment);
    if (index >= 0) setActiveIndex(index);
  };

  const click = event => {
    const cell = locate(event);
    if (!cell) {
      setPin(null);
      return;
    }
    selectSegment(cell.seg);
  };

  const keySelect = event => {
    if (!segments.length) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown' || event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      const direction = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1;
      const next = (activeIndex + direction + segments.length) % segments.length;
      setActiveIndex(next);
      selectSegment(segments[next]);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      selectSegment(segments[activeIndex]);
    }
  };

  const shown = (pin || hover)?.src;
  const save = () => {
    if (!canvas.current) return;
    canvas.current.toBlob(blob => {
      if (blob) download(blob, 'code-ink.png');
      else setErr('Could not export the portrait as a PNG.');
    });
  };

  const exportPage = () => run('Building your portfolio file…', async () => {
    const html = await buildPage({
      field, cells, settings, user: profile || user.trim(), selectedRepos: repos.filter(repo => picked.includes(repo.id)),
    });
    download(new Blob([html], { type: 'text/html' }), 'code-ink-portfolio.html');
  });

  const exportAnimation = format => run(format === 'gif' ? 'Preparing animated GIF…' : 'Recording video…', async () => {
    setExportResult('');
    setExportProgress(0);
    const options = {
      field, cells, settings, mode: motionMode, speed: motionSpeed, intensity: motionIntensity,
      duration: exportDuration, quality: exportQuality, pointer: pointer.current,
      onProgress: progress => {
        setExportProgress(progress);
        setBusy(`${format === 'gif' ? 'Encoding GIF' : 'Recording video'} · ${Math.round(progress * 100)}%`);
      },
    };
    const blob = format === 'gif'
      ? await exportGif(options)
      : await exportVideo({ ...options, format: videoFormat });
    const extension = format === 'gif' ? 'gif' : blob.type.includes('mp4') ? 'mp4' : 'webm';
    const filename = `code-ink-${motionMode}.${extension}`;
    download(blob, filename);
    setExportResult(`${filename} is ready (${Math.round(blob.size / 1024)} KB).`);
  });

  const resetAnimation = () => {
    animationClock.current.seconds = 0;
    pointer.current = null;
    setPlaying(false);
    animationLoop.current?.wake();
  };

  const preview = () => {
    if (!generated) return;
    setPreviewImage(canvas.current.toDataURL('image/png'));
    setShowPreview(true);
  };

  const reset = () => {
    setSettings(DEFAULTS);
    setImg(null);
    setSources([]);
    setPortraitReady(false);
    setUser('');
    setProfile('');
    setRepos([]);
    setPicked([]);
    setPin(null);
    setHover(null);
    setShowPreview(false);
    setPlaying(false);
    setMotionMode('wave');
    setMotionSpeed(0.8);
    setMotionIntensity(0.65);
    setCursorMotionEnabled(!reducedMotion);
    setExportProgress(0);
    setExportResult('');
    setExportDuration(3);
    setExportQuality(1);
    animationClock.current.seconds = 0;
    pointer.current = null;
    setErr('');
  };

  const Slider = ([key, label, min, max, step]) => (
    <label key={key} className="setting">{label}<input type="range" {...{ min, max, step }} value={settings[key]} onChange={set(key)} /></label>
  );
  const languages = [...new Set(repos.filter(repo => picked.includes(repo.id)).map(repo => repo.language).filter(Boolean))];

  return (
    <>
      <header className="site-header">
        <a className="wordmark" href="#top" aria-label="CODE INK home">CODE INK<span>/</span></a>
        <nav aria-label="Main navigation">
          <a href="#create">01 Create</a>
          <a href="#explore">02 Explore</a>
          <a href="#portfolio">03 Portfolio</a>
        </nav>
        <a className="nav-action" href="#create">Start creating <span aria-hidden="true">↗</span></a>
      </header>
      <section className="hero" aria-labelledby="hero-title">
        <HeroCursorField targetRef={heroCopy} />
        <div className="hero-copy" id="top" ref={heroCopy}>
          <div className="eyebrow"><span className="live-dot" /> A portrait made from your repositories</div>
          <h1 id="hero-title">Your work,<br /><span>in motion.</span></h1>
          <p>Turn the code you’ve written into a portrait you can explore, animate, and share.</p>
          <a className="primary hero-cta" href="#create">Create your code portrait <span aria-hidden="true">↓</span></a>
        </div>
        <HeroDemo />
      </section>
      <main id="create" ref={studio}>
        <div className="workspace">
          <section className="art-column" id="explore" aria-label="Code portrait">
            <div className="stage">
              <canvas
                ref={canvas}
                tabIndex={generated ? 0 : -1}
                role="group"
                aria-label={generated ? 'Code portrait. Use arrow keys to inspect code lines and Enter to select.' : 'Your code portrait will appear here after you select repositories and upload a photo.'}
                aria-describedby="source-detail"
                onPointerMove={event => {
                  if (event.pointerType === 'touch') return;
                  const bounds = canvas.current.getBoundingClientRect();
                  const hit = locate(event)?.seg || null;
                  setHover(current => current === hit ? current : hit);
                  if (generated && cursorMotionEnabled) {
                    pointer.current = {
                      x: (event.clientX - bounds.left) / bounds.width * field.w,
                      y: (event.clientY - bounds.top) / bounds.height * field.h,
                      lastMovedAt: performance.now(),
                      inside: true,
                    };
                    animationLoop.current?.wake();
                  }
                }}
                onPointerLeave={event => {
                  if (event.pointerType === 'touch') return;
                  if (pointer.current) pointer.current = { ...pointer.current, inside: false };
                  setHover(null);
                  animationLoop.current?.wake();
                }}
                onClick={click}
                onKeyDown={keySelect}
              />
              {pin && <div className="hl" style={{
                left: `${pin.c0 / field.w * 100}%`, top: `${pin.row / field.h * 100}%`,
                width: `${pin.len / field.w * 100}%`, height: `${100 / field.h}%`,
              }} />}
              {!generated && <div className="empty-art">
                <span>YOUR CODE / YOUR PORTRAIT</span>
                <p>Select repositories and add a photo to make this space yours.</p>
              </div>}
            </div>
            <div className="info" id="source-detail" aria-live="polite">
              {shown ? <>
                <code>{shown.text}</code>
                <span>{shown.repo} · {shown.path} · {shown.lang} · line {shown.line}</span>
                {lineUrl(shown) && <a href={lineUrl(shown)} target="_blank" rel="noopener noreferrer">Open source on GitHub ↗</a>}
              </> : <span>{generated ? 'Hover, click, tap, or focus the portrait and use arrow keys to inspect its real source.' : 'Source details will be available here after you generate your portrait.'}</span>}
            </div>
          </section>

          <aside className="controls">
            <section className="control-section">
              <div className="step">01 / SOURCE</div>
              <h2>Choose your work</h2>
              <form onSubmit={loadRepos}>
                <label htmlFor="github-user">GitHub username or profile URL</label>
                <div className="input-row">
                  <input id="github-user" value={user} onChange={event => setUser(event.target.value)} placeholder="octocat or github.com/octocat" autoComplete="url" />
                  <button type="submit" disabled={!user.trim() || Boolean(busy)}>Find repos</button>
                </div>
              </form>
              {repos.length > 0 && <div className="repos">
                <div className="repo-heading">{repos.length} public {repos.length === 1 ? 'repository' : 'repositories'}</div>
                {repos.map(repo => <label key={repo.id} className="repo">
                  <input type="checkbox" disabled={Boolean(busy)} checked={picked.includes(repo.id)} onChange={() => {
                    setPicked(selected => selected.includes(repo.id)
                      ? selected.filter(id => id !== repo.id)
                      : [...selected, repo.id]);
                    setSources([]);
                    setPortraitReady(false);
                    setPin(null);
                    setHover(null);
                    setPlaying(false);
                    animationClock.current.seconds = 0;
                    pointer.current = null;
                    setShowPreview(false);
                  }} />
                  <span className="repo-copy">
                    <span className="repo-title">{repo.name}{repo.language && <small>{repo.language}</small>}</span>
                    <span className="repo-description">{repo.description || 'No description provided.'}</span>
                    <a href={repo.html_url} target="_blank" rel="noopener noreferrer" onClick={event => event.stopPropagation()}>View repository ↗</a>
                  </span>
                </label>)}
                <button className="wide" onClick={loadSource} disabled={!picked.length || Boolean(busy)}>
                  {sources.length ? 'Reload selected source' : `Load source${picked.length ? ` · ${picked.length} selected` : ''}`}
                </button>
              </div>}
              {!busy && repos.length === 0 && profile && <p className="muted">No public repositories were found for @{profile}.</p>}
            </section>

            <section className="control-section">
              <div className="step">02 / PORTRAIT</div>
              <h2>Make it yours</h2>
              <label className="upload-label" htmlFor="portrait-file">Portrait image</label>
              <input id="portrait-file" type="file" accept="image/*" onChange={upload} />
              <button className="primary wide generate" onClick={() => {
                animationClock.current.seconds = 0;
                pointer.current = null;
                setPlaying(false);
                setPortraitReady(true);
                setPin(null);
                setShowPreview(false);
              }} disabled={!img || !sources.length || Boolean(busy) || generated}>
                {generated ? 'Portrait generated' : 'Generate portrait'}
              </button>
              {generated && <p className="muted">{sources.length.toLocaleString()} source lines · {picked.length} repositories</p>}
              <div className="settings">
                {[['density', 'Detail', 50, 220, 5], ['fontSize', 'Character size', 5, 16, 1], ['brightness', 'Brightness', -.4, .4, .02], ['contrast', 'Contrast', .5, 3, .1]].map(Slider)}
                <label className="setting">Ink color<input type="color" value={settings.fg} onChange={set('fg')} /></label>
                <label className="setting">Background color<input type="color" value={settings.bg} onChange={set('bg')} /></label>
              </div>
            </section>

            <section className="control-section animation-section">
              <div className="step">03 / MOTION</div>
              <h2>Animate the portrait</h2>
              <p className="muted">Motion stays attached to the mapped code. Select a region at any time to inspect its source.</p>
              <div className="motion-buttons">
                <button className="primary" onClick={() => setPlaying(value => !value)} disabled={!generated}>
                  {playing ? 'Pause motion' : 'Play motion'}
                </button>
                <button onClick={resetAnimation} disabled={!generated}>Reset</button>
              </div>
              <label className="cursor-toggle">
                <input type="checkbox" checked={cursorMotionEnabled} onChange={event => setCursorMotionEnabled(event.target.checked)} disabled={!generated} />
                <span>Cursor-driven text movement</span>
              </label>
              <p className="motion-note">Nearby characters shift toward and away from the pointer, then settle when it stops. Touch input keeps the portrait still.</p>
              {reducedMotion && <p className="motion-note">Reduced motion is enabled. Play and cursor movement start disabled; opt in above or with Play.</p>}
              <label className="setting motion-select">Animation style
                <select value={motionMode} onChange={event => setMotionMode(event.target.value)} disabled={!generated}>
                  <option value="wave">Gentle wave</option>
                  <option value="ripple">Pointer ripple</option>
                  <option value="flow">Code flow</option>
                </select>
              </label>
              <div className="settings motion-settings">
                <label className="setting">Speed<input type="range" min="0.25" max="1.8" step="0.05" value={motionSpeed} onChange={event => setMotionSpeed(Number(event.target.value))} disabled={!generated} /></label>
                <label className="setting">Intensity<input type="range" min="0" max="1.4" step="0.05" value={motionIntensity} onChange={event => setMotionIntensity(Number(event.target.value))} disabled={!generated} /></label>
              </div>
              <div className="export-options">
                <label className="setting">Loop duration
                  <select value={exportDuration} onChange={event => setExportDuration(Number(event.target.value))} disabled={Boolean(busy)}>
                    <option value="2">2 seconds</option><option value="3">3 seconds</option><option value="4">4 seconds</option><option value="5">5 seconds</option>
                  </select>
                </label>
                <label className="setting">Output size
                  <select value={exportQuality} onChange={event => setExportQuality(Number(event.target.value))} disabled={Boolean(busy)}>
                    <option value="1">Standard</option><option value="1.5">High</option>
                  </select>
                </label>
              </div>
              <div className="button-row animation-exports">
                <button onClick={() => exportAnimation('gif')} disabled={!generated || Boolean(busy) || typeof Worker === 'undefined'}>Export GIF</button>
                <button onClick={() => exportAnimation('video')} disabled={!generated || Boolean(busy) || !videoFormat}>
                  Export {videoFormat ? videoFormat.extension.toUpperCase() : 'video'}
                </button>
              </div>
              <p className="motion-note">GIF creates a {exportDuration}-second repeating loop; video ends after the selected duration.</p>
              {typeof Worker === 'undefined' && <p className="motion-note">Animated GIF export needs Web Worker support in this browser.</p>}
              {!videoFormat && <p className="motion-note">Video export is unavailable: this browser does not support canvas recording in WebM or MP4.</p>}
              {busy && <div className="export-progress" role="status">
                <span>{busy}</span>{exportProgress > 0 && <progress max="1" value={exportProgress} />}
              </div>}
              {exportResult && <p className="success" role="status">{exportResult}</p>}
            </section>

            <section className="control-section share" id="portfolio">
              <div className="step">04 / PORTFOLIO</div>
              <h2>Preview & export</h2>
              <p className="muted">Review your portfolio, then download a self-contained HTML page. No account or hosting is created for you.</p>
              <div className="button-row">
                <button onClick={preview} disabled={!generated}>Preview portfolio</button>
                <button onClick={exportPage} disabled={!generated || Boolean(busy)}>Download HTML</button>
              </div>
              <div className="button-row">
                <button onClick={save} disabled={!generated}>Save PNG</button>
                <button onClick={reset}>Start over</button>
              </div>
              {err && <p className="error" role="alert">{err}</p>}
            </section>
          </aside>
        </div>

        {showPreview && generated && <section className="preview" aria-label="Portfolio preview">
          <div className="preview-heading">
            <div><div className="step">PORTFOLIO PREVIEW</div><h2>{profile || user.trim()}<span> / CODE INK</span></h2></div>
            <button onClick={() => setShowPreview(false)}>Close preview</button>
          </div>
          <img className="preview-art" src={previewImage} alt={`Code portrait for ${profile || user.trim()}`} />
          <div className="preview-repos">
            <div><h3>Selected work</h3><p>{languages.length ? languages.join(' · ') : 'Languages not listed'}</p></div>
            <div className="preview-repo-list">{repos.filter(repo => picked.includes(repo.id)).map(repo => (
              <article key={repo.id}>
                <a href={repo.html_url} target="_blank" rel="noopener noreferrer">{repo.name} ↗</a>
                <p>{repo.description || 'No description provided.'}</p>
                {repo.language && <small>{repo.language}</small>}
              </article>
            ))}</div>
          </div>
        </section>}
      </main>
      <footer>CODE INK <span>— made from work that already exists.</span></footer>
    </>
  );
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
