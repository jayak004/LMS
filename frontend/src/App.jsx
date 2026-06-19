import { useState, useEffect } from 'react';
import { api } from './api';
import Auth from './components/Auth';
import Dashboard from './components/Dashboard';
import DailyPlanner from './components/DailyPlanner';
import CourseManager from './components/CourseManager';
import PomodoroTimer from './components/PomodoroTimer';
import Analytics from './components/Analytics';
import { BookOpen, Calendar, Clock, BarChart2, LayoutDashboard, Sun, Moon, AlertTriangle, RefreshCw, LogOut, BellRing } from 'lucide-react';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => !!api.getToken());
  const [activeTab, setActiveTab] = useState('dashboard');
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light');
  
  // Data states
  const [courses, setCourses] = useState([]);
  const [stats, setStats] = useState(null);
  const [plannerData, setPlannerData] = useState(null);
  const [settings, setSettings] = useState(null);
  
  // App state
  const [activeTask, setActiveTask] = useState(null);
  const [isLoading, setIsLoading] = useState(() => !!api.getToken());
  const [backendOffline, setBackendOffline] = useState(false);
  const [retryTrigger, setRetryTrigger] = useState(0);

  // Notification Toast states
  const [activeNotifications, setActiveNotifications] = useState([]);

  function triggerBrowserNotifications(tasks) {
    tasks.forEach(task => {
      let statusStr = task.days_left < 0 ? "is Overdue!" : task.days_left === 0 ? "is due Today!" : "is due Tomorrow!";
      new Notification("LMS Deadline Alert!", {
        body: `Study Item: "${task.title}" ${statusStr} Open daily planner to allocate session time.`,
        tag: `deadline-task-${task.task_id}`
      });
    });
  }

  function updateNotifications(fetchedStats) {
    if (!fetchedStats || !fetchedStats.upcoming_deadlines || fetchedStats.upcoming_deadlines.length === 0) {
      setActiveNotifications([]);
      return;
    }

    const urgentTasks = fetchedStats.upcoming_deadlines.filter(task => task.days_left <= 1);
    setActiveNotifications(urgentTasks);

    if (urgentTasks.length > 0 && 'Notification' in window) {
      if (Notification.permission === 'default') {
        Notification.requestPermission().then(permission => {
          if (permission === 'granted') {
            triggerBrowserNotifications(urgentTasks);
          }
        });
      } else if (Notification.permission === 'granted') {
        triggerBrowserNotifications(urgentTasks);
      }
    }
  }

  function handleLogout() {
    api.logout();
    setIsAuthenticated(false);
    setIsLoading(false);
    setCourses([]);
    setStats(null);
    setPlannerData(null);
    setSettings(null);
    setActiveTask(null);
    setActiveNotifications([]);
  }

  // Sync theme attribute
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  // Load all initial data from backend if authenticated
  useEffect(() => {
    if (!isAuthenticated) return;

    async function loadData() {
      setIsLoading(true);
      setBackendOffline(false);
      try {
        const fetchedSettings = await api.getSettings();
        setSettings(fetchedSettings);

        const fetchedCourses = await api.getCourses();
        setCourses(fetchedCourses);

        const fetchedStats = await api.getDashboardStats();
        setStats(fetchedStats);
        updateNotifications(fetchedStats);

        const fetchedPlanner = await api.generatePlanner();
        setPlannerData(fetchedPlanner);
      } catch (err) {
        console.error("Backend fetch failed: ", err);
        if (err.message.includes("Could not validate credentials")) {
          // Token expired or invalid
          handleLogout();
        } else {
          setBackendOffline(true);
        }
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retryTrigger, isAuthenticated]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  const handleStartStudy = (taskId, taskTitle) => {
    setActiveTask({ id: taskId, title: taskTitle });
    setActiveTab('timer');
  };

  // Sync functions to reload state after actions
  const reloadData = async () => {
    try {
      const fetchedCourses = await api.getCourses();
      setCourses(fetchedCourses);
      const fetchedStats = await api.getDashboardStats();
      setStats(fetchedStats);
      updateNotifications(fetchedStats);
      const fetchedPlanner = await api.generatePlanner();
      setPlannerData(fetchedPlanner);
    } catch (err) {
      console.error("Sync data reload failed:", err);
    }
  };

  // Auth Callbacks
  const handleLogin = async (email, password) => {
    await api.login(email, password);
    setIsAuthenticated(true);
    setRetryTrigger(prev => prev + 1);
  };

  const handleSignup = async (name, email, password) => {
    await api.signup(name, email, password);
    await api.login(email, password);
    setIsAuthenticated(true);
    setRetryTrigger(prev => prev + 1);
  };

  // CRUD callbacks passed down
  const handleUpdateBudget = async (hours) => {
    if (!settings) return;
    const updated = await api.updateSettings({
      ...settings,
      daily_study_hours_budget: hours
    });
    setSettings(updated);
    await reloadData();
  };

  const handleGeneratePlanner = async () => {
    setIsLoading(true);
    try {
      const fetchedPlanner = await api.generatePlanner();
      setPlannerData(fetchedPlanner);
      await reloadData();
    } catch (err) {
      console.error("Planner generation failed:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddCourse = async (courseData) => {
    await api.createCourse(courseData);
    await reloadData();
  };

  const handleDeleteCourse = async (courseId) => {
    if (confirm("Are you sure you want to delete this course and all its tasks?")) {
      await api.deleteCourse(courseId);
      if (activeTask && !courses.find(c => c.id === courseId)?.tasks.find(t => t.id === activeTask.id)) {
        setActiveTask(null);
      }
      await reloadData();
    }
  };

  const handleAddTask = async (taskData) => {
    await api.createTask(taskData);
    await reloadData();
  };

  const handleDeleteTask = async (taskId) => {
    await api.deleteTask(taskId);
    if (activeTask && activeTask.id === taskId) {
      setActiveTask(null);
    }
    await reloadData();
  };

  const handleToggleTask = async (taskId, isCompleted) => {
    await api.updateTask(taskId, { is_completed: isCompleted });
    await reloadData();
  };

  const handleLogSession = async (taskId, minutes) => {
    await api.logStudySession(taskId, minutes);
    await reloadData();
  };

  const dismissNotification = (taskId) => {
    setActiveNotifications(prev => prev.filter(n => n.task_id !== taskId));
  };

  // Compile list of all tasks for dropdown selector in timer
  const allTasks = courses.reduce((acc, course) => {
    const courseTasks = course.tasks.map(t => ({ ...t, courseName: course.name }));
    return [...acc, ...courseTasks];
  }, []);

  return (
    <div className="app-container">
      {/* Header (Only shown if logged in) */}
      {isAuthenticated && (
        <header className="app-header">
          <div className="logo">
            <Clock size={28} color="var(--orange-primary)" />
            LMS <span>StudyPlanner</span>
          </div>

          <nav className="nav-links">
            <button 
              className={`nav-tab ${activeTab === 'dashboard' ? 'active' : ''}`}
              onClick={() => setActiveTab('dashboard')}
            >
              <LayoutDashboard size={16} /> Dashboard
            </button>
            <button 
              className={`nav-tab ${activeTab === 'planner' ? 'active' : ''}`}
              onClick={() => setActiveTab('planner')}
            >
              <Calendar size={16} /> Daily Planner
            </button>
            <button 
              className={`nav-tab ${activeTab === 'courses' ? 'active' : ''}`}
              onClick={() => setActiveTab('courses')}
            >
              <BookOpen size={16} /> Course Manager
            </button>
            <button 
              className={`nav-tab ${activeTab === 'timer' ? 'active' : ''}`}
              onClick={() => setActiveTab('timer')}
            >
              <Clock size={16} /> Focus Timer
            </button>
            <button 
              className={`nav-tab ${activeTab === 'analytics' ? 'active' : ''}`}
              onClick={() => setActiveTab('analytics')}
            >
              <BarChart2 size={16} /> Analytics
            </button>
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button className="theme-toggle-btn" onClick={toggleTheme} title="Toggle Dark/Light Mode">
              {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
            </button>
            <button className="theme-toggle-btn" onClick={handleLogout} style={{ color: 'var(--danger)' }} title="Log Out">
              <LogOut size={20} />
            </button>
          </div>
        </header>
      )}

      {/* Main Container */}
      <main className="main-content">
        {!isAuthenticated ? (
          <Auth onLogin={handleLogin} onSignup={handleSignup} />
        ) : backendOffline ? (
          <div className="glass-card" style={{ 
            maxWidth: '560px', 
            margin: '60px auto', 
            textAlign: 'center', 
            display: 'flex', 
            flexDirection: 'column', 
            alignItems: 'center', 
            gap: '20px',
            border: '2px dashed var(--danger)'
          }}>
            <AlertTriangle size={48} color="var(--danger)" />
            <div>
              <h2 style={{ fontSize: '22px', marginBottom: '8px' }}>FastAPI Backend Offline</h2>
              <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                We were unable to connect to the API at <strong>http://localhost:8000</strong>.<br />
                Please ensure the FastAPI backend is running by executing:
              </p>
              <code style={{ 
                display: 'block', 
                background: 'var(--bg-tertiary)', 
                padding: '10px 14px', 
                borderRadius: '8px', 
                marginTop: '12px',
                fontSize: '13px',
                fontFamily: 'monospace'
              }}>
                run_backend.bat
              </code>
            </div>
            <button 
              className="btn btn-primary" 
              onClick={() => setRetryTrigger(prev => prev + 1)}
              style={{ marginTop: '8px' }}
            >
              <RefreshCw size={14} /> Retry Connection
            </button>
          </div>
        ) : isLoading ? (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '300px', flexDirection: 'column', gap: '16px' }}>
            <div style={{ 
              width: '40px', 
              height: '40px', 
              border: '4px solid var(--bg-tertiary)', 
              borderTop: '4px solid var(--orange-primary)', 
              borderRadius: '50%',
              animation: 'spin 1s linear infinite'
            }} />
            <span style={{ fontSize: '14px', color: 'var(--text-secondary)', fontWeight: 500 }}>Syncing study schedule...</span>
            <style>{`
              @keyframes spin {
                0% { transform: rotate(0deg); }
                100% { transform: rotate(360deg); }
              }
            `}</style>
          </div>
        ) : (
          <>
            {activeTab === 'dashboard' && (
              <Dashboard 
                stats={stats} 
                onStartStudy={handleStartStudy} 
                onNavigate={setActiveTab} 
              />
            )}
            {activeTab === 'planner' && (
              <DailyPlanner 
                plannerData={plannerData} 
                settings={settings} 
                onUpdateBudget={handleUpdateBudget}
                onGeneratePlanner={handleGeneratePlanner}
                onStartStudy={handleStartStudy}
              />
            )}
            {activeTab === 'courses' && (
              <CourseManager 
                courses={courses} 
                onAddCourse={handleAddCourse}
                onDeleteCourse={handleDeleteCourse}
                onAddTask={handleAddTask}
                onDeleteTask={handleDeleteTask}
                onToggleTask={handleToggleTask}
              />
            )}
            {activeTab === 'timer' && (
              <PomodoroTimer 
                settings={settings}
                activeTask={activeTask}
                tasks={allTasks}
                onLogSession={handleLogSession}
                onTaskChange={setActiveTask}
              />
            )}
            {activeTab === 'analytics' && (
              <Analytics stats={stats} />
            )}
          </>
        )}
      </main>

      {/* Floating Toast Notification Containers */}
      {isAuthenticated && activeNotifications.length > 0 && (
        <div style={{
          position: 'fixed',
          bottom: '24px',
          right: '24px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          zIndex: 9999,
          maxWidth: '360px',
          width: '100%'
        }}>
          {activeNotifications.map((notif) => (
            <div 
              key={notif.task_id} 
              className="glass-card slide-up-item" 
              style={{
                background: 'var(--bg-primary)',
                border: '1.5px solid var(--orange-primary)',
                padding: '16px',
                borderRadius: '12px',
                boxShadow: '0 10px 25px -5px rgba(255, 107, 53, 0.2)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '12px'
              }}
            >
              <div style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                background: 'var(--bg-accent-soft)',
                color: 'var(--orange-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                <BellRing size={16} className="timer-pulse" style={{ borderRadius: '50%' }} />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1 }}>
                <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>Deadline Reminder!</span>
                <p style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                  Task <strong>"{notif.title}"</strong> is {notif.days_left < 0 ? 'overdue' : notif.days_left === 0 ? 'due today' : 'due tomorrow'}.
                </p>
                <div style={{ display: 'flex', gap: '8px', marginTop: '6px' }}>
                  <button 
                    onClick={() => handleStartStudy(notif.task_id, notif.title)}
                    className="btn btn-primary"
                    style={{ padding: '6px 12px', fontSize: '11px', borderRadius: '6px' }}
                  >
                    Study Now
                  </button>
                  <button 
                    onClick={() => dismissNotification(notif.task_id)}
                    className="btn btn-secondary"
                    style={{ padding: '6px 12px', fontSize: '11px', borderRadius: '6px' }}
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
