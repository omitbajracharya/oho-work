puts "Seeding OHO Work database..."

# 1. Users (1 Manager + 3 Employees)
manager = User.find_or_create_by!(email: "manager@oho.com.np") do |u|
  u.name = "Aarav Shrestha"
  u.password = "Password123!"
  u.role = :manager
end

emp1 = User.find_or_create_by!(email: "sita@oho.com.np") do |u|
  u.name = "Sita Gurung"
  u.password = "Password123!"
  u.role = :employee
end

emp2 = User.find_or_create_by!(email: "bikash@oho.com.np") do |u|
  u.name = "Bikash Thapa"
  u.password = "Password123!"
  u.role = :employee
end

emp3 = User.find_or_create_by!(email: "priya@oho.com.np") do |u|
  u.name = "Priya Adhikari"
  u.password = "Password123!"
  u.role = :employee
end

# 2. Projects (default 5 WorkflowColumns are created automatically)
mweb = Project.find_or_create_by!(key: "MWEB") do |p|
  p.name = "Marketing Website"
  p.description = "Public website redesign and SEO rollout."
end

api_proj = Project.find_or_create_by!(key: "OAPI") do |p|
  p.name = "OHO Core API"
  p.description = "Backend services and integrations."
end

# 3. Project Members
[manager, emp1, emp2].each { |u| ProjectMember.find_or_create_by!(project: mweb, user: u) }
[manager, emp2, emp3].each { |u| ProjectMember.find_or_create_by!(project: api_proj, user: u) }

# 4. Tasks (with safe sequential keys)
def seed_task(project:, column_name:, title:, assignee:, creator:, priority: :medium, due_date: nil)
  return project.tasks.find_by(title: title) if project.tasks.exists?(title: title)

  col = project.workflow_columns.find_by!(name: column_name)
  project.with_lock do
    project.increment!(:tasks_sequence)
    project.tasks.create!(
      workflow_column: col,
      assignee: assignee,
      creator: creator,
      key: "#{project.key}-#{project.tasks_sequence}",
      title: title,
      description: "Detailed requirements for #{title}.",
      priority: priority,
      position: col.tasks.count,
      due_date: due_date
    )
  end
end

seed_task(project: mweb, column_name: "To Do", title: "Design hero section", assignee: emp1, creator: manager, priority: :high, due_date: 3.days.from_now)
t2 = seed_task(project: mweb, column_name: "In Progress", title: "Implement responsive navbar", assignee: emp1, creator: manager, priority: :medium, due_date: 2.days.from_now)
seed_task(project: mweb, column_name: "In Review", title: "SEO meta tags setup", assignee: emp2, creator: manager, priority: :low)
seed_task(project: api_proj, column_name: "In Progress", title: "JWT refresh token rotation", assignee: emp3, creator: manager, priority: :urgent, due_date: 1.day.from_now)

# 5. Subtasks, Comments & Time Logs
if t2
  t2.subtasks.find_or_create_by!(title: "Desktop layout") { |s| s.completed = true }
  t2.subtasks.find_or_create_by!(title: "Mobile drawer menu") { |s| s.completed = false }
  t2.comments.find_or_create_by!(user: manager, body: "Please match the Figma spacing.")
  t2.time_logs.find_or_create_by!(user: emp1, logged_on: Date.current, hours: 2.5, note: "Built navbar shell")
end

# 6. Daily Updates & Timesheets
DailyUpdate.find_or_create_by!(user: emp1, date: Date.current) do |d|
  d.yesterday = "Completed hero wireframes"
  d.today = "Working on responsive navbar"
  d.blockers = "Waiting on final brand SVG"
end

Timesheet.find_or_create_by!(user: emp1, week_start_date: Date.current.beginning_of_week) do |ts|
  ts.status = :draft
end

# 7. Role-Permission Matrix
puts "Seeding Role-Permission Matrix..."

PERMISSIONS = [
  # Projects
  { key: "projects.view_all",  name: "View All Projects",        module_name: "Projects",       manager: true,  employee: false },
  { key: "projects.create",    name: "Create Project",           module_name: "Projects",       manager: true,  employee: false },
  { key: "projects.update",    name: "Edit Project",             module_name: "Projects",       manager: true,  employee: false },
  { key: "projects.archive",   name: "Archive Project",          module_name: "Projects",       manager: true,  employee: false },
  { key: "projects.members",   name: "Manage Project Members",   module_name: "Projects",       manager: true,  employee: false },

  # Tasks
  { key: "tasks.create",       name: "Create Task",              module_name: "Tasks",          manager: true,  employee: false },
  { key: "tasks.edit_any",     name: "Edit Any Task",            module_name: "Tasks",          manager: true,  employee: false },
  { key: "tasks.delete",       name: "Delete Task",              module_name: "Tasks",          manager: true,  employee: false },
  { key: "tasks.move_any",     name: "Move Any Task",            module_name: "Tasks",          manager: true,  employee: false },
  { key: "tasks.move_own",     name: "Move Own Task",            module_name: "Tasks",          manager: true,  employee: true  },
  { key: "tasks.comment",      name: "Comment on Tasks",         module_name: "Tasks",          manager: true,  employee: true  },
  { key: "tasks.subtasks",     name: "Manage Subtasks",          module_name: "Tasks",          manager: true,  employee: true  },
  { key: "tasks.log_time",     name: "Log Time on Tasks",        module_name: "Tasks",          manager: true,  employee: true  },

  # Daily Updates
  { key: "updates.submit",     name: "Submit Daily Update",      module_name: "Daily Updates",  manager: false, employee: true  },
  { key: "updates.view_team",  name: "View Team Updates",        module_name: "Daily Updates",  manager: true,  employee: false },
  { key: "updates.remind",     name: "Remind Pending Members",   module_name: "Daily Updates",  manager: true,  employee: false },

  # Timesheets
  { key: "timesheets.submit",  name: "Submit Timesheet",         module_name: "Timesheets",     manager: false, employee: true  },
  { key: "timesheets.review",  name: "Approve/Reject Timesheet", module_name: "Timesheets",     manager: true,  employee: false },

  # Administration
  { key: "permissions.manage", name: "Manage Role Permissions",  module_name: "Administration", manager: true,  employee: false }
].freeze

PERMISSIONS.each do |attrs|
  perm = Permission.find_or_create_by!(key: attrs[:key]) do |p|
    p.name = attrs[:name]
    p.module_name = attrs[:module_name]
  end

  RolePermission.find_or_create_by!(role: :manager, permission: perm).update!(allowed: attrs[:manager])
  RolePermission.find_or_create_by!(role: :employee, permission: perm).update!(allowed: attrs[:employee])
end

puts "Done! Seeded #{User.count} users, #{Project.count} projects, #{Task.count} tasks, and #{Permission.count} permissions."