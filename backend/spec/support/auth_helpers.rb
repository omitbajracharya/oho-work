module AuthHelpers
  def auth_headers_for(user)
    token = Auth::JwtService.encode(user)
    { "Authorization" => "Bearer #{token}", "Content-Type" => "application/json" }
  end

  def json_body
    JSON.parse(response.body)
  end
end

RSpec.configure do |config|
  config.include AuthHelpers, type: :request

  config.before(:suite) do
    permissions = [
      { key: "projects.view_all",  name: "View All Projects",        module_name: "Projects",       manager: true,  employee: false },
      { key: "projects.create",    name: "Create Project",           module_name: "Projects",       manager: true,  employee: false },
      { key: "projects.update",    name: "Edit Project",             module_name: "Projects",       manager: true,  employee: false },
      { key: "projects.archive",   name: "Archive Project",          module_name: "Projects",       manager: true,  employee: false },
      { key: "projects.members",   name: "Manage Project Members",   module_name: "Projects",       manager: true,  employee: false },
      { key: "tasks.create",       name: "Create Task",              module_name: "Tasks",          manager: true,  employee: false },
      { key: "tasks.edit_any",     name: "Edit Any Task",            module_name: "Tasks",          manager: true,  employee: false },
      { key: "tasks.delete",       name: "Delete Task",              module_name: "Tasks",          manager: true,  employee: false },
      { key: "tasks.move_any",     name: "Move Any Task",            module_name: "Tasks",          manager: true,  employee: false },
      { key: "tasks.move_own",     name: "Move Own Task",            module_name: "Tasks",          manager: true,  employee: true  },
      { key: "tasks.comment",      name: "Comment on Tasks",       module_name: "Tasks",          manager: true,  employee: true  },
      { key: "tasks.subtasks",     name: "Manage Subtasks",          module_name: "Tasks",          manager: true,  employee: true  },
      { key: "tasks.log_time",     name: "Log Time on Tasks",        module_name: "Tasks",          manager: true,  employee: true  },
      { key: "updates.submit",     name: "Submit Daily Update",      module_name: "Daily Updates",  manager: false, employee: true  },
      { key: "updates.view_team",  name: "View Team Updates",        module_name: "Daily Updates",  manager: true,  employee: false },
      { key: "updates.remind",     name: "Remind Pending Members",   module_name: "Daily Updates",  manager: true,  employee: false },
      { key: "timesheets.submit",  name: "Submit Timesheet",         module_name: "Timesheets",     manager: false, employee: true  },
      { key: "timesheets.review",  name: "Approve/Reject Timesheet", module_name: "Timesheets",     manager: true,  employee: false },
      { key: "permissions.manage", name: "Manage Role Permissions",  module_name: "Administration", manager: true,  employee: false }
    ]

    permissions.each do |attrs|
      perm = Permission.find_or_create_by!(key: attrs[:key]) do |p|
        p.name = attrs[:name]
        p.module_name = attrs[:module_name]
      end
      RolePermission.find_or_create_by!(role: :manager, permission: perm).update!(allowed: attrs[:manager])
      RolePermission.find_or_create_by!(role: :employee, permission: perm).update!(allowed: attrs[:employee])
    end
  end
end
