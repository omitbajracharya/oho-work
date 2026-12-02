class TaskBlueprint < Blueprinter::Base
  identifier :id
  fields :key, :title, :description, :priority, :position, :due_date, :project_id, :workflow_column_id, :created_at, :updated_at

  association :assignee, blueprint: UserBlueprint
  association :creator, blueprint: UserBlueprint
  association :subtasks, blueprint: SubtaskBlueprint

  view :detailed do
    association :comments, blueprint: CommentBlueprint
    association :time_logs, blueprint: TimeLogBlueprint
  end
end
