module Api
  module V1
    class TimeLogsController < ApplicationController
      def create
        task = Task.find(params[:task_id])
        authorize task, :log_time?

        time_log = task.time_logs.create!(time_log_params.merge(user: current_user))
        render json: { time_log: TimeLogBlueprint.render_as_hash(time_log) }, status: :created
      end

      private

      def time_log_params
        params.require(:time_log).permit(:hours, :logged_on, :note)
      end
    end
  end
end
