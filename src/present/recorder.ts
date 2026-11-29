/**
 * "Present and record": captures the presentation tab (and the microphone, if allowed) while
 * presenting, then saves a .webm video. Everything stays on the device.
 */
let recorder: MediaRecorder | null = null;
let chunks: Blob[] = [];
let streams: MediaStream[] = [];

export const isRecording = () => recorder?.state === 'recording';

/** Must be called from a click: the browser asks which screen/tab to share. */
export async function startRecording(withMic = true): Promise<boolean> {
  if (!navigator.mediaDevices?.getDisplayMedia || typeof MediaRecorder === 'undefined') return false;
  try {
    const screen = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: 30 },
      audio: true,
      // Chrome: offer "this tab" first.
      ...({ preferCurrentTab: true, selfBrowserSurface: 'include' } as object),
    } as DisplayMediaStreamOptions);
    streams = [screen];
    const tracks = [...screen.getVideoTracks(), ...screen.getAudioTracks()];
    if (withMic) {
      const mic = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null);
      if (mic) {
        streams.push(mic);
        tracks.push(...mic.getAudioTracks());
      }
    }
    const type = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
    chunks = [];
    recorder = new MediaRecorder(new MediaStream(tracks), type ? { mimeType: type } : undefined);
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    recorder.start(1000);
    // If the user presses the browser's "Stop sharing" button, finish the recording.
    screen.getVideoTracks()[0]?.addEventListener('ended', () => void stopRecording());
    return true;
  } catch {
    streams.forEach((s) => s.getTracks().forEach((t) => t.stop()));
    streams = [];
    return false;
  }
}

/** Stop and download the recording (returns false if nothing was recording). */
export async function stopRecording(filename = 'presentation-recording.webm'): Promise<boolean> {
  const r = recorder;
  if (!r || r.state === 'inactive') return false;
  recorder = null;
  await new Promise<void>((resolve) => {
    r.onstop = () => resolve();
    r.stop();
  });
  streams.forEach((s) => s.getTracks().forEach((t) => t.stop()));
  streams = [];
  const blob = new Blob(chunks, { type: 'video/webm' });
  chunks = [];
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return true;
}
