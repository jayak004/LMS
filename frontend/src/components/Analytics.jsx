import { useState } from 'react';
import { BarChart2, Award, PieChart, Info } from 'lucide-react';

export default function Analytics({ stats }) {
  const {
    streak_days = 0,
    weekly_study_minutes = [0, 0, 0, 0, 0, 0, 0],
    completion_rate_by_course = []
  } = stats || {};

  const [hoveredBar, setHoveredBar] = useState(null);

  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  
  // Math for bar chart
  const maxMinutes = Math.max(...weekly_study_minutes, 60); // min ceiling of 60 mins for styling scale
  const chartHeight = 160;

  // Calculate streak milestones
  const milestones = [
    { target: 1, name: 'First Flame', desc: 'Study 1 day.' },
    { target: 3, name: 'Consistency Kick', desc: 'Study 3 days consecutively.' },
    { target: 7, name: 'Weekly Warrior', desc: 'Study 7 days consecutively.' },
    { target: 14, name: 'Master Mindset', desc: 'Study 14 days consecutively.' }
  ];

  return (
    <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <h2 style={{ fontSize: '24px' }}>Performance Analytics</h2>
        <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
          Detailed reports on your study routines, weekly progress, and unlocked badges.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.8fr 1.2fr', gap: '24px', alignItems: 'flex-start' }}>
        
        {/* Left Column: Weekly Bar Chart & Achievements */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          
          {/* Weekly Minutes Bar Chart */}
          <div className="glass-card" style={{ position: 'relative' }}>
            <h3 style={{ fontSize: '18px', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '24px' }}>
              <BarChart2 size={20} color="var(--orange-primary)" /> Weekly Study Activity
            </h3>

            {/* SVG Chart */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', height: `${chartHeight}px`, padding: '0 16px', position: 'relative' }}>
              {weekly_study_minutes.map((mins, idx) => {
                const heightPercentage = (mins / maxMinutes) * 100;
                const barHeight = (heightPercentage / 100) * (chartHeight - 30);
                
                return (
                  <div 
                    key={idx} 
                    style={{ 
                      display: 'flex', 
                      flexDirection: 'column', 
                      alignItems: 'center', 
                      gap: '8px', 
                      flex: 1, 
                      position: 'relative' 
                    }}
                  >
                    {/* Tooltip on hover */}
                    {hoveredBar === idx && (
                      <div 
                        className="chart-tooltip" 
                        style={{ 
                          left: '50%', 
                          bottom: `${barHeight + 40}px` 
                        }}
                      >
                        {mins} mins
                      </div>
                    )}

                    {/* Bar */}
                    <div 
                      onMouseEnter={() => setHoveredBar(idx)}
                      onMouseLeave={() => setHoveredBar(null)}
                      style={{ 
                        width: '32px', 
                        height: `${Math.max(barHeight, 4)}px`, 
                        background: idx === (new Date().getDay() + 6) % 7 
                          ? 'var(--orange-primary)' 
                          : 'var(--orange-border)',
                        borderRadius: '6px 6px 0 0',
                        cursor: 'pointer',
                        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)'
                      }}
                    />

                    {/* Label */}
                    <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                      {days[idx]}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Badges and Milestones */}
          <div className="glass-card">
            <h3 style={{ fontSize: '18px', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px' }}>
              <Award size={20} color="var(--orange-primary)" /> Unlocked Achievements
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
              {milestones.map((m, idx) => {
                const isUnlocked = streak_days >= m.target;
                return (
                  <div 
                    key={idx}
                    className="slide-up-item"
                    style={{ 
                      padding: '16px', 
                      borderRadius: '12px', 
                      background: isUnlocked ? 'var(--bg-accent-soft)' : 'var(--bg-secondary)', 
                      border: isUnlocked ? '1.5px solid var(--orange-primary)' : '1.5px solid var(--border-color)',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '12px',
                      opacity: isUnlocked ? 1 : 0.55
                    }}
                  >
                    <div style={{ 
                      width: '40px', 
                      height: '40px', 
                      borderRadius: '50%', 
                      background: isUnlocked ? 'var(--orange-primary)' : 'var(--bg-tertiary)',
                      color: isUnlocked ? '#FFFFFF' : 'var(--text-muted)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '18px',
                      fontWeight: 800,
                      flexShrink: 0
                    }}>
                      {isUnlocked ? '🔥' : '🔒'}
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)' }}>{m.name}</span>
                      <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{m.desc}</span>
                      {isUnlocked ? (
                        <span style={{ fontSize: '10px', color: 'var(--orange-primary)', fontWeight: 700, marginTop: '4px' }}>UNLOCKED</span>
                      ) : (
                        <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 600, marginTop: '4px' }}>LOCKED</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Radial Completion Rings per Course */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          
          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <h3 style={{ fontSize: '18px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <PieChart size={20} color="var(--orange-primary)" /> Syllabus Completion
            </h3>

            {completion_rate_by_course.length === 0 ? (
              <div style={{ padding: '32px 0', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '13px' }}>
                Create courses and tasks to visualize completion indicators.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {completion_rate_by_course.map((c, index) => {
                  const rate = c.total > 0 ? Math.round((c.completed / c.total) * 100) : 0;
                  
                  // Radial progress configurations
                  const r = 24;
                  const C = 2 * Math.PI * r;
                  const offset = C - (rate / 100) * C;

                  return (
                    <div 
                      key={index} 
                      style={{ 
                        display: 'flex', 
                        alignItems: 'center', 
                        gap: '14px',
                        padding: '12px',
                        borderRadius: '12px',
                        background: 'var(--bg-secondary)',
                        border: '1px solid var(--border-color)'
                      }}
                    >
                      {/* Mini Radial SVG */}
                      <svg width="60" height="60" viewBox="0 0 60 60" style={{ transform: 'rotate(-90deg)', flexShrink: 0 }}>
                        <circle cx="30" cy="30" r={r} fill="none" stroke="var(--bg-tertiary)" strokeWidth="4" />
                        <circle 
                          cx="30" 
                          cy="30" 
                          r={r} 
                          fill="none" 
                          stroke={c.course_color || 'var(--orange-primary)'} 
                          strokeWidth="4" 
                          strokeDasharray={C}
                          strokeDashoffset={offset}
                          strokeLinecap="round"
                          style={{ transition: 'stroke-dashoffset 0.6s ease' }}
                        />
                      </svg>

                      {/* Info details */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', flex: 1 }}>
                        <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)' }}>{c.course_name}</span>
                        <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                          {c.completed} of {c.total} tasks completed
                        </span>
                      </div>
                      
                      {/* Percent */}
                      <span style={{ fontSize: '15px', fontWeight: 800, color: c.course_color || 'var(--text-primary)' }}>
                        {rate}%
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
            
            <div style={{ 
              display: 'flex', 
              gap: '8px', 
              background: 'var(--bg-secondary)', 
              padding: '12px', 
              borderRadius: '10px',
              fontSize: '11px',
              color: 'var(--text-secondary)',
              border: '1px solid var(--border-color)'
            }}>
              <Info size={16} style={{ flexShrink: 0, color: 'var(--orange-primary)' }} />
              <span>
                Completion rings measure completed syllabus checklists. Track your time in the Daily Planner to automatically tick them off.
              </span>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
