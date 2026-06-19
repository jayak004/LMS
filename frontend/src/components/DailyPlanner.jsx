import { useState } from 'react';
import { Calendar, Clock, RefreshCw, Play, CheckCircle2, Zap } from 'lucide-react';

export default function DailyPlanner({ 
  plannerData, 
  settings, 
  onUpdateBudget, 
  onGeneratePlanner, 
  onStartStudy 
}) {
  const [budgetHours, setBudgetHours] = useState(settings?.daily_study_hours_budget || 3.0);
  const [isUpdating, setIsUpdating] = useState(false);

  // Sync budgetHours state with settings prop updates during rendering
  const [prevBudgetHours, setPrevBudgetHours] = useState(settings?.daily_study_hours_budget);
  if (settings?.daily_study_hours_budget !== prevBudgetHours) {
    setPrevBudgetHours(settings?.daily_study_hours_budget);
    setBudgetHours(settings?.daily_study_hours_budget || 3.0);
  }

  const handleBudgetChange = (e) => {
    const val = parseFloat(e.target.value);
    setBudgetHours(val);
  };

  const handleSaveBudget = async () => {
    setIsUpdating(true);
    try {
      await onUpdateBudget(budgetHours);
    } finally {
      setIsUpdating(false);
    }
  };

  const formatMinutes = (minutes) => {
    if (minutes < 60) return `${minutes}m`;
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
  };

  const { timeline = [], daily_budget_minutes = 0, scheduled_minutes = 0, date } = plannerData || {};

  return (
    <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      
      {/* Configuration Header */}
      <div className="glass-card" style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '20px'
      }}>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <h2 style={{ fontSize: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Calendar size={22} color="var(--orange-primary)" /> Daily Study Budget
          </h2>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
            Adjust your target study time and let the system arrange a structured timeline.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <input 
              type="range" 
              min="0.5" 
              max="12.0" 
              step="0.5"
              value={budgetHours}
              onChange={handleBudgetChange}
              style={{ accentColor: 'var(--orange-primary)', cursor: 'pointer', width: '160px' }}
            />
            <span style={{ fontSize: '16px', fontWeight: 700, minWidth: '60px', textAlign: 'right' }}>
              {budgetHours} hrs
            </span>
          </div>

          <button 
            className="btn btn-secondary" 
            onClick={handleSaveBudget}
            disabled={isUpdating}
            style={{ padding: '8px 16px', fontSize: '13px' }}
          >
            Update Budget
          </button>
          
          <button 
            className="btn btn-primary"
            onClick={onGeneratePlanner}
            style={{ padding: '8px 16px', fontSize: '13px' }}
          >
            <RefreshCw size={14} /> Generate Planner
          </button>
        </div>
      </div>

      {/* Main Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2.5fr', gap: '24px', alignItems: 'flex-start' }}>
        
        {/* Left Side: Summary Card */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <h3 style={{ fontSize: '18px' }}>Planner Summary</h3>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>
              <span style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>Date:</span>
              <span style={{ fontWeight: 600, fontSize: '14px' }}>
                {date ? new Date(date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) : 'Today'}
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>
              <span style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>Daily Budget:</span>
              <span style={{ fontWeight: 600, fontSize: '14px' }}>{formatMinutes(daily_budget_minutes)}</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>
              <span style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>Scheduled:</span>
              <span style={{ fontWeight: 600, fontSize: '14px', color: 'var(--orange-primary)' }}>{formatMinutes(scheduled_minutes)}</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px' }}>
              <span style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>Timeline Blocks:</span>
              <span style={{ fontWeight: 600, fontSize: '14px' }}>{timeline.length} items</span>
            </div>
          </div>

          <div style={{ 
            background: 'var(--bg-accent-soft)', 
            padding: '16px', 
            borderRadius: '12px', 
            border: '1px solid var(--orange-border)',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px'
          }}>
            <h4 style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--orange-primary)' }}>
              <Zap size={14} /> Smart Planning Tip
            </h4>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
              The planner prioritizes tasks with closer deadlines and higher difficulty, ensuring your fresh energy is invested where it matters most.
            </p>
          </div>
        </div>

        {/* Right Side: Chronological Timeline */}
        <div className="glass-card">
          <h3 style={{ fontSize: '18px', marginBottom: '8px' }}>Today's Timeline Schedule</h3>
          
          {timeline.length === 0 ? (
            <div style={{ 
              padding: '60px 0', 
              textAlign: 'center', 
              color: 'var(--text-secondary)', 
              display: 'flex', 
              flexDirection: 'column',
              alignItems: 'center',
              gap: '12px'
            }}>
              <Clock size={40} color="var(--text-muted)" />
              <div>
                <p style={{ fontWeight: 600, color: 'var(--text-primary)' }}>No tasks scheduled for today.</p>
                <p style={{ fontSize: '13px' }}>Click "Generate Planner" or add pending tasks to fill your day.</p>
              </div>
            </div>
          ) : (
            <div className="timeline-list">
              {timeline.map((item, index) => {
                const isStudy = item.type === 'study';
                return (
                  <div 
                    key={index} 
                    className={`timeline-item ${isStudy ? 'study' : 'break'} slide-up-item`}
                    style={{ 
                      '--course-color': item.course_color,
                      animationDelay: `${index * 0.05}s`
                    }}
                  >
                    <div className="timeline-details">
                      <span className="timeline-time">
                        {item.start_time} - {item.end_time} ({formatMinutes(item.duration_minutes)})
                      </span>
                      <h4 className="timeline-title" style={{ color: isStudy ? 'var(--text-primary)' : 'var(--success)' }}>
                        {item.task_title}
                      </h4>
                      {isStudy && (
                        <span className="timeline-meta">
                          {item.course_name}
                        </span>
                      )}
                    </div>
                    
                    <div>
                      {isStudy ? (
                        <button 
                          className="btn btn-primary btn-icon"
                          onClick={() => onStartStudy(item.task_id, item.task_title)}
                          title="Start studying this task now"
                          style={{
                            background: item.course_color || 'var(--orange-primary)'
                          }}
                        >
                          <Play size={14} fill="#FFFFFF" />
                        </button>
                      ) : (
                        <span style={{ color: 'var(--success)', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
                          <CheckCircle2 size={16} /> Break
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
