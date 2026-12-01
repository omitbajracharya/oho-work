class ProjectBlueprint < Blueprinter::Base
  identifier :id
  fields :name, :key, :description, :archived, :tasks_sequence, :created_at

  view :detailed do
    association :workflow_columns, blueprint: WorkflowColumnBlueprint
    association :members, blueprint: UserBlueprint
  end
end
