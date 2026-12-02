class TimesheetBlueprint < Blueprinter::Base
  identifier :id
  fields :week_start_date, :status, :review_note, :created_at, :updated_at

  association :user, blueprint: UserBlueprint
  association :reviewer, blueprint: UserBlueprint

  field :total_hours do |ts|
    TimeLog.where(user_id: ts.user_id, logged_on: ts.week_start_date..(ts.week_start_date + 6.days))
           .sum(:hours)
           .to_f
  end

  view :detailed do
    field :time_logs do |ts|
      logs = TimeLog.includes(:task, :user)
                    .where(user_id: ts.user_id, logged_on: ts.week_start_date..(ts.week_start_date + 6.days))
                    .order(logged_on: :asc)
      logs.map do |log|
        {
          id: log.id,
          hours: log.hours.to_f,
          logged_on: log.logged_on,
          note: log.note,
          task: { id: log.task.id, key: log.task.key, title: log.task.title }
        }
      end
    end
  end
end
