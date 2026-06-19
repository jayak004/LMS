import { useState } from 'react';
import { Plus, Trash2, CheckSquare, Square, Sparkles } from 'lucide-react';

export default function CourseManager({ 
  courses, 
  onAddCourse, 
  onDeleteCourse, 
  onAddTask, 
  onDeleteTask, 
  onToggleTask 
}) {
  // Course Modal state
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [courseName, setCourseName] = useState('');
  const [courseDesc, setCourseDesc] = useState('');
  const [courseColor, setCourseColor] = useState('#FF6B35');

  // Task Modal state
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [selectedCourseId, setSelectedCourseId] = useState(null);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskEstMin, setTaskEstMin] = useState(60);
  const [taskPriority, setTaskPriority] = useState('Medium');
  const [taskDiff, setTaskDiff] = useState(3);
  const [taskDueDate, setTaskDueDate] = useState('');

  // Course Color Presets
  const colors = ['#FF6B35', '#4EA8DE', '#7209B7', '#4CAF50', '#FFB703', '#F72585', '#06D6A0'];

  const handleOpenTaskModal = (courseId) => {
    setSelectedCourseId(courseId);
    setTaskModalOpen(true);
  };

  const handleCreateCourse = (e) => {
    e.preventDefault();
    if (!courseName.trim()) return;
    onAddCourse({ name: courseName, description: courseDesc, color: courseColor });
    setCourseName('');
    setCourseDesc('');
    setCourseColor('#FF6B35');
    setCourseModalOpen(false);
  };

  const handleCreateTask = (e) => {
    e.preventDefault();
    if (!taskTitle.trim() || !selectedCourseId) return;
    onAddTask({
      course_id: selectedCourseId,
      title: taskTitle,
      description: taskDesc,
      estimated_minutes: parseInt(taskEstMin),
      priority: taskPriority,
      difficulty: parseInt(taskDiff),
      due_date: taskDueDate || null
    });
    setTaskTitle('');
    setTaskDesc('');
    setTaskEstMin(60);
    setTaskPriority('Medium');
    setTaskDiff(3);
    setTaskDueDate('');
    setTaskModalOpen(false);
  };

  return (
    <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      
      {/* Header Panel */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: '24px' }}>Course & Task Registry</h2>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
            Organize your subjects, list assignments, and track syllabus achievements.
          </p>
        </div>
        
        <button className="btn btn-primary" onClick={() => setCourseModalOpen(true)}>
          <Plus size={16} /> Add New Course
        </button>
      </div>

      {courses.length === 0 ? (
        <div className="glass-card" style={{ padding: '60px 0', textAlign: 'center', color: 'var(--text-secondary)' }}>
          <Sparkles size={40} color="var(--text-muted)" style={{ marginBottom: '12px' }} />
          <p style={{ fontWeight: 600, color: 'var(--text-primary)' }}>No courses registry found.</p>
          <p style={{ fontSize: '13px', marginBottom: '16px' }}>Begin by creating a course representing a subject or module.</p>
          <button className="btn btn-primary" onClick={() => setCourseModalOpen(true)}>
            Create Course
          </button>
        </div>
      ) : (
        <div className="courses-grid">
          {courses.map((course) => {
            const completedCount = course.tasks.filter(t => t.is_completed).length;
            const totalCount = course.tasks.length;
            
            return (
              <div 
                key={course.id} 
                className="glass-card course-card slide-up-item" 
                style={{ '--course-color': course.color }}
              >
                
                {/* Course Header */}
                <div className="course-card-header">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <h3 style={{ fontSize: '18px', color: 'var(--text-primary)' }}>{course.name}</h3>
                    <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{course.description}</p>
                  </div>
                  
                  <div className="course-card-actions">
                    <button 
                      className="card-btn" 
                      onClick={() => onDeleteCourse(course.id)}
                      title="Delete Course"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                {/* Course Progress */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 600 }}>
                    <span>Syllabus Completed</span>
                    <span>{completedCount}/{totalCount} Tasks</span>
                  </div>
                  <div style={{ height: '8px', background: 'var(--bg-tertiary)', borderRadius: '4px', overflow: 'hidden' }}>
                    <div style={{ 
                      height: '100%', 
                      width: `${totalCount > 0 ? (completedCount / totalCount) * 100 : 0}%`, 
                      background: course.color,
                      transition: 'width 0.4s ease'
                    }} />
                  </div>
                </div>

                {/* Tasks List */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                    <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-secondary)' }}>Tasks</span>
                    <button 
                      onClick={() => handleOpenTaskModal(course.id)}
                      style={{ 
                        background: 'transparent', 
                        border: 'none', 
                        fontSize: '12px', 
                        color: 'var(--orange-primary)', 
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '2px'
                      }}
                    >
                      <Plus size={12} /> Add Task
                    </button>
                  </div>

                  {course.tasks.length === 0 ? (
                    <div style={{ 
                      padding: '16px', 
                      fontSize: '12px', 
                      color: 'var(--text-muted)', 
                      textAlign: 'center',
                      border: '1px dashed var(--border-color)',
                      borderRadius: '8px'
                    }}>
                      No tasks found. Click "Add Task" to record items.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '200px', overflowY: 'auto' }}>
                      {course.tasks.map((task) => (
                        <div key={task.id} className="course-task-item">
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1 }}>
                            <button 
                              onClick={() => onToggleTask(task.id, !task.is_completed)}
                              style={{ background: 'transparent', border: 'none', cursor: 'pointer', display: 'flex', color: task.is_completed ? course.color : 'var(--text-muted)' }}
                            >
                              {task.is_completed ? <CheckSquare size={16} className="check-pop" /> : <Square size={16} />}
                            </button>
                            
                            <div style={{ display: 'flex', flexDirection: 'column', textDecoration: task.is_completed ? 'line-through' : 'none', opacity: task.is_completed ? 0.6 : 1 }}>
                              <span className="course-task-title">{task.title}</span>
                              <span className="course-task-meta">
                                Est: {task.estimated_minutes}m • Done: {task.completed_minutes}m
                              </span>
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{ 
                              fontSize: '10px', 
                              fontWeight: 700, 
                              color: task.priority === 'High' ? 'var(--danger)' : task.priority === 'Medium' ? 'var(--warning)' : 'var(--success)',
                              background: task.priority === 'High' ? 'rgba(239, 68, 68, 0.1)' : task.priority === 'Medium' ? 'rgba(245, 158, 11, 0.1)' : 'rgba(16, 185, 129, 0.1)',
                              padding: '2px 6px',
                              borderRadius: '4px'
                            }}>
                              {task.priority}
                            </span>
                            <button 
                              onClick={() => onDeleteTask(task.id)}
                              style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                              className="card-btn"
                              title="Delete Task"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

              </div>
            );
          })}
        </div>
      )}

      {/* Add Course Modal */}
      {courseModalOpen && (
        <div className="modal-overlay">
          <form className="modal-content modal-anim" onSubmit={handleCreateCourse}>
            <div className="modal-header">
              <h3 style={{ fontSize: '20px' }}>Create New Course</h3>
              <button type="button" className="modal-close" onClick={() => setCourseModalOpen(false)}>×</button>
            </div>
            
            <div className="form-group">
              <label className="form-label">Course Name</label>
              <input 
                type="text" 
                className="form-input" 
                placeholder="e.g. Algorithms & Data Structures"
                value={courseName}
                onChange={(e) => setCourseName(e.target.value)}
                required 
              />
            </div>

            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea 
                className="form-input" 
                rows="2"
                placeholder="Brief syllabus overview..."
                value={courseDesc}
                onChange={(e) => setCourseDesc(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Course Color Accent</label>
              <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                {colors.map((color) => (
                  <button 
                    key={color}
                    type="button"
                    onClick={() => setCourseColor(color)}
                    style={{ 
                      width: '32px', 
                      height: '32px', 
                      borderRadius: '50%', 
                      background: color, 
                      border: courseColor === color ? '3px solid var(--text-primary)' : '1px solid var(--border-color)',
                      cursor: 'pointer',
                      transform: courseColor === color ? 'scale(1.1)' : 'scale(1)'
                    }}
                  />
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px', marginTop: '24px' }}>
              <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setCourseModalOpen(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Create Course</button>
            </div>
          </form>
        </div>
      )}

      {/* Add Task Modal */}
      {taskModalOpen && (
        <div className="modal-overlay">
          <form className="modal-content modal-anim" onSubmit={handleCreateTask}>
            <div className="modal-header">
              <h3 style={{ fontSize: '20px' }}>Add Study Task</h3>
              <button type="button" className="modal-close" onClick={() => setTaskModalOpen(false)}>×</button>
            </div>

            <div className="form-group">
              <label className="form-label">Task Title</label>
              <input 
                type="text" 
                className="form-input" 
                placeholder="e.g. Read chapter 2, Complete exercises"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                required 
              />
            </div>

            <div className="form-group">
              <label className="form-label">Description / Subtasks</label>
              <textarea 
                className="form-input" 
                rows="2"
                placeholder="Specific items to complete..."
                value={taskDesc}
                onChange={(e) => setTaskDesc(e.target.value)}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div className="form-group">
                <label className="form-label">Est. Duration (minutes)</label>
                <input 
                  type="number" 
                  className="form-input" 
                  min="5" 
                  max="480"
                  value={taskEstMin}
                  onChange={(e) => setTaskEstMin(e.target.value)}
                  required 
                />
              </div>

              <div className="form-group">
                <label className="form-label">Priority</label>
                <select 
                  className="form-select"
                  value={taskPriority}
                  onChange={(e) => setTaskPriority(e.target.value)}
                >
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div className="form-group">
                <label className="form-label">Difficulty (1-5)</label>
                <select 
                  className="form-select"
                  value={taskDiff}
                  onChange={(e) => setTaskDiff(parseInt(e.target.value))}
                >
                  <option value="1">1 - Very Easy</option>
                  <option value="2">2 - Easy</option>
                  <option value="3">3 - Moderate</option>
                  <option value="4">4 - Hard</option>
                  <option value="5">5 - Complex</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Due Date</label>
                <input 
                  type="date" 
                  className="form-input" 
                  value={taskDueDate}
                  onChange={(e) => setTaskDueDate(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px', marginTop: '24px' }}>
              <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setTaskModalOpen(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Create Task</button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
}
