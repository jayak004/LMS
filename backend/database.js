const mongoose = require('mongoose');
require('dotenv').config();

// User Schema
const UserSchema = new mongoose.Schema({
    email: { type: String, unique: true, required: true, index: true },
    name: { type: String },
    hashed_password: { type: String, required: true },
    created_at: { type: Date, default: Date.now }
});

// Course Schema
const CourseSchema = new mongoose.Schema({
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true },
    description: { type: String },
    color: { type: String, default: '#FF6B35' },
    created_at: { type: Date, default: Date.now }
});

// Task Schema
const TaskSchema = new mongoose.Schema({
    course_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    title: { type: String, required: true },
    description: { type: String },
    estimated_minutes: { type: Number, default: 60 },
    completed_minutes: { type: Number, default: 0 },
    priority: { type: String, default: 'Medium' },
    difficulty: { type: Number, default: 3 },
    due_date: { type: String }, // Storing as YYYY-MM-DD text string for client compatibility
    is_completed: { type: Boolean, default: false, index: true },
    completed_at: { type: String }, // ISO string or UTC format string
    video_url: { type: String },
    doc_url: { type: String }
});

// Study Session Schema
const StudySessionSchema = new mongoose.Schema({
    task_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', required: true, index: true },
    minutes_studied: { type: Number, required: true },
    session_date: { type: Date, default: Date.now }
});

// Settings Schema
const SettingsSchema = new mongoose.Schema({
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', unique: true, required: true, index: true },
    daily_study_hours_budget: { type: Number, default: 3.0 },
    pomodoro_work_minutes: { type: Number, default: 25 },
    pomodoro_break_minutes: { type: Number, default: 5 }
});

// Define Models
const User = mongoose.models.User || mongoose.model('User', UserSchema);
const Course = mongoose.models.Course || mongoose.model('Course', CourseSchema);
const Task = mongoose.models.Task || mongoose.model('Task', TaskSchema);
const StudySession = mongoose.models.StudySession || mongoose.model('StudySession', StudySessionSchema);
const Settings = mongoose.models.Settings || mongoose.model('Settings', SettingsSchema);

// Reusable function to get DB connection
async function getDB(dbPath = null) {
    // If we pass a dbPath containing 'test', use lms_test database
    let uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/lms';
    if (dbPath && (dbPath.includes('test') || dbPath.includes('auth'))) {
        uri = 'mongodb://127.0.0.1:27017/lms_test';
    }

    if (mongoose.connection.readyState === 0) {
        await mongoose.connect(uri);
    }
    return mongoose.connection;
}

// Function to initialize tables/clear test DB
async function initDB(db) {
    // Clear test database collections if it's the test DB
    if (mongoose.connection.name === 'lms_test') {
        const collections = mongoose.connection.collections;
        for (const key in collections) {
            try {
                await collections[key].deleteMany({});
            } catch (err) {
                console.error(`Error clearing collection ${key}:`, err);
            }
        }
    }
}

module.exports = {
    getDB,
    initDB,
    User,
    Course,
    Task,
    StudySession,
    Settings
};
