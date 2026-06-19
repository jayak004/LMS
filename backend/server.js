const express = require('express');
const cors = require('cors');
const database = require('./database');
const crud = require('./crud');
const auth = require('./auth');
const planner = require('./planner');
const { Course, Task, StudySession } = require('./database');

require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 8000;

app.use(cors({
    origin: '*',
    credentials: true,
    methods: '*',
    allowedHeaders: '*'
}));
app.use(express.json());

let db;

// Authentication Middleware
async function requireAuth(req, res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ detail: "Could not validate credentials" });
    }
    
    const token = authHeader.split(' ')[1];
    const payload = auth.decodeAccessToken(token);
    if (!payload || !payload.sub) {
        return res.status(401).json({ detail: "Could not validate credentials" });
    }
    
    try {
        const user = await crud.getUserByEmail(db, payload.sub);
        if (!user) {
            return res.status(401).json({ detail: "Could not validate credentials" });
        }
        req.user = user;
        next();
    } catch (err) {
        return res.status(401).json({ detail: "Could not validate credentials" });
    }
}

// Startup seeding function
async function seedDefaultTestUser() {
    try {
        const testEmail = "test@example.com";
        const testUser = await crud.getUserByEmail(db, testEmail);
        if (!testUser) {
            console.log("Creating default test user: test@example.com / password123");
            const newUser = await crud.createUser(db, {
                email: testEmail,
                name: "Test Student",
                password: "password123"
            });
            await crud.seedUserCourses(db, newUser.id);
        }
    } catch (err) {
        console.error("Error seeding default user:", err);
    }
}

// --- REST API Endpoints ---

// Root welcome message
app.get('/', (req, res) => {
    res.json({ message: "Welcome to the Smart Study Planner API!" });
});

// Authentication Routes
app.post('/api/auth/signup', async (req, res) => {
    const { email, name, password } = req.body;
    if (!email || !name || !password) {
        return res.status(400).json({ detail: "Email, name, and password are required" });
    }
    try {
        const existing = await crud.getUserByEmail(db, email);
        if (existing) {
            return res.status(400).json({ detail: "Email already registered" });
        }
        const newUser = await crud.createUser(db, { email, name, password });
        await crud.seedUserCourses(db, newUser.id);
        res.status(201).json(newUser);
    } catch (err) {
        console.error(err);
        res.status(500).json({ detail: "Server error during registration" });
    }
});

app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) {
        return res.status(400).json({ detail: "Email and password are required" });
    }
    try {
        const user = await crud.getUserByEmail(db, email);
        if (!user || !auth.verifyPassword(password, user.hashed_password)) {
            return res.status(400).json({ detail: "Incorrect email or password" });
        }
        const token = auth.createAccessToken({ sub: user.email });
        res.json({ access_token: token, token_type: "bearer" });
    } catch (err) {
        console.error(err);
        res.status(500).json({ detail: "Server error during login" });
    }
});

// Settings Endpoints
app.get('/api/settings', requireAuth, async (req, res) => {
    try {
        const settings = await crud.getSettings(db, req.user.id);
        res.json(settings);
    } catch (err) {
        console.error(err);
        res.status(500).json({ detail: "Server error retrieving settings" });
    }
});

app.put('/api/settings', requireAuth, async (req, res) => {
    const { daily_study_hours_budget, pomodoro_work_minutes, pomodoro_break_minutes } = req.body;
    
    if (daily_study_hours_budget === undefined || daily_study_hours_budget < 0.5 || daily_study_hours_budget > 24.0) {
        return res.status(400).json({ detail: "daily_study_hours_budget must be between 0.5 and 24.0" });
    }
    if (pomodoro_work_minutes === undefined || pomodoro_work_minutes < 5 || pomodoro_work_minutes > 120) {
        return res.status(400).json({ detail: "pomodoro_work_minutes must be between 5 and 120" });
    }
    if (pomodoro_break_minutes === undefined || pomodoro_break_minutes < 1 || pomodoro_break_minutes > 60) {
        return res.status(400).json({ detail: "pomodoro_break_minutes must be between 1 and 60" });
    }

    try {
        const updated = await crud.updateSettings(db, {
            daily_study_hours_budget,
            pomodoro_work_minutes,
            pomodoro_break_minutes
        }, req.user.id);
        res.json(updated);
    } catch (err) {
        console.error(err);
        res.status(500).json({ detail: "Server error updating settings" });
    }
});

