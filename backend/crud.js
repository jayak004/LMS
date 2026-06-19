const mongoose = require('mongoose');
const auth = require('./auth');
const { User, Course, Task, StudySession, Settings } = require('./database');

function isValidObjectId(id) {
    return mongoose.Types.ObjectId.isValid(id);
}

function formatUTCDateTime(d = new Date()) {
    const pad = (n, l = 2) => String(n).padStart(l, '0');
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ` +
           `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}.${pad(d.getUTCMilliseconds(), 3)}000`;
}

function getLocalDateString(d = new Date()) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function formatTask(task) {
    if (!task) return null;
    let course_id = undefined;
    if (task.course_id) {
        if (task.course_id._id) {
            course_id = task.course_id._id.toString();
        } else {
            course_id = task.course_id.toString();
        }
    }
    return {
        id: task._id ? task._id.toString() : task.id,
        course_id: course_id,
        title: task.title,
        description: task.description,
        estimated_minutes: Number(task.estimated_minutes),
        completed_minutes: Number(task.completed_minutes),
        priority: task.priority,
        difficulty: Number(task.difficulty),
        due_date: task.due_date,
        is_completed: task.is_completed === 1 || task.is_completed === true,
        completed_at: task.completed_at,
        video_url: task.video_url,
        doc_url: task.doc_url,
        course_name: task.course_name || (task.course_id && task.course_id.name) || undefined,
        course_color: task.course_color || (task.course_id && task.course_id.color) || undefined
    };
}

function formatCourse(course, tasks = []) {
    if (!course) return null;
    return {
        id: course._id ? course._id.toString() : course.id,
        user_id: course.user_id ? course.user_id.toString() : undefined,
        name: course.name,
        description: course.description,
        color: course.color,
        created_at: course.created_at,
        tasks: tasks.map(formatTask)
    };
}

function formatSettings(settings) {
    if (!settings) return null;
    return {
        id: settings._id ? settings._id.toString() : settings.id,
        user_id: settings.user_id ? settings.user_id.toString() : undefined,
        daily_study_hours_budget: Number(settings.daily_study_hours_budget),
        pomodoro_work_minutes: Number(settings.pomodoro_work_minutes),
        pomodoro_break_minutes: Number(settings.pomodoro_break_minutes)
    };
}

// --- User & Auth operations ---
async function getUser(db, userId) {
    if (!isValidObjectId(userId)) return null;
    const user = await User.findById(userId);
    return user ? {
        id: user._id.toString(),
        email: user.email,
        name: user.name,
        created_at: user.created_at
    } : null;
}

async function getUserByEmail(db, email) {
    const user = await User.findOne({ email });
    return user ? {
        id: user._id.toString(),
        email: user.email,
        name: user.name,
        hashed_password: user.hashed_password,
        created_at: user.created_at
    } : null;
}

async function createUser(db, { email, name, password }) {
    const hashed = auth.hashPassword(password);
    const user = new User({
        email,
        name,
        hashed_password: hashed
    });
    await user.save();
    
    // Initialize default settings for user on creation
    const settings = new Settings({
        user_id: user._id,
        daily_study_hours_budget: 3.0,
        pomodoro_work_minutes: 25,
        pomodoro_break_minutes: 5
    });
    await settings.save();
    
    return {
        id: user._id.toString(),
        email,
        name,
        created_at: user.created_at
    };
}

// --- Settings ---
async function getSettings(db, userId) {
    if (!isValidObjectId(userId)) return null;
    let settings = await Settings.findOne({ user_id: userId });
    if (!settings) {
        settings = new Settings({
            user_id: userId,
            daily_study_hours_budget: 3.0,
            pomodoro_work_minutes: 25,
            pomodoro_break_minutes: 5
        });
        await settings.save();
    }
    return formatSettings(settings);
}

async function updateSettings(db, { daily_study_hours_budget, pomodoro_work_minutes, pomodoro_break_minutes }, userId) {
    if (!isValidObjectId(userId)) return null;
    await Settings.updateOne(
        { user_id: userId },
        { daily_study_hours_budget, pomodoro_work_minutes, pomodoro_break_minutes }
    );
    return getSettings(db, userId);
}

// --- Courses ---
async function getCourses(db, userId) {
    if (!isValidObjectId(userId)) return [];
    const courses = await Course.find({ user_id: userId });
    const formattedCourses = [];
    for (const c of courses) {
        const tasks = await Task.find({ course_id: c._id });
        formattedCourses.push(formatCourse(c, tasks));
    }
    return formattedCourses;
}

async function getCourse(db, courseId, userId) {
    if (!isValidObjectId(courseId) || !isValidObjectId(userId)) return null;
    const course = await Course.findOne({ _id: courseId, user_id: userId });
    if (!course) return null;
    const tasks = await Task.find({ course_id: courseId });
    return formatCourse(course, tasks);
}

async function createCourse(db, { name, description, color }, userId) {
    if (!isValidObjectId(userId)) return null;
    const course = new Course({
        user_id: userId,
        name,
        description,
        color: color || '#FF6B35'
    });
    await course.save();
    return formatCourse(course, []);
}

async function deleteCourse(db, courseId, userId) {
    if (!isValidObjectId(courseId) || !isValidObjectId(userId)) return false;
    const course = await Course.findOne({ _id: courseId, user_id: userId });
    if (!course) return false;
    
    // Manual Cascade deletes
    const tasks = await Task.find({ course_id: courseId });
    const taskIds = tasks.map(t => t._id);
    
    await StudySession.deleteMany({ task_id: { $in: taskIds } });
    await Task.deleteMany({ course_id: courseId });
    await Course.deleteOne({ _id: courseId });
    
    return true;
}

// --- Tasks ---
async function getTasks(db, { courseId, isCompleted, userId } = {}) {
    const filter = {};
    if (userId !== undefined) {
        if (!isValidObjectId(userId)) return [];
        const courses = await Course.find({ user_id: userId });
        const courseIds = courses.map(c => c._id);
        filter.course_id = { $in: courseIds };
    }
    if (courseId !== undefined && courseId !== null) {
        if (!isValidObjectId(courseId)) return [];
        filter.course_id = courseId;
    }
    if (isCompleted !== undefined && isCompleted !== null) {
        filter.is_completed = isCompleted;
    }
    
    const tasks = await Task.find(filter).populate('course_id');
    return tasks.map(t => {
        const taskObj = t.toObject();
        taskObj.course_name = t.course_id ? t.course_id.name : undefined;
        taskObj.course_color = t.course_id ? t.course_id.color : undefined;
        return formatTask(taskObj);
    });
}

async function getTask(db, taskId, userId) {
    if (!isValidObjectId(taskId) || !isValidObjectId(userId)) return null;
    const task = await Task.findById(taskId).populate('course_id');
    if (!task) return null;
    
    if (task.course_id && task.course_id.user_id.toString() !== userId.toString()) {
        return null;
    }
    
    const taskObj = task.toObject();
    taskObj.course_name = task.course_id ? task.course_id.name : undefined;
    taskObj.course_color = task.course_id ? task.course_id.color : undefined;
    return formatTask(taskObj);
}

async function createTask(db, task, userId) {
    if (!isValidObjectId(task.course_id) || !isValidObjectId(userId)) return null;
    const course = await Course.findOne({ _id: task.course_id, user_id: userId });
    if (!course) return null;
    
    const newTask = new Task({
        course_id: task.course_id,
        title: task.title,
        description: task.description || null,
        estimated_minutes: task.estimated_minutes !== undefined ? task.estimated_minutes : 60,
        completed_minutes: 0,
        priority: task.priority || 'Medium',
        difficulty: task.difficulty !== undefined ? task.difficulty : 3,
        due_date: task.due_date || null,
        is_completed: false,
        completed_at: null,
        video_url: task.video_url || null,
        doc_url: task.doc_url || null
    });
    
    await newTask.save();
    return getTask(db, newTask._id, userId);
}

async function updateTask(db, taskId, taskUpdate, userId) {
    if (!isValidObjectId(taskId) || !isValidObjectId(userId)) return null;
    const task = await Task.findById(taskId).populate('course_id');
    if (!task || !task.course_id || task.course_id.user_id.toString() !== userId.toString()) {
        return null;
    }
    
    if ('title' in taskUpdate) task.title = taskUpdate.title;
    if ('description' in taskUpdate) task.description = taskUpdate.description;
    if ('estimated_minutes' in taskUpdate) task.estimated_minutes = taskUpdate.estimated_minutes;
    if ('completed_minutes' in taskUpdate) task.completed_minutes = taskUpdate.completed_minutes;
    if ('priority' in taskUpdate) task.priority = taskUpdate.priority;
    if ('difficulty' in taskUpdate) task.difficulty = taskUpdate.difficulty;
    if ('due_date' in taskUpdate) task.due_date = taskUpdate.due_date;
    if ('video_url' in taskUpdate) task.video_url = taskUpdate.video_url;
    if ('doc_url' in taskUpdate) task.doc_url = taskUpdate.doc_url;
    
    if ('is_completed' in taskUpdate) {
        if (taskUpdate.is_completed) {
            task.is_completed = true;
            task.completed_at = formatUTCDateTime();
            if (task.completed_minutes < task.estimated_minutes) {
                task.completed_minutes = task.estimated_minutes;
            }
        } else {
            task.is_completed = false;
            task.completed_at = null;
            if (task.completed_minutes >= task.estimated_minutes) {
                task.completed_minutes = Math.max(0, task.estimated_minutes - 1);
            }
        }
    }
    
    if (task.completed_minutes >= task.estimated_minutes && !task.is_completed) {
        task.is_completed = true;
        task.completed_at = formatUTCDateTime();
    }
    
    await task.save();
    return getTask(db, taskId, userId);
}

async function deleteTask(db, taskId, userId) {
    if (!isValidObjectId(taskId) || !isValidObjectId(userId)) return false;
    const task = await Task.findById(taskId).populate('course_id');
    if (!task || !task.course_id || task.course_id.user_id.toString() !== userId.toString()) {
        return false;
    }
    
    await StudySession.deleteMany({ task_id: taskId });
    await Task.deleteOne({ _id: taskId });
    return true;
}

// --- Study Sessions ---
async function createStudySession(db, session, userId) {
    if (!isValidObjectId(session.task_id) || !isValidObjectId(userId)) return null;
    const task = await Task.findById(session.task_id).populate('course_id');
    if (!task || !task.course_id || task.course_id.user_id.toString() !== userId.toString()) {
        return null;
    }
    
    const nowStr = formatUTCDateTime();
    const newSession = new StudySession({
        task_id: session.task_id,
        minutes_studied: session.minutes_studied,
        session_date: new Date()
    });
    await newSession.save();
    
    const newCompletedMinutes = task.completed_minutes + session.minutes_studied;
    const isCompleted = newCompletedMinutes >= task.estimated_minutes;
    
    task.completed_minutes = newCompletedMinutes;
    if (isCompleted) {
        task.is_completed = true;
        task.completed_at = nowStr;
    }
    await task.save();
    
    return {
        id: newSession._id.toString(),
        task_id: session.task_id.toString(),
        minutes_studied: session.minutes_studied,
        session_date: nowStr
    };
}

// --- Dashboard & Streak ---
async function getStreakDays(db, userId) {
    if (!isValidObjectId(userId)) return 0;
    
    const courses = await Course.find({ user_id: userId });
    const courseIds = courses.map(c => c._id);
    
    const tasks = await Task.find({ course_id: { $in: courseIds } });
    const taskIds = tasks.map(t => t._id);
    
    const sessions = await StudySession.find({ task_id: { $in: taskIds } }).sort({ session_date: -1 });
    
    const studyDatesMap = {};
    sessions.forEach(s => {
        if (s.session_date) {
            const dateStr = getLocalDateString(new Date(s.session_date));
            studyDatesMap[dateStr] = true;
        }
    });
    
    const studyDates = Object.keys(studyDatesMap).sort((a, b) => b.localeCompare(a));
    if (studyDates.length === 0) {
        return 0;
    }
    
    const todayStr = getLocalDateString(new Date());
    const yesterdayDate = new Date();
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const yesterdayStr = getLocalDateString(yesterdayDate);
    
    if (studyDates[0] !== todayStr && studyDates[0] !== yesterdayStr) {
        return 0;
    }
    
    let streak = 1;
    let currentDate = new Date(studyDates[0]);
    for (let i = 1; i < studyDates.length; i++) {
        const nextDate = new Date(studyDates[i]);
        const diffTime = currentDate - nextDate;
        const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
        
        if (diffDays === 1) {
            streak++;
            currentDate = nextDate;
        } else if (diffDays === 0) {
            continue;
        } else {
            break;
        }
    }
    return streak;
}

async function getWeeklyStudyMinutes(db, userId) {
    if (!isValidObjectId(userId)) return [0, 0, 0, 0, 0, 0, 0];
    
    const startOfWeek = getStartOfWeek(new Date());
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 7);
    
    const courses = await Course.find({ user_id: userId });
    const courseIds = courses.map(c => c._id);
    
    const tasks = await Task.find({ course_id: { $in: courseIds } });
    const taskIds = tasks.map(t => t._id);
    
    const sessions = await StudySession.find({
        task_id: { $in: taskIds },
        session_date: { $gte: startOfWeek, $lt: endOfWeek }
    });
    
    const weeklyMinutes = [0, 0, 0, 0, 0, 0, 0];
    sessions.forEach(s => {
        const sessionDate = new Date(s.session_date);
        const diffTime = sessionDate - startOfWeek;
        const dayIndex = Math.floor(diffTime / (1000 * 60 * 60 * 24));
        if (dayIndex >= 0 && dayIndex < 7) {
            weeklyMinutes[dayIndex] += Number(s.minutes_studied);
        }
    });
    
    return weeklyMinutes;
}

function getStartOfWeek(d = new Date()) {
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    const startOfWeek = new Date(d);
    startOfWeek.setDate(diff);
    startOfWeek.setHours(0, 0, 0, 0);
    return startOfWeek;
}

// Seed helper
async function seedUserCourses(db, userId) {
    if (!isValidObjectId(userId)) return;
    const count = await Course.countDocuments({ user_id: userId });
    if (count === 0) {
        console.log(`Seeding technology courses for user ID ${userId}...`);
        
        const today = new Date();
        const addDays = (d, days) => {
            const nd = new Date(d);
            nd.setDate(d.getDate() + days);
            return getLocalDateString(nd);
        };

        // 1. React Course
        let reactCourse = new Course({
            user_id: userId,
            name: 'React JS Frontend Framework',
            description: 'Master React JS: JSX, functional components, hooks, state management, and props.',
            color: '#4EA8DE'
        });
        await reactCourse.save();
        
        await new Task({
            course_id: reactCourse._id,
            title: 'React Core Concepts & JSX',
            description: 'Understand Virtual DOM, components, and writing markup using JSX.',
            estimated_minutes: 45,
            completed_minutes: 0,
            priority: 'High',
            difficulty: 2,
            due_date: addDays(today, 1),
            is_completed: false,
            video_url: 'https://www.youtube.com/embed/SqcY0GlETPk',
            doc_url: 'https://react.dev/reference/react'
        }).save();
        
        await new Task({
            course_id: reactCourse._id,
            title: 'React Hooks (useState, useEffect)',
            description: 'Learn state management and side effects handling with functional components.',
            estimated_minutes: 60,
            completed_minutes: 0,
            priority: 'High',
            difficulty: 3,
            due_date: addDays(today, 3),
            is_completed: false,
            video_url: 'https://www.youtube.com/embed/hQAHJS13628',
            doc_url: 'https://react.dev/reference/react/hooks'
        }).save();

        // 2. FastAPI Course
        let fastapiCourse = new Course({
            user_id: userId,
            name: 'FastAPI & Python Web APIs',
            description: 'Build fast, async REST APIs with Python, FastAPI, and Pydantic validation schemas.',
            color: '#06D6A0'
        });
        await fastapiCourse.save();
        
        await new Task({
            course_id: fastapiCourse._id,
            title: 'FastAPI Routing & Path Parameters',
            description: 'Create route decorators, request handlers, and path/query parameter parsing.',
            estimated_minutes: 50,
            completed_minutes: 0,
            priority: 'Medium',
            difficulty: 2,
            due_date: addDays(today, 2),
            is_completed: false,
            video_url: 'https://www.youtube.com/embed/tLKKmCO4D50',
            doc_url: 'https://fastapi.tiangolo.com/tutorial/'
        }).save();
        
        await new Task({
            course_id: fastapiCourse._id,
            title: 'SQL Databases & SQLAlchemy in FastAPI',
            description: 'Integrate relational databases with FastAPI endpoints and manage sessions.',
            estimated_minutes: 75,
            completed_minutes: 0,
            priority: 'High',
            difficulty: 4,
            due_date: addDays(today, 4),
            is_completed: false,
            video_url: 'https://www.youtube.com/embed/7t2alS8COs8',
            doc_url: 'https://fastapi.tiangolo.com/tutorial/sql-databases/'
        }).save();

        // 3. JS ES6
        let jsCourse = new Course({
            user_id: userId,
            name: 'Modern JavaScript (ES6+)',
            description: 'Advanced JavaScript features: arrow functions, destructuring, promises, and async/await.',
            color: '#FFB703'
        });
        await jsCourse.save();
        
        await new Task({
            course_id: jsCourse._id,
            title: 'ES6 Variables & Arrow Functions',
            description: 'Understand scoping with let/const, template literals, and compact arrow function syntax.',
            estimated_minutes: 40,
            completed_minutes: 0,
            priority: 'High',
            difficulty: 2,
            due_date: addDays(today, 1),
            is_completed: false,
            video_url: 'https://www.youtube.com/embed/W6NZfCO5SIk',
            doc_url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript'
        }).save();

        // 4. HTML/CSS
        let cssCourse = new Course({
            user_id: userId,
            name: 'HTML5 & CSS3 Responsive Design',
            description: 'Responsive layout design using CSS Flexbox, Grid, and Media Queries.',
            color: '#FF6B35'
        });
        await cssCourse.save();
        
        await new Task({
            course_id: cssCourse._id,
            title: 'CSS Grid and Flexbox Layouts',
            description: 'Create complex two-dimensional alignments and responsive web pages.',
            estimated_minutes: 60,
            completed_minutes: 0,
            priority: 'Medium',
            difficulty: 3,
            due_date: addDays(today, 3),
            is_completed: false,
            video_url: 'https://www.youtube.com/embed/3YW-29KSSec',
            doc_url: 'https://developer.mozilla.org/en-US/docs/Web/CSS'
        }).save();

        // 5. Git & GitHub
        let gitCourse = new Course({
            user_id: userId,
            name: 'Git & GitHub Version Control',
            description: 'Coordinate teamwork, manage project branches, pull requests, and git merge conflicts.',
            color: '#7209B7'
        });
        await gitCourse.save();
        
        await new Task({
            course_id: gitCourse._id,
            title: 'Git Branching & Pull Requests',
            description: 'Learn checkout commands, branch merges, and collaborative PR reviews.',
            estimated_minutes: 30,
            completed_minutes: 0,
            priority: 'High',
            difficulty: 2,
            due_date: addDays(today, 1),
            is_completed: false,
            video_url: 'https://www.youtube.com/embed/RGOj5yH7evk',
            doc_url: 'https://git-scm.com/doc'
        }).save();

        // 6. SQL Databases
        let sqlCourse = new Course({
            user_id: userId,
            name: 'SQL & Database Foundations',
            description: 'Learn relational query statements: SELECT, filters, JOINs, groups, and indices.',
            color: '#4CAF50'
        });
        await sqlCourse.save();
        
        await new Task({
            course_id: sqlCourse._id,
            title: 'Relational Queries & SQL JOINs',
            description: 'Retrieve records from multiple tables with INNER/LEFT joins and constraints.',
            estimated_minutes: 60,
            completed_minutes: 0,
            priority: 'Medium',
            difficulty: 3,
            due_date: addDays(today, 5),
            is_completed: false,
            video_url: 'https://www.youtube.com/embed/HXV3zeQKqGY',
            doc_url: 'https://www.sqlite.org/docs.html'
        }).save();

        // 7. Node.js Express
        let nodeCourse = new Course({
            user_id: userId,
            name: 'Node.js & Express Backends',
            description: 'Backend architectures using Node.js event loops, npm libraries, and Express middleware.',
            color: '#F72585'
        });
        await nodeCourse.save();
        
        await new Task({
            course_id: nodeCourse._id,
            title: 'REST API endpoints with Express',
            description: 'Develop HTTP request listeners and handle body parameters using JSON middleware.',
            estimated_minutes: 90,
            completed_minutes: 0,
            priority: 'Medium',
            difficulty: 4,
            due_date: addDays(today, 4),
            is_completed: false,
            video_url: 'https://www.youtube.com/embed/fBNz5xF-Kx4',
            doc_url: 'https://nodejs.org/en/docs/'
        }).save();

        // 8. TypeScript
        let tsCourse = new Course({
            user_id: userId,
            name: 'TypeScript Type Systems',
            description: 'Apply static type-safety checks: interfaces, union types, and compile-time annotations.',
            color: '#3178C6'
        });
        await tsCourse.save();
        
        await new Task({
            course_id: tsCourse._id,
            title: 'TypeScript Types & Interfaces',
            description: 'Define strongly-typed interfaces, abstract models, and compile code to Javascript.',
            estimated_minutes: 75,
            completed_minutes: 0,
            priority: 'Medium',
            difficulty: 3,
            due_date: addDays(today, 3),
            is_completed: false,
            video_url: 'https://www.youtube.com/embed/zQnOBzgSZ90',
            doc_url: 'https://www.typescriptlang.org/docs/'
        }).save();

        // 9. Docker
        let dockerCourse = new Course({
            user_id: userId,
            name: 'Docker Containers',
            description: 'Containerize setups with Dockerfiles, build multi-container services with Docker Compose.',
            color: '#2496ED'
        });
        await dockerCourse.save();
        
        await new Task({
            course_id: dockerCourse._id,
            title: 'Dockerfiles & Container Operations',
            description: 'Write instructions to build custom images, run containers, and map network ports.',
            estimated_minutes: 80,
            completed_minutes: 0,
            priority: 'High',
            difficulty: 4,
            due_date: addDays(today, 2),
            is_completed: false,
            video_url: 'https://www.youtube.com/embed/pTFZFxd4hOI',
            doc_url: 'https://docs.docker.com/get-started/'
        }).save();

        // 10. DSA
        let dsaCourse = new Course({
            user_id: userId,
            name: 'Data Structures & Algorithms',
            description: 'Computer Science fundamentals: complexity analysis, sorting algorithms, and hash tables.',
            color: '#D00000'
        });
        await dsaCourse.save();
        
        await new Task({
            course_id: dsaCourse._id,
            title: 'Big O Notation & Sorting',
            description: 'Evaluate algorithm complexity, write bubble sort, merge sort, and quick sort scripts.',
            estimated_minutes: 90,
            completed_minutes: 0,
            priority: 'Medium',
            difficulty: 4,
            due_date: addDays(today, 6),
            is_completed: false,
            video_url: 'https://www.youtube.com/embed/8hly31xKjqc',
            doc_url: 'https://visualgo.net/en'
        }).save();

        console.log(`Seeding completed successfully for user ID ${userId}!`);
    }
}

module.exports = {
    getUser,
    getUserByEmail,
    createUser,
    getSettings,
    updateSettings,
    getCourses,
    getCourse,
    createCourse,
    deleteCourse,
    getTasks,
    getTask,
    createTask,
    updateTask,
    deleteTask,
    createStudySession,
    getStreakDays,
    getWeeklyStudyMinutes,
    seedUserCourses,
    formatUTCDateTime,
    getLocalDateString
};
