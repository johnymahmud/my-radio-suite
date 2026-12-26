'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ListPlus, Mic, Play, RefreshCw, Save, Square, Trash2 } from 'lucide-react';
import { formatDuration } from '@/lib/autodj-clock';
import type { TrackCategory } from '@/types/radio';

export type RecorderPublishAction = 'play_now' | 'queue_next' | 'save_only';

interface BrowserMicRecorderProps {
  stationName: string;
  onPublishRecording: (params: {
    file: File;
    title: string;
    artist: string;
    category: TrackCategory;
    durationSeconds: number;
    action: RecorderPublishAction;
  }) => Promise<void>;
}

export function BrowserMicRecorder({ stationName, onPublishRecording }: BrowserMicRecorderProps) {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [vuLevel, setVuLevel] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordedDuration, setRecordedDuration] = useState(0);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('RJ Studio');
  const [category, setCategory] = useState<TrackCategory>('show');
  const [publishing, setPublishing] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startTimeRef = useRef<number>(0);

  const refreshDevices = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return;
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const inputs = all.filter((d) => d.kind === 'audioinput');
      setDevices(inputs);
      if (!selectedDeviceId && inputs.length > 0) {
        setSelectedDeviceId(inputs[0].deviceId);
      }
    } catch {
      // Ignored until mic permission is granted
    }
  }, [selectedDeviceId]);

  useEffect(() => {
    refreshDevices();
    return () => {
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (timerRef.current) clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      audioCtxRef.current?.close().catch(() => {});
    };
  }, [refreshDevices, recordedUrl]);

  const stopMeterAndStream = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    setVuLevel(0);
  };

  const startRecording = async () => {
    setMicError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMicError('আপনার ব্রাউজারে মাইক্রোফোন রেকর্ডিং সাপোর্ট করছে না (HTTPS বা localhost প্রয়োজন)।');
      return;
    }

    try {
      const constraints: MediaStreamConstraints = {
        audio: selectedDeviceId
          ? { deviceId: { exact: selectedDeviceId }, echoCancellation: true, noiseSuppression: true }
          : { echoCancellation: true, noiseSuppression: true },
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      // Refresh device labels now that permission is granted
      refreshDevices();

      // Setup live VU meter via Web Audio API AnalyserNode
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      const updateMeter = () => {
        analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
        const avg = sum / dataArray.length;
        setVuLevel(Math.min(100, Math.round((avg / 140) * 100)));
        rafRef.current = requestAnimationFrame(updateMeter);
      };
      rafRef.current = requestAnimationFrame(updateMeter);

      // Select best supported audio MIME type
      const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
      const chosenMime = candidates.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) || '';

      const recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime, audioBitsPerSecond: 128000 })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const mimeType = recorder.mimeType || chosenMime || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const elapsedSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));

        if (recordedUrl) URL.revokeObjectURL(recordedUrl);
        const url = URL.createObjectURL(blob);
        setRecordedBlob(blob);
        setRecordedUrl(url);
        setRecordedDuration(elapsedSec);

        const nowLabel = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
        setTitle((prev) => prev.trim() || `RJ Talk Break (${nowLabel})`);
        stopMeterAndStream();
      };

      mediaRecorderRef.current = recorder;
      startTimeRef.current = Date.now();
      setRecordSeconds(0);
      setRecordedBlob(null);
      if (recordedUrl) {
        URL.revokeObjectURL(recordedUrl);
        setRecordedUrl(null);
      }

      recorder.start(250);
      setIsRecording(true);

      timerRef.current = setInterval(() => {
        setRecordSeconds(Math.floor((Date.now() - startTimeRef.current) / 1000));
      }, 500);
    } catch (err) {
      stopMeterAndStream();
      setIsRecording(false);
      setMicError(
        err instanceof Error
          ? `মাইক্রোফোন অ্যাক্সেস পাওয়া যায়নি: ${err.message}`
          : 'মাইক্রোফোন অনুমতি দিন এবং আবার চেষ্টা করুন।'
      );
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const discardRecording = () => {
    if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    setRecordedBlob(null);
    setRecordedUrl(null);
    setRecordedDuration(0);
    setTitle('');
  };

  const handlePublish = async (action: RecorderPublishAction) => {
    if (!recordedBlob) return;
    setPublishing(true);
    setMicError(null);
    try {
      const baseType = (recordedBlob.type || 'audio/webm').split(';')[0];
      const ext = baseType.includes('ogg') ? 'ogg' : baseType.includes('mp4') ? 'm4a' : 'webm';
      const file = new File([recordedBlob], `rj-talk-${Date.now()}.${ext}`, { type: baseType });

      await onPublishRecording({
        file,
        title: title.trim() || `RJ Talk Break (${stationName})`,
        artist: artist.trim() || 'RJ Studio',
        category,
        durationSeconds: Math.max(1, recordedDuration),
        action,
      });

      discardRecording();
    } catch (err) {
      setMicError(err instanceof Error ? err.message : 'রেকর্ডিং পাবলিশ ব্যর্থ হয়েছে।');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <section className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-bold text-slate-900">
          <Mic className="h-5 w-5 text-rose-600" />
          <span>ওয়েব মাইক ও অডিও কার্ড স্টুডিও (Instant RJ Talk / Podcast)</span>
        </h2>
        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
          Docker ছাড়াই ১০০% ক্লাউডে চলে
        </span>
      </div>

      <p className="mb-3 text-xs text-slate-500">
        আপনার পিসি/মোবাইলের মাইক্রোফোন বা USB অডিও কার্ড সিলেক্ট করে কথা, ঘোষণা বা সলো পডকাস্ট রেকর্ড করুন — ১ ক্লিকে ক্লাউডে আপলোড হয়ে এখনই অন-এয়ার বা পরবর্তী কিউতে বাজবে!
      </p>

      {/* Audio Input Device Selector */}
      <div className="mb-4 flex items-center gap-2">
        <select
          value={selectedDeviceId}
          onChange={(e) => setSelectedDeviceId(e.target.value)}
          disabled={isRecording}
          className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:border-emerald-500 focus:outline-none"
        >
          {devices.length === 0 ? (
            <option value="">Default Microphone / Audio Input</option>
          ) : (
            devices.map((d, idx) => (
              <option key={d.deviceId || idx} value={d.deviceId}>
                {d.label || `Audio Input ${idx + 1} (রেকর্ড চাপলে আসল নাম দেখাবে)`}
              </option>
            ))
          )}
        </select>
        <button
          type="button"
          onClick={refreshDevices}
          disabled={isRecording}
          title="অডিও ডিভাইস রিফ্রেশ করুন"
          className="rounded-lg border border-slate-300 p-2 text-slate-600 hover:bg-slate-100"
        >
          <RefreshCw className="h-4 w-4" />
        </button>
      </div>

      {micError && (
        <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {micError}
        </div>
      )}

      {/* Record / Stop Controls & Live VU Meter */}
      {!recordedUrl ? (
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {!isRecording ? (
              <button
                type="button"
                onClick={startRecording}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold text-white shadow transition hover:bg-rose-500"
              >
                <Mic className="h-4 w-4" />
                <span>🎙️ রেকর্ড শুরু করুন</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white shadow transition hover:bg-slate-800"
              >
                <Square className="h-4 w-4 fill-rose-500 text-rose-500" />
                <span>⏹ রেকর্ড বন্ধ করুন ({formatDuration(recordSeconds)})</span>
              </button>
            )}

            <div className="flex items-center gap-2 text-xs font-mono font-bold text-slate-600">
              {isRecording && <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-500" />}
              <span>{isRecording ? `REC ${formatDuration(recordSeconds)}` : 'STANDBY'}</span>
            </div>
          </div>

          {/* Live VU Audio Meter */}
          <div>
            <div className="mb-1 flex justify-between text-[10px] font-semibold text-slate-500 uppercase">
              <span>Mic Input Level (VU Meter)</span>
              <span>{vuLevel}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className={`h-full rounded-full transition-all duration-75 ${
                  vuLevel > 80 ? 'bg-rose-500' : vuLevel > 45 ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${vuLevel}%` }}
              />
            </div>
          </div>
        </div>
      ) : (
        /* Preview & 1-Click Publish to On-Air / Queue */
        <div className="flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-emerald-800">
              ✅ রেকর্ড সম্পন্ন ({formatDuration(recordedDuration)}) — শুনে নিয়ে অন-এয়ার করুন:
            </span>
            <button
              type="button"
              onClick={discardRecording}
              disabled={publishing}
              className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>মুছুন</span>
            </button>
          </div>

          <audio controls src={recordedUrl} className="w-full" />

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="টক / পডকাস্টের নাম"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs sm:col-span-1"
            />
            <input
              type="text"
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
              placeholder="RJ নাম"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as TrackCategory)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              <option value="show">RJ Talk / Show</option>
              <option value="podcast">Solo Podcast</option>
              <option value="jingle">Station Jingle</option>
            </select>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={publishing}
              onClick={() => handlePublish('play_now')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow hover:bg-emerald-500 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>{publishing ? 'আপলোড হচ্ছে...' : 'এখনই অন-এয়ার (Play Now)'}</span>
            </button>
            <button
              type="button"
              disabled={publishing}
              onClick={() => handlePublish('queue_next')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow hover:bg-amber-500 disabled:opacity-50"
            >
              <ListPlus className="h-3.5 w-3.5" />
              <span>পরবর্তী কিউতে দিন (Up Next)</span>
            </button>
            <button
              type="button"
              disabled={publishing}
              onClick={() => handlePublish('save_only')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>শুধু লাইব্রেরিতে সেভ</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
