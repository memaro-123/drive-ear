import { useState, useRef, useCallback, useEffect } from 'react';
import { INTERVALS } from '../constants/intervals';
import { CHORDS } from '../constants/chords';
import {
  Interval,
  TrainerState,
  Question,
  PlaybackMode,
  ExerciseMode,
  Chord,
  CustomChord,
  InversionIndex,
  MatchableAnswer,
  RoundResult
} from '../types';
import { InstrumentMode } from '../services/instrument';
import { audioService } from '../services/AudioService';
import { speechService } from '../services/SpeechService';
import { inputLevel } from '../services/InputLevel';
import { MatchingService } from '../services/MatchingService';
import { parseVoiceCommand } from '../services/VoiceCommandService';
import { loadCustomChords, saveCustomChords } from '../utils/customChordStore';

/** Sampled piano range: E2–E5. */
const PIANO_LOW_MIDI = 40;
const PIANO_HIGH_MIDI = 76;

function buildVoicing(rootMidi: number, stack: number[], inversion: InversionIndex): number[] {
  // Raise every note below the inversion point by an octave, then sort.
  return stack
    .map((iv, i) => rootMidi + iv + (i < inversion ? 12 : 0))
    .sort((a, b) => a - b);
}

/** Highest interval above the root once the inversion is applied. */
function voicingSpan(stack: number[], inversion: InversionIndex): number {
  return Math.max(...stack.map((iv, i) => iv + (i < inversion ? 12 : 0)));
}

/** Random root that keeps the whole chord/interval inside the piano's range. */
function randomRootForSpan(span: number): number {
  const maxRoot = Math.max(PIANO_LOW_MIDI, PIANO_HIGH_MIDI - span);
  return PIANO_LOW_MIDI + Math.floor(Math.random() * (maxRoot - PIANO_LOW_MIDI + 1));
}

/** Random pick out of the chord question pool. */
type ChordPick =
  | { kind: 'builtin'; chord: Chord; inversion: InversionIndex }
  | { kind: 'custom'; custom: CustomChord };

