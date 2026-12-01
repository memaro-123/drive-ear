import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Animated,
  Easing,
  useWindowDimensions
} from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { useEarTrainer } from '../hooks/useEarTrainer';
import { InputWaveform } from '../components/InputWaveform';
import { INTERVALS } from '../constants/intervals';
import { CHORDS, INVERSION_LABELS } from '../constants/chords';
import { colors, fonts } from '../theme';

/** Intervals above the root (offset in semitones), mirroring the interval drill options. */
const BASE_OPTIONS: { label: string; off: number }[] = [
  { label: 'm2', off: 1 },
  { label: 'M2', off: 2 },
  { label: 'm3', off: 3 },
  { label: 'M3', off: 4 },
  { label: 'P4', off: 5 },
  { label: 'TT', off: 6 },
  { label: 'P5', off: 7 },
  { label: 'm6', off: 8 },
  { label: 'M6', off: 9 },
  { label: 'm7', off: 10 },
  { label: 'M7', off: 11 }
];

/** Upper structure options beyond the octave, up to the 13th. */
const EXT_OPTIONS: { label: string; off: number }[] = [
  { label: '♭9', off: 13 },
  { label: '9', off: 14 },
  { label: '♯9', off: 15 },
  { label: '11', off: 17 },
  { label: '♯11', off: 18 },
  { label: '♭13', off: 20 },
  { label: '13', off: 21 }
];

const OFFSET_LABELS: Record<number, string> = Object.fromEntries([
  ['0', 'R'],
  ...BASE_OPTIONS.map((o) => [o.off, o.label]),
  ...EXT_OPTIONS.map((o) => [o.off, o.label])
]);

const STATE_TITLE: Record<string, string> = {
  IDLE: 'Ready when you are',
  PLAYING_NOTES: 'Playing',
  LISTENING: 'Listening',
  PROCESSING: 'Scoring',
  FEEDBACK: 'Result',
  COOLDOWN: 'Next up'
};

const STATE_HINT: Record<string, string> = {
  IDLE: 'Pick a drill, press start, and answer out loud. Your eyes stay on the road.',
  PLAYING_NOTES: 'Listen closely to the notes.',
  LISTENING: 'Say your answer, or tap it below.',
  PROCESSING: 'Checking your answer.',
  FEEDBACK: 'Here is what was played.',
  COOLDOWN: 'Another one is coming up.'
};

const CYCLE: { key: string; label: string }[] = [
  { key: 'PLAYING_NOTES', label: 'Play' },
  { key: 'LISTENING', label: 'Listen' },
  { key: 'PROCESSING', label: 'Score' },
  { key: 'FEEDBACK', label: 'Result' },
  { key: 'COOLDOWN', label: 'Next' }
];

const WIDE_BREAKPOINT = 880;

/** Small status pill that makes it obvious whether the mic is actually live. */
const ListeningBadge: React.FC<{ active: boolean; voiceOff: boolean }> = ({ active, voiceOff }) => {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active) {
      pulse.stopAnimation();
      pulse.setValue(0);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1000,
          easing: Easing.out(Easing.ease),
          useNativeDriver: false
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 0,
          useNativeDriver: false
        })
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [active, pulse]);

  const label = active ? 'Mic live' : voiceOff ? 'Voice off' : 'Mic off';

  return (
    <View style={styles.micBadge} accessibilityLabel={label} accessibilityLiveRegion="polite">
      <View style={styles.micDotWrap}>
        {active && (
          <Animated.View
            style={[
              styles.micHalo,
              {
                opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }),
                transform: [
                  { scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 2.6] }) }
                ]
              }
            ]}
          />
        )}
        <View style={[styles.micDot, active && styles.micDotLive]} />
      </View>
      <Text style={[styles.micLabel, active && styles.micLabelLive]}>{label}</Text>
    </View>
  );
};

