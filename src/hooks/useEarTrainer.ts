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
  MatchableAnswer
} from '../types';
import { audioService } from '../services/AudioService';
import { speechService } from '../services/SpeechService';
import { inputLevel } from '../services/InputLevel';
import { MatchingService } from '../services/MatchingService';
import { loadCustomChords, saveCustomChords } from '../utils/customChordStore';

function buildVoicing(rootMidi: number, stack: number[], inversion: InversionIndex): number[] {
  // Raise every note below the inversion point by an octave, then sort.
  return stack
    .map((iv, i) => rootMidi + iv + (i < inversion ? 12 : 0))
    .sort((a, b) => a - b);
}

/** Random pick out of the chord question pool. */
type ChordPick =
  | { kind: 'builtin'; chord: Chord; inversion: InversionIndex }
  | { kind: 'custom'; custom: CustomChord };

export function useEarTrainer() {
  const [state, setState] = useState<TrainerState>('IDLE');
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null);
  const [score, setScore] = useState({ correct: 0, total: 0 });
  const [voiceNotice, setVoiceNotice] = useState('');
  const [micActive, setMicActive] = useState(false);
  const [playbackMode, setPlaybackModeState] = useState<PlaybackMode>('SIMULTANEOUS');
  const [exerciseMode, setExerciseModeState] = useState<ExerciseMode>('INTERVALS');
  const defaultChordIds = ['major', 'minor', 'augmented', 'diminished'];
  const [enabledChords, setEnabledChordsState] = useState<string[]>(defaultChordIds);
  const [enabledInversions, setEnabledInversionsState] = useState<InversionIndex[]>([0]);
  const [customChords, setCustomChordsState] = useState<CustomChord[]>([]);

  const playbackModeRef = useRef<PlaybackMode>('SIMULTANEOUS');
  const exerciseModeRef = useRef<ExerciseMode>('INTERVALS');
  const enabledChordsRef = useRef<string[]>(defaultChordIds);
  const enabledInversionsRef = useRef<InversionIndex[]>([0]);
  const customChordsRef = useRef<CustomChord[]>([]);
  const isRunningRef = useRef(false);
  const answeredRef = useRef(false);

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

  const startNextQuestion = useCallback(async () => {
    if (!isRunningRef.current) return;

    let question: Question;
    if (exerciseModeRef.current === 'CHORDS') {
      const picked = pickChordQuestion();
      if (picked.kind === 'custom') {
        // Random base root every question, like built-in chords; the custom
        // chord's intervals are transposed onto it.
        const rootMidi = 48 + Math.floor(Math.random() * 19); // C3–E4
        const voicing = [...picked.custom.offsets].sort((a, b) => a - b).map((off) => rootMidi + off);
        question = {
          rootMidi,
          customChord: picked.custom,
          voicing,
          answerName: picked.custom.name
        };
      } else {
        const rootMidi = 48 + Math.floor(Math.random() * 19); // C3–E4, wide register
        question = {
          rootMidi,
          chord: picked.chord,
          inversion: picked.inversion,
          voicing: buildVoicing(rootMidi, picked.chord.stack, picked.inversion),
          answerName: picked.chord.name
        };
      }
    } else {
      const randomInterval = INTERVALS[Math.floor(Math.random() * INTERVALS.length)];
      const rootMidi = 53 + Math.floor(Math.random() * 14); // F3–E4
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

    if (question.interval) {
      await audioService.playInterval(question.rootMidi, question.targetMidi!, playbackModeRef.current);
    } else {
      await audioService.playVoicing(question.voicing!, playbackModeRef.current);
    }
    setState('LISTENING');

    answeredRef.current = false;

    const chordDrill = exerciseModeRef.current === 'CHORDS';
    let candidates: MatchableAnswer[] = INTERVALS;
    if (chordDrill) {
      const enabledIds = enabledChordsRef.current;
      const enabledBuilt = CHORDS.filter((c) => enabledIds.includes(c.id));
      const enabledCustom = customChordsRef.current.filter((c) => enabledIds.includes(c.id));
      candidates = enabledBuilt.length > 0
        ? [...enabledBuilt, ...enabledCustom]
        : [...CHORDS, ...enabledCustom];
    }

    setMicActive(false);
    inputLevel.reset();
    await speechService.startListening(
      async (transcript) => {
        if (answeredRef.current || !isRunningRef.current) return;

        const match = MatchingService.findMatch(transcript, candidates);
        if (match) {
          answeredRef.current = true;
          await handleAnswer(match, question);
        }
      },
      () => {
        setMicActive(false);
        inputLevel.reset();
      },
      (level) => inputLevel.set(level)
    );
    setMicActive(speechService.listening);
    setVoiceNotice(speechService.voiceAvailable ? '' : speechService.unavailableReason);
  }, [pickChordQuestion]);

  const handleAnswer = async (match: MatchableAnswer, question: Question) => {
    setState('PROCESSING');
    await speechService.stopListening();
    setMicActive(false);
    inputLevel.reset();

    const correctId =
      question.interval?.id ?? question.chord?.id ?? question.customChord?.id ?? '';
    const isCorrect = match.id === correctId;
    setScore((s) => ({
      correct: isCorrect ? s.correct + 1 : s.correct,
      total: s.total + 1
    }));

    setState('FEEDBACK');
    if (isCorrect) {
      await speechService.speak('Correct!');
    } else {
      await speechService.speak(`Not quite. The answer was ${question.answerName}.`);
    }

    finishCycle();
  };

  const finishCycle = async () => {
    setState('COOLDOWN');
    setTimeout(() => {
      if (isRunningRef.current) {
        startNextQuestion();
      }
    }, 1500);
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
    answeredRef.current = true;
    await handleAnswer(answer, currentQuestion);
  }, [currentQuestion]);

  const startSession = () => {
    isRunningRef.current = true;
    startNextQuestion();
  };

  const stopSession = () => {
    isRunningRef.current = false;
    speechService.stopListening();
    setMicActive(false);
    inputLevel.reset();
    setState('IDLE');
    setCurrentQuestion(null);
    setScore({ correct: 0, total: 0 });
  };

  return {
    state,
    currentQuestion,
    score,
    voiceNotice,
    micActive,
    playbackMode,
    setPlaybackMode,
    exerciseMode,
    setExerciseMode,
    enabledChords,
    toggleChord,
    enabledInversions,
    toggleInversion,
    customChords,
    addCustomChord,
    removeCustomChord,
    replayQuestion,
    startSession,
    stopSession,
    submitManualAnswer
  };
}
