#!/usr/bin/env bash
set -e

echo "🚀 Setting up DriveEar (Hands-Free Ear Trainer)..."

# 1. Create directory structure
mkdir -p src/types src/constants src/utils src/services src/hooks src/screens

# 2. Write package.json
cat << 'EOF' > package.json
{
  "name": "drive-ear",
  "version": "1.0.0",
  "main": "node_modules/expo/AppEntry.js",
  "scripts": {
    "start": "expo start",
    "android": "expo start --android",
    "ios": "expo start --ios"
  },
  "dependencies": {
    "expo": "~51.0.0",
    "expo-av": "~14.0.5",
    "expo-speech": "~12.0.2",
    "expo-keep-awake": "~13.0.2",
    "expo-status-bar": "~1.12.1",
    "@react-native-voice/voice": "^3.2.4",
    "react": "18.2.0",
    "react-native": "0.74.1"
  },
  "devDependencies": {
    "@babel/core": "^7.20.0",
    "@types/react": "~18.2.45",
    "typescript": "~5.3.3"
  },
  "private": true
}
EOF

# 3. Write app.json (Audio & Speech Permissions)
cat << 'EOF' > app.json
{
  "expo": {
    "name": "DriveEar",
    "slug": "drive-ear",
    "version": "1.0.0",
    "orientation": "portrait",
    "userInterfaceStyle": "dark",
    "ios": {
      "supportsTablet": true,
      "infoPlist": {
        "UIBackgroundModes": ["audio"],
        "NSMicrophoneUsageDescription": "DriveEar needs microphone access to listen to your answers hands-free.",
        "NSSpeechRecognitionUsageDescription": "DriveEar transcribes your voice to recognize your answers while driving."
      }
    },
    "android": {
      "permissions": ["RECORD_AUDIO", "MODIFY_AUDIO_SETTINGS", "WAKE_LOCK"]
    },
    "plugins": [
      [
        "@react-native-voice/voice",
        {
          "microphonePermission": "DriveEar needs microphone access to listen to your answers hands-free.",
          "speechRecognitionPermission": "DriveEar transcribes your voice to recognize your answers while driving."
        }
      ]
    ]
  }
}
EOF

# 4. Write tsconfig.json
cat << 'EOF' > tsconfig.json
{
  "extends": "expo/tsconfig.base",
  "compilerOptions": {
    "strict": true
  }
}
EOF

# 5. Write src/types/index.ts
cat << 'EOF' > src/types/index.ts
export interface Interval {
  id: string;
  name: string;
  semitones: number;
  aliases: string[];
}

export type TrainerState = 
  | 'IDLE'
  | 'PLAYING_NOTES'
  | 'LISTENING'
  | 'PROCESSING'
  | 'FEEDBACK'
  | 'COOLDOWN';

export interface Question {
  rootMidi: number;
  interval: Interval;
  targetMidi: number;
}
EOF

# 6. Write src/constants/intervals.ts
cat << 'EOF' > src/constants/intervals.ts
import { Interval } from '../types';

export const INTERVALS: Interval[] = [
  {
    id: 'm2',
    name: 'Minor Second',
    semitones: 1,
    aliases: ['minor second', 'minor 2nd', 'minor two', 'half step', 'half']
  },
  {
    id: 'M2',
    name: 'Major Second',
    semitones: 2,
    aliases: ['major second', 'major 2nd', 'major two', 'whole step', 'whole']
  },
  {
    id: 'm3',
    name: 'Minor Third',
    semitones: 3,
    aliases: ['minor third', 'minor 3rd', 'minor three', 'flat three', 'flat 3', 'mine or third']
  },
  {
    id: 'M3',
    name: 'Major Third',
    semitones: 4,
    aliases: ['major third', 'major 3rd', 'major three', 'third', 'three']
  },
  {
    id: 'P4',
    name: 'Perfect Fourth',
    semitones: 5,
    aliases: ['perfect fourth', 'perfect 4th', 'fourth', 'four', 'forth']
  },
  {
    id: 'TT',
    name: 'Tritone',
    semitones: 6,
    aliases: ['tritone', 'try tone', 'tri tone', 'diminished fifth', 'augmented fourth', 'flat five']
  },
  {
    id: 'P5',
    name: 'Perfect Fifth',
    semitones: 7,
    aliases: ['perfect fifth', 'perfect 5th', 'fifth', 'five']
  },
  {
    id: 'm6',
    name: 'Minor Sixth',
    semitones: 8,
    aliases: ['minor sixth', 'minor 6th', 'minor six', 'flat six']
  },
  {
    id: 'M6',
    name: 'Major Sixth',
    semitones: 9,
    aliases: ['major sixth', 'major 6th', 'major six', 'six']
  },
  {
    id: 'm7',
    name: 'Minor Seventh',
    semitones: 10,
    aliases: ['minor seventh', 'minor 7th', 'minor seven', 'flat seven']
  },
  {
    id: 'M7',
    name: 'Major Seventh',
    semitones: 11,
    aliases: ['major seventh', 'major 7th', 'major seven']
  },
  {
    id: 'P8',
    name: 'Octave',
    semitones: 12,
    aliases: ['octave', 'perfect octave', 'eight']
  }
];
EOF

