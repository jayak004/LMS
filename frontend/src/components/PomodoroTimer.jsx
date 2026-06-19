import { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, RotateCcw, Volume2, VolumeX, Sparkles } from 'lucide-react';

export default function PomodoroTimer({ 
  settings, 
  activeTask, 
  tasks, 
  onLogSession, 
  onTaskChange 
}) {
  const workMinutes = settings?.pomodoro_work_minutes || 25;
  const breakMinutes = settings?.pomodoro_break_minutes || 5;

  const [mode, setMode] = useState('work'); // 'work' or 'break'
  const [timeLeft, setTimeLeft] = useState(workMinutes * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [sessionCompletedMsg, setSessionCompletedMsg] = useState(null);

  const timerRef = useRef(null);

  // Sync settings when they change on parent component
  const [prevWorkMinutes, setPrevWorkMinutes] = useState(workMinutes);
  const [prevBreakMinutes, setPrevBreakMinutes] = useState(breakMinutes);
  if (workMinutes !== prevWorkMinutes || breakMinutes !== prevBreakMinutes) {
    setPrevWorkMinutes(workMinutes);
    setPrevBreakMinutes(breakMinutes);
    setIsRunning(false);
    setTimeLeft(mode === 'work' ? workMinutes * 60 : breakMinutes * 60);
  }

  // Web Audio API Synthesizer
  const playSound = useCallback((type) => {
    if (!soundEnabled) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();

      if (type === 'tick') {
        // High frequency micro click
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.setValueAtTime(1000, ctx.currentTime);
        gain.gain.setValueAtTime(0.01, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.00001, ctx.currentTime + 0.05);
        osc.start();
        osc.stop(ctx.currentTime + 0.05);
      } else if (type === 'alarm') {
        // Melodic triple chime
        const playChime = (freq, time, duration) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.frequency.setValueAtTime(freq, time);
          gain.gain.setValueAtTime(0.2, time);
          gain.gain.exponentialRampToValueAtTime(0.00001, time + duration);
          osc.start(time);
          osc.stop(time + duration);
        };
        const now = ctx.currentTime;
        playChime(523.25, now, 0.4);       // C5
        playChime(659.25, now + 0.25, 0.4); // E5
        playChime(783.99, now + 0.5, 0.6);  // G5
      }
    } catch (e) {
      console.warn("Audio Context failed: ", e);
    }
  }, [soundEnabled]);

  const handleTimerComplete = useCallback(async () => {
    playSound('alarm');
    if (mode === 'work') {
      // Find the active task
      const currentTaskId = activeTask?.id;
      if (currentTaskId) {
        const matchedTask = tasks.find(t => t.id === parseInt(currentTaskId));
        const taskTitle = matchedTask ? matchedTask.title : 'Task';
        
        // Log to backend
        try {
          await onLogSession(parseInt(currentTaskId), workMinutes);
          setSessionCompletedMsg(`Congrats! Logged ${workMinutes}m of focus on "${taskTitle}"`);
        } catch {
          setSessionCompletedMsg(`Logged session, but statistics sync encountered an error.`);
        }
      } else {
        setSessionCompletedMsg(`Study session completed! No task was attached.`);
      }
      
      // Auto-switch to break mode
      setMode('break');
      setTimeLeft(breakMinutes * 60);
    } else {
      setSessionCompletedMsg('Break is over! Time to focus.');
      setMode('work');
      setTimeLeft(workMinutes * 60);
    }
  }, [mode, activeTask, tasks, onLogSession, workMinutes, breakMinutes, playSound]);

  // Timer Tick Core Logic
  useEffect(() => {
    if (isRunning) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            setIsRunning(false);
            handleTimerComplete();
            return 0;
          }
          if (prev % 60 === 0) {
            // Play a micro-tick every minute as feedback
            playSound('tick');
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      clearInterval(timerRef.current);
    }

    return () => clearInterval(timerRef.current);
  }, [isRunning, handleTimerComplete, playSound]);

  const toggleTimer = () => {
    setIsRunning(!isRunning);
  };

  const resetTimer = () => {
    setIsRunning(false);
    setTimeLeft(mode === 'work' ? workMinutes * 60 : breakMinutes * 60);
    setSessionCompletedMsg(null);
  };

  const handleModeChange = (newMode) => {
    setIsRunning(false);
    setMode(newMode);
    setTimeLeft(newMode === 'work' ? workMinutes * 60 : breakMinutes * 60);
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Circular progress math
  const maxSeconds = mode === 'work' ? workMinutes * 60 : breakMinutes * 60;
  const radius = 90;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (timeLeft / maxSeconds) * circumference;

  const incompleteTasks = tasks.filter(t => !t.is_completed);
  const activeTaskDetails = activeTask?.id ? tasks.find(t => t.id === parseInt(activeTask.id)) : null;
  const hasResources = activeTaskDetails && (activeTaskDetails.video_url || activeTaskDetails.doc_url);

  return (
    <div 
      className="fade-in" 
      style={{ 
        display: 'flex', 
        gap: '24px', 
        justifyContent: 'center', 
        alignItems: 'flex-start',
        width: '100%',
        maxWidth: hasResources ? '1100px' : '480px',
        margin: '0 auto',
        flexWrap: 'wrap'
      }}
    >
      {/* Timer Box */}
      <div className="glass-card timer-container" style={{ width: '100%', maxWidth: '450px', position: 'relative', flexShrink: 0 }}>
        
        {/* Toggle Sound */}
        <button 
          onClick={() => setSoundEnabled(!soundEnabled)}
          style={{ 
            position: 'absolute', 
            top: '20px', 
            right: '20px',
            background: 'transparent',
            border: 'none',
            color: 'var(--text-secondary)',
            cursor: 'pointer'
          }}
          title={soundEnabled ? "Mute sounds" : "Enable sounds"}
        >
          {soundEnabled ? <Volume2 size={20} /> : <VolumeX size={20} />}
        </button>

        {/* Header Task Selector */}
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '6px', textAlign: 'center' }}>
          <h2 style={{ fontSize: '20px' }}>Focus Timer</h2>
          
          {mode === 'work' ? (
            <div style={{ marginTop: '8px' }}>
              <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>STUDYING FOR:</label>
              <select 
                value={activeTask?.id || ''}
                onChange={(e) => {
                  if (onTaskChange) {
                    const matched = tasks.find(t => t.id === parseInt(e.target.value));
                    onTaskChange(matched || null);
                  }
                }}
                className="form-select"
                style={{ marginTop: '4px', textAlignLast: 'center' }}
              >
                <option value="">-- General Study Session --</option>
                {incompleteTasks.map(t => (
                  <option key={t.id} value={t.id}>{t.title}</option>
                ))}
              </select>
            </div>
          ) : (
            <div style={{ color: 'var(--success)', fontWeight: 700, fontSize: '15px', marginTop: '8px' }}>
              Relax and Recharge ☕
            </div>
          )}
        </div>

        {/* Circular Countdown Progress */}
        <div className="timer-circle-wrapper" style={{ margin: '12px 0' }}>
          <svg className="timer-svg" viewBox="0 0 200 200">
            <circle 
              className="timer-track-circle" 
              cx="100" 
              cy="100" 
              r={radius} 
            />
            <circle 
              className="timer-progress-circle" 
              cx="100" 
              cy="100" 
              r={radius} 
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              style={{
                '--timer-color': mode === 'work' ? 'var(--orange-primary)' : 'var(--success)'
              }}
            />
          </svg>
          
          <div className="timer-text-overlay">
            <span className="timer-time-display">{formatTime(timeLeft)}</span>
            <span className="timer-label-display">{mode === 'work' ? 'Focus' : 'Break'}</span>
          </div>
        </div>

        {/* Mode Selectors */}
        <div className="timer-modes">
          <button 
            className={`timer-mode-btn ${mode === 'work' ? 'active' : ''}`}
            onClick={() => handleModeChange('work')}
          >
            Study Session
          </button>
          <button 
            className={`timer-mode-btn ${mode === 'break' ? 'active' : ''}`}
            onClick={() => handleModeChange('break')}
          >
            Short Break
          </button>
        </div>

        {/* Play/Pause/Reset Controls */}
        <div className="timer-controls-row">
          <button 
            className={`btn ${isRunning ? 'timer-pulse' : ''}`} 
            style={{ 
              background: isRunning ? 'var(--bg-tertiary)' : 'var(--orange-primary)',
              color: isRunning ? 'var(--text-primary)' : '#FFFFFF',
              width: '120px'
            }}
            onClick={toggleTimer}
          >
            {isRunning ? (
              <>
                <Pause size={16} /> Pause
              </>
            ) : (
              <>
                <Play size={16} fill="#FFFFFF" /> Start
              </>
            )}
          </button>

          <button 
            className="btn btn-secondary"
            onClick={resetTimer}
            title="Reset Timer"
          >
            <RotateCcw size={16} /> Reset
          </button>
        </div>

        {/* Success Alert Banners */}
        {sessionCompletedMsg && (
          <div 
            className="fade-in"
            style={{ 
              marginTop: '16px', 
              background: 'var(--bg-accent-soft)', 
              border: '1px solid var(--orange-border)',
              borderRadius: '12px',
              padding: '12px 16px',
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              fontSize: '13px',
              fontWeight: 600,
              color: 'var(--orange-primary)'
            }}
          >
            <Sparkles size={16} />
            <span style={{ flex: 1 }}>{sessionCompletedMsg}</span>
            <button 
              onClick={() => setSessionCompletedMsg(null)}
              style={{ background: 'transparent', border: 'none', fontWeight: 800, cursor: 'pointer', color: 'var(--text-secondary)' }}
            >
              ×
            </button>
          </div>
        )}

      </div>

      {/* Learning Resource Card */}
      {hasResources && (
        <div className="glass-card" style={{ flex: 1, minWidth: '320px', maxWidth: '600px', display: 'flex', flexDirection: 'column', gap: '16px', alignSelf: 'stretch' }}>
          <div style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
            <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: activeTaskDetails.course_id ? 'var(--orange-primary)' : 'var(--text-secondary)', letterSpacing: '0.05em' }}>
              {activeTaskDetails.courseName || "Course Resource"}
            </span>
            <h3 style={{ fontSize: '18px', marginTop: '4px', color: 'var(--text-primary)' }}>{activeTaskDetails.title}</h3>
            {activeTaskDetails.description && (
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>{activeTaskDetails.description}</p>
            )}
          </div>

          {activeTaskDetails.video_url && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-secondary)' }}>
                🎬 Video Lesson
              </span>
              <div style={{ position: 'relative', width: '100%', paddingBottom: '56.25%', height: 0, borderRadius: '12px', overflow: 'hidden', border: '1px solid var(--border-color)' }}>
                <iframe 
                  style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}
                  src={activeTaskDetails.video_url}
                  title="YouTube video player"
                  frameBorder="0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                ></iframe>
              </div>
            </div>
          )}

          {activeTaskDetails.doc_url && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '12px', border: '1px solid var(--border-color)', marginTop: '8px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>Official Documentation</span>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Study reference guides offline</span>
              </div>
              <a 
                href={activeTaskDetails.doc_url} 
                target="_blank" 
                rel="noopener noreferrer"
                className="btn btn-primary"
                style={{ padding: '8px 16px', fontSize: '12px', textDecoration: 'none' }}
              >
                Open Docs ↗
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
