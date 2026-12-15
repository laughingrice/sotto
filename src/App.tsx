import PartsPanel from './PartsPanel';
import { readScoreFile, writeScoreFile } from './score-file';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownToLine, ArrowLeft, ArrowRight, AudioLines, BookOpen, Check, ChevronDown, CircleHelp, Ear, Eye, EyeOff, FileMusic, FolderOpen, Headphones, Mic, Minus, Music2, PanelLeftClose, PanelLeftOpen, Pause, Play, Plus, Repeat2, RotateCcw, SlidersHorizontal, Volume2, VolumeX, X } from 'lucide-react';
import { mutedParts, type PlaybackMode } from './parts';
import { layoutVisibleParts } from './part-layout';
import { Player } from './audio';
import HelpPage, { isHelpLocation } from './HelpPage';
import { loadPreferences, loadPractice, loadCountIn, remember, rememberScore, savePractice, type PracticeSettings, type MetronomeMode } from './preferences';
import { saveLastScore } from './library';
import RhythmPanel, { type RhythmControl } from './RhythmPanel';
import { LibraryPanel, type LibraryControl } from './LibraryPanel';
import { buildBarHighlights } from './bar-highlight';
import { buildFeedbackLanes, type FeedbackLane } from './score-feedback-layout';
import { activeNotes, cleanSvg, clockTime, makePerformance, measureAt, loopDisplayBeat, validateScore, availableViews, renderingPages, visualEventId, type NotationView, type Score } from './score';
import { INSTRUMENTS, clickStep, isInstrument, voiceInstrument, type ClickMode, type InstrumentId } from './sounds';

const DEFAULT_SCORE = `${import.meta.env.BASE_URL}scores/samples/carcassi.sotto`;
const DEFAULT_KEY = 'builtin:carcassi';

