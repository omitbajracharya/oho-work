class DailyUpdateBlueprint < Blueprinter::Base
  identifier :id
  fields :date, :yesterday, :today, :blockers, :created_at, :updated_at

  association :user, blueprint: UserBlueprint
end
