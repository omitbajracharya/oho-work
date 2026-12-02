class TimeLogBlueprint < Blueprinter::Base
  identifier :id
  fields :hours, :logged_on, :note, :created_at
  association :user, blueprint: UserBlueprint
end
