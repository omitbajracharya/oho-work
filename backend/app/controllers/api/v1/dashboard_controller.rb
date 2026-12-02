module Api
  module V1
    class DashboardController < ApplicationController
      def show
        week_range = Date.current.beginning_of_week..Date.current.end_of_week
        visible_projects = policy_scope(Project).active

        my_tasks = Task.includes(:project, :workflow_column)
                       .where(assignee: current_user)
                       .order(due_date: :asc, updated_at: :desc)

        open_my_tasks = my_tasks.reject { |t| t.workflow_column.name == "Done" }
        overdue_count = open_my_tasks.count { |t| t.due_date.present? && t.due_date < Date.current }
        hours_this_week = current_user.time_logs.where(logged_on: week_range).sum(:hours).to_f
        today_update = current_user.daily_updates.find_by(date: Date.current)

        summary = {
          active_projects_count: visible_projects.count,
          my_open_tasks_count: open_my_tasks.size,
          my_overdue_tasks_count: overdue_count,
          hours_logged_this_week: hours_this_week,
          today_update_submitted: today_update.present?,
          my_tasks: TaskBlueprint.render_as_hash(open_my_tasks.first(8))
        }

        if current_user.can?("updates.view_team") || current_user.can?("timesheets.review")
          submitter_roles = RolePermission.joins(:permission)
                                          .where(permissions: { key: "updates.submit" }, allowed: true)
                                          .pluck(:role)
          total_submitters = User.where(role: submitter_roles).count
          submitted_today = DailyUpdate.where(date: Date.current).count

          summary[:team] = {
            standups_submitted_today: submitted_today,
            standups_pending_today: [total_submitters - submitted_today, 0].max,
            pending_timesheets_count: Timesheet.submitted.count,
            total_open_tasks_count: Task.joins(:workflow_column).where.not(workflow_columns: { name: "Done" }).count
          }
        end

        render json: { dashboard: summary }, status: :ok
      end
    end
  end
end
