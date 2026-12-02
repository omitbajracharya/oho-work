export type UserRole = string;
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TimesheetStatus = 'draft' | 'submitted' | 'approved' | 'rejected';

export interface RoleDefinition {
  id: number;
  key: string;
  name: string;
  description: string | null;
  is_system: boolean;
  users_count?: number;
}

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  role_name?: string;
  locked?: boolean;
  failed_attempts?: number;
  created_at?: string;
  permissions?: string[];
}

export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  user: User;
}

export interface ApiErrorBody {
  status: number;
  error: {
    code: string;
    message: string;
    details: string[];
  };
}

export interface PermissionMatrixRow {
  id: number;
  key: string;
  name: string;
  module_name: string;
  roles: Record<string, boolean>;
}

export interface WorkflowColumn {
  id: number;
  name: string;
  position: number;
  wip_limit: number | null;
  tasks?: Task[];
}

export interface Project {
  id: number;
  name: string;
  key: string;
  description: string | null;
  archived: boolean;
  tasks_sequence: number;
  created_at: string;
  workflow_columns?: WorkflowColumn[];
  members?: User[];
}

export interface Subtask {
  id: number;
  title: string;
  completed: boolean;
}

export interface TaskComment {
  id: number;
  body: string;
  created_at: string;
  user: User;
}

export interface TimeLog {
  id: number;
  hours: number;
  logged_on: string;
  note: string | null;
  created_at?: string;
  user?: User;
  task?: { id: number; key: string; title: string };
}

export interface Task {
  id: number;
  key: string;
  title: string;
  description: string | null;
  priority: TaskPriority;
  position: number;
  due_date: string | null;
  project_id: number;
  workflow_column_id: number;
  created_at: string;
  updated_at: string;
  assignee: User | null;
  creator: User;
  subtasks: Subtask[];
  comments?: TaskComment[];
  time_logs?: TimeLog[];
}

export interface DailyUpdate {
  id: number;
  date: string;
  yesterday: string;
  today: string;
  blockers: string | null;
  created_at: string;
  updated_at: string;
  user: User;
}

export interface Timesheet {
  id: number;
  week_start_date: string;
  status: TimesheetStatus;
  review_note: string | null;
  total_hours: number;
  created_at: string;
  updated_at: string;
  user: User;
  reviewer: User | null;
  time_logs?: TimeLog[];
}

export interface DashboardSummary {
  active_projects_count: number;
  my_open_tasks_count: number;
  my_overdue_tasks_count: number;
  hours_logged_this_week: number;
  today_update_submitted: boolean;
  my_tasks: Task[];
  team?: {
    standups_submitted_today: number;
    standups_pending_today: number;
    pending_timesheets_count: number;
    total_open_tasks_count: number;
  };
}
