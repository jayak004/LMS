const crud = require('./crud');

async function generateDailySchedule(db, userId) {
    // 1. Fetch settings (for budget and Pomodoro preferences)
    const settings = await crud.getSettings(db, userId);
    const budgetMinutes = Math.floor(settings.daily_study_hours_budget * 60);
    const workMins = settings.pomodoro_work_minutes;
    const breakMins = settings.pomodoro_break_minutes;

    // 2. Fetch all incomplete tasks for user
    const incompleteTasks = await crud.getTasks(db, { isCompleted: false, userId });
    
    // 3. Calculate weights and prepare tasks list for simulation
    const todayStr = crud.getLocalDateString(new Date());
    const today = new Date(todayStr); // Parse as local midnight to count days correctly
    
    const weightedTasks = [];
    
    for (const task of incompleteTasks) {
        const prio = (task.priority || '').toLowerCase();
        let prioMult = 1.0;
        if (prio === 'high') {
            prioMult = 3.0;
        } else if (prio === 'medium') {
            prioMult = 2.0;
        }
            
        let urgency = 0.5;
        if (task.due_date) {
            const dueDate = new Date(task.due_date);
            const diffTime = dueDate - today;
            const daysLeft = Math.round(diffTime / (1000 * 60 * 60 * 24));
            if (daysLeft <= 0) {
                urgency = 6.0;
            } else {
                urgency = 3.0 / Math.max(0.5, daysLeft);
            }
        }
            
        const weight = prioMult * task.difficulty * urgency;
        const remaining = task.estimated_minutes - task.completed_minutes;
        
        if (remaining > 0) {
            weightedTasks.push({
                model: task,
                weight: weight,
                remaining_minutes: remaining
            });
        }
    }
            
    weightedTasks.sort((a, b) => b.weight - a.weight);

    // 4. Schedule simulation
    const timeline = [];
    
    // 9:00 AM local time today
    let current_time = new Date(today);
    current_time.setHours(9, 0, 0, 0);
    
    let remaining_budget = budgetMinutes;
    let task_index = 0;
    
    const formatTimeStr = (d) => {
        const hrs = String(d.getHours()).padStart(2, '0');
        const mins = String(d.getMinutes()).padStart(2, '0');
        return `${hrs}:${mins}`;
    };
    
    while (remaining_budget > 0 && task_index < weightedTasks.length) {
        const currentTaskInfo = weightedTasks[task_index];
        const taskModel = currentTaskInfo.model;
        const taskRem = currentTaskInfo.remaining_minutes;
        
        const studyDuration = Math.min(taskRem, workMins, remaining_budget);
        
        if (studyDuration <= 0) {
            break;
        }
        
        const startStr = formatTimeStr(current_time);
        const endTime = new Date(current_time.getTime() + studyDuration * 60 * 1000);
        const endStr = formatTimeStr(endTime);
        
        timeline.push({
            task_id: taskModel.id,
            task_title: taskModel.title,
            course_name: taskModel.course_name || 'General',
            course_color: taskModel.course_color || '#FF6B35',
            start_time: startStr,
            end_time: endStr,
            duration_minutes: studyDuration,
            type: 'study'
        });
        
        current_time = endTime;
        remaining_budget -= studyDuration;
        currentTaskInfo.remaining_minutes -= studyDuration;
        
        if (currentTaskInfo.remaining_minutes <= 0) {
            task_index++;
        }
        
        const hasMoreWork = (task_index < weightedTasks.length || (weightedTasks[task_index] && weightedTasks[task_index].remaining_minutes > 0));
        if (remaining_budget > 0 && hasMoreWork) {
            const breakDuration = Math.min(breakMins, remaining_budget);
            if (breakDuration > 0) {
                const breakStart = formatTimeStr(current_time);
                const breakEnd = new Date(current_time.getTime() + breakDuration * 60 * 1000);
                const breakEndStr = formatTimeStr(breakEnd);
                
                timeline.push({
                    task_title: 'Take a Break ☕',
                    start_time: breakStart,
                    end_time: breakEndStr,
                    duration_minutes: breakDuration,
                    type: 'break'
                });
                
                current_time = breakEnd;
                remaining_budget -= breakDuration;
            }
        }
    }
                
    const scheduledMinutes = budgetMinutes - remaining_budget;

    return {
        date: todayStr,
        daily_budget_minutes: budgetMinutes,
        scheduled_minutes: scheduledMinutes,
        timeline: timeline
    };
}

module.exports = {
    generateDailySchedule
};
