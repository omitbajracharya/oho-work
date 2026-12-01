class WorkflowColumnBlueprint < Blueprinter::Base
  identifier :id
  fields :name, :position, :wip_limit
end
