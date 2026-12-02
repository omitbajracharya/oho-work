module Api
  module V1
    class RolesController < ApplicationController
      before_action :authorize_admin!

      def index
        ensure_default_roles!
        roles = Role.order(:id)
        user_counts = User.group(:role).count

        render json: {
          roles: roles.map do |r|
            {
              id: r.id,
              key: r.key,
              name: r.name,
              description: r.description,
              is_system: r.is_system,
              users_count: user_counts[r.key] || 0
            }
          end
        }, status: :ok
      end

      def create
        ensure_default_roles!
        role = Role.new(role_params)

        if role.save
          if params[:clone_from_role].present?
            source_perms = RolePermission.where(role: params[:clone_from_role].to_s).pluck(:permission_id, :allowed).to_h
            RolePermission.where(role: role.key).find_each do |rp|
              rp.update!(allowed: source_perms.fetch(rp.permission_id, false))
            end
          end

          render json: {
            message: "Role '#{role.name}' created.",
            role: {
              id: role.id,
              key: role.key,
              name: role.name,
              description: role.description,
              is_system: role.is_system,
              users_count: 0
            }
          }, status: :created
        else
          render_error(
            status: :unprocessable_entity,
            code: "validation_error",
            message: "Could not create role.",
            details: role.errors.full_messages
          )
        end
      end

      def destroy
        role = Role.find(params[:id])

        if role.is_system?
          return render_error(
            status: :unprocessable_entity,
            code: "system_role_protected",
            message: "Built-in system roles cannot be deleted."
          )
        end

        if User.exists?(role: role.key)
          return render_error(
            status: :unprocessable_entity,
            code: "role_in_use",
            message: "Reassign all users with the '#{role.name}' role before deleting it."
          )
        end

        role.destroy!
        render json: { message: "Role '#{role.name}' deleted." }, status: :ok
      end

      private

      def authorize_admin!
        return if current_user.can?("permissions.manage") || current_user.can?("users.manage")

        render_error(status: :forbidden, code: "forbidden", message: "You do not have permission to manage roles.")
      end

      def role_params
        params.require(:role).permit(:name, :key, :description)
      end

      def ensure_default_roles!
        Role.find_or_create_by!(key: "employee") { |r| r.name = "Employee"; r.is_system = true }
        Role.find_or_create_by!(key: "manager") { |r| r.name = "Manager"; r.is_system = true }
      end
    end
  end
end