export function useEarTrainer() {
  const [state, setState] = useState<TrainerState>('IDLE');
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null);
  const [score, setScore] = useState({ correct: 0, total: 0 });
  const [results, setResults] = useState<RoundResult[]>([]);
  const [voiceNotice, setVoiceNotice] = useState('');
  const [micActive, setMicActive] = useState(false);
  const [playbackMode, setPlaybackModeState] = useState<PlaybackMode>('SIMULTANEOUS');
  const [instrumentMode, setInstrumentModeState] = useState<InstrumentMode>('piano');
  const [exerciseMode, setExerciseModeState] = useState<ExerciseMode>('INTERVALS');
  const defaultChordIds = ['major', 'minor', 'augmented', 'diminished'];
  const [enabledChords, setEnabledChordsState] = useState<string[]>(defaultChordIds);
  const [enabledInversions, setEnabledInversionsState] = useState<InversionIndex[]>([0]);
  const [customChords, setCustomChordsState] = useState<CustomChord[]>([]);
  const defaultIntervalIds = INTERVALS.map((i) => i.id);
  const [enabledIntervals, setEnabledIntervalsState] = useState<string[]>(defaultIntervalIds);

  const playbackModeRef = useRef<PlaybackMode>('SIMULTANEOUS');
  const instrumentModeRef = useRef<InstrumentMode>('piano');
  const exerciseModeRef = useRef<ExerciseMode>('INTERVALS');
  const enabledChordsRef = useRef<string[]>(defaultChordIds);
  const enabledInversionsRef = useRef<InversionIndex[]>([0]);
  const customChordsRef = useRef<CustomChord[]>([]);
  const enabledIntervalsRef = useRef<string[]>(defaultIntervalIds);
  const isRunningRef = useRef(false);
  const answeredRef = useRef(false);
  const resultsRef = useRef<RoundResult[]>([]);
  const lastAnswerTimeRef = useRef(0);
  // Always-on mic: the recognizer reads the live question/candidates from refs
  // so it can stay running across questions instead of restarting each cycle.
  const currentQuestionRef = useRef<Question | null>(null);
  const candidatesRef = useRef<MatchableAnswer[]>([]);
  const startMicRef = useRef<() => void>(() => {});

  // Hydrate persisted custom chords once on mount.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const loaded = await loadCustomChords();
      if (!cancelled) {
        customChordsRef.current = loaded;
        setCustomChordsState(loaded);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const setPlaybackMode = useCallback((mode: PlaybackMode) => {
    playbackModeRef.current = mode;
    setPlaybackModeState(mode);
  }, []);

  const setInstrumentMode = useCallback((mode: InstrumentMode) => {
    instrumentModeRef.current = mode;
    setInstrumentModeState(mode);
    audioService.setInstrumentMode(mode);
  }, []);

  const setExerciseMode = useCallback((mode: ExerciseMode) => {
    exerciseModeRef.current = mode;
    setExerciseModeState(mode);
  }, []);

  const toggleChord = useCallback((id: string) => {
    const next = enabledChordsRef.current.includes(id)
      ? enabledChordsRef.current.filter((c) => c !== id)
      : [...enabledChordsRef.current, id];
    enabledChordsRef.current = next;
    setEnabledChordsState(next);
  }, []);

  const toggleInversion = useCallback((inversion: InversionIndex) => {
    const next = enabledInversionsRef.current.includes(inversion)
      ? enabledInversionsRef.current.filter((i) => i !== inversion)
      : ([...enabledInversionsRef.current, inversion] as InversionIndex[]);
    enabledInversionsRef.current = next as InversionIndex[];
    setEnabledInversionsState(next);
  }, []);

  const addCustomChord = useCallback((name: string, offsets: number[]) => {
    const trimmed = name.trim();
    if (!trimmed || offsets.length < 1) return;
    const id = `custom_${Date.now()}_${Math.floor(Math.random() * 1000000)}`;
    const custom: CustomChord = {
      id,
      name: trimmed,
      offsets: [0, ...offsets].sort((a, b) => a - b),
      aliases: [trimmed.toLowerCase()]
    };
    const next = [...customChordsRef.current, custom];
    customChordsRef.current = next;
    setCustomChordsState(next);
    saveCustomChords(next);

    // New chords start enabled so they immediately show up in the drill.
    const enabledNext = [...enabledChordsRef.current, id];
    enabledChordsRef.current = enabledNext;
    setEnabledChordsState(enabledNext);
  }, []);

  const removeCustomChord = useCallback((id: string) => {
    const next = customChordsRef.current.filter((c) => c.id !== id);
    customChordsRef.current = next;
    setCustomChordsState(next);
    saveCustomChords(next);

    const enabledNext = enabledChordsRef.current.filter((e) => e !== id);
    enabledChordsRef.current = enabledNext;
    setEnabledChordsState(enabledNext);
  }, []);

  const toggleInterval = useCallback((id: string) => {
    const next = enabledIntervalsRef.current.includes(id)
      ? enabledIntervalsRef.current.filter((i) => i !== id)
      : [...enabledIntervalsRef.current, id];
    enabledIntervalsRef.current = next;
    setEnabledIntervalsState(next);
  }, []);
  const pickChordQuestion = useCallback((): ChordPick => {
    const enabledIds = enabledChordsRef.current;
    const customs = customChordsRef.current.filter(
      (c) => enabledIds.includes(c.id) && c.offsets.length >= 2
    );
    const builtIns = CHORDS.filter((c) => enabledIds.includes(c.id));

    const pool: ChordPick[] = [];

    if (builtIns.length === 0 && customs.length === 0) {
      // Nothing enabled: fall back to every built-in chord in root position.
      CHORDS.forEach((chord) => pool.push({ kind: 'builtin', chord, inversion: 0 }));
      return pool[Math.floor(Math.random() * pool.length)];
    }

    // User disabled all built-ins but kept custom chords → custom-only pool.
    if (builtIns.length === 0) {
      customs.forEach((custom) => pool.push({ kind: 'custom', custom }));
      return pool[Math.floor(Math.random() * pool.length)];
    }

    const enabledInv = enabledInversionsRef.current;
    const effectiveInv = (enabledInv.length > 0 ? enabledInv : [0]) as InversionIndex[];
    let combos = 0;
    for (const chord of builtIns) {
      for (const inversion of effectiveInv) {
        if (inversion <= chord.stack.length - 1) {
          pool.push({ kind: 'builtin', chord, inversion });
          combos++;
        }
      }
    }
    if (combos === 0) {
      for (const chord of builtIns) pool.push({ kind: 'builtin', chord, inversion: 0 });
    }
    customs.forEach((custom) => pool.push({ kind: 'custom', custom }));

    return pool[Math.floor(Math.random() * pool.length)];
  }, []);

  const playQuestion = useCallback(async (question: Question) => {
    if (question.interval) {
      await audioService.playInterval(question.rootMidi, question.targetMidi!, playbackModeRef.current);
    } else if (question.voicing) {
      await audioService.playVoicing(question.voicing, playbackModeRef.current);
    }
  }, []);

  const stopSession = () => {
    isRunningRef.current = false;
    speechService.stopListening();
    inputLevel.reset();
    setMicActive(false);
    setState('IDLE');
    setCurrentQuestion(null);
    setScore({ correct: 0, total: 0 });
  };

  /** End the drill and show/announce the summary instead of resetting it. */
  const endSession = useCallback(() => {
    isRunningRef.current = false;
    speechService.stopListening();
    inputLevel.reset();
    setMicActive(false);
    setCurrentQuestion(null);
    setState('SUMMARY');

    const completed = resultsRef.current;
    const correct = completed.filter((result) => result.isCorrect).length;
    const spoken =
      completed.length > 0
        ? `You got ${correct} of ${completed.length} correct.`
        : 'Session ended. No questions answered.';
    void speechService.speak(spoken);
  }, []);

  const startNextQuestion = useCallback(async () => {
    if (!isRunningRef.current) return;

    let question: Question;
    if (exerciseModeRef.current === 'CHORDS') {
      const picked = pickChordQuestion();
      if (picked.kind === 'custom') {
        // Random base root every question, like built-in chords; the custom
        // chord's intervals are transposed onto it. Keep its top note on the keyboard.
        const rootMidi = randomRootForSpan(Math.max(...picked.custom.offsets));
        const voicing = [...picked.custom.offsets].sort((a, b) => a - b).map((off) => rootMidi + off);
        question = {
          rootMidi,
          customChord: picked.custom,
          voicing,
          answerName: picked.custom.name
        };
      } else {
        // Highest root that still fits the voicing under the piano's top note.
        const rootMidi = randomRootForSpan(voicingSpan(picked.chord.stack, picked.inversion));
        question = {
          rootMidi,
          chord: picked.chord,
          inversion: picked.inversion,
          voicing: buildVoicing(rootMidi, picked.chord.stack, picked.inversion),
          answerName: picked.chord.name
        };
      }
    } else {
      const enabledIntervalIds = enabledIntervalsRef.current;
      const enabledIntervalPool = INTERVALS.filter((i) => enabledIntervalIds.includes(i.id));
      const pool = enabledIntervalPool.length > 0 ? enabledIntervalPool : INTERVALS;
      const randomInterval = pool[Math.floor(Math.random() * pool.length)];
      // Same piano-wide span: lowest root E2, highest target note E5.
      const rootMidi = randomRootForSpan(randomInterval.semitones);
      question = {
        rootMidi,
        interval: randomInterval,
        targetMidi: rootMidi + randomInterval.semitones,
        answerName: randomInterval.name
      };
    }

    setCurrentQuestion(question);
    setVoiceNotice('');
    setState('PLAYING_NOTES');

    answeredRef.current = false;

    const chordDrill = exerciseModeRef.current === 'CHORDS';
    let candidates: MatchableAnswer[];
    if (chordDrill) {
      const enabledIds = enabledChordsRef.current;
      const enabledBuilt = CHORDS.filter((c) => enabledIds.includes(c.id));
      const enabledCustom = customChordsRef.current.filter((c) => enabledIds.includes(c.id));
      candidates = enabledBuilt.length > 0
        ? [...enabledBuilt, ...enabledCustom]
        : [...CHORDS, ...enabledCustom];
    } else {
      const enabledIntervalIds = enabledIntervalsRef.current;
      candidates = INTERVALS.filter((i) => enabledIntervalIds.includes(i.id));
      if (candidates.length === 0) candidates = [...INTERVALS];
    }

    // Keep the always-on recognizer pointed at the live question/candidates.
    candidatesRef.current = candidates;
    currentQuestionRef.current = question;

    // Play immediately. The mic is already running from startSession, so there
    // is no per-question start/stop to race against playback.
    try {
      await playQuestion(question);
    } catch (e) {
      console.warn('playQuestion failed:', e);
    }

    // The user may have ended the session while the notes were playing.
    if (!isRunningRef.current) return;
    setState('LISTENING');
  }, [pickChordQuestion, playQuestion, stopSession]);

  const handleAnswer = async (match: MatchableAnswer, question: Question) => {
    setState('PROCESSING');
    // Mic stays on across questions; just clear the live meter reading.
    inputLevel.reset();

    const correctId =
      question.interval?.id ?? question.chord?.id ?? question.customChord?.id ?? '';
    const isCorrect = match.id === correctId;
    const result: RoundResult = {
      answerName: question.answerName,
      inversion: question.inversion,
      isCorrect
    };
    resultsRef.current = [...resultsRef.current, result];
    setResults(resultsRef.current);
    setScore((s) => ({
      correct: isCorrect ? s.correct + 1 : s.correct,
      total: s.total + 1
    }));

    setState('FEEDBACK');
    if (isCorrect) {
      await speechService.speak('Correct!');
    } else {
      await speechService.speak(`Incorrect. The answer was ${question.answerName}.`);
    }

    finishCycle();
  };

  const finishCycle = async () => {
    setState('COOLDOWN');
    setTimeout(() => {
      if (isRunningRef.current) {
        startNextQuestion();
      }
    }, 100);
  };

  const replayQuestion = useCallback(async () => {
    if (!isRunningRef.current || answeredRef.current || !currentQuestion) return;
    if (currentQuestion.interval) {
      await audioService.playInterval(currentQuestion.rootMidi, currentQuestion.targetMidi!, playbackModeRef.current);
    } else {
      await audioService.playVoicing(currentQuestion.voicing!, playbackModeRef.current);
    }
  }, [currentQuestion]);

  const submitManualAnswer = useCallback(async (answer: MatchableAnswer) => {
    if (!isRunningRef.current || answeredRef.current || !currentQuestion) return;
    const now = Date.now();
    if (now - lastAnswerTimeRef.current < 100) return;
    lastAnswerTimeRef.current = now;
    answeredRef.current = true;
    await handleAnswer(answer, currentQuestion);
  }, [currentQuestion]);

  // Always-on mic: started once per session and kept alive across questions.
  // The transcript handler reads the live question/candidates from refs, and an
  // unexpected recognizer end (e.g. silence timeout on web) restarts it while
  // the session is still running.
  const startMic = useCallback(() => {
    if (!isRunningRef.current) return;
    void speechService
      .startListening(
        async (transcript) => {
          if (answeredRef.current || !isRunningRef.current) return;
          const question = currentQuestionRef.current;
          if (!question) return;

          const command = parseVoiceCommand(transcript);
          if (command === 'END') {
            endSession();
            return;
          }
          if (command === 'REPEAT') {
            await playQuestion(question);
            return;
          }

          const match = MatchingService.findMatch(transcript, candidatesRef.current);
          if (match) {
            answeredRef.current = true;
            await handleAnswer(match, question);
          }
        },
        () => {
          inputLevel.reset();
          setMicActive(false);
          if (isRunningRef.current) startMicRef.current();
        },
        (level) => inputLevel.set(level)
      )
      .then((on) => {
        if (!isRunningRef.current) return;
        setMicActive(on);
        setVoiceNotice(on ? '' : speechService.unavailableReason);
      });
  }, [endSession, playQuestion, handleAnswer]);
  startMicRef.current = startMic;

  const startSession = async () => {
    isRunningRef.current = true;
    answeredRef.current = false;
    void speechService.prewarm();
    void audioService.warmUp();
    startMic();
    startNextQuestion();
  };

  return {
    state,
    currentQuestion,
    score,
    voiceNotice,
    micActive,
    playbackMode,
    setPlaybackMode,
    instrumentMode,
    setInstrumentMode,
    exerciseMode,
    setExerciseMode,
    enabledChords,
    toggleChord,
    enabledInversions,
    toggleInversion,
    enabledIntervals,
    toggleInterval,
    customChords,
    addCustomChord,
    removeCustomChord,
    replayQuestion,
    startSession,
    stopSession,
    submitManualAnswer,
    results
  };
}
