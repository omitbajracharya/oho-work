module Api
  module V1
    class DailyUpdatesController < ApplicationController
      before_action :set_daily_update, only: %i[update]

      def index
        updates = policy_scope(DailyUpdate).includes(:user).order(date: :desc, created_at: :desc)
        updates = updates.where(date: params[:date]) if params[:date].present?
        updates = updates.where(user_id: params[:user_id]) if params[:user_id].present?

        render json: { daily_updates: DailyUpdateBlueprint.render_as_hash(updates) }, status: :ok
      end

      def create
        authorize DailyUpdate

        update = current_user.daily_updates.new(daily_update_params)
        update.date ||= Date.current
        update.save!
        RealtimeBroadcaster.notify_managers(title: "Daily Standup Submitted", message: "#{current_user.name} posted today's daily update.", category: "standup")

        render json: { daily_update: DailyUpdateBlueprint.render_as_hash(update) }, status: :created
      end

      def update
        authorize @daily_update
        @daily_update.update!(daily_update_params.except(:date))
        render json: { daily_update: DailyUpdateBlueprint.render_as_hash(@daily_update) }, status: :ok
      end

      def pending
        authorize DailyUpdate, :pending?

        target_date = params[:date].present? ? Date.iso8601(params[:date]) : Date.current
        submitter_roles = RolePermission.joins(:permission)
                                        .where(permissions: { key: "updates.submit" }, allowed: true)
                                        .pluck(:role)

        eligible_users = User.where(role: submitter_roles).order(:name)
        submitted_ids = DailyUpdate.where(date: target_date).pluck(:user_id)
        pending_users = eligible_users.where.not(id: submitted_ids)

        render json: {
          date: target_date,
          submitted_count: submitted_ids.size,
          pending_users: UserBlueprint.render_as_hash(pending_users)
        }, status: :ok
      end

      private

      def set_daily_update
        @daily_update = DailyUpdate.find(params[:id])
      end

      def daily_update_params
        params.require(:daily_update).permit(:date, :yesterday, :today, :blockers)
      end
    end
  end
end
