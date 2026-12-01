import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { useEarTrainer } from '../hooks/useEarTrainer';
import { INTERVALS } from '../constants/intervals';
import { CHORDS, INVERSION_LABELS } from '../constants/chords';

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

const STATE_LABEL: Record<string, string> = {
  IDLE: 'READY',
  PLAYING_NOTES: 'PLAYING',
  LISTENING: 'LISTENING',
  PROCESSING: 'SCORING',
  FEEDBACK: 'RESULT',
  COOLDOWN: 'NEXT UP'
};

const STATE_EMOJI: Record<string, string> = {
  IDLE: '🎛️',
  PLAYING_NOTES: '🎵',
  LISTENING: '👂',
  PROCESSING: '⏳',
  FEEDBACK: '🔊',
  COOLDOWN: '⏭️'
};

export const TrainerScreen: React.FC = () => {
  useKeepAwake();
  const {
    state,
    currentQuestion,
    transcribedText,
    score,
    voiceNotice,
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
  } = useEarTrainer();
  const [showSettings, setShowSettings] = useState(false);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [builderName, setBuilderName] = useState('');
  const [builderOffsets, setBuilderOffsets] = useState<number[]>([]);

  const isRunning = state !== 'IDLE';
  const isChordDrill = exerciseMode === 'CHORDS';

  const chordPool = enabledChords.length > 0 ? CHORDS.filter((c) => enabledChords.includes(c.id)) : CHORDS;
  const enabledCustoms = customChords.filter((c) => enabledChords.includes(c.id));

  const accuracy = score.total > 0 ? Math.round((score.correct / score.total) * 100) : 0;

  const feedbackLine =
    currentQuestion && currentQuestion.chord && currentQuestion.inversion
      ? `${currentQuestion.answerName} · ${INVERSION_LABELS[currentQuestion.inversion]} inversion`
      : currentQuestion?.answerName ?? '';

  const answerOptions: { id: string; label: string }[] =
    exerciseMode === 'CHORDS'
      ? [
          ...chordPool.map((chord) => ({ id: chord.id, label: chord.shortLabel })),
          ...enabledCustoms.map((custom) => ({ id: custom.id, label: custom.name }))
        ]
      : INTERVALS.map((interval) => ({ id: interval.id, label: interval.name }));

  const builderValid = builderName.trim().length > 0 && builderOffsets.length >= 1;

  const toggleBuilderOffset = (off: number) => {
    setBuilderOffsets((prev) =>
      prev.includes(off) ? prev.filter((o) => o !== off) : [...prev, off]
    );
  };

  const saveCustomChord = () => {
    if (!builderValid) return;
    addCustomChord(builderName, builderOffsets);
    setBuilderName('');
    setBuilderOffsets([]);
    setBuilderOpen(false);
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
      <View style={styles.app}>
        {/* Header */}
        <Text style={styles.title}>EAR TRAINER</Text>
        <View style={styles.scoreRow}>
          <View style={styles.scoreChip}>
            <Text style={styles.scoreChipLabel}>SCORE</Text>
            <Text style={styles.scoreChipValue}>{score.correct}/{score.total}</Text>
          </View>
          <View style={styles.scoreChip}>
            <Text style={styles.scoreChipLabel}>ACCURACY</Text>
            <Text style={styles.scoreChipValue}>{accuracy}%</Text>
          </View>
          <View style={styles.scoreChip}>
            <Text style={styles.scoreChipLabel}>DRILL</Text>
            <Text style={styles.scoreChipValue}>{isChordDrill ? 'CHORDS' : 'INTERVALS'}</Text>
          </View>
        </View>

        {/* Status card */}
        <View style={styles.statusCard}>
          <View style={[styles.indicatorCircle, state === 'FEEDBACK' && styles.indicatorCircleFeedback]}>
            <Text style={styles.indicatorSymbol}>{STATE_EMOJI[state] ?? '👂'}</Text>
          </View>
          <Text style={styles.statusLabel}>{STATE_LABEL[state] ?? state}</Text>
          {state === 'FEEDBACK' && currentQuestion && (
            <View style={styles.answerPill}>
              <Text style={styles.answerText}>{feedbackLine}</Text>
            </View>
          )}
        </View>

        {/* Drill mode + settings — only while idle */}
        {!isRunning && (
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>DRILL MODE</Text>
            <View style={styles.segmentGroup}>
              {(['INTERVALS', 'CHORDS'] as const).map((mode) => (
                <TouchableOpacity
                  key={mode}
                  style={[styles.segment, exerciseMode === mode && styles.segmentActive]}
                  activeOpacity={0.8}
                  onPress={() => setExerciseMode(mode)}
                >
                  <Text style={[styles.segmentText, exerciseMode === mode && styles.segmentTextActive]}>{mode}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {isChordDrill && (
              <View>
                <TouchableOpacity
                  style={styles.settingsToggle}
                  activeOpacity={0.8}
                  onPress={() => setShowSettings((s) => !s)}
                >
                  <Text style={styles.settingsToggleText}>
                    {showSettings ? '▾  CHORD SETTINGS' : '▸  CHORD SETTINGS'}
                  </Text>
                </TouchableOpacity>
                {showSettings && (
                  <ScrollView style={styles.settingsPanel} contentContainerStyle={styles.settingsContent} nestedScrollEnabled>
                    <Text style={styles.settingsHeading}>CHORDS ({enabledChords.length}/{CHORDS.length + customChords.length})</Text>
                    <View style={styles.grid}>
                      {CHORDS.map((chord) => (
                        <TouchableOpacity
                          key={chord.id}
                          style={{
                            ...styles.toggleBtn,
                            ...styles.gridToggle,
                            ...(enabledChords.includes(chord.id) ? styles.toggleBtnOn : styles.toggleBtnOff)
                          }}
                          activeOpacity={0.7}
                          onPress={() => toggleChord(chord.id)}
                        >
                          <Text style={[styles.toggleBtnText, enabledChords.includes(chord.id) && styles.toggleBtnTextOn]} numberOfLines={1}>
                            {chord.shortLabel}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                    <Text style={styles.settingsHeading}>INVERSIONS</Text>
                    <View style={styles.invRow}>
                      {INVERSION_LABELS.map((label, index) => (
                        <TouchableOpacity
                          key={label}
                          style={{
                            ...styles.toggleBtn,
                            ...styles.invBtn,
                            ...(enabledInversions.includes(index as 0 | 1 | 2 | 3) ? styles.toggleBtnOn : styles.toggleBtnOff)
                          }}
                          activeOpacity={0.7}
                          onPress={() => toggleInversion(index as 0 | 1 | 2 | 3)}
                        >
                          <Text style={[styles.toggleBtnText, enabledInversions.includes(index as 0 | 1 | 2 | 3) && styles.toggleBtnTextOn]}>
                            {label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                    <Text style={styles.settingsHint}>3rd inversion applies to seventh chords only</Text>

                    {/* Custom chords */}
                    <Text style={styles.settingsHeading}>CUSTOM CHORDS ({customChords.length})</Text>
                    <TouchableOpacity
                      style={styles.addCustomBtn}
                      activeOpacity={0.8}
                      onPress={() => setBuilderOpen((o) => !o)}
                    >
                      <Text style={styles.addCustomBtnText}>{builderOpen ? '×  CLOSE BUILDER' : '＋  ADD CUSTOM CHORD'}</Text>
                    </TouchableOpacity>

                    {builderOpen && (
                      <View style={styles.builder}>
                        <TextInput
                          style={styles.builderInput}
                          placeholder="Name this chord (e.g. 'My Stack')"
                          placeholderTextColor="#5b7089"
                          value={builderName}
                          onChangeText={setBuilderName}
                          maxLength={24}
                        />
                        <Text style={styles.builderHeading}>INTERVALS ABOVE ROOT — ROOT (R) IS ALWAYS INCLUDED</Text>
                        <View style={styles.grid}>
                          <TouchableOpacity style={{ ...styles.toggleBtn, ...styles.gridToggle, ...styles.toggleBtnOn }} activeOpacity={1}>
                            <Text style={[styles.toggleBtnText, styles.toggleBtnTextOn]}>R</Text>
                          </TouchableOpacity>
                          {BASE_OPTIONS.map((option) => {
                            const on = builderOffsets.includes(option.off);
                            return (
                              <TouchableOpacity
                                key={option.off}
                                onPress={() => toggleBuilderOffset(option.off)}
                                activeOpacity={0.7}
                                style={{ ...styles.toggleBtn, ...styles.gridToggle, ...(on ? styles.toggleBtnOn : styles.toggleBtnOff) }}
                              >
                                <Text style={[styles.toggleBtnText, on && styles.toggleBtnTextOn]}>{option.label}</Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                        <Text style={styles.builderHeading}>EXTENSIONS — ADD NOTES UP TO THE 13TH</Text>
                        <View style={styles.grid}>
                          {EXT_OPTIONS.map((option) => {
                            const on = builderOffsets.includes(option.off);
                            return (
                              <TouchableOpacity
                                key={option.off}
                                onPress={() => toggleBuilderOffset(option.off)}
                                activeOpacity={0.7}
                                style={{ ...styles.toggleBtn, ...styles.gridToggle, ...(on ? styles.toggleBtnOn : styles.toggleBtnOff) }}
                              >
                                <Text style={[styles.toggleBtnText, on && styles.toggleBtnTextOn]}>{option.label}</Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                        <View style={styles.builderRow}>
                          <TouchableOpacity style={styles.cancelBtn} activeOpacity={0.8} onPress={() => setBuilderOpen(false)}>
                            <Text style={styles.cancelBtnText}>CANCEL</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.saveBtn, !builderValid && styles.saveBtnDim]}
                            activeOpacity={0.8}
                            disabled={!builderValid}
                            onPress={saveCustomChord}
                          >
                            <Text style={styles.saveBtnText}>SAVE CHORD</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    )}

                    {customChords.map((custom) => (
                      <View key={custom.id} style={[styles.customRow, enabledChords.includes(custom.id) && styles.customRowOn]}>
                        <TouchableOpacity
                          style={styles.customMeta}
                          activeOpacity={0.8}
                          onPress={() => toggleChord(custom.id)}
                        >
                          <Text style={styles.customName} numberOfLines={1}>{custom.name}</Text>
                          <Text style={styles.customNotes} numberOfLines={1}>
                            {custom.offsets.map((o) => OFFSET_LABELS[o] ?? o).join(' · ')}
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          activeOpacity={0.7}
                          onPress={() => removeCustomChord(custom.id)}
                          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                          <Text style={styles.customDelete}>✕</Text>
                        </TouchableOpacity>
                      </View>
                    ))}
                    {builderOpen === false && customChords.length > 0 && (
                      <Text style={styles.settingsHint}>Tap a custom chord to enable/disable it in the drill</Text>
                    )}
                  </ScrollView>
                )}
              </View>
            )}
          </View>
        )}

        {/* Playback mode selector */}
        {isRunning && state !== 'FEEDBACK' && state !== 'PROCESSING' && (
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>PLAYBACK</Text>
            <View style={styles.segmentGroup}>
              {(['ASCENDING', 'SIMULTANEOUS'] as const).map((mode) => (
                <TouchableOpacity
                  key={mode}
                  style={[styles.segment, playbackMode === mode && styles.segmentActive]}
                  activeOpacity={0.8}
                  onPress={() => setPlaybackMode(mode)}
                >
                  <Text style={[styles.segmentText, playbackMode === mode && styles.segmentTextActive]}>
                    {mode === 'ASCENDING' ? 'NOTES ASCENDING' : 'SIMULTANEOUS'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Manual answer buttons */}
        {isRunning && state === 'LISTENING' && (
          <View style={styles.card}>
            <TouchableOpacity style={styles.replayBtn} activeOpacity={0.8} onPress={replayQuestion}>
              <Text style={styles.replayBtnText}>🔁  HEAR IT AGAIN</Text>
            </TouchableOpacity>
            {(transcribedText !== '' || voiceNotice !== '') && (
              <View style={styles.voicePill}>
                <Text style={styles.voiceText} numberOfLines={1}>
                  {transcribedText || `🎙️ ${voiceNotice}`}
                </Text>
              </View>
            )}
            <Text style={styles.sectionLabel}>{isChordDrill ? 'PICK THE CHORD' : 'PICK THE INTERVAL'}</Text>
            <View style={styles.grid}>
              {answerOptions.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={styles.choiceBtn}
                  activeOpacity={0.6}
                  onPress={() => submitManualAnswer({ id: item.id, aliases: [] })}
                >
                  <Text style={styles.choiceBtnText} numberOfLines={2}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Main action */}
        <TouchableOpacity
          style={[styles.mainButton, isRunning ? styles.mainButtonStop : styles.mainButtonStart]}
          onPress={isRunning ? stopSession : startSession}
          activeOpacity={0.85}
        >
          <Text style={styles.mainButtonText}>{isRunning ? '◼  STOP SESSION' : '▶  START DRIVING MODE'}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  /* Page & column */
  page: { flex: 1, backgroundColor: '#0b0e14' },
  scrollContent: { flexGrow: 1, justifyContent: 'center', paddingVertical: 28, paddingHorizontal: 16 },
  app: { width: '100%', maxWidth: 440, alignSelf: 'center', gap: 14 },

  /* Header */
  title: { color: '#eaf0f8', fontSize: 22, fontWeight: '900', letterSpacing: 6, textAlign: 'center', marginTop: 8 },
  scoreRow: { flexDirection: 'row', gap: 8 },
  scoreChip: { flex: 1, backgroundColor: '#10151f', borderWidth: 1, borderColor: '#232c3e', borderRadius: 14, paddingVertical: 10, paddingHorizontal: 8, alignItems: 'center' },
  scoreChipLabel: { color: '#7186a0', fontSize: 10, fontWeight: '700', letterSpacing: 1.5 },
  scoreChipValue: { color: '#eaf0f8', fontSize: 18, fontWeight: '800', marginTop: 2 },

  /* Status card */
  statusCard: {
    backgroundColor: '#151b28',
    borderWidth: 1,
    borderColor: '#242d40',
    borderRadius: 22,
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 10
  },
  indicatorCircle: {
    width: 100, height: 100, borderRadius: 50,
    backgroundColor: '#2a3455'
  },
  indicatorCircleFeedback: { backgroundColor: '#1d5c3a' },
  indicatorSymbol: { fontSize: 44 },
  statusLabel: { color: '#c7d4e6', fontSize: 13, fontWeight: '800', letterSpacing: 3 },
  answerPill: { backgroundColor: '#132a1e', borderRadius: 14, paddingVertical: 10, paddingHorizontal: 18, borderWidth: 1, borderColor: '#26543c', marginTop: 4 },
  answerText: { color: '#3fe08a', fontSize: 18, fontWeight: '800', textAlign: 'center' },

  /* Generic card */
  card: {
    backgroundColor: '#151b28',
    borderWidth: 1,
    borderColor: '#242d40',
    borderRadius: 18,
    padding: 16,
    gap: 10
  },
  sectionLabel: { color: '#7186a0', fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },

  /* Segmented control */
  segmentGroup: { flexDirection: 'row', backgroundColor: '#10151f', borderRadius: 999, padding: 4, gap: 4 },
  segment: { flex: 1, paddingVertical: 11, borderRadius: 999, alignItems: 'center' },
  segmentActive: { backgroundColor: '#3d7fff' },
  segmentText: { color: '#8fa4bd', fontSize: 13, fontWeight: '800', letterSpacing: 1 },
  segmentTextActive: { color: '#fff' },

  /* Settings */
  settingsToggle: { alignSelf: 'center', paddingVertical: 8, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: '#2a3548', marginTop: 2 },
  settingsToggleText: { color: '#8fa4bd', fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  settingsPanel: { backgroundColor: '#10151f', borderWidth: 1, borderColor: '#242d40', borderRadius: 14, marginTop: 6, maxHeight: 360 },
  settingsContent: { padding: 12, gap: 8, paddingBottom: 10 },
  settingsHeading: { color: '#8fa4bd', fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  settingsHint: { color: '#5b7089', fontSize: 10, fontStyle: 'italic' },

  /* Grids */
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  choiceBtn: { backgroundColor: '#1a2233', borderWidth: 1, borderColor: '#28324a', borderRadius: 12, paddingVertical: 12, paddingHorizontal: 4, width: '31.8%', alignItems: 'center', justifyContent: 'center' },
  choiceBtnText: { color: '#dde6f2', fontWeight: '800', fontSize: 13, textAlign: 'center' },
  toggleBtn: { borderRadius: 10, paddingVertical: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#3d7fff' },
  toggleBtnOff: { borderColor: '#2b3547', backgroundColor: '#141a26' },
  toggleBtnOn: { backgroundColor: '#3d7fff', borderColor: '#3d7fff' },
  gridToggle: { width: '31.8%' },
  invRow: { flexDirection: 'row', gap: 6 },
  invBtn: { flex: 1, minWidth: 0 },
  toggleBtnText: { color: '#c4d2e2', fontWeight: '800', fontSize: 12.5, letterSpacing: 0.5 },
  toggleBtnTextOn: { color: '#fff' },

  /* Custom chords */
  addCustomBtn: { borderWidth: 1, borderColor: '#3d7fff', borderRadius: 10, paddingVertical: 9, alignItems: 'center' },
  addCustomBtnText: { color: '#7fb2ff', fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  builder: { backgroundColor: '#0d1220', borderWidth: 1, borderColor: '#2b3547', borderRadius: 12, padding: 10, gap: 8 },
  builderInput: { backgroundColor: '#10151f', borderWidth: 1, borderColor: '#242d40', borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, color: '#eaf0f8', fontWeight: '700' },
  builderHeading: { color: '#8fa4bd', fontSize: 10.5, fontWeight: '800', letterSpacing: 1 },
  builderRow: { flexDirection: 'row', gap: 8 },
  cancelBtn: { flex: 1, backgroundColor: '#141a26', borderWidth: 1, borderColor: '#2b3547', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  cancelBtnText: { color: '#8fa4bd', fontWeight: '800', letterSpacing: 1 },
  saveBtn: { flex: 1, backgroundColor: '#3d7fff', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  saveBtnDim: { backgroundColor: '#22304d' },
  saveBtnText: { color: '#fff', fontWeight: '900', letterSpacing: 1 },
  customRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: '#2b3547', borderRadius: 12, paddingVertical: 8, paddingHorizontal: 10, backgroundColor: '#141a26' },
  customRowOn: { borderColor: '#3d7fff' },
  customMeta: { flex: 1, gap: 2 },
  customName: { color: '#dde6f2', fontWeight: '800', fontSize: 13 },
  customNotes: { color: '#7186a0', fontSize: 10 },
  customDelete: { color: '#ff7a7a', fontWeight: '900', fontSize: 16, paddingHorizontal: 4 },

  /* Listening extras */
  replayBtn: { backgroundColor: '#1c2740', borderWidth: 1, borderColor: '#3d7fff', borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  replayBtnText: { color: '#7fb2ff', fontSize: 13, fontWeight: '800', letterSpacing: 1 },
  voicePill: { backgroundColor: '#10151f', borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12 },
  voiceText: { color: '#9fb0c6', fontSize: 13, fontStyle: 'italic' },

  /* Main button */
  mainButton: { height: 64, borderRadius: 999, alignItems: 'center', justifyContent: 'center', marginTop: 6, marginBottom: 12 },
  mainButtonStart: { backgroundColor: '#1faa55' },
  mainButtonStop: { backgroundColor: '#d74040' },
  mainButtonText: { color: '#fff', fontSize: 17, fontWeight: '900', letterSpacing: 2 }
});
