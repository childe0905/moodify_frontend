import React, { useRef, useEffect } from "react";

export default function Visualizer({ audioRef, isPlaying }) {
  const canvasRef = useRef(null);
  const animationRef = useRef(null);
  const analyserRef = useRef(null);
  const sourceRef = useRef(null);

  useEffect(() => {
    // 初始化 Audio Context (僅一次)
    if (!audioRef.current) return;

    let audioContext;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      audioContext = new AudioContext();
      analyserRef.current = audioContext.createAnalyser();
      
      // 連接音訊源
      // 注意：React Strict Mode 下可能會導致這段執行兩次，需要防護
      if (!sourceRef.current) {
        // 加上 try-catch 防止某些瀏覽器在 media element 尚未 ready 時報錯
        try {
            sourceRef.current = audioContext.createMediaElementSource(audioRef.current);
            sourceRef.current.connect(analyserRef.current);
            analyserRef.current.connect(audioContext.destination);
        } catch (err) {
            console.warn("MediaElementSource create failed (likely already connected):", err);
        }
      }
      
      analyserRef.current.fftSize = 64; // 頻譜條數
    } catch (e) {
      console.warn("AudioContext setup failed (CORS or Autoplay policy):", e);
    }

    return () => {
      if (audioContext && audioContext.state !== "closed") {
        audioContext.close(); 
      }
    };
  }, [audioRef]);

  useEffect(() => {
    if (!isPlaying || !analyserRef.current || !canvasRef.current) {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
      return;
    }

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const bufferLength = analyserRef.current.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const draw = () => {
      animationRef.current = requestAnimationFrame(draw);
      analyserRef.current.getByteFrequencyData(dataArray);

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      const barWidth = (canvas.width / bufferLength) * 2.5;
      let barHeight;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        barHeight = dataArray[i] / 2; // Scale height
        
        // 簡單的漸層色
        const gradient = ctx.createLinearGradient(0, canvas.height, 0, 0);
        gradient.addColorStop(0, "rgba(255,255,255,0.2)");
        gradient.addColorStop(1, "rgba(255,255,255,0.8)");

        ctx.fillStyle = gradient;
        ctx.fillRect(x, canvas.height - barHeight, barWidth, barHeight);

        x += barWidth + 1;
      }
    };

    draw();

    return () => cancelAnimationFrame(animationRef.current);
  }, [isPlaying]);

  return <canvas ref={canvasRef} width="300" height="60" />;
}