import { Flame, Clock, CheckSquare, BookOpen, AlertTriangle, Play, Calendar } from 'lucide-react';

export default function Dashboard({ stats, onStartStudy, onNavigate }) {
  const {
    streak_days = 0,
    total_hours_studied = 0.0,
    tasks_completed_count = 0,
    tasks_total_count = 0,
    upcoming_deadlines = [],
    completion_rate_by_course = []
  } = stats || {};

  const completionRate = tasks_total_count > 0 
    ? Math.round((tasks_completed_count / tasks_total_count) * 100) 
    : 0;

  // Find the highest priority next task from upcoming deadlines to show as "Quick Focus"
  const nextTask = upcoming_deadlines.length > 0 ? upcoming_deadlines[0] : null;

  return (
    <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
      
      {/* Welcome Banner */}
      <div className="glass-card" style={{ 
        background: 'linear-gradient(135deg, var(--orange-primary) 0%, #E85D2A 100%)', 
        color: '#FFFFFF',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '32px 40px'
      }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <h1 style={{ fontSize: '32px', fontWeight: 800 }}>Ready to smash your goals?</h1>
          <p style={{ opacity: 0.9, fontWeight: 500, fontSize: '15px' }}>
            Your smart study planner has scheduled today's learning blocks to maximize productivity.
          </p>
        </div>
        <button 
          className="btn" 
          onClick={() => onNavigate('planner')}
          style={{ 
            background: '#FFFFFF', 
            color: 'var(--orange-primary)', 
            padding: '12px 24px',
            fontSize: '15px'
          }}
        >
          <Calendar size={18} /> View Daily Planner
        </button>
      </div>

      {/* Main Stats Row */}
      <div className="dashboard-stats-row">
        {/* Streak */}
        <div className="glass-card stat-card">
          <div className={`stat-icon-wrapper ${streak_days > 0 ? 'streak-burn-active' : ''}`}>
            <Flame size={24} className={streak_days > 0 ? 'flame-flicker' : ''} />
          </div>
          <div className="stat-info">
            <div className="stat-value">{streak_days} Days</div>
            <div className="stat-label">Current Streak</div>
          </div>
        </div>

        {/* Total Hours */}
        <div className="glass-card stat-card">
          <div className="stat-icon-wrapper">
            <Clock size={24} />
          </div>
          <div className="stat-info">
            <div className="stat-value">{total_hours_studied}h</div>
            <div className="stat-label">Hours Studied</div>
          </div>
        </div>

        {/* Completion % */}
        <div className="glass-card stat-card">
          <div className="stat-icon-wrapper">
            <CheckSquare size={24} />
          </div>
          <div className="stat-info">
            <div className="stat-value">{completionRate}%</div>
            <div className="stat-label">Tasks Completed ({tasks_completed_count}/{tasks_total_count})</div>
          </div>
        </div>

        {/* Active Courses */}
        <div className="glass-card stat-card">
          <div className="stat-icon-wrapper">
            <BookOpen size={24} />
          </div>
          <div className="stat-info">
            <div className="stat-value">{completion_rate_by_course.length}</div>
            <div className="stat-label">Active Courses</div>
          </div>
        </div>
      </div>

      {/* Two-Column Grid */}
      <div className="dashboard-grid">
        
        {/* Column 1: Upcoming Deadlines & Progress */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          
          {/* Deadlines Card */}
          <div className="glass-card" style={{ flex: 1 }}>
            <h2 style={{ fontSize: '20px', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertTriangle size={20} color="var(--orange-primary)" /> Urgent Deadlines
            </h2>
            
            {upcoming_deadlines.length === 0 ? (
              <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--text-secondary)' }}>
                No upcoming deadlines! Add some tasks in the Course Manager.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {upcoming_deadlines.map((task, idx) => (
                  <div 
                    key={task.task_id} 
                    className="slide-up-item"
                    style={{ 
                      display: 'flex', 
                      justifyContent: 'space-between', 
                      alignItems: 'center',
                      padding: '14px 18px',
                      background: 'var(--bg-secondary)',
                      borderRadius: '12px',
                      border: '1px solid var(--border-color)',
                      animationDelay: `${idx * 0.05}s`
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <span style={{ fontWeight: 600, fontSize: '15px' }}>{task.title}</span>
                      <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        Due Date: {new Date(task.due_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                      </span>
                    </div>
                    
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <span style={{ 
                        fontSize: '12px', 
                        fontWeight: 700, 
                        color: task.days_left <= 1 ? 'var(--danger)' : 'var(--warning)',
                        background: task.days_left <= 1 ? 'rgba(239, 68, 68, 0.1)' : 'rgba(245, 158, 11, 0.1)',
                        padding: '4px 10px',
                        borderRadius: '20px'
                      }}>
                        {task.days_left < 0 ? 'Overdue' : task.days_left === 0 ? 'Due Today' : `${task.days_left} days left`}
                      </span>
                      <button 
                        className="btn btn-primary btn-icon"
                        onClick={() => onStartStudy(task.task_id, task.title)}
                        title="Start studying this task"
                      >
                        <Play size={14} fill="#FFFFFF" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Column 2: Quick Study Session Trigger */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          
          <div className="glass-card" style={{ 
            display: 'flex', 
            flexDirection: 'column', 
            justifyContent: 'center',
            alignItems: 'center', 
            textAlign: 'center', 
            gap: '16px',
            background: 'var(--bg-accent-soft)',
            border: '1px dashed var(--orange-primary)'
          }}>
            <Flame size={48} color="var(--orange-primary)" className={streak_days > 0 ? 'flame-flicker' : ''} />
            <h2 style={{ fontSize: '20px', fontWeight: 800 }}>Ready to Study?</h2>
            
            {nextTask ? (
              <>
                <p style={{ color: 'var(--text-secondary)', fontSize: '14px', maxWidth: '280px' }}>
                  Next focus session: <strong style={{ color: 'var(--text-primary)' }}>{nextTask.title}</strong>
                </p>
                <button 
                  className="btn btn-primary"
                  onClick={() => onStartStudy(nextTask.task_id, nextTask.title)}
                  style={{ width: '100%', marginTop: '8px' }}
                >
                  <Play size={16} fill="#FFFFFF" /> Start Pomodoro Timer
                </button>
              </>
            ) : (
              <>
                <p style={{ color: 'var(--text-secondary)', fontSize: '14px', maxWidth: '280px' }}>
                  No pending study items. Create some courses and tasks to get a customized study agenda.
                </p>
                <button 
                  className="btn btn-secondary"
                  onClick={() => onNavigate('courses')}
                  style={{ width: '100%', marginTop: '8px' }}
                >
                  Manage Courses
                </button>
              </>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
