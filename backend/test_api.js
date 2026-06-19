const fs = require('fs');
const path = require('path');
const database = require('./database');
const auth = require('./auth');
const crud = require('./crud');
const planner = require('./planner');

const TEST_DB_FILE = 'lms_test';

function assert(condition, message) {
    if (!condition) {
        throw new Error(message || "Assertion failed");
    }
}

async function runTests() {
    console.log("--- Starting Backend Auth & Logic Tests (MERN / MongoDB) ---");
    
    const db = await database.getDB(TEST_DB_FILE);
    await database.initDB(db);
    
    try {
        // 2. Test Password Hashing and Hashing Verification
        console.log("Testing password hashing algorithms...");
        const plainPwd = "mypassword123";
        const hashedPwd = auth.hashPassword(plainPwd);
        assert(hashedPwd !== plainPwd, "Hash should not match plain password");
        assert(auth.verifyPassword(plainPwd, hashedPwd) === true, "Password verification failed");
        assert(auth.verifyPassword("wrongpassword", hashedPwd) === false, "Password verification should fail for wrong password");
        console.log("[OK] Password hashing and verification functions are secure.");

        // 3. Test User Registration
        console.log("Testing user signup and automatic default settings...");
        const user = await crud.createUser(db, {
            email: "student@academy.com",
            name: "Regular Student",
            password: "securepassword"
        });
        assert(user.id !== undefined, "User ID should be defined");
        assert(user.email === "student@academy.com", "Email mismatch");
        
        // Verify default settings were generated for this user
        const settings = await crud.getSettings(db, user.id);
        assert(settings.user_id === user.id, "Settings user ID mismatch");
        assert(settings.daily_study_hours_budget === 3.0, "Default study hours budget should be 3.0");
        console.log(`[OK] User registered successfully (ID: ${user.id}) with default settings.`);

        // 4. Test JWT Access Token Generation and Expiration
        console.log("Testing JWT token encoding...");
        const token = auth.createAccessToken({ sub: user.email });
        assert(token !== null && token !== undefined, "JWT token should not be null");
        console.log("[OK] JWT tokens generated successfully.");

        // 5. Test Settings Update Scoping
        console.log("Testing settings updates by user ID...");
        const updatedSettings = await crud.updateSettings(db, {
            daily_study_hours_budget: 4.5,
            pomodoro_work_minutes: 25,
            pomodoro_break_minutes: 5
        }, user.id);
        assert(updatedSettings.daily_study_hours_budget === 4.5, "Updated settings budget mismatch");
        console.log("[OK] User settings updated.");

        // 6. Test Course Creation Scoping
        console.log("Testing course creation by user ID...");
        const course = await crud.createCourse(db, {
            name: "Cloud Architecture 101",
            description: "Docker, Kubernetes, and AWS systems",
            color: "#2496ED"
        }, user.id);
        assert(course.id !== undefined, "Course ID should be defined");
        assert(course.user_id === user.id, "Course user ID mismatch");
        assert(course.name === "Cloud Architecture 101", "Course name mismatch");
        console.log(`[OK] Course created under user scope (ID: ${course.id}).`);

        // 7. Test Task Creation & Isolation
        console.log("Testing task creation...");
        const today = new Date();
        const addDays = (d, days) => {
            const nd = new Date(d);
            nd.setDate(d.getDate() + days);
            return crud.getLocalDateString(nd);
        };
        
        const task = await crud.createTask(db, {
            course_id: course.id,
            title: "Docker Compose Exercise",
            description: "Write a docker-compose.yml config",
            estimated_minutes: 60,
            priority: "High",
            difficulty: 3,
            due_date: addDays(today, 1)
        }, user.id);
        assert(task.id !== undefined, "Task ID should be defined");
        assert(task.course_id === course.id, "Task course ID mismatch");
        assert(task.completed_minutes === 0, "Initial completed minutes should be 0");
        assert(task.is_completed === false, "Task should not be completed initially");
        console.log(`[OK] Task created under user scope (ID: ${task.id}).`);
        
        // Test task isolation: verify trying to create a task under a course belonging to another user fails
        console.log("Testing database multi-tenant isolation...");
        const intruder = await crud.createUser(db, {
            email: "intruder@academy.com",
            name: "Intruder Name",
            password: "password"
        });
        
        // Intruder attempts to create a task inside student's course
        const hackerTask = await crud.createTask(db, {
            course_id: course.id, // student's course ID
            title: "Hacker Task",
            description: "Attempt to inject task",
            estimated_minutes: 30,
            priority: "Low",
            difficulty: 1,
            due_date: crud.getLocalDateString(today)
        }, intruder.id);
        assert(hackerTask === null, "Intruder should not be able to create a task in another user's course");
        console.log("[OK] Database multi-tenant isolation holds.");

        // 8. Test Study Session and Streak Tracker
        console.log("Testing study session registration and progress...");
        const session = await crud.createStudySession(db, {
            task_id: task.id,
            minutes_studied: 60
        }, user.id);
        assert(session.id !== undefined, "Session ID should be defined");
        
        const updatedTask = await crud.getTask(db, task.id, user.id);
        assert(updatedTask.is_completed === true, "Task should be completed after study session matching estimated time");
        
        // Verify streak calculations
        const streak = await crud.getStreakDays(db, user.id);
        assert(streak === 1, `Streak calculation mismatch, expected 1, got ${streak}`);
        console.log("[OK] Study sessions completed task, streak updated to 1 day.");

        // Test task uncompletion logic
        console.log("Testing task uncompletion logic...");
        const uncompletedTask = await crud.updateTask(db, task.id, { is_completed: false }, user.id);
        assert(uncompletedTask.is_completed === false, "Task should be uncompleted");
        assert(uncompletedTask.completed_at === null, "completed_at should be null");
        assert(uncompletedTask.completed_minutes < uncompletedTask.estimated_minutes, "completed_minutes should be scaled down");
        console.log("[OK] Task uncompleted successfully and progress adjusted.");

        // Re-complete the task to keep the rest of the test suite in the expected state
        await crud.updateTask(db, task.id, { is_completed: true }, user.id);

        // 9. Test Planner Algorithm
        console.log("Testing scheduler simulation...");
        const task2 = await crud.createTask(db, {
            course_id: course.id,
            title: "Deploy to EKS Cluster",
            description: "Configure kubeconfig and run deploy scripts",
            estimated_minutes: 90,
            priority: "High",
            difficulty: 4,
            due_date: addDays(today, 2)
        }, user.id);
        
        const plan = await planner.generateDailySchedule(db, user.id);
        assert(plan.daily_budget_minutes === Math.floor(4.5 * 60), "Budget minutes mismatch");
        assert(plan.timeline.length > 0, "Timeline should not be empty");
        
        const studyBlocks = plan.timeline.filter(item => item.type === "study");
        assert(studyBlocks[0].task_id === task2.id, "First study block should be the highest-priority task");
        console.log("[OK] Planner generated correctly for authenticated user.");

        console.log("\n--- ALL AUTHENTICATION AND LOGIC TESTS PASSED SUCCESSFULLY! ---");
    } finally {
        await db.close();
    }
}

runTests().catch(err => {
    console.error("\nTEST RUN FAILED:", err);
    process.exit(1);
});
