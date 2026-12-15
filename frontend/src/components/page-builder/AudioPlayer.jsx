import { useEffect, useRef, useState } from "react";
import { FaPause, FaPlay, FaRotateLeft, FaRotateRight, FaVolumeHigh, FaVolumeLow, FaVolumeXmark } from "react-icons/fa6";
import { t } from "../../i18n/i18n";

// A sound block on a page: play / pause, back and forward 10 seconds, a place bar you can
// drag, and a volume bar. Plain range inputs: they always follow the real value.

function clock(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export function AudioPlayer({ url, name }) {
  const audioRef = useRef(null);
  const scrubbing = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  const [volume, setVolume] = useState(70);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.volume = volume / 100;
      audio.muted = muted;
    }
  }, [volume, muted]);

  // The whole file is loaded once into the browser (files are 20 MB at most). The small Laravel
  // server cannot send a part of a file, so without this the player cannot jump and some files
  // never tell their length. The length is read from the sound itself.
  const [src, setSrc] = useState(null);
  useEffect(() => {
    let alive = true;
    let local = null;
    fetch(url)
      .then((answer) => {
        if (!answer.ok) throw new Error("load");
        return answer.blob();
      })
      .then((blob) => {
        if (!alive) return null;
        local = URL.createObjectURL(blob);
        setSrc(local);
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) return null;
        const context = new Context();
        return blob
          .arrayBuffer()
          .then((buffer) => context.decodeAudioData(buffer))
          .then((decoded) => {
            if (alive && decoded.duration > 0) setLength((now) => (now > 0 ? now : decoded.duration));
          })
          .finally(() => context.close().catch(() => {}));
      })
      .catch(() => alive && setSrc(url));
    return () => {
      alive = false;
      if (local) URL.revokeObjectURL(local);
    };
  }, [url]);

  useEffect(() => {
    // Only one sound plays at a time on the page.
    const audio = audioRef.current;
    const others = (event) => {
      if (event.target !== audio && !audio.paused) audio.pause();
    };
    document.addEventListener("play", others, true);
    return () => document.removeEventListener("play", others, true);
  }, []);

  // Some files do not tell their length (it reads 0, NaN or Infinity): jump to the end once to learn it.
  function learnLength(audio) {
    const known = audio.duration;
    if (Number.isFinite(known) && known > 0) {
      setLength(known);
      return;
    }
    const back = () => {
      audio.removeEventListener("timeupdate", back);
      if (Number.isFinite(audio.duration) && audio.duration > 0) setLength(audio.duration);
      audio.currentTime = 0;
      setTime(0);
    };
    audio.addEventListener("timeupdate", back);
    audio.currentTime = 1e101;
  }

  function toggle() {
    const audio = audioRef.current;
    if (audio.paused) {
      audio.play().catch(() => setPlaying(false));
    } else {
      audio.pause();
    }
  }

  function jump(seconds) {
    const audio = audioRef.current;
    const end = length || audio.duration || 0;
    const next = Math.min(Math.max(0, audio.currentTime + seconds), end || audio.currentTime + seconds);
    audio.currentTime = next;
    setTime(next);
  }

  function seek(value) {
    setTime(value);
    const audio = audioRef.current;
    if (audio) audio.currentTime = value;
  }

  const seekPct = length > 0 ? Math.min(100, (time / length) * 100) : 0;
  const shownVolume = muted ? 0 : volume;
  const VolumeIcon = shownVolume === 0 ? FaVolumeXmark : shownVolume < 45 ? FaVolumeLow : FaVolumeHigh;

  return (
    <div className={playing ? "ap is-playing" : "ap"}>
      <audio
        ref={audioRef}
        src={src ?? undefined}
        preload="auto"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(event) => !scrubbing.current && setTime(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => learnLength(event.currentTarget)}
        onDurationChange={(event) => {
          const value = event.currentTarget.duration;
          if (Number.isFinite(value) && value > 0) setLength(value);
        }}
      />
      <button type="button" className="ap-play" onClick={toggle} aria-label={playing ? t("Pause") : t("Play")} title={playing ? t("Pause") : t("Play")}>
        {playing ? <FaPause aria-hidden="true" /> : <FaPlay aria-hidden="true" />}
      </button>
      <div className="ap-main">
        <p className="ap-name" dir="auto">
          {name || t("Sound")}
        </p>
        <div className="apx-seek" dir="ltr">
          <span className="apx-time">{clock(time)}</span>
          <input
            type="range"
            className="apx-range"
            min="0"
            max={length || 1}
            step="0.1"
            value={Math.min(time, length || 1)}
            disabled={!length}
            style={{ "--pct": `${seekPct}%` }}
            aria-label={t("Place in the sound")}
            onPointerDown={() => {
              scrubbing.current = true;
            }}
            onPointerUp={() => {
              scrubbing.current = false;
            }}
            onChange={(event) => seek(Number(event.target.value))}
          />
          <span className="apx-time">{clock(length)}</span>
        </div>
        <div className="apx-tools" dir="ltr">
          <button type="button" className="apx-skip" onClick={() => jump(-10)} aria-label={t("Back 10 seconds")} title={t("Back 10 seconds")}>
            <FaRotateLeft aria-hidden="true" />
            <b>10</b>
          </button>
          <button type="button" className="apx-skip" onClick={() => jump(10)} aria-label={t("Forward 10 seconds")} title={t("Forward 10 seconds")}>
            <FaRotateRight aria-hidden="true" />
            <b>10</b>
          </button>
          <span className="apx-gap" />
          <button type="button" className="apx-mute" onClick={() => setMuted((value) => !value)} aria-label={t("Volume")} aria-pressed={muted}>
            <VolumeIcon aria-hidden="true" />
          </button>
          <input
            type="range"
            className="apx-range apx-volume"
            min="0"
            max="100"
            step="1"
            value={shownVolume}
            style={{ "--pct": `${shownVolume}%` }}
            aria-label={t("Volume")}
            onChange={(event) => {
              setMuted(false);
              setVolume(Number(event.target.value));
            }}
          />
        </div>
      </div>
    </div>
  );
}
