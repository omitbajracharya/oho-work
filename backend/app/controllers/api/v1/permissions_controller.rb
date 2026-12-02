module Api
  module V1
    class PermissionsController < ApplicationController
      before_action :authorize_permissions_manage!

      def index
        ensure_default_roles!
        roles = Role.order(:id)
        role_keys = roles.map(&:key)
        allowed_map = RolePermission.pluck(:permission_id, :role, :allowed).each_with_object({}) do |(pid, r, allowed), acc|
          acc[[pid, r]] = allowed
        end

        permissions = Permission.order(:module_name, :id).map do |perm|
          {
            id: perm.id,
            key: perm.key,
            name: perm.name,
            module_name: perm.module_name,
            roles: role_keys.index_with { |rk| allowed_map[[perm.id, rk]] || false }
          }
        end

        render json: {
          roles: role_keys,
          role_details: roles.map do |r|
            {
              id: r.id,
              key: r.key,
              name: r.name,
              description: r.description,
              is_system: r.is_system
            }
          end,
          permissions: permissions
        }, status: :ok
      end

      def update
        updates = params.require(:updates)
        valid_roles = (Role.pluck(:key) + %w[employee manager]).uniq

        ActiveRecord::Base.transaction do
          updates.each do |item|
            perm_id = item[:permission_id].to_i
            role_key = item[:role].to_s
            allowed = ActiveModel::Type::Boolean.new.cast(item[:allowed])

            raise ActiveRecord::RecordInvalid unless valid_roles.include?(role_key)

            perm = Permission.find(perm_id)
            next if perm.key == "permissions.manage" && role_key == "manager" && !allowed

            rp = RolePermission.find_or_initialize_by(permission_id: perm.id, role: role_key)
            rp.update!(allowed: allowed)
          end
        end

        render json: { message: "Role permissions updated successfully." }, status: :ok
      rescue ActiveRecord::RecordNotFound, ActiveRecord::RecordInvalid
        render_error(
          status: :unprocessable_entity,
          code: "invalid_permission_update",
          message: "One or more permission updates were invalid."
        )
      end

      private

      def authorize_permissions_manage!
        return if current_user.can?("permissions.manage")

        render_error(status: :forbidden, code: "forbidden", message: "You do not have permission to manage role permissions.")
      end

      def ensure_default_roles!
        Role.find_or_create_by!(key: "employee") { |r| r.name = "Employee"; r.is_system = true }
        Role.find_or_create_by!(key: "manager") { |r| r.name = "Manager"; r.is_system = true }
      end
    end
  end
end