// Course Endpoints
app.get('/api/courses', requireAuth, async (req, res) => {
    try {
        const courses = await crud.getCourses(db, req.user.id);
        res.json(courses);
    } catch (err) {
        console.error(err);
        res.status(500).json({ detail: "Server error retrieving courses" });
    }
});

app.post('/api/courses', requireAuth, async (req, res) => {
    const { name, description, color } = req.body;
    if (!name) {
        return res.status(400).json({ detail: "Course name is required" });
    }
    try {
        const course = await crud.createCourse(db, { name, description, color }, req.user.id);
        res.status(201).json(course);
    } catch (err) {
        console.error(err);
        res.status(500).json({ detail: "Server error creating course" });
    }
});

app.delete('/api/courses/:course_id', requireAuth, async (req, res) => {
    const courseId = req.params.course_id;
    try {
        const success = await crud.deleteCourse(db, courseId, req.user.id);
        if (!success) {
            return res.status(404).json({ detail: "Course not found or unauthorized" });
        }
        res.json({ message: "Course deleted successfully" });
    } catch (err) {
        console.error(err);
        res.status(500).json({ detail: "Server error deleting course" });
    }
});

// Task Endpoints
app.get('/api/tasks', requireAuth, async (req, res) => {
    const courseId = req.query.course_id;
    let isCompleted = undefined;
    if (req.query.is_completed !== undefined) {
        isCompleted = req.query.is_completed === 'true';
    }
    try {
        const tasks = await crud.getTasks(db, { courseId, isCompleted, userId: req.user.id });
        res.json(tasks);
    } catch (err) {
        console.error(err);
        res.status(500).json({ detail: "Server error retrieving tasks" });
    }
});

app.post('/api/tasks', requireAuth, async (req, res) => {
    const { course_id, title, description, estimated_minutes, priority, difficulty, due_date, video_url, doc_url } = req.body;
    if (!course_id || !title) {
        return res.status(400).json({ detail: "course_id and title are required" });
    }
    try {
        const dbTask = await crud.createTask(db, {
            course_id: course_id,
            title,
            description,
            estimated_minutes,
            priority,
            difficulty,
            due_date,
            video_url,
            doc_url
        }, req.user.id);
        
        if (!dbTask) {
            return res.status(404).json({ detail: "Associated course not found or unauthorized" });
        }
        res.status(201).json(dbTask);
    } catch (err) {
        console.error(err);
        res.status(500).json({ detail: "Server error creating task" });
    }
});

app.put('/api/tasks/:task_id', requireAuth, async (req, res) => {
    const taskId = req.params.task_id;
    try {
        const updated = await crud.updateTask(db, taskId, req.body, req.user.id);
        if (!updated) {
            return res.status(404).json({ detail: "Task not found or unauthorized" });
        }
        res.json(updated);
    } catch (err) {
        console.error(err);
        res.status(500).json({ detail: "Server error updating task" });
    }
});

app.delete('/api/tasks/:task_id', requireAuth, async (req, res) => {
    const taskId = req.params.task_id;
    try {
        const success = await crud.deleteTask(db, taskId, req.user.id);
        if (!success) {
            return res.status(404).json({ detail: "Task not found or unauthorized" });
        }
        res.json({ message: "Task deleted successfully" });
    } catch (err) {
        console.error(err);
        res.status(500).json({ detail: "Server error deleting task" });
    }
});