export const TrainerScreen: React.FC = () => {
  useKeepAwake();
  const {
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
  } = useEarTrainer();
  const { width } = useWindowDimensions();
  const isWide = width >= WIDE_BREAKPOINT;
  const [showSettings, setShowSettings] = useState(false);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [builderName, setBuilderName] = useState('');
  const [builderOffsets, setBuilderOffsets] = useState<number[]>([]);

  const isRunning = state !== 'IDLE';
  const isChordDrill = exerciseMode === 'CHORDS';
  const activeStep = CYCLE.findIndex((step) => step.key === state);

  const chordPool = enabledChords.length > 0 ? CHORDS.filter((c) => enabledChords.includes(c.id)) : CHORDS;
  const enabledCustoms = customChords.filter((c) => enabledChords.includes(c.id));

  const accuracy = score.total > 0 ? Math.round((score.correct / score.total) * 100) : 0;

  const feedbackLine =
    currentQuestion && currentQuestion.chord && currentQuestion.inversion
      ? `${currentQuestion.answerName} · ${INVERSION_LABELS[currentQuestion.inversion]} inversion`
      : currentQuestion?.answerName ?? '';

  const lastResult = results.length > 0 ? results[results.length - 1] : null;

  const answerOptions: { id: string; label: string }[] =
    exerciseMode === 'CHORDS'
      ? [
          ...chordPool.map((chord) => ({ id: chord.id, label: chord.shortLabel })),
          ...enabledCustoms.map((custom) => ({ id: custom.id, label: custom.name }))
        ]
      : INTERVALS.map((interval) => ({ id: interval.id, label: interval.name }));

  const builderValid = builderName.trim().length > 0 && builderOffsets.length >= 1;

  const toggleBuilderOffset = (off: number) => {
    setBuilderOffsets((prev) => (prev.includes(off) ? prev.filter((o) => o !== off) : [...prev, off]));
  };

  const saveCustomChord = () => {
    if (!builderValid) return;
    addCustomChord(builderName, builderOffsets);
    setBuilderName('');
    setBuilderOffsets([]);
    setBuilderOpen(false);
  };

  const header = (
    <View style={styles.header}>
      <Text style={styles.wordmark}>
        Drive<Text style={styles.wordmarkAccent}>Ear</Text>
      </Text>
      <Text style={styles.eyebrow}>Hands-free ear training</Text>
    </View>
  );

  const stats = (
    <View style={styles.statRow}>
      <View style={styles.stat}>
        <Text style={styles.statLabel}>Score</Text>
        <Text style={styles.statValue}>
          {score.correct}
          <Text style={styles.statValueMuted}>/{score.total}</Text>
        </Text>
      </View>
      <View style={[styles.stat, styles.statDivider]}>
        <Text style={styles.statLabel}>Accuracy</Text>
        <Text style={styles.statValue}>
          {accuracy}
          <Text style={styles.statValueMuted}>%</Text>
        </Text>
      </View>
      <View style={[styles.stat, styles.statDivider]}>
        <Text style={styles.statLabel}>Drill</Text>
        <Text style={[styles.statValue, styles.statValueSmall]} numberOfLines={1}>
          {isChordDrill ? 'Chords' : 'Intervals'}
        </Text>
      </View>
    </View>
  );

  const status = (
    <View style={styles.statusBlock} accessibilityLiveRegion="polite">
      <Text style={styles.label}>Status</Text>
      <View style={styles.statusHeader}>
        <Text style={styles.statusTitle}>{STATE_TITLE[state] ?? state}</Text>
        {isRunning && (
          <ListeningBadge
            active={state === 'LISTENING' && micActive}
            voiceOff={state === 'LISTENING' && voiceNotice !== ''}
          />
        )}
      </View>
      <Text style={styles.statusHint}>{STATE_HINT[state] ?? ''}</Text>

      {state === 'FEEDBACK' && currentQuestion && (
        <View style={styles.answerBlock}>
          <Text style={styles.label}>Answer</Text>
          {lastResult && !lastResult.isCorrect && (
            <Text style={styles.answerText}>Incorrect</Text>
          )}
          <Text style={styles.answerText}>{feedbackLine}</Text>
        </View>
      )}

      <View style={styles.cycle} accessibilityLabel={`Step ${activeStep + 1} of ${CYCLE.length}`}>
        {CYCLE.map((step, index) => {
          const isActive = index === activeStep;
          const isDone = activeStep > index;
          return (
            <View key={step.key} style={styles.cycleStep}>
              <View style={[styles.cycleBar, isDone && styles.cycleBarDone, isActive && styles.cycleBarActive]} />
              <Text style={[styles.cycleLabel, isActive && styles.cycleLabelActive]}>{step.label}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );

  const drillSetup = !isRunning && (
    <View style={styles.section}>
      <Text style={styles.label}>Drill mode</Text>
      <View style={styles.segmentGroup} accessibilityRole="radiogroup">
        {(['INTERVALS', 'CHORDS'] as const).map((mode) => {
          const selected = exerciseMode === mode;
          return (
            <TouchableOpacity
              key={mode}
              style={[styles.segment, selected && styles.segmentActive]}
              activeOpacity={0.8}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => setExerciseMode(mode)}
            >
              <Text style={[styles.segmentText, selected && styles.segmentTextActive]}>
                {mode === 'INTERVALS' ? 'Intervals' : 'Chords'}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Instrument</Text>
        <View style={styles.segmentGroup} accessibilityRole="radiogroup">
          {(['piano', 'guitar'] as const).map((mode) => {
            const selected = instrumentMode === mode;
            return (
              <TouchableOpacity
                key={mode}
                style={[styles.segment, selected && styles.segmentActive]}
                activeOpacity={0.8}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => setInstrumentMode(mode)}
              >
                <Text style={[styles.segmentText, selected && styles.segmentTextActive]}>
                  {mode === 'piano' ? 'Piano' : 'Guitar'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {isChordDrill && (
        <View style={styles.settingsWrap}>
          <TouchableOpacity
            style={styles.disclosure}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityState={{ expanded: showSettings }}
            onPress={() => setShowSettings((s) => !s)}
          >
            <Text style={styles.disclosureText}>Chord settings</Text>
            <Text style={styles.disclosureMark}>{showSettings ? '−' : '+'}</Text>
          </TouchableOpacity>

          {showSettings && (
            <View style={styles.settingsBody}>
              <View style={styles.subhead}>
                <Text style={styles.label}>Chords</Text>
                <Text style={styles.count}>
                  {enabledChords.length}/{CHORDS.length + customChords.length}
                </Text>
              </View>
              <View style={styles.grid}>
                {CHORDS.map((chord) => {
                  const on = enabledChords.includes(chord.id);
                  return (
                    <TouchableOpacity
                      key={chord.id}
                      style={[styles.toggle, styles.toggleThird, on && styles.toggleOn]}
                      activeOpacity={0.7}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      onPress={() => toggleChord(chord.id)}
                    >
                      <Text style={[styles.toggleText, on && styles.toggleTextOn]} numberOfLines={2}>
                        {chord.shortLabel}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.label}>Inversions</Text>
              <View style={styles.invRow}>
                {INVERSION_LABELS.map((label, index) => {
                  const inv = index as 0 | 1 | 2 | 3;
                  const on = enabledInversions.includes(inv);
                  return (
                    <TouchableOpacity
                      key={label}
                      style={[styles.toggle, styles.invToggle, on && styles.toggleOn]}
                      activeOpacity={0.7}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      onPress={() => toggleInversion(inv)}
                    >
                      <Text style={[styles.toggleText, on && styles.toggleTextOn]}>{label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <Text style={styles.hint}>3rd inversion applies to seventh chords only.</Text>

              <View style={styles.subhead}>
                <Text style={styles.label}>Custom chords</Text>
                <Text style={styles.count}>{customChords.length}</Text>
              </View>

              {customChords.map((custom) => {
                const on = enabledChords.includes(custom.id);
                return (
                  <View key={custom.id} style={[styles.customRow, on && styles.customRowOn]}>
                    <TouchableOpacity
                      style={styles.customMeta}
                      activeOpacity={0.7}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      onPress={() => toggleChord(custom.id)}
                    >
                      <Text style={styles.customName} numberOfLines={1}>
                        {custom.name}
                      </Text>
                      <Text style={styles.customNotes} numberOfLines={1}>
                        {custom.offsets.map((o) => OFFSET_LABELS[o] ?? o).join(' · ')}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      activeOpacity={0.7}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${custom.name}`}
                      onPress={() => removeCustomChord(custom.id)}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <Text style={styles.removeText}>Remove</Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
              {!builderOpen && customChords.length > 0 && (
                <Text style={styles.hint}>Tap a custom chord to include or exclude it from the drill.</Text>
              )}

              {builderOpen ? (
                <View style={styles.builder}>
                  <TextInput
                    style={styles.input}
                    placeholder="Name this chord, e.g. My Stack"
                    placeholderTextColor={colors.faint}
                    value={builderName}
                    onChangeText={setBuilderName}
                    maxLength={24}
                    accessibilityLabel="Custom chord name"
                  />
                  <Text style={styles.label}>Intervals above root</Text>
                  <View style={styles.grid}>
                    <View style={[styles.toggle, styles.toggleQuarter, styles.toggleLocked]}>
                      <Text style={[styles.toggleText, styles.toggleTextOn]}>R</Text>
                    </View>
                    {BASE_OPTIONS.map((option) => {
                      const on = builderOffsets.includes(option.off);
                      return (
                        <TouchableOpacity
                          key={option.off}
                          onPress={() => toggleBuilderOffset(option.off)}
                          activeOpacity={0.7}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: on }}
                          style={[styles.toggle, styles.toggleQuarter, on && styles.toggleOn]}
                        >
                          <Text style={[styles.toggleText, on && styles.toggleTextOn]}>{option.label}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <Text style={styles.label}>Extensions up to the 13th</Text>
                  <View style={styles.grid}>
                    {EXT_OPTIONS.map((option) => {
                      const on = builderOffsets.includes(option.off);
                      return (
                        <TouchableOpacity
                          key={option.off}
                          onPress={() => toggleBuilderOffset(option.off)}
                          activeOpacity={0.7}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: on }}
                          style={[styles.toggle, styles.toggleQuarter, on && styles.toggleOn]}
                        >
                          <Text style={[styles.toggleText, on && styles.toggleTextOn]}>{option.label}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <Text style={styles.hint}>The root (R) is always included.</Text>
                  <View style={styles.builderRow}>
                    <TouchableOpacity style={styles.ghostBtn} activeOpacity={0.7} onPress={() => setBuilderOpen(false)}>
                      <Text style={styles.ghostBtnText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.solidBtn, !builderValid && styles.solidBtnDisabled]}
                      activeOpacity={0.8}
                      disabled={!builderValid}
                      accessibilityState={{ disabled: !builderValid }}
                      onPress={saveCustomChord}
                    >
                      <Text style={styles.solidBtnText}>Save chord</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <TouchableOpacity style={styles.ghostBtn} activeOpacity={0.7} onPress={() => setBuilderOpen(true)}>
                  <Text style={styles.ghostBtnText}>+ Add custom chord</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
      )}

      {!isChordDrill && (
        <View style={styles.settingsWrap}>
          <TouchableOpacity
            style={styles.disclosure}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityState={{ expanded: showSettings }}
            onPress={() => setShowSettings((s) => !s)}
          >
            <Text style={styles.disclosureText}>Interval settings</Text>
            <Text style={styles.disclosureMark}>{showSettings ? '−' : '+'}</Text>
          </TouchableOpacity>

          {showSettings && (
            <View style={styles.settingsBody}>
              <View style={styles.subhead}>
                <Text style={styles.label}>Intervals</Text>
                <Text style={styles.count}>
                  {enabledIntervals.length}/{INTERVALS.length}
                </Text>
              </View>
              <View style={styles.grid}>
                {INTERVALS.map((interval) => {
                  const on = enabledIntervals.includes(interval.id);
                  return (
                    <TouchableOpacity
                      key={interval.id}
                      style={[styles.toggle, styles.toggleThird, on && styles.toggleOn]}
                      activeOpacity={0.7}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      onPress={() => toggleInterval(interval.id)}
                    >
                      <Text style={[styles.toggleText, on && styles.toggleTextOn]} numberOfLines={2}>
                        {interval.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <Text style={styles.hint}>Tap an interval to include or exclude it from the drill.</Text>
            </View>
          )}
        </View>
      )}
    </View>
  );

  const playback = isRunning && state !== 'FEEDBACK' && state !== 'PROCESSING' && (
    <View style={styles.section}>
      <Text style={styles.label}>Playback</Text>
      <View style={styles.segmentGroup} accessibilityRole="radiogroup">
        {(['ASCENDING', 'SIMULTANEOUS'] as const).map((mode) => {
          const selected = playbackMode === mode;
          return (
            <TouchableOpacity
              key={mode}
              style={[styles.segment, selected && styles.segmentActive]}
              activeOpacity={0.8}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => setPlaybackMode(mode)}
            >
              <Text style={[styles.segmentText, selected && styles.segmentTextActive]}>
                {mode === 'ASCENDING' ? 'Ascending' : 'Together'}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.segmentGroup} accessibilityRole="radiogroup">
        {(['piano', 'guitar'] as const).map((mode) => {
          const selected = instrumentMode === mode;
          return (
            <TouchableOpacity
              key={mode}
              style={[styles.segment, selected && styles.segmentActive]}
              activeOpacity={0.8}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => setInstrumentMode(mode)}
            >
              <Text style={[styles.segmentText, selected && styles.segmentTextActive]}>
                {mode === 'piano' ? 'Piano' : 'Guitar'}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );

  const answers = isRunning && state === 'LISTENING' && (
    <View style={styles.section}>
      <View style={styles.subhead}>
        <Text style={styles.label}>{isChordDrill ? 'Pick the chord' : 'Pick the interval'}</Text>
        <TouchableOpacity activeOpacity={0.7} accessibilityRole="button" onPress={replayQuestion}>
          <Text style={styles.linkText}>Hear it again</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.voiceLine}>
        <Text style={styles.voiceLabel}>Input</Text>
        {micActive ? (
          <InputWaveform active />
        ) : (
          <Text style={styles.voiceText} numberOfLines={2}>
            {voiceNotice || 'Starting microphone…'}
          </Text>
        )}
      </View>
      <View style={styles.grid}>
        {answerOptions.map((item) => (
          <TouchableOpacity
            key={item.id}
            style={[styles.choice, isWide ? styles.choiceWide : styles.choiceNarrow]}
            activeOpacity={0.6}
            accessibilityRole="button"
            onPress={() => submitManualAnswer({ id: item.id, aliases: [] })}
          >
            <Text style={styles.choiceText} numberOfLines={2}>
              {item.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  const mainAction = (
    <TouchableOpacity
      style={[styles.mainButton, isRunning ? styles.mainButtonStop : styles.mainButtonStart]}
      onPress={isRunning ? stopSession : startSession}
      activeOpacity={0.85}
      accessibilityRole="button"
    >
      <View style={isRunning ? styles.stopGlyph : styles.playGlyph} />
      <Text style={[styles.mainButtonText, isRunning && styles.mainButtonTextStop]}>
        {isRunning ? 'Stop session' : 'Start driving mode'}
      </Text>
    </TouchableOpacity>
  );

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
      <View style={[styles.app, isWide && styles.appWide]}>
        {header}
        <View style={[styles.body, isWide && styles.bodyWide]}>
          <View style={[styles.column, isWide && styles.columnLeft]}>
            {stats}
            {status}
          </View>
          <View style={[styles.column, isWide && styles.columnRight]}>
            {drillSetup}
            {playback}
            {answers}
            {mainAction}
          </View>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  /* Page */
  page: { flex: 1, backgroundColor: colors.paper },
  scrollContent: { flexGrow: 1, paddingVertical: 32, paddingHorizontal: 20 },
  app: { width: '100%', maxWidth: 520, alignSelf: 'center', gap: 32 },
  appWide: { maxWidth: 1040 },
  body: { gap: 32 },
  bodyWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 56 },
  column: { gap: 32 },
  columnLeft: { flex: 5 },
  columnRight: { flex: 6 },

  /* Header */
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    paddingBottom: 16,
    borderBottomWidth: 2,
    borderBottomColor: colors.ink
  },
  wordmark: { fontFamily: fonts.display, color: colors.ink, fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
  wordmarkAccent: { color: colors.accent },
  eyebrow: { fontFamily: fonts.mono, color: colors.muted, fontSize: 12, letterSpacing: 0.5, textTransform: 'uppercase' },

  /* Labels */
  label: { fontFamily: fonts.mono, color: colors.muted, fontSize: 11, fontWeight: '500', letterSpacing: 1, textTransform: 'uppercase' },
  count: { fontFamily: fonts.mono, color: colors.faint, fontSize: 11 },
  hint: { fontFamily: fonts.display, color: colors.muted, fontSize: 13, lineHeight: 20 },
  subhead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },

  /* Stats */
  statRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.rule, paddingBottom: 16 },
  stat: { flex: 1, gap: 8 },
  statDivider: { borderLeftWidth: 1, borderLeftColor: colors.rule, paddingLeft: 16 },
  statLabel: { fontFamily: fonts.mono, color: colors.muted, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase' },
  statValue: { fontFamily: fonts.display, color: colors.ink, fontSize: 32, fontWeight: '700', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  statValueMuted: { color: colors.faint, fontWeight: '500' },
  statValueSmall: { fontSize: 20, lineHeight: 40, letterSpacing: -0.3 },

  /* Status */
  statusBlock: { gap: 8 },
  statusHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 },
  statusTitle: { fontFamily: fonts.display, color: colors.ink, fontSize: 44, lineHeight: 48, fontWeight: '800', letterSpacing: -1.5 },
  micBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.rule,
    backgroundColor: colors.surface
  },
  micDotWrap: { width: 10, height: 10, alignItems: 'center', justifyContent: 'center' },
  micHalo: { position: 'absolute', width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent },
  micDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.faint },
  micDotLive: { backgroundColor: colors.accent },
  micLabel: { fontFamily: fonts.mono, fontSize: 10, letterSpacing: 1, textTransform: 'uppercase', color: colors.muted },
  micLabelLive: { color: colors.accent },
  statusHint: { fontFamily: fonts.display, color: colors.muted, fontSize: 16, lineHeight: 24, maxWidth: 400 },
  answerBlock: { marginTop: 16, paddingLeft: 16, borderLeftWidth: 3, borderLeftColor: colors.accent, gap: 4 },
  answerText: { fontFamily: fonts.display, color: colors.ink, fontSize: 24, lineHeight: 32, fontWeight: '700' },
  cycle: { flexDirection: 'row', gap: 4, marginTop: 24 },
  cycleStep: { flex: 1, gap: 8 },
  cycleBar: { height: 4, backgroundColor: colors.rule },
  cycleBarDone: { backgroundColor: colors.ink },
  cycleBarActive: { backgroundColor: colors.accent },
  cycleLabel: { fontFamily: fonts.mono, color: colors.faint, fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5 },
  cycleLabelActive: { color: colors.ink },

  /* Section */
  section: { gap: 16 },

  /* Segmented control */
  segmentGroup: { flexDirection: 'row', borderWidth: 1, borderColor: colors.ink, borderRadius: 8, overflow: 'hidden' },
  segment: { flex: 1, paddingVertical: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paper },
  segmentActive: { backgroundColor: colors.ink },
  segmentText: { fontFamily: fonts.display, color: colors.ink, fontSize: 16, fontWeight: '600' },
  segmentTextActive: { color: colors.paper },

  /* Settings disclosure */
  settingsWrap: { borderTopWidth: 1, borderTopColor: colors.rule },
  disclosure: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 16 },
  disclosureText: { fontFamily: fonts.display, color: colors.ink, fontSize: 16, fontWeight: '600' },
  disclosureMark: { fontFamily: fonts.mono, color: colors.ink, fontSize: 20, width: 24, textAlign: 'center' },
  settingsBody: { gap: 16, paddingBottom: 8 },

  /* Toggles */
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  toggle: {
    minHeight: 40,
    paddingHorizontal: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.rule,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center'
  },
  toggleOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  toggleLocked: { backgroundColor: colors.muted, borderColor: colors.muted },
  toggleThird: { flexBasis: '30%', flexGrow: 1 },
  toggleQuarter: { flexBasis: '22%', flexGrow: 1 },
  invRow: { flexDirection: 'row', gap: 8 },
  invToggle: { flex: 1 },
  toggleText: { fontFamily: fonts.mono, color: colors.ink, fontSize: 13 },
  toggleTextOn: { color: colors.paper },

  /* Custom chords */
  customRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderLeftWidth: 3,
    borderLeftColor: colors.rule,
    backgroundColor: colors.surface
  },
  customRowOn: { borderLeftColor: colors.accent },
  customMeta: { flex: 1, gap: 4 },
  customName: { fontFamily: fonts.display, color: colors.ink, fontSize: 15, fontWeight: '600' },
  customNotes: { fontFamily: fonts.mono, color: colors.muted, fontSize: 12 },
  removeText: { fontFamily: fonts.mono, color: colors.muted, fontSize: 12, textDecorationLine: 'underline' },
  builder: { gap: 16, padding: 16, backgroundColor: colors.surface, borderRadius: 8, borderWidth: 1, borderColor: colors.rule },
  input: {
    fontFamily: fonts.display,
    fontSize: 16,
    color: colors.ink,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.ink,
    borderRadius: 6,
    paddingVertical: 12,
    paddingHorizontal: 16
  },
  builderRow: { flexDirection: 'row', gap: 8 },
  ghostBtn: { flex: 1, minHeight: 48, borderRadius: 8, borderWidth: 1, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  ghostBtnText: { fontFamily: fonts.display, color: colors.ink, fontSize: 15, fontWeight: '600' },
  solidBtn: { flex: 1, minHeight: 48, borderRadius: 8, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  solidBtnDisabled: { backgroundColor: colors.rule },
  solidBtnText: { fontFamily: fonts.display, color: colors.paper, fontSize: 15, fontWeight: '600' },

  /* Answers */
  linkText: { fontFamily: fonts.mono, color: colors.accent, fontSize: 12, textTransform: 'uppercase', letterSpacing: 1, textDecorationLine: 'underline' },
  voiceLine: { flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: 36 },
  voiceLabel: { fontFamily: fonts.mono, color: colors.faint, fontSize: 11, textTransform: 'uppercase', letterSpacing: 1 },
  voiceText: { flex: 1, fontFamily: fonts.display, color: colors.ink, fontSize: 15, fontStyle: 'italic' },
  choice: {
    minHeight: 56,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.rule,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center'
  },
  choiceNarrow: { flexBasis: '45%', flexGrow: 1 },
  choiceWide: { flexBasis: '30%', flexGrow: 1 },
  choiceText: { fontFamily: fonts.display, color: colors.ink, fontSize: 15, fontWeight: '600', textAlign: 'center' },

  /* Main action */
  mainButton: { minHeight: 64, borderRadius: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, paddingHorizontal: 24 },
  mainButtonStart: { backgroundColor: colors.accent },
  mainButtonStop: { backgroundColor: colors.paper, borderWidth: 2, borderColor: colors.ink },
  mainButtonText: { fontFamily: fonts.display, color: colors.paper, fontSize: 18, fontWeight: '700' },
  mainButtonTextStop: { color: colors.ink },
  playGlyph: {
    width: 0,
    height: 0,
    borderTopWidth: 8,
    borderBottomWidth: 8,
    borderLeftWidth: 13,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: colors.paper
  },
  stopGlyph: { width: 14, height: 14, backgroundColor: colors.ink }
});
