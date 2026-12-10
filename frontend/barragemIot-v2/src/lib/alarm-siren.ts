/** A continuous, smoothly alternating siren; no timer can stack repeated sounds. */
export function startAlarmSiren(context: AudioContext): () => void {
  const carrier = context.createOscillator();
  const modulation = context.createOscillator();
  const depth = context.createGain();
  const volume = context.createGain();
  carrier.type = "triangle";
  carrier.frequency.value = 875;
  modulation.frequency.value = 1 / 1.6;
  depth.gain.value = 225;
  volume.gain.setValueAtTime(0, context.currentTime);
  volume.gain.linearRampToValueAtTime(0.12, context.currentTime + 0.1);
  modulation.connect(depth);
  depth.connect(carrier.frequency);
  carrier.connect(volume);
  volume.connect(context.destination);
  const disconnect = () => {
    carrier.disconnect();
    modulation.disconnect();
    depth.disconnect();
    volume.disconnect();
  };
  carrier.onended = disconnect;
  carrier.start();
  modulation.start();
  let stopped = false;
  return () => {
    if (stopped) return;
    stopped = true;
    if (context.state === "closed") {
      disconnect();
      return;
    }
    volume.gain.cancelScheduledValues(context.currentTime);
    volume.gain.setValueAtTime(volume.gain.value, context.currentTime);
    volume.gain.linearRampToValueAtTime(0, context.currentTime + 0.08);
    carrier.stop(context.currentTime + 0.1);
    modulation.stop(context.currentTime + 0.1);
  };
}
