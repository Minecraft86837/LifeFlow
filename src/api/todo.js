import request from '../utils/request'

/** 待办接口 */
export const fetchTasks = () => request.get('/tasks')
export const createTask = (task) => request.post('/tasks', task)
export const updateTask = (id, patch) => request.put(`/tasks/${id}`, patch)
export const deleteTask = (id) => request.delete(`/tasks/${id}`)
export const clearCompletedTasks = () => request.post('/tasks/clear-completed')
