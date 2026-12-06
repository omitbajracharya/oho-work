module Api
  module V1
    class TimesheetsController < ApplicationController
      before_action :set_timesheet, only: %i[show submit approve reject]

      def index
        sheets = policy_scope(Timesheet).includes(:user, :reviewer).order(week_start_date: :desc)
        sheets = sheets.where(status: params[:status]) if params[:status].present? && Timesheet.statuses.key?(params[:status])
        sheets = sheets.where(user_id: params[:user_id]) if params[:user_id].present?

        render json: { timesheets: TimesheetBlueprint.render_as_hash(sheets) }, status: :ok
      end

      def show
        authorize @timesheet
        render json: { timesheet: TimesheetBlueprint.render_as_hash(@timesheet, view: :detailed) }, status: :ok
      end

      def create
        authorize Timesheet

        raw_date = params.dig(:timesheet, :week_start_date) || params[:week_start_date]
        week_start = raw_date.present? ? Date.iso8601(raw_date.to_s).beginning_of_week : Date.current.beginning_of_week

        timesheet = current_user.timesheets.find_or_create_by!(week_start_date: week_start)
        render json: { timesheet: TimesheetBlueprint.render_as_hash(timesheet, view: :detailed) }, status: :created
      end

      def submit
        authorize @timesheet, :submit?

        unless @timesheet.draft? || @timesheet.rejected?
          return render_error(
            code: "invalid_transition",
            message: "Only draft or rejected timesheets can be submitted.",
            status: :unprocessable_entity
          )
        end

        @timesheet.update!(status: :submitted, review_note: nil, reviewer: nil)
        RealtimeBroadcaster.notify_managers(title: "Timesheet Submitted", message: "#{@timesheet.user.name} submitted timesheet for week #{@timesheet.week_start_date}.", category: "timesheet")
        render json: { timesheet: TimesheetBlueprint.render_as_hash(@timesheet, view: :detailed) }, status: :ok
      end

      def approve
        authorize @timesheet, :review?

        unless @timesheet.submitted?
          return render_error(
            code: "invalid_transition",
            message: "Only submitted timesheets can be approved.",
            status: :unprocessable_entity
          )
        end

        @timesheet.update!(
          status: :approved,
          reviewer: current_user,
          review_note: params[:review_note]
        )
        render json: { timesheet: TimesheetBlueprint.render_as_hash(@timesheet, view: :detailed) }, status: :ok
      end

      def reject
        authorize @timesheet, :review?

        unless @timesheet.submitted?
          return render_error(
            code: "invalid_transition",
            message: "Only submitted timesheets can be rejected.",
            status: :unprocessable_entity
          )
        end

        note = params[:review_note].to_s.strip
        if note.blank?
          return render_error(
            code: "validation_error",
            message: "Review note is required when rejecting a timesheet.",
            status: :unprocessable_entity
          )
        end

        @timesheet.update!(
          status: :rejected,
          reviewer: current_user,
          review_note: note
        )
        render json: { timesheet: TimesheetBlueprint.render_as_hash(@timesheet, view: :detailed) }, status: :ok
      end

      private

      def set_timesheet
        @timesheet = Timesheet.find(params[:id])
      end
    end
  end
end