// Study Session Endpoints
app.post('/api/study-sessions', requireAuth, async (req, res) => {
    const { task_id, minutes_studied } = req.body;
    if (!task_id || minutes_studied === undefined) {
        return res.status(400).json({ detail: "task_id and minutes_studied are required" });
    }
    if (minutes_studied <= 0) {
        return res.status(400).json({ detail: "minutes_studied must be greater than 0" });
    }
    try {
        const session = await crud.createStudySession(db, {
            task_id: task_id,
            minutes_studied: parseInt(minutes_studied, 10)
        }, req.user.id);
        
        if (!session) {
            return res.status(404).json({ detail: "Task not found or unauthorized" });
        }
        res.status(201).json(session);
    } catch (err) {
        console.error(err);
        res.status(500).json({ detail: "Server error logging study session" });
    }
});

// Smart Planner Endpoint
app.get('/api/planner/generate', requireAuth, async (req, res) => {
    try {
        const plan = await planner.generateDailySchedule(db, req.user.id);
        res.json(plan);
    } catch (err) {
        console.error(err);
        res.status(500).json({ detail: "Server error generating schedule" });
    }
});

// Dashboard Stats Endpoint
app.get('/api/dashboard/stats', requireAuth, async (req, res) => {
    try {
        const todayStr = crud.getLocalDateString(new Date());
        const today = new Date(todayStr);
        const userId = req.user.id;
        
        // 1. Streak days
        const streak_days = await crud.getStreakDays(db, userId);
        
        // 2. Total hours studied
        const courses = await Course.find({ user_id: userId });
        const courseIds = courses.map(c => c._id);
        const tasks = await Task.find({ course_id: { $in: courseIds } });
        const taskIds = tasks.map(t => t._id);
        
        const studySessions = await StudySession.find({ task_id: { $in: taskIds } });
        const totalMinutes = studySessions.reduce((sum, s) => sum + Number(s.minutes_studied), 0);
        const totalHours = Math.round((totalMinutes / 60.0) * 10) / 10;
        
        // 3. Task completion counts
        const tasksCompleted = await Task.countDocuments({ course_id: { $in: courseIds }, is_completed: true });
        const tasksTotal = await Task.countDocuments({ course_id: { $in: courseIds } });
        
        // 4. Weekly minutes list
        const weekly_study_minutes = await crud.getWeeklyStudyMinutes(db, userId);
        
        // 5. Completion rate by course
        const completion_rate_by_course = [];
        for (const c of courses) {
            const totalC = await Task.countDocuments({ course_id: c._id });
            const completedC = await Task.countDocuments({ course_id: c._id, is_completed: true });
            completion_rate_by_course.push({
                course_name: c.name,
                course_color: c.color,
                completed: completedC,
                total: totalC
            });
        }
        
        // 6. Upcoming deadlines
        const tasksWithDeadlines = await Task.find({
            course_id: { $in: courseIds },
            is_completed: false,
            due_date: { $ne: null }
        }).sort({ due_date: 1 }).limit(5);
        
        const upcoming_deadlines = tasksWithDeadlines.map(t => {
            const dueDate = new Date(t.due_date);
            const diffTime = dueDate - today;
            const daysLeft = Math.round(diffTime / (1000 * 60 * 60 * 24));
            return {
                task_id: t._id.toString(),
                title: t.title,
                due_date: t.due_date,
                days_left: daysLeft
            };
        });
        
        res.json({
            streak_days,
            total_hours_studied: totalHours,
            tasks_completed_count: tasksCompleted,
            tasks_total_count: tasksTotal,
            weekly_study_minutes,
            completion_rate_by_course,
            upcoming_deadlines
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ detail: "Server error retrieving dashboard stats" });
    }
});

// App init
async function start() {
    try {
        db = await database.getDB();
        await database.initDB(db);
        await seedDefaultTestUser();
        
        app.listen(PORT, () => {
            console.log(`Node.js API Server (MongoDB) is running on port ${PORT}`);
        });
    } catch (err) {
        console.error("Failed to start database & server:", err);
        process.exit(1);
    }
}

start();