# 7. Write src/utils/soundGenerator.ts
cat << 'EOF' > src/utils/soundGenerator.ts
const SAMPLE_RATE = 22050;

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function arrayBufferToBase64(buffer: Uint8Array): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let result = '';
  let i = 0;
  const len = buffer.length;

  while (i < len) {
    const b1 = buffer[i++];
    const b2 = i < len ? buffer[i++] : 0;
    const b3 = i < len ? buffer[i++] : 0;

    const c1 = b1 >> 2;
    const c2 = ((b1 & 3) << 4) | (b2 >> 4);
    const c3 = ((b2 & 15) << 2) | (b3 >> 6);
    const c4 = b3 & 63;

    result += chars[c1] + chars[c2] + (i > len + 1 ? '=' : chars[c3]) + (i > len ? '=' : chars[c4]);
  }
  return result;
}

export function generateToneWavBase64(midi: number, durationSec: number = 0.7): string {
  const freq = midiToFreq(midi);
  const numSamples = Math.floor(SAMPLE_RATE * durationSec);
  const dataSize = numSamples * 2;
  const buffer = new Uint8Array(44 + dataSize);
  const view = new DataView(buffer.buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      buffer[offset + i] = str.charCodeAt(i);
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  for (let i = 0; i < numSamples; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.exp(-3.5 * t);
    const wave =
      0.7 * Math.sin(2 * Math.PI * freq * t) +
      0.2 * Math.sin(2 * Math.PI * 2 * freq * t) +
      0.1 * Math.sin(2 * Math.PI * 3 * freq * t);

    const sample = Math.max(-1, Math.min(1, wave * env));
    view.setInt16(44 + i * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
  }

  return `data:audio/wav;base64,${arrayBufferToBase64(buffer)}`;
}
EOF

# 8. Write src/services/AudioService.ts
cat << 'EOF' > src/services/AudioService.ts
import { Audio } from 'expo-av';
import { generateToneWavBase64 } from '../utils/soundGenerator';

class AudioService {
  private isConfigured = false;

  async configureSession() {
    if (this.isConfigured) return;
    try {
      await Audio.setAudioModeAsync({
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false
      });
      this.isConfigured = true;
    } catch (e) {
      console.warn('Audio config error:', e);
    }
  }

  async playTone(midi: number, durationSec: number = 0.7) {
    await this.configureSession();
    const uri = generateToneWavBase64(midi, durationSec);
    const { sound } = await Audio.Sound.createAsync({ uri });
    await sound.playAsync();

    sound.setOnPlaybackStatusUpdate((status) => {
      if (status.isLoaded && status.didJustFinish) {
        sound.unloadAsync();
      }
    });
  }

  async playInterval(rootMidi: number, targetMidi: number) {
    await this.playTone(rootMidi, 0.6);
    await new Promise((r) => setTimeout(r, 550));
    await this.playTone(targetMidi, 0.8);
  }

  async playCueBeep() {
    await this.playTone(84, 0.15);
  }
}

export const audioService = new AudioService();
EOF

# 9. Write src/services/SpeechService.ts
cat << 'EOF' > src/services/SpeechService.ts
import * as Speech from 'expo-speech';
import Voice, { SpeechResultsEvent } from '@react-native-voice/voice';

class SpeechService {
  private onResultCallback: ((text: string) => void) | null = null;

  constructor() {
    Voice.onSpeechResults = this.handleSpeechResults.bind(this);
    Voice.onSpeechError = (e) => console.log('Speech recognition event:', e);
  }

  private handleSpeechResults(e: SpeechResultsEvent) {
    if (e.value && e.value.length > 0 && this.onResultCallback) {
      this.onResultCallback(e.value[0]);
    }
  }

  async speak(text: string): Promise<void> {
    return new Promise((resolve) => {
      Speech.speak(text, {
        rate: 1.05,
        pitch: 1.0,
        onDone: resolve,
        onError: resolve
      });
    });
  }

  async startListening(onTextDetected: (text: string) => void) {
    this.onResultCallback = onTextDetected;
    try {
      await Voice.stop();
      await Voice.start('en-US');
    } catch (error) {
      console.warn('Voice start error:', error);
    }
  }

  async stopListening() {
    this.onResultCallback = null;
    try {
      await Voice.stop();
      await Voice.destroy();
    } catch (e) {
      // Ignore cleanup error
    }
  }
}

export const speechService = new SpeechService();
EOF

# 10. Write src/services/MatchingService.ts
cat << 'EOF' > src/services/MatchingService.ts
import { INTERVALS } from '../constants/intervals';
import { Interval } from '../types';

export class MatchingService {
  static cleanInput(raw: string): string {
    return raw
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .replace(/\b(is it|i think|a|an|the)\b/g, '')
      .trim();
  }

  static findMatch(rawInput: string, allowedIntervals: Interval[] = INTERVALS): Interval | null {
    const text = this.cleanInput(rawInput);
    if (!text) return null;

    for (const interval of allowedIntervals) {
      for (const alias of interval.aliases) {
        if (text === alias || text.includes(alias)) {
          return interval;
        }
      }
    }

    for (const interval of allowedIntervals) {
      for (const alias of interval.aliases) {
        if (this.fuzzyScore(text, alias) >= 0.75) {
          return interval;
        }
      }
    }

    return null;
  }

  private static fuzzyScore(s1: string, s2: string): number {
    const longer = s1.length > s2.length ? s1 : s2;
    const shorter = s1.length > s2.length ? s2 : s1;
    if (longer.length === 0) return 1.0;

    const costs = [];
    for (let i = 0; i <= longer.length; i++) {
      let lastValue = i;
      for (let j = 0; j <= shorter.length; j++) {
        if (i === 0) costs[j] = j;
        else if (j > 0) {
          let newValue = costs[j - 1];
          if (longer.charAt(i - 1) !== shorter.charAt(j - 1)) {
            newValue = Math.min(Math.min(newValue, lastValue), costs[j]) + 1;
          }
          costs[j - 1] = lastValue;
          lastValue = newValue;
        }
      }
      if (i > 0) costs[shorter.length] = lastValue;
    }
    return (longer.length - costs[shorter.length]) / longer.length;
  }
}
EOF

# 11. Write src/hooks/useEarTrainer.ts
cat << 'EOF' > src/hooks/useEarTrainer.ts
import { useState, useRef, useCallback } from 'react';
import { INTERVALS } from '../constants/intervals';
import { Interval, TrainerState, Question } from '../types';
import { audioService } from '../services/AudioService';
import { speechService } from '../services/SpeechService';
import { MatchingService } from '../services/MatchingService';

export function useEarTrainer() {
  const [state, setState] = useState<TrainerState>('IDLE');
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null);
  const [transcribedText, setTranscribedText] = useState<string>('');
  const [score, setScore] = useState({ correct: 0, total: 0 });
  const isRunningRef = useRef(false);

  const startNextQuestion = useCallback(async () => {
    if (!isRunningRef.current) return;

    const randomInterval = INTERVALS[Math.floor(Math.random() * INTERVALS.length)];
    const rootMidi = 60 + Math.floor(Math.random() * 7);
    const question: Question = {
      rootMidi,
      interval: randomInterval,
      targetMidi: rootMidi + randomInterval.semitones
    };

    setCurrentQuestion(question);
    setTranscribedText('');
    setState('PLAYING_NOTES');

    await audioService.playInterval(question.rootMidi, question.targetMidi);
    await new Promise((r) => setTimeout(r, 400));

    await audioService.playCueBeep();
    setState('LISTENING');

    let answered = false;

    const timeoutId = setTimeout(async () => {
      if (!answered && isRunningRef.current) {
        answered = true;
        await handleTimeout(question);
      }
    }, 4500);

    speechService.startListening(async (transcript) => {
      if (answered || !isRunningRef.current) return;
      setTranscribedText(transcript);

      const match = MatchingService.findMatch(transcript);
      if (match) {
        answered = true;
        clearTimeout(timeoutId);
        await handleAnswer(match, question);
      }
    });
  }, []);

  const handleAnswer = async (userInterval: Interval, question: Question) => {
    setState('PROCESSING');
    await speechService.stopListening();

    const isCorrect = userInterval.id === question.interval.id;
    setScore((s) => ({
      correct: isCorrect ? s.correct + 1 : s.correct,
      total: s.total + 1
    }));

    setState('FEEDBACK');
    if (isCorrect) {
      await speechService.speak('Correct!');
    } else {
      await speechService.speak(`Wrong, that was a ${question.interval.name}`);
    }

    finishCycle();
  };

  const handleTimeout = async (question: Question) => {
    setState('PROCESSING');
    await speechService.stopListening();

    setScore((s) => ({ ...s, total: s.total + 1 }));
    setState('FEEDBACK');
    await speechService.speak(`Time's up. It was ${question.interval.name}`);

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

  const startSession = () => {
    isRunningRef.current = true;
    startNextQuestion();
  };

  const stopSession = () => {
    isRunningRef.current = false;
    speechService.stopListening();
    setState('IDLE');
  };

  return {
    state,
    currentQuestion,
    transcribedText,
    score,
    startSession,
    stopSession
  };
}
EOF

# 12. Write src/screens/TrainerScreen.tsx
cat << 'EOF' > src/screens/TrainerScreen.tsx
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { useEarTrainer } from '../hooks/useEarTrainer';
import { TrainerState } from '../types';

export const TrainerScreen: React.FC = () => {
  useKeepAwake();
  const { state, currentQuestion, transcribedText, score, startSession, stopSession } = useEarTrainer();

  const isRunning = state !== 'IDLE';

  const getStatusColor = (s: TrainerState) => {
    switch (s) {
      case 'PLAYING_NOTES': return '#3498db';
      case 'LISTENING': return '#e74c3c';
      case 'FEEDBACK': return '#2ecc71';
      case 'PROCESSING': return '#f1c40f';
      default: return '#7f8c8d';
    }
  };

  const getStatusLabel = (s: TrainerState) => {
    switch (s) {
      case 'PLAYING_NOTES': return 'PLAYING INTERVAL...';
      case 'LISTENING': return 'MIC OPEN - SPEAK NOW!';
      case 'PROCESSING': return 'ANALYZING...';
      case 'FEEDBACK': return 'ANNOUNCING RESULT';
      case 'COOLDOWN': return 'NEXT QUESTION...';
      default: return 'READY TO DRIVE';
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.scoreText}>
          Score: {score.correct} / {score.total} ({score.total > 0 ? Math.round((score.correct / score.total) * 100) : 0}%)
        </Text>
      </View>

      <View style={styles.centerCard}>
        <View style={[styles.indicatorCircle, { backgroundColor: getStatusColor(state) }]}>
          <Text style={styles.indicatorSymbol}>
            {state === 'LISTENING' ? '🎙️' : state === 'PLAYING_NOTES' ? '🎵' : '🔊'}
          </Text>
        </View>

        <Text style={styles.statusLabel}>{getStatusLabel(state)}</Text>

        {transcribedText ? (
          <View style={styles.transcriptionBox}>
            <Text style={styles.transcriptionSubtext}>Heard:</Text>
            <Text style={styles.transcriptionMain}>"{transcribedText}"</Text>
          </View>
        ) : null}

        {state === 'FEEDBACK' && currentQuestion && (
          <Text style={styles.answerText}>{currentQuestion.interval.name}</Text>
        )}
      </View>

      <TouchableOpacity
        style={[styles.mainButton, { backgroundColor: isRunning ? '#e74c3c' : '#2ecc71' }]}
        onPress={isRunning ? stopSession : startSession}
        activeOpacity={0.8}
      >
        <Text style={styles.mainButtonText}>
          {isRunning ? 'STOP SESSION' : 'START DRIVING MODE'}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
    padding: 24,
    justifyContent: 'space-between'
  },
  header: {
    marginTop: 40,
    alignItems: 'center'
  },
  scoreText: {
    fontSize: 26,
    color: '#ffffff',
    fontWeight: '800'
  },
  centerCard: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20
  },
  indicatorCircle: {
    width: 140,
    height: 140,
    borderRadius: 70,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20
  },
  indicatorSymbol: {
    fontSize: 56
  },
  statusLabel: {
    color: '#ecf0f1',
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 1.5,
    textAlign: 'center'
  },
  transcriptionBox: {
    marginTop: 20,
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#1e1e1e',
    alignItems: 'center'
  },
  transcriptionSubtext: {
    color: '#95a5a6',
    fontSize: 14
  },
  transcriptionMain: {
    color: '#f39c12',
    fontSize: 24,
    fontWeight: '700',
    marginTop: 4
  },
  answerText: {
    color: '#2ecc71',
    fontSize: 28,
    fontWeight: 'bold',
    marginTop: 15
  },
  mainButton: {
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 30
  },
  mainButtonText: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 1
  }
});
EOF

# 13. Write App.tsx
cat << 'EOF' > App.tsx
import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView, StyleSheet } from 'react-native';
import { TrainerScreen } from './src/screens/TrainerScreen';

export default function App() {
  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />
      <TrainerScreen />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#121212'
  }
});
EOF

# 14. Install dependencies
echo "📦 Installing npm dependencies..."
npm install

echo "✨ Done! You can now start the app with:"
echo "   npx expo start"