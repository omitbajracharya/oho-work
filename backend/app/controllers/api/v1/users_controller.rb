module Api
  module V1
    class UsersController < ApplicationController
      before_action :authorize_user_admin!, only: %i[create update destroy]

      def index
        users = User.includes(:role_record).order(:name)
        is_admin = can_manage_users?

        render json: {
          users: users.map { |u| serialize_user(u, detailed: is_admin) }
        }, status: :ok
      end

      def create
        user = User.new(create_user_params)

        if user.save
          render json: {
            message: "User '#{user.name}' created.",
            user: serialize_user(user, detailed: true)
          }, status: :created
        else
          render_error(
            status: :unprocessable_entity,
            code: "validation_error",
            message: "Could not create user.",
            details: user.errors.full_messages
          )
        end
      end

      def update
        user = User.find(params[:id])

        if user.id == current_user.id && update_user_params[:role].present? && update_user_params[:role] != user.role
          return render_error(
            status: :unprocessable_entity,
            code: "cannot_change_own_role",
            message: "You cannot change your own role while signed in."
          )
        end

        attrs = update_user_params.to_h
        attrs.delete("password") if attrs["password"].blank?

        if user.update(attrs)
          user.reset_failed_attempts! if ActiveModel::Type::Boolean.new.cast(params[:unlock])
          render json: {
            message: "User '#{user.name}' updated.",
            user: serialize_user(user.reload, detailed: true)
          }, status: :ok
        else
          render_error(
            status: :unprocessable_entity,
            code: "validation_error",
            message: "Could not update user.",
            details: user.errors.full_messages
          )
        end
      end

      def destroy
        user = User.find(params[:id])

        if user.id == current_user.id
          return render_error(
            status: :unprocessable_entity,
            code: "cannot_delete_self",
            message: "You cannot delete your own account."
          )
        end

        user.destroy!
        render json: { message: "User '#{user.name}' deleted." }, status: :ok
      rescue ActiveRecord::DeleteRestrictionError
        render_error(
          status: :unprocessable_entity,
          code: "user_has_records",
          message: "This user owns created tasks and cannot be deleted."
        )
      end

      private

      def can_manage_users?
        current_user.can?("users.manage") || current_user.can?("permissions.manage")
      end

      def authorize_user_admin!
        return if can_manage_users?

        render_error(status: :forbidden, code: "forbidden", message: "You do not have permission to manage users.")
      end

      def create_user_params
        params.require(:user).permit(:name, :email, :password, :role)
      end

      def update_user_params
        params.require(:user).permit(:name, :email, :password, :role)
      end

      def serialize_user(user, detailed: false)
        base = {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          role_name: user.role_display_name
        }
        return base unless detailed

        base.merge(
          locked: user.locked?,
          failed_attempts: user.failed_attempts.to_i,
          created_at: user.created_at
        )
      end
    end
  end
end