export default function App() {
  const [preferences] = useState(loadPreferences);
  const player = useMemo(() => new Player(), []);
  const [score, setScore] = useState<Score | null>(null);
  const [notationView, setNotationView] = useState<NotationView>('notation');
  const [scoreKey, setScoreKey] = useState(DEFAULT_KEY);
  const [settingsGeneration, setSettingsGeneration] = useState(0);
  const [resumeNeeded, setResumeNeeded] = useState('');
  const [practiceVoice, setPracticeVoice] = useState('melody');
  const [selectedPractice, setSelectedPractice] = useState<string[] | null>(null);
  const [hiddenVoices, setHiddenVoices] = useState<string[]>([]);
  const [playbackMode, setPlaybackMode] = useState<PlaybackMode>('all');
  const [staffGroups, setStaffGroups] = useState<string[][]>([]);
  const [partsOpen, setPartsOpen] = useState(false);
  const pendingRestore = useRef<{ score: Score; settings: PracticeSettings } | null>(null);
  const latestPractice = useRef<{ key: string; settings: PracticeSettings } | null>(null);
  const openedVersion = useRef(0);
  const [error, setError] = useState('');
  const [playing, setPlaying] = useState(false);
  const [beat, setBeat] = useState(0);
  const [bpm, setBpm] = useState(44);
  const [repeats, setRepeats] = useState(true);
  const [follow, setFollow] = useState(preferences.follow);
  const [countIn, setCountIn] = useState(loadCountIn);
  const [countingIn, setCountingIn] = useState(false);
  const [metronomeMode, setMetronomeMode] = useState<MetronomeMode>(preferences.metronomeMode);
  const metronome = metronomeMode !== 'off';
  const metronomeLabel = { off: 'Off', playback: 'Playback', continuous: 'Continuous' }[metronomeMode];
  const [metronomeStarting, setMetronomeStarting] = useState(false);
  const [clickVolume, setClickVolume] = useState(preferences.clickVolume);
  const [clickMode, setClickMode] = useState<ClickMode>(preferences.clickMode);
  const [clickCount, setClickCount] = useState(0);
  const [clickPulse, setClickPulse] = useState(false);
  const [clickAccent, setClickAccent] = useState('downbeat');
  const [soundSettings, setSoundSettings] = useState(false);
  const [soundLoading, setSoundLoading] = useState(false);
  const [instrument, setInstrument] = useState<InstrumentId>(() => {
    try { const saved = localStorage.getItem('sotto.instrument'); return isInstrument(saved) ? saved : 'guitar'; } catch { return 'guitar'; }
  });
  const [partInstruments, setPartInstruments] = useState<Record<string, InstrumentId>>({});
  const readyParts = useRef<Record<string, InstrumentId>>({});
  const [muted, setMuted] = useState<Set<string>>(new Set());
  const [solo, setSolo] = useState<string | null>(null);
  const [volumes, setVolumes] = useState<Record<string, number>>({});
  const [loop, setLoop] = useState(false);
  const [loopStart, setLoopStart] = useState(0);
  const [loopEnd, setLoopEnd] = useState(3);
  const [zoom, setZoom] = useState(preferences.zoom);
  const [help, setHelp] = useState(isHelpLocation);
  const [rhythmVisible, setRhythmVisible] = useState(preferences.rhythmVisible);
  const [microphoneActive, setMicrophoneActive] = useState(false);
  const [feedbackView, setFeedbackView] = useState<'score' | 'timeline'>(() => { try { return localStorage.getItem('sotto.feedbackView') === 'timeline' ? 'timeline' : 'score'; } catch { return 'score'; } });
  const [libraryVisible, setLibraryVisible] = useState(() => ['#onedrive', '#dropbox'].includes(location.hash));
  const [pitchOffset, setPitchOffset] = useState(0);
  const [starting, setStarting] = useState(false);
  const [controlsCollapsed, setControlsCollapsed] = useState(() => {
    try { return localStorage.getItem('sotto.controlsCollapsed') === 'true'; } catch { return false; }
  });
  const libraryControl = useRef<LibraryControl>(null);
  const rhythmControl = useRef<RhythmControl>(null);
  const scoreRoot = useRef<HTMLDivElement>(null);
  const scrollRoot = useRef<HTMLDivElement>(null);
  const zoomAnchor = useRef<{ x: number; y: number } | null>(null);
  const noteElements = useRef(new Map<string, SVGElement[]>());
  const readyInstrument = useRef(instrument);
  const previousActive = useRef(new Set<string>());
  const barElements = useRef(new Map<number, SVGRectElement>());
  const feedbackLanes = useRef<FeedbackLane[]>([]);
  const [followSize, setFollowSize] = useState(0);
  const previousBar = useRef<SVGRectElement | null>(null);
  const lastFollowed = useRef(-1);
  const performance = useMemo(() => score ? makePerformance(score, repeats) : null, [score, repeats]);
  const maxTempo = Math.max(220, score?.bpm ?? 0, bpm);
  const views = availableViews(score);
  const selectedView = views.includes(notationView) ? notationView : views[0];
  const pages = useMemo(() => score ? renderingPages(score, selectedView).map(cleanSvg) : [], [score, selectedView]);
  const displayBeat = loop && performance ? loopDisplayBeat(beat, performance.measures[loopStart]?.start ?? 0, performance.measures[loopEnd]?.end ?? performance.duration) : beat;
  const measure = performance ? measureAt(performance, displayBeat) : null;
  const active = useMemo(() => performance ? activeNotes(performance, displayBeat) : [], [performance, displayBeat]);
  const resolvedInstruments = useMemo(() => Object.fromEntries(score?.voices.map(voice => [voice.id, voiceInstrument(voice, instrument, partInstruments, score)]) ?? []), [score, instrument, partInstruments]);
  const practiceVoices = useMemo(() => score?.voices.filter(voice => selectedPractice ? selectedPractice.includes(voice.id) : practiceVoice === 'all' || practiceVoice === voice.id).map(voice => voice.id) ?? [], [score, selectedPractice, practiceVoice]);
  const hiddenSet = useMemo(() => new Set(hiddenVoices), [hiddenVoices]);
  const effectivelyMuted = useMemo(() => mutedParts(score?.voices.map(voice => voice.id) ?? [], muted, solo, playbackMode, practiceVoices), [score, muted, solo, playbackMode, practiceVoices]);
  useEffect(() => {
    if (!scrollRoot.current) return;
    const observer = new ResizeObserver(() => { lastFollowed.current = -1; setFollowSize(value => value + 1); });
    observer.observe(scrollRoot.current); return () => observer.disconnect();
  }, []);
  useEffect(() => {
    try { localStorage.setItem('sotto.controlsCollapsed', String(controlsCollapsed)); } catch { /* Storage can be unavailable in private browsing. */ }
    lastFollowed.current = -1;
  }, [controlsCollapsed]);

  const openHelp = () => {
    if (!isHelpLocation()) window.history.pushState({ sottoHelp: true }, '', '#help');
    setHelp(true);
  };
  const closeHelp = useCallback(() => {
    setHelp(false);
    if (window.history.state?.sottoHelp) window.history.back();
    else window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }, []);
  useEffect(() => {
    const navigate = () => setHelp(isHelpLocation());
    window.addEventListener('hashchange', navigate); window.addEventListener('popstate', navigate);
  return () => { window.removeEventListener('hashchange', navigate); window.removeEventListener('popstate', navigate); };
  }, []);

  const changeZoom = (next: number) => {
    const scroller = scrollRoot.current;
    const sheet = scoreRoot.current?.getBoundingClientRect();
    if (scroller && sheet?.width && sheet.height) {
      const viewport = scroller.getBoundingClientRect();
      zoomAnchor.current = {
        x: (viewport.left + scroller.clientWidth / 2 - sheet.left) / sheet.width,
        y: (viewport.top + scroller.clientHeight / 2 - sheet.top) / sheet.height,
      };
    }
    const value = Math.max(50, Math.min(250, next));
    if (value <= 100 && scroller) scroller.scrollLeft = 0;
    if (playing) lastFollowed.current = -1;
    setZoom(value);
  };

  useLayoutEffect(() => {
    const anchor = zoomAnchor.current;
    const scroller = scrollRoot.current;
    const sheet = scoreRoot.current?.getBoundingClientRect();
    if (!anchor || !scroller || !sheet) return;
    const viewport = scroller.getBoundingClientRect();
    // Keep the part being read in view while changing the actual SVG size.
    scroller.scrollTo({
      left: zoom <= 100 ? 0 : scroller.scrollLeft + sheet.left + anchor.x * sheet.width - viewport.left - scroller.clientWidth / 2,
      top: scroller.scrollTop + sheet.top + anchor.y * sheet.height - viewport.top - scroller.clientHeight / 2,
      behavior: 'instant',
    });
    zoomAnchor.current = null;
  }, [zoom]);

  const openScore = useCallback((value: unknown, key = DEFAULT_KEY, persist = true) => {
    validateScore(value);
    value.pages.forEach(cleanSvg);
    Object.values(value.renderings ?? {}).forEach(rendering => rendering.pages.forEach(cleanSvg));
    setNotationView('notation');
    if (latestPractice.current) savePractice(latestPractice.current.key, latestPractice.current.settings);
    openedVersion.current++;
    const settings = loadPractice(key, value);
    pendingRestore.current = { score: value, settings };
    player.pause(); setPlaying(false);
    setRepeats(settings.repeats); setLoop(settings.loop); setLoopStart(settings.loopStart); setLoopEnd(settings.loopEnd);
    setMuted(new Set(settings.muted)); setSolo(settings.solo); setVolumes(settings.volumes); setPracticeVoice(settings.practiceVoice); setPartInstruments(settings.instruments ?? {});
    setSelectedPractice(settings.practiceVoices ?? null); setHiddenVoices(settings.hiddenVoices ?? []); setPlaybackMode(settings.playbackMode ?? 'all');
    setBeat(settings.beat); setBpm(settings.bpm); setScore(value); setScoreKey(key); setPitchOffset(settings.pitchOffset); setError(''); if (persist) setResumeNeeded('');
    if (persist) { rememberScore(key); void saveLastScore(key, value).catch(() => setError('Song opened, but its resume copy could not be saved. Your original file is unchanged.')); }
    lastFollowed.current = -1;
  }, [player]);

  useEffect(() => {
    const controller = new AbortController();
    const version = openedVersion.current;
    void (async () => {
      if (await libraryControl.current?.restoreLastScore(() => !controller.signal.aborted && openedVersion.current === version)) return;
      if (controller.signal.aborted || openedVersion.current !== version) return;
      const response = await fetch(DEFAULT_SCORE, { signal: controller.signal });
      if (!response.ok) throw new Error('The example score could not be loaded.');
      const value: unknown = await readScoreFile(await response.blob());
      if (!controller.signal.aborted && openedVersion.current === version) openScore(value, DEFAULT_KEY, false);
    })().catch(reason => { if (reason.name !== 'AbortError') setError(reason.message); });
    return () => { controller.abort(); player.dispose(); };
  }, [openScore, player]);

  useEffect(() => {
    if (!score || !performance) return;
    player.load(score, performance); setPlaying(false);
    const restored = pendingRestore.current;
    if (restored?.score === score) {
      pendingRestore.current = null;
      player.seek(restored.settings.beat); setBeat(restored.settings.beat);
    } else {
      setBeat(0); setLoop(false); setLoopStart(0); setLoopEnd(Math.min(3, performance.measures.length - 1));
    }
    player.onEnded = () => { setPlaying(false); setBeat(performance.duration - .001); };
  }, [score, performance, player]);
  useEffect(() => {
    remember('sotto.preferences', { zoom, follow, clickVolume, clickMode, metronomeMode, rhythmVisible });
  }, [zoom, follow, clickVolume, clickMode, metronomeMode, rhythmVisible]);
  useEffect(() => {
    if (!score) return;
    latestPractice.current = { key: scoreKey, settings: { bpm, beat: displayBeat, repeats, loop, loopStart, loopEnd, muted: [...muted], solo, volumes, pitchOffset, practiceVoice: practiceVoices.length === 1 ? practiceVoices[0] : 'all', practiceVoices, hiddenVoices, playbackMode, instruments: partInstruments } };
  }, [score, scoreKey, bpm, displayBeat, repeats, loop, loopStart, loopEnd, muted, solo, volumes, pitchOffset, practiceVoices, hiddenVoices, playbackMode, partInstruments]);
  useEffect(() => {
    let previous: string | undefined;
    const flush = () => {
      const snapshot = latestPractice.current;
      if (!snapshot) return;
      const serialized = JSON.stringify(snapshot);
      if (serialized !== previous) { savePractice(snapshot.key, snapshot.settings); previous = serialized; }
    };
    const timer = window.setInterval(flush, 500);
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', flush);
    return () => { flush(); window.clearInterval(timer); window.removeEventListener('pagehide', flush); document.removeEventListener('visibilitychange', flush); };
  }, []);
  useEffect(() => player.setPitchOffset(pitchOffset), [pitchOffset, player]);
  useEffect(() => player.tempo(bpm), [bpm, player, performance]);
  useEffect(() => {
    player.onSoundLoading = setSoundLoading;
    player.onError = error => setError(`Sound could not be loaded: ${error.message}`);
    return () => { player.onSoundLoading = () => {}; player.onError = () => {}; };
  }, [player]);
  useEffect(() => {
    let current = true;
    setSoundLoading(true);
    void player.setInstruments(instrument, resolvedInstruments).then(() => {
      if (!current) return;
      readyInstrument.current = instrument; readyParts.current = partInstruments;
      try { localStorage.setItem('sotto.instrument', instrument); } catch { /* Optional preference. */ }
    }).catch(error => {
      if (!current) return;
      setError(`Sound could not be loaded: ${error.message}`);
      setInstrument(readyInstrument.current); setPartInstruments(readyParts.current);
    }).finally(() => { if (current) setSoundLoading(false); });
    return () => { current = false; };
  }, [player, instrument, resolvedInstruments, partInstruments]);
  useEffect(() => player.setMetronomeOptions(clickVolume / 100, clickMode), [player, clickVolume, clickMode]);
  useEffect(() => {
    let timer = 0;
    player.onMetronomeTick = (count, accent) => {
      setClickCount(count); setClickAccent(accent); setClickPulse(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setClickPulse(false), 100);
    };
    return () => { window.clearTimeout(timer); player.onMetronomeTick = () => {}; };
  }, [player]);
  useEffect(() => {
    for (const voice of score?.voices ?? []) {
      player.mute(voice.id, effectivelyMuted.has(voice.id));
      player.volume(voice.id, volumes[voice.id] ?? 1);
    }
  }, [score, effectivelyMuted, volumes, player, performance]);
  useEffect(() => {
    if (!performance) return;
    const start = performance.measures[loopStart]?.start ?? 0;
    const end = performance.measures[loopEnd]?.end ?? performance.duration;
    player.loop(loop, start, end); setBeat(player.beat);
  }, [loop, loopStart, loopEnd, performance, player]);

  useEffect(() => {
    if (!playing) { setCountingIn(false); return; }
    let frame = 0;
    const update = () => { setCountingIn(player.displayCountingIn); setBeat(player.displayBeat); frame = requestAnimationFrame(update); };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [playing, player]);

  useLayoutEffect(() => {
    const elements = new Map<string, SVGElement[]>();
    const visibility = score && scoreRoot.current ? layoutVisibleParts(scoreRoot.current, score, hiddenSet) : null;
    if (visibility) setStaffGroups(previous => JSON.stringify(previous) === JSON.stringify(visibility.groups) ? previous : visibility.groups);
    scoreRoot.current?.querySelectorAll<SVGElement>('.score-note').forEach(element => {
      element.classList.remove('is-active');
      if (element.closest('[data-part-hidden]')) return;
      const id = visualEventId(element);
      elements.set(id, [...(elements.get(id) ?? []), element]);
      const voice = score?.voices.find(voice => voice.id === element.dataset.voice);
      element.style.setProperty('--note-color', voice?.color ?? '#31745e');
      element.setAttribute('role', 'button');
      element.setAttribute('aria-label', `Seek to ${voice?.name.toLowerCase() ?? 'score'} note`);
    });
    noteElements.current = elements; previousActive.current.clear();
    barElements.current = score && scoreRoot.current ? buildBarHighlights(scoreRoot.current, score, visibility?.measureAnchors) : new Map();
    previousBar.current = null;
    const layout = score && scoreRoot.current && feedbackView === 'score' && (rhythmVisible || microphoneActive)
      ? buildFeedbackLanes(scoreRoot.current, score, barElements.current, practiceVoices) : null;
    feedbackLanes.current = layout?.lanes ?? [];
    lastFollowed.current = -1;
    return () => { layout?.dispose(); visibility?.dispose(); feedbackLanes.current = []; };
  }, [pages, score, feedbackView, rhythmVisible, microphoneActive, practiceVoices, hiddenSet]);

  useEffect(() => {
    for (const group of noteElements.current.values()) for (const element of group) element.classList.toggle('voice-muted', effectivelyMuted.has(element.dataset.voice ?? '') && !practiceVoices.includes(element.dataset.voice ?? ''));
  }, [effectivelyMuted, pages, practiceVoices, hiddenSet]);
  useEffect(() => {
    const ids = new Set(active.filter(note => !effectivelyMuted.has(note.voice) || practiceVoices.includes(note.voice)).map(note => note.id));
    for (const id of previousActive.current) if (!ids.has(id)) noteElements.current.get(id)?.forEach(element => element.classList.remove('is-active'));
    for (const id of ids) noteElements.current.get(id)?.forEach(element => element.classList.add('is-active'));
    previousActive.current = ids;
    const currentBar = measure ? barElements.current.get(measure.written) : undefined;
    if (currentBar !== previousBar.current) {
      previousBar.current?.classList.remove('is-current');
      currentBar?.classList.add('is-current');
      previousBar.current = currentBar ?? null;
    }
    if (!follow || !measure || measure.index === lastFollowed.current) return;
    const anchor = currentBar ?? active.map(note => noteElements.current.get(note.id)?.[0]).find(Boolean);
    const scroller = scrollRoot.current;
    if (anchor && scroller) {
      const bounds = anchor.getBoundingClientRect();
      const viewport = scroller.getBoundingClientRect();
      const feedbackBottom = feedbackLanes.current.find(lane => lane.written === measure.written)?.element.getBoundingClientRect().bottom ?? bounds.bottom;
      const outsideY = bounds.top < viewport.top + 50 || Math.max(bounds.bottom, feedbackBottom) > viewport.bottom - 25;
      const outsideX = bounds.left < viewport.left + 15 || bounds.right > viewport.right - 15;
      if (outsideY || outsideX) {
        const rowHeight = Math.max(bounds.bottom, feedbackBottom) - bounds.top;
        const inset = Math.max(8, Math.min(viewport.height * .2, (viewport.height - rowHeight) / 2));
        scroller.scrollTo({
          top: outsideY ? scroller.scrollTop + bounds.top - viewport.top - inset : scroller.scrollTop,
          left: outsideX ? scroller.scrollLeft + bounds.left - viewport.left - Math.max(15, (scroller.clientWidth - bounds.width) / 2) : scroller.scrollLeft,
          behavior: 'smooth',
        });
      }
      lastFollowed.current = measure.index;
    }
  }, [active, effectivelyMuted, follow, measure, zoom, controlsCollapsed, followSize, pages, practiceVoices, hiddenSet]);

  const togglePlay = useCallback(async () => {
    if (starting || !performance) return;
    if (playing) { player.pause(); setPlaying(false); setBeat(player.beat); return; }
    setStarting(true); setError('');
    try { await player.setMetronome(metronome, metronomeMode === 'continuous'); await player.play(countIn); setCountingIn(player.countingIn); setPlaying(true); }
    catch (reason) { setError(`Audio could not start: ${reason instanceof Error ? reason.message : 'please try again'}`); }
    finally { setStarting(false); }
  }, [player, playing, starting, performance, countIn, metronome, metronomeMode]);
  const toggleMetronome = useCallback(async () => {
    if (metronomeStarting) return;
    setMetronomeStarting(true);
    try { const next = metronomeMode === 'off' ? 'playback' : metronomeMode === 'playback' ? 'continuous' : 'off'; await player.setMetronome(next !== 'off', next === 'continuous'); setMetronomeMode(next); }
    catch (reason) { setError(`Metronome could not start: ${reason instanceof Error ? reason.message : 'please try again'}`); }
    finally { setMetronomeStarting(false); }
  }, [player, metronomeMode, metronomeStarting]);

  const seek = useCallback((position: number) => {
    if (!performance) return;
    if (loop && (position < performance.measures[loopStart].start || position >= performance.measures[loopEnd].end)) setLoop(false);
    player.seek(Math.min(position, performance.duration - .001)); setBeat(player.beat);
    lastFollowed.current = -1;
  }, [player, loop, loopStart, loopEnd, performance]);
  const restart = useCallback(() => seek(loop && performance ? performance.measures[loopStart].start : 0), [seek, loop, performance, loopStart]);
  const stepMeasure = useCallback((direction: number) => {
    if (!performance || !measure) return;
    seek(performance.measures[Math.max(0, Math.min(performance.measures.length - 1, measure.index + direction))].start);
  }, [performance, measure, seek]);

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (help || soundSettings || libraryVisible || partsOpen) { if (event.key === 'Escape') { event.preventDefault(); if (help) closeHelp(); setSoundSettings(false); setLibraryVisible(false); setPartsOpen(false); } return; }
      if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
      const target = event.target as HTMLElement;
      if (target.isContentEditable || target.closest('textarea,[contenteditable=true],input:not([type=range]):not([type=checkbox]):not([type=button])')) return;
      // Reserve transport keys even after a button, slider or checkbox gains
      // focus. Prevent the browser's Space-to-click behavior on that control.
      if (['Space', 'ArrowRight', 'ArrowLeft'].includes(event.code)) {
        event.preventDefault(); event.stopPropagation();
        if (event.code === 'Space') { if (!event.repeat) void togglePlay(); }
        else stepMeasure(event.code === 'ArrowRight' ? 1 : -1);
        return;
      }
      if (target.closest('input,select,button')) return;
      if (event.key.toLowerCase() === 'r') restart();
      if (event.key.toLowerCase() === 'm') void toggleMetronome();
      if (event.key.toLowerCase() === 'c') setControlsCollapsed(value => !value);
    };
    document.addEventListener('keydown', keydown, true); return () => document.removeEventListener('keydown', keydown, true);
  }, [togglePlay, stepMeasure, restart, help, soundSettings, libraryVisible, partsOpen, toggleMetronome, closeHelp]);

  const scoreClick = (event: React.MouseEvent) => {
    const element = (event.target as Element).closest('.score-note');
    if (!element || !performance) return;
    const candidates = performance.notes.filter(note => note.id === visualEventId(element));
    const next = candidates.find(note => note.start >= beat - .05) ?? candidates[0];
    if (next) seek(next.start);
  };
  async function downloadBundle() {
    if (!score) return;
    try {
      const href = URL.createObjectURL(await writeScoreFile(score));
      const link = document.createElement('a'); link.href = href; link.download = `${score.title.toLowerCase().replaceAll(' ', '-')}.sotto`; link.click();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
    } catch (error) { setError(error instanceof Error ? error.message : 'Score could not be saved.'); }
  }

  const fullDuration = performance ? clockTime(performance.duration, bpm, score?.beatUnit ?? 1.5) : '0:00';
  const labelFor = (index: number) => {
    const item = performance?.measures[index];
    return item ? `${item.label}${item.occurrence > 1 ? ` · pass ${item.occurrence}` : ''}` : '';
  };

  const partControls = <PartsPanel voices={score?.voices ?? []} practice={practiceVoices} hidden={hiddenVoices} groups={staffGroups} mode={playbackMode}
    muted={effectivelyMuted} solo={solo} instruments={partInstruments} resolved={resolvedInstruments} volumes={volumes} soundLoading={soundLoading}
    onPractice={ids => { setSelectedPractice(ids); setPracticeVoice(ids.length === 1 ? ids[0] : 'all'); }} onHidden={setHiddenVoices}
    onMode={mode => { setPlaybackMode(mode); setMuted(new Set()); setSolo(null); }}
    onSolo={id => { setPlaybackMode('all'); setMuted(current => { const next = new Set(current); next.delete(id); return next; }); setSolo(current => current === id ? null : id); }}
    onMute={id => { if (effectivelyMuted.has(id)) { setPlaybackMode('all'); setSolo(null); const next = new Set(effectivelyMuted); next.delete(id); setMuted(next); } else setMuted(current => new Set([...current, id])); }}
    onInstrument={(id, value) => setPartInstruments(current => { const next = { ...current }; if (value) next[id] = value; else delete next[id]; return next; })}
    onVolume={(id, value) => setVolumes(current => ({ ...current, [id]: value }))}/>;


  return <div className={`app ${controlsCollapsed ? 'controls-collapsed' : ''}`}>
    <header className="app-header">
      <a className="brand" href={import.meta.env.BASE_URL} aria-label="Sotto home"><span className="brand-symbol"><Music2 size={24}/></span><span>sotto<span className="brand-dot">.</span></span></a>
      <span className="header-divider"/><span className="header-caption">A little practice, every day.</span>
      <div className="header-actions"><span className="version">v0.5</span><button className="quiet-button open-button" aria-label="Open score" title="Open score" onClick={() => libraryControl.current?.chooseFile()}><FolderOpen size={17}/><span>Open score</span></button><button className="quiet-button library-button" aria-label="Score library" title="Score library" onClick={() => setLibraryVisible(true)}><BookOpen size={17}/><span>Library</span></button><button className="quiet-button save-button" aria-label="Save score" title="Save score" onClick={downloadBundle} disabled={!score}><ArrowDownToLine size={17}/><span>Save score</span></button><button className="quiet-button controls-toggle" aria-label={controlsCollapsed ? 'Show controls' : 'Hide controls'} aria-expanded={!controlsCollapsed} aria-controls="practice-settings playback-panel" title={`${controlsCollapsed ? 'Show' : 'Hide'} controls (C)`} onClick={() => setControlsCollapsed(value => !value)}>{controlsCollapsed ? <PanelLeftOpen size={17}/> : <PanelLeftClose size={17}/>}<span>{controlsCollapsed ? 'Show controls' : 'Hide controls'}</span></button><button className="icon-button" aria-label="Help and keyboard shortcuts" title="Help and practice guide" onClick={openHelp}><CircleHelp size={20}/></button></div>

    </header>

    <div className="workspace">
      <aside className="sidebar" id="practice-settings" hidden={controlsCollapsed} aria-label="Practice settings">
        <div className="section-label">YOUR PRACTICE ROOM</div>
        <div className="selected-piece"><div className="piece-icon"><FileMusic size={23}/></div><div className="selected-piece-details"><h1>{score?.title ?? 'Loading score…'}</h1><span>{score?.composer ?? 'Preparing your music'}</span><span className="piece-subtitle">{score?.subtitle}</span></div><Check size={15} className="selected-check"/></div>

        <div className="sidebar-section parts-section">
          <div className="section-heading"><h2>Parts &amp; practice</h2><span className="subtle">{score?.voices.length ?? 0} parts</span></div>
          {!partsOpen && partControls}

        </div>

        <div className="sidebar-section loop-section">
          <div className="section-heading"><h2><Repeat2 size={17}/> Practice loop</h2><button className={`switch ${loop ? 'on' : ''}`} role="switch" aria-checked={loop} aria-label="Practice loop" onClick={() => setLoop(current => !current)}><span/></button></div>
          <p className="section-description">Stay with a phrase until it feels right.</p>
          <div className="loop-range"><label>FROM<select aria-label="Loop start measure" value={loopStart} onChange={event => { const next = Number(event.target.value); setLoopStart(next); if (next > loopEnd) setLoopEnd(next); }}>{performance?.measures.map(m => <option key={m.index} value={m.index}>Bar {labelFor(m.index)}</option>)}</select><ChevronDown size={13}/></label><span className="loop-to">→</span><label>TO<select aria-label="Loop end measure" value={loopEnd} onChange={event => { const next = Number(event.target.value); setLoopEnd(next); if (next < loopStart) setLoopStart(next); }}>{performance?.measures.map(m => <option key={m.index} value={m.index}>Bar {labelFor(m.index)}</option>)}</select><ChevronDown size={13}/></label></div>
          <label className="checkbox-row"><input type="checkbox" checked={repeats} onChange={event => setRepeats(event.target.checked)}/><span>Follow repeats &amp; jumps</span></label>
        </div>

        <button className="listening-card listening-launch" aria-label="Open rhythm feedback" onClick={() => setRhythmVisible(true)}><div className="listening-icon"><Mic size={18}/></div><div><strong>A listening ear</strong><p>Microphone rhythm feedback.<br/>Listen, line up, try again.</p></div></button>
        <div className="sidebar-footer"><span className="local-dot"/> Your scores stay on this device.</div>
      </aside>

      <main className="practice-main">
        {resumeNeeded && <div className="resume-banner" role="status"><span>Last song: {resumeNeeded}. Reconnect its file to resume.</span><button className="quiet-button" onClick={() => libraryControl.current?.reconnectLastScore()}>Reconnect last song</button></div>}
        {error && <div className="error-banner" role="alert"><span>{error}</span><button className="icon-button" aria-label="Dismiss error" onClick={() => setError('')}><X size={17}/></button></div>}

        <section className="score-frame" aria-label="Interactive sheet music">
          <div className="score-toolbar"><div className="score-status">{controlsCollapsed && <div className="compact-transport" role="group" aria-label="Compact practice controls"><button className="icon-button" aria-label="Restart" title="Restart (R)" onClick={restart} disabled={!score}><RotateCcw size={15}/></button><button className="icon-button" aria-label="Previous measure" title="Previous measure (←)" onClick={() => stepMeasure(-1)} disabled={!score}><ArrowLeft size={15}/></button><button className="compact-play" aria-label={playing ? 'Pause playback' : 'Play score'} onClick={() => void togglePlay()} disabled={!score || starting || (soundLoading && !playing)}>{playing ? <Pause size={15} fill="currentColor"/> : <Play size={15} fill="currentColor"/>}</button><button className="icon-button" aria-label="Next measure" title="Next measure (→)" onClick={() => stepMeasure(1)} disabled={!score}><ArrowRight size={15}/></button><button className={`icon-button compact-listen ${microphoneActive ? 'mic-active' : ''}`} aria-label={microphoneActive ? 'Stop listening' : 'Start listening'} aria-pressed={microphoneActive} title={microphoneActive ? 'Stop microphone listening' : 'Start microphone rhythm feedback'} onClick={() => { if (!microphoneActive) setRhythmVisible(true); rhythmControl.current?.toggleMicrophone(); }}><Ear size={16}/></button><button className={`compact-metronome ${metronome ? 'enabled' : ''} ${clickPulse && metronome ? 'is-ticking' : ''}`} aria-label="Metronome" aria-pressed={metronome} data-mode={metronomeMode} title={`Metronome: ${metronomeLabel} (M)`} disabled={metronomeStarting} onClick={() => void toggleMetronome()}><AudioLines size={15}/><span>{metronomeLabel}</span></button></div>}<span className={`status-dot ${playing ? 'playing' : ''}`}/><span className="ready-label">{playing ? countingIn ? 'Count in…' : 'Playing' : 'Ready when you are'}</span>{controlsCollapsed && <span className="compact-piece-title">{score?.title}</span>}{loop && <span className="loop-badge"><Repeat2 size={12}/> Loop on</span>}</div><div className="score-tools"><button className="parts-button" aria-label="Parts and practice" aria-expanded={partsOpen} onClick={() => setPartsOpen(true)}><Headphones size={15}/><span>Parts</span></button>{views.length > 1 && <label className="notation-view-control"><span>Show</span><select aria-label="Score notation view" value={selectedView} onChange={event => setNotationView(event.target.value as NotationView)}>{views.map(view => <option key={view} value={view}>{{ notation: 'Notes', tabs: 'Tabs', both: 'Both' }[view]}</option>)}</select></label>}<label className="follow-control" title="Follow score"><input aria-label="Follow score" type="checkbox" checked={follow} onChange={event => { setFollow(event.target.checked); lastFollowed.current = -1; }}/><span>Follow score</span></label><span className="tool-divider"/><button className={`icon-button rhythm-toggle ${microphoneActive ? 'mic-active' : ''}`} aria-label="Rhythm feedback" aria-expanded={rhythmVisible} title={microphoneActive ? 'Microphone on · rhythm feedback' : 'Microphone rhythm feedback'} onClick={() => setRhythmVisible(value => !value)}><Mic size={16}/></button><button className="icon-button sound-settings-button" aria-label="Sound and metronome settings" title="Instrument and metronome settings" onClick={() => setSoundSettings(true)}><SlidersHorizontal size={16}/></button><button className="icon-button" aria-label="Zoom out" disabled={zoom <= 50} onClick={() => changeZoom(zoom - 10)}><Minus size={15}/></button><button className="zoom-label" aria-label="Fit score to width" title="Fit score to width (100%)" onClick={() => changeZoom(100)}>{zoom}%</button><button className="icon-button" aria-label="Zoom in" disabled={zoom >= 250} onClick={() => changeZoom(zoom + 10)}><Plus size={15}/></button></div></div>
          <div className="score-scroller" ref={scrollRoot}><div className="score-pages" ref={scoreRoot} style={{ '--score-zoom': zoom / 100 } as React.CSSProperties} onClick={scoreClick}>
            {!score && <div className="loading-score"><Music2 size={32}/><p>Putting your music on the stand…</p></div>}
            {pages.map((page, index) => <div key={`${score?.title}-${selectedView}-${index}`} className="score-page" aria-label={`Score page ${index + 1}`}><span className="page-number">{String(index + 1).padStart(2, '0')}</span><div dangerouslySetInnerHTML={{ __html: page }}/></div>)}
          </div><div className="score-end"><Music2 size={16}/><span>A good place to begin again.</span></div></div>
          <div className="score-footnote"><span>Click a note to start there.</span><span>{score?.description}</span></div>
        </section>

        <RhythmPanel key={settingsGeneration} ref={rhythmControl} visible={rhythmVisible} onHide={() => setRhythmVisible(false)} player={player} score={score} performance={performance} playing={playing} bpm={bpm} clickMode={clickMode} practiceVoices={practiceVoices} onShowParts={() => setPartsOpen(true)} onMicState={setMicrophoneActive}
          feedbackView={feedbackView} onFeedbackView={setFeedbackView} feedbackLanes={feedbackLanes}
          prepareCalibration={() => { if (player.playing) player.pause(); setPlaying(false); setBeat(player.beat); void player.setMetronome(false); setMetronomeMode('off'); }}
          pitchOffset={pitchOffset} instruments={resolvedInstruments}/>


        <section className="player" id="playback-panel" aria-label="Playback controls" hidden={controlsCollapsed}>
          <div className="progress-row"><span>{clockTime(displayBeat, bpm, score?.beatUnit ?? 1.5)}</span><div className="progress-wrap">{loop && performance && <div className="loop-highlight" style={{ left: `${performance.measures[loopStart].start / performance.duration * 100}%`, width: `${(performance.measures[loopEnd].end - performance.measures[loopStart].start) / performance.duration * 100}%` }}/>}<input aria-label="Playback position" type="range" min="0" max={performance?.duration ?? 1} step="0.01" value={displayBeat} style={{ '--progress': `${displayBeat / (performance?.duration || 1) * 100}%` } as React.CSSProperties} onChange={event => seek(Number(event.target.value))}/></div><span>{fullDuration}</span></div>
          <div className="transport-row"><div className="transport-buttons"><button className="icon-button restart-button" aria-label="Restart" title="Restart (R)" onClick={restart} disabled={!score}><RotateCcw size={18}/></button><button className="icon-button" aria-label="Previous measure" title="Previous measure (←)" onClick={() => stepMeasure(-1)} disabled={!score}><ArrowLeft size={18}/></button><button className="play-button" aria-label={playing ? 'Pause playback' : 'Play score'} onClick={() => void togglePlay()} disabled={!score || starting || (soundLoading && !playing)}>{playing ? <Pause size={23} fill="currentColor"/> : <Play size={23} fill="currentColor"/>}</button><button className="icon-button" aria-label="Next measure" title="Next measure (→)" onClick={() => stepMeasure(1)} disabled={!score}><ArrowRight size={18}/></button><div className="measure-readout"><span>BAR</span><strong>{measure?.label.split(' · ')[0] ?? '1'}<small> / {score?.bars.at(-1)?.label ?? '59'}</small></strong>{measure && measure.occurrence > 1 && <span className="pass-label">pass {measure.occurrence}</span>}</div></div>
            <div className="tempo-control"><label htmlFor="tempo">TEMPO</label><div><button className="icon-button" aria-label="Slower" onClick={() => setBpm(value => Math.max(15, value - 1))}><Minus size={14}/></button><strong>{bpm}<span>BPM</span></strong><button className="icon-button" aria-label="Faster" onClick={() => setBpm(value => Math.min(maxTempo, value + 1))}><Plus size={14}/></button></div><input id="tempo" aria-label="Tempo" type="range" min="15" max={maxTempo} value={bpm} onChange={event => setBpm(Number(event.target.value))}/><button className="tempo-reset" title="Reset to score tempo" onClick={() => setBpm(score?.bpm ?? 44)}>{Math.round(bpm / (score?.bpm ?? 44) * 100)}%</button></div>
            <button className={`metronome-button ${metronome ? 'enabled' : ''} ${clickPulse && metronome ? 'is-ticking' : ''}`} data-tick-count={clickCount} data-accent={clickAccent} aria-label="Metronome" aria-pressed={metronome} data-mode={metronomeMode} title={`Metronome: ${metronomeLabel} (M)`} disabled={metronomeStarting} onClick={() => void toggleMetronome()}><AudioLines size={19}/><span>Metronome</span><span className="metronome-state">{metronomeLabel}</span></button>
          </div>
        <div className="player-meta"><span className="keyboard-hint"><kbd>space</kbd> play / pause</span><span className="instrument-hint"><Headphones size={13}/> {new Set(Object.values(resolvedInstruments)).size > 1 ? 'Mixed instruments · per voice' : INSTRUMENTS.find(item => item.id === Object.values(resolvedInstruments)[0])?.name ?? INSTRUMENTS.find(item => item.id === instrument)?.name} · playback.</span></div>
        </section>

      </main>
    </div>

    {partsOpen && <div className="modal-backdrop" onClick={() => setPartsOpen(false)}><section className="help-modal parts-modal" role="dialog" aria-modal="true" aria-labelledby="parts-title" onClick={event => event.stopPropagation()}><button className="icon-button modal-close" aria-label="Close parts" onClick={() => setPartsOpen(false)} autoFocus><X size={20}/></button><div className="eyebrow">YOUR PART</div><h2 id="parts-title">Parts &amp; practice</h2>{partControls}</section></div>}

    <LibraryPanel ref={libraryControl} visible={libraryVisible} onClose={() => setLibraryVisible(false)} onOpen={openScore} onResumeNeeded={setResumeNeeded}
      activeKey={scoreKey} practiceBusy={playing || starting}
      onPracticeSynced={keys => {
        if (!score || playing || starting || !keys.includes(scoreKey)) return;
        // Do not save the old in-memory settings over newly merged cloud values.
        latestPractice.current = null;
        const saved = loadPractice(scoreKey, score);
        if (saved.repeats !== repeats) pendingRestore.current = { score, settings: saved };
        player.seek(saved.beat); setBeat(saved.beat);
        setBpm(saved.bpm); setRepeats(saved.repeats); setLoop(saved.loop); setLoopStart(saved.loopStart); setLoopEnd(saved.loopEnd);
        setMuted(new Set(saved.muted)); setSolo(saved.solo); setVolumes(saved.volumes); setPitchOffset(saved.pitchOffset);
        setPracticeVoice(saved.practiceVoice); setPartInstruments(saved.instruments ?? {});
        setSelectedPractice(saved.practiceVoices ?? null); setHiddenVoices(saved.hiddenVoices ?? []); setPlaybackMode(saved.playbackMode ?? 'all');
      }}
      onBeforeBackup={() => { if (latestPractice.current) savePractice(latestPractice.current.key, latestPractice.current.settings); }}
      onSettingsImported={() => {
        player.pause(); setPlaying(false); void player.setMetronome(false); setMicrophoneActive(false);
        const saved = loadPreferences();
        setZoom(saved.zoom); setFollow(saved.follow); setClickVolume(saved.clickVolume); setClickMode(saved.clickMode); setMetronomeMode(saved.metronomeMode); setRhythmVisible(saved.rhythmVisible);
        try { const sound = localStorage.getItem('sotto.instrument'); if (isInstrument(sound)) setInstrument(sound);
          setFeedbackView(localStorage.getItem('sotto.feedbackView') === 'timeline' ? 'timeline' : 'score');
          setCountIn(loadCountIn()); setControlsCollapsed(localStorage.getItem('sotto.controlsCollapsed') === 'true'); } catch { /* Optional preferences. */ }
        latestPractice.current = null;
        if (score) openScore(score, scoreKey, false);
        setSettingsGeneration(value => value + 1);
      }} onError={setError}/>

    {soundSettings && <div className="modal-backdrop" onClick={() => setSoundSettings(false)}><section className="help-modal sound-modal" role="dialog" aria-modal="true" aria-labelledby="sound-title" onClick={event => event.stopPropagation()}><button className="icon-button modal-close" aria-label="Close sound settings" onClick={() => setSoundSettings(false)} autoFocus><X size={20}/></button><div className="eyebrow">PLAYBACK</div><h2 id="sound-title">Sound &amp; metronome</h2>
      <label className="settings-field">Default instrument<select aria-label="Playback instrument" disabled={soundLoading} aria-busy={soundLoading} value={instrument} onChange={event => setInstrument(event.target.value as InstrumentId)}>{INSTRUMENTS.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <p className="settings-note">Nylon and steel-string acoustic guitars, electric guitar, piano, violin, upright bass (bowed), cello, viola section, electric bass and acoustic drums use recorded instruments. Marimba, organ and flute are synthesized. All are bundled for offline playback. Electric (warm crunch) adds gentle overdrive and softer treble to recorded Gretsch notes. This is the default for parts without an identified instrument. Each voice has its own Sound selector; Auto uses its instrument/name when recognized. Mute the bass part to practice with the drums.</p>
      {soundLoading && <p className="settings-note" role="status">Loading instrument recordings…</p>}
      <p className="settings-note"><a href={`${import.meta.env.BASE_URL}samples/ATTRIBUTION.md`} target="_blank" rel="noopener noreferrer">Recording credits and licenses</a></p>
      <label className="settings-field">Playback octave<select aria-label="Playback octave" value={pitchOffset} onChange={event => setPitchOffset(Number(event.target.value))}><option value={-12}>One octave lower (−12)</option><option value={0}>As exported</option><option value={12}>One octave higher (+12)</option></select></label>
      <p className="settings-note">Use “As exported” when LilyPond already transposes the guitar. An additional −12 would lower it twice. This adjustment lasts until another score is opened.</p>
      <div className="metronome-setting-heading"><h3>Metronome</h3><button className="quiet-button" aria-label="Metronome mode" data-mode={metronomeMode} disabled={metronomeStarting} onClick={() => void toggleMetronome()}>{metronomeLabel}</button><span className={`settings-beat-light ${clickPulse && metronome ? 'lit' : ''}`} data-accent={clickAccent}/></div>
      <p className="settings-note">Cycle Off → Playback → Continuous. Playback clicks only with the score; Continuous also clicks while paused. The first beat of each bar is accented.</p>
      <label className="settings-field count-in-option"><span>One-bar count-in</span><input aria-label="One-bar count-in" type="checkbox" checked={countIn} onChange={event => { setCountIn(event.target.checked); try { localStorage.setItem('sotto.countIn', String(event.target.checked)); } catch { /* Optional preference. */ } }}/></label>
      <p className="settings-note">Count one full bar before each Play, using the starting bar’s meter and tempo. Clicks sound even with the metronome off. Pause cancels the count-in.</p>
      <label className="settings-field">Pulse<select aria-label="Metronome pulse" value={clickMode} onChange={event => setClickMode(event.target.value as ClickMode)}><option value="beat">Beat · {Math.round((measure ? measure.end - measure.start : score?.beatsPerBar ?? 3) / (score?.beatUnit ?? 1.5))} clicks per bar</option><option value="subdivision">Subdivision · {Math.round((measure ? measure.end - measure.start : score?.beatsPerBar ?? 3) / clickStep(score?.beatUnit ?? 1.5, 'subdivision'))} clicks per bar</option></select></label>
      <label className="settings-field click-volume-label">Click volume <span>{clickVolume}%</span><input aria-label="Metronome volume" type="range" min="0" max="100" value={clickVolume} onChange={event => setClickVolume(Number(event.target.value))}/></label>
      <button className="primary-button" onClick={() => setSoundSettings(false)}>Back to the music <ArrowRight size={16}/></button>
    </section></div>}

    {help && <HelpPage onClose={closeHelp}/>}
  </div>;
}
